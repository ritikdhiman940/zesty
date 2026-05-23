import {
  Order,
  OrderItem,
  OrderStatusHistory,
  User,
  UserTaste,
  Payment,
} from '../db.js';
import { emitOrderUpdate, emitRestaurantNewOrder } from '../socket.js';
import { resolveRestaurantRoomId } from './resolveRestaurantRoom.js';

/**
 * After Stripe payment succeeds (webhook or success redirect): confirm order, loyalty, taste, socket.
 * Idempotent — only the first caller that moves pending_payment → confirmed runs side effects.
 */
export async function finalizeOrderAfterOnlinePayment(orderId) {
  const updated = await Order.findOneAndUpdate(
    { id: orderId, status: 'pending_payment' },
    { $set: { status: 'confirmed', payment_status: 'paid' } },
    { new: true }
  ).lean();

  if (!updated) {
    const exists = await Order.findOne({ id: orderId }).lean();
    if (!exists) return { ok: false, error: 'Order not found' };
    return { ok: true, skipped: true };
  }

  await OrderStatusHistory.create({
    order_id: orderId,
    status: 'confirmed',
    label: 'Payment received — order confirmed',
  });

  const items = await OrderItem.find({ order_id: orderId }).lean();
  const total = Number(updated.total) || 0;
  const points = Math.min(500, Math.max(0, Math.floor(total / 10)));
  await User.findByIdAndUpdate(updated.user_id, { $inc: { loyalty_points: points } });

  let taste = await UserTaste.findOne({ user_id: updated.user_id });
  if (!taste) taste = new UserTaste({ user_id: updated.user_id, item_scores: {} });
  const s = { ...(taste.item_scores || {}) };
  for (const it of items) {
    const n = it.item_name;
    s[n] = (s[n] || 0) + (it.quantity || 1);
  }
  taste.item_scores = s;
  await taste.save();

  const { cacheDelPattern } = await import('./redis.js');
  await cacheDelPattern('restaurants:*');

  emitOrderUpdate(
    orderId,
    {
      orderId,
      status: 'confirmed',
      label: 'Order Confirmed',
      estimatedDelivery: updated.estimated_delivery,
      etaMinutes: updated.eta_minutes,
    },
    { userId: updated.user_id?.toString?.() ?? String(updated.user_id) },
  );

  const roomId = await resolveRestaurantRoomId(updated);
  if (roomId) {
    emitRestaurantNewOrder(roomId, {
      orderId,
      total: Number(updated.total) || 0,
      restaurantName: updated.restaurant_name,
      itemCount: items.length,
      label: 'New paid order received',
    });
  }

  await Payment.updateOne(
    { order_id: orderId, provider: 'stripe' },
    { $set: { status: 'succeeded' } }
  );

  return { ok: true, loyaltyPointsEarned: points };
}
