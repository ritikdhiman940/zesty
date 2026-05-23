import { Router } from 'express';
import mongoose from 'mongoose';
import {
  Order,
  OrderItem,
  OrderStatusHistory,
  User,
  UserTaste,
  Restaurant,
  Payment,
  MenuItem,
} from '../db.js';
import { authenticate } from '../middleware/auth.js';
import { predictEtaMinutes } from '../lib/delivery.js';
import { emitOrderUpdate, emitOrderTracking, emitRestaurantNewOrder } from '../socket.js';
import { resolveRestaurantRoomId } from '../lib/resolveRestaurantRoom.js';
import { geocodeAddress } from '../lib/geocode.js';
import { validateAndPriceOrder, applyCouponDiscount } from '../lib/orderPricing.js';
import { Coupon } from '../db.js';
import { createNotification } from '../lib/notifications.js';
import { Cart } from '../db.js';

const router = Router();

/** Stable Mongo owner id for queries (JWT `id` string → ObjectId) */
function ownerUserId(req) {
  if (!mongoose.Types.ObjectId.isValid(req.user.id)) {
    return null;
  }
  return new mongoose.Types.ObjectId(req.user.id);
}

function buildOrderResponse(order, orderItems, statusHistory, extras = {}) {
  const o = order && typeof order.toObject === 'function' ? order.toObject() : order;
  return {
    ...o,
    items: orderItems.map(i => ({
      id: i._id,
      name: i.item_name,
      price: i.item_price,
      quantity: i.quantity,
    })),
    statusHistory: statusHistory.map(s => ({
      status: s.status,
      time: s.created_at,
      label: s.label,
    })),
    address: {
      street: o.delivery_address,
      instructions: o.delivery_instructions,
    },
    placedAt: o.placed_at,
    estimatedDelivery: o.estimated_delivery,
    restaurantName: o.restaurant_name,
    deliveryFee: o.delivery_fee,
    paymentMethod: o.payment_method,
    paymentStatus:
      o.payment_status ??
      (o.status === 'pending_payment' ? 'pending' : o.payment_method === 'cod' ? 'cod' : 'paid'),
    deliveryLat: o.delivery_lat ?? null,
    deliveryLng: o.delivery_lng ?? null,
    courierLat: o.courier_lat ?? null,
    courierLng: o.courier_lng ?? null,
    courierProgress: o.courier_progress ?? null,
    trackingUpdatedAt: o.tracking_updated_at ?? null,
    ...extras,
  };
}

async function buildOrderResponseWithGeo(order, orderItems, statusHistory, extras = {}) {
  const payments = await Payment.find({ order_id: order.id }).sort({ createdAt: -1 }).lean();
  const paymentSummaries = payments.map((p) => ({
    id: p._id.toString(),
    provider: p.provider,
    status: p.status,
    amountInr: p.amount_inr,
    currency: p.currency,
  }));

  let restaurantLat = null;
  let restaurantLng = null;
  const rid = order.restaurant_id;
  if (rid) {
    const r = await Restaurant.findById(rid).select('geo_lat geo_lng').lean();
    if (r) {
      restaurantLat = r.geo_lat ?? null;
      restaurantLng = r.geo_lng ?? null;
    }
  }
  return buildOrderResponse(order, orderItems, statusHistory, {
    ...extras,
    restaurantLat,
    restaurantLng,
    payments: paymentSummaries,
  });
}

// ─── Place order ─────────────────────────────────────────────────
router.post('/', authenticate, async (req, res) => {
  try {
    const {
      items,
      restaurantName,
      address,
      paymentMethod,
      restaurantId,
      userLat,
      userLng,
      couponCode,
    } = req.body;

    if (!items || items.length === 0) {
      return res.status(400).json({ error: 'Order must contain at least one item' });
    }

    if (paymentMethod !== 'cod') {
      return res.status(400).json({
        error: 'Online payments use Stripe Checkout. Choose card/UPI on checkout and you will be redirected to pay.',
      });
    }

    let ridStr =
      restaurantId && mongoose.Types.ObjectId.isValid(restaurantId) ? String(restaurantId) : null;

    if (!ridStr && items?.length) {
      const firstId = items[0]?.menuItemId || items[0]?.id;
      if (firstId && mongoose.Types.ObjectId.isValid(String(firstId))) {
        const mi = await MenuItem.findById(firstId).select('restaurant_id').lean();
        if (mi?.restaurant_id) ridStr = String(mi.restaurant_id);
      }
    }

    if (!ridStr) {
      return res.status(400).json({ error: 'restaurantId is required. Clear your cart and add items again from a restaurant page.' });
    }

    const uid = ownerUserId(req);
    if (!uid) {
      return res.status(400).json({ error: 'Invalid user id' });
    }

    let priced;
    try {
      priced = await validateAndPriceOrder(items, ridStr);
    } catch (e) {
      return res.status(e.status || 400).json({ error: e.message });
    }

    const restaurantDoc = priced.restaurant;
    let subtotal = priced.subtotal;
    let discount = 0;
    let appliedCoupon = '';

    if (couponCode) {
      const coupon = await Coupon.findOne({ code: String(couponCode).trim().toUpperCase(), is_active: true }).lean();
      if (coupon) {
        try {
          const applied = applyCouponDiscount(subtotal, coupon);
          discount = applied.discount;
          appliedCoupon = applied.couponCode || '';
          if (discount > 0) {
            await Coupon.updateOne({ _id: coupon._id }, { $inc: { used_count: 1 } });
          }
        } catch (e) {
          return res.status(400).json({ error: e.message });
        }
      }
    }

    subtotal = Math.max(0, subtotal - discount);
    const tax = Math.round(subtotal * (Number(process.env.ORDER_TAX_RATE) || 0.05));
    const deliveryFee = priced.deliveryFee;
    const total = subtotal + tax + deliveryFee;

    const orderId = `ZST-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;

    let etaMinutes = 35;
    if (restaurantDoc) {
      const pendingOrders = await Order.countDocuments({
        status: { $in: ['confirmed', 'preparing', 'pending_payment'] },
        restaurant_name: restaurantDoc.name,
      });
      etaMinutes = predictEtaMinutes({
        userLat: userLat != null ? Number(userLat) : null,
        userLng: userLng != null ? Number(userLng) : null,
        restaurant: restaurantDoc,
        queueLoad: pendingOrders * 3,
      });
    }

    const estimatedDelivery = new Date(Date.now() + etaMinutes * 60 * 1000).toISOString();
    const rid = restaurantDoc?._id ?? null;

    const street = address?.street || '';
    const { lat: delivery_lat, lng: delivery_lng } = await geocodeAddress(street);

    const order = await Order.create({
      id: orderId,
      user_id: uid,
      restaurant_name: restaurantName || restaurantDoc?.name || 'Restaurant',
      restaurant_id: rid,
      subtotal,
      tax,
      delivery_fee: deliveryFee,
      total,
      status: 'confirmed',
      payment_status: 'cod',
      payment_method: paymentMethod,
      delivery_address: street,
      delivery_instructions: address?.instructions || '',
      estimated_delivery: estimatedDelivery,
      eta_minutes: etaMinutes,
      delivery_lat,
      delivery_lng,
      coupon_code: appliedCoupon,
      discount,
    });

    await Cart.deleteOne({ user_id: ownerUserId(req) }).catch(() => {});

    await OrderItem.insertMany(
      priced.items.map((item) => ({
        order_id: orderId,
        menu_item_id: item.menu_item_id,
        item_name: item.name,
        item_price: item.price,
        quantity: item.quantity,
      })),
    );

    await OrderStatusHistory.create({
      order_id: orderId,
      status: 'confirmed',
      label: 'Order Confirmed',
    });

    await Payment.create({
      order_id: orderId,
      user_id: uid,
      provider: 'cod',
      amount_inr: Number(total) || 0,
      currency: 'INR',
      status: 'cod',
    });

    const points = Math.min(500, Math.max(0, Math.floor((total || 0) / 10)));
    await User.findByIdAndUpdate(uid, { $inc: { loyalty_points: points } });

    let taste = await UserTaste.findOne({ user_id: uid });
    if (!taste) taste = new UserTaste({ user_id: uid, item_scores: {} });
    const s = { ...(taste.item_scores || {}) };
    for (const it of priced.items) {
      s[it.name] = (s[it.name] || 0) + (it.quantity || 1);
    }
    taste.item_scores = s;
    await taste.save();

    const { cacheDelPattern } = await import('../lib/redis.js');
    await cacheDelPattern('restaurants:*');

    const [orderItems, statusHistory] = await Promise.all([
      OrderItem.find({ order_id: orderId }).lean(),
      OrderStatusHistory.find({ order_id: orderId }).sort({ created_at: 1 }).lean(),
    ]);

    emitOrderUpdate(
      orderId,
      {
        orderId,
        status: 'confirmed',
        label: 'Order Confirmed',
        estimatedDelivery,
        etaMinutes,
      },
      { userId: String(req.user.id) },
    );

    const roomId = await resolveRestaurantRoomId(order);
    if (roomId) {
      emitRestaurantNewOrder(roomId, {
        orderId,
        total: Number(total) || 0,
        restaurantName: order.restaurant_name,
        itemCount: priced.items.length,
        label: 'New order received',
      });
    }

    await createNotification(req.user.id, {
      type: 'order',
      title: 'Order placed',
      body: `Your order ${orderId} at ${order.restaurant_name} is confirmed.`,
      link: '/tracking',
    });

    res.status(201).json({
      order: await buildOrderResponseWithGeo(order.toObject(), orderItems, statusHistory, {
        loyaltyPointsEarned: points,
        etaMinutes,
        discount,
        couponCode: appliedCoupon,
      }),
    });
  } catch (err) {
    console.error('Place order error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ─── Get user's orders ──────────────────────────────────────────
router.get('/', authenticate, async (req, res) => {
  try {
    const uid = ownerUserId(req);
    if (!uid) {
      return res.status(400).json({ error: 'Invalid user id' });
    }

    const orders = await Order.find({ user_id: uid }).sort({ placed_at: -1 }).lean();

    const result = await Promise.all(orders.map(async (order) => {
      const [items, statusHistory] = await Promise.all([
        OrderItem.find({ order_id: order.id }).lean(),
        OrderStatusHistory.find({ order_id: order.id }).sort({ created_at: 1 }).lean(),
      ]);
      return buildOrderResponseWithGeo(order, items, statusHistory, {
        etaMinutes: order.eta_minutes,
      });
    }));

    res.json({ orders: result });
  } catch (err) {
    console.error('Get orders error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ─── Get single order ────────────────────────────────────────────
router.get('/:id', authenticate, async (req, res) => {
  try {
    const uid = ownerUserId(req);
    if (!uid) {
      return res.status(400).json({ error: 'Invalid user id' });
    }

    const order = await Order.findOne({ id: req.params.id, user_id: uid }).lean();
    if (!order) {
      return res.status(404).json({ error: 'Order not found' });
    }

    const [items, statusHistory] = await Promise.all([
      OrderItem.find({ order_id: order.id }).lean(),
      OrderStatusHistory.find({ order_id: order.id }).sort({ created_at: 1 }).lean(),
    ]);

    let orderDoc = order;
    const street = order.delivery_address?.trim();
    if (
      street &&
      (!Number.isFinite(order.delivery_lat) || !Number.isFinite(order.delivery_lng))
    ) {
      const { lat, lng } = await geocodeAddress(street);
      if (Number.isFinite(lat) && Number.isFinite(lng)) {
        await Order.updateOne({ id: order.id }, { $set: { delivery_lat: lat, delivery_lng: lng } });
        orderDoc = { ...order, delivery_lat: lat, delivery_lng: lng };
      }
    }

    res.json({
      order: await buildOrderResponseWithGeo(orderDoc, items, statusHistory, { etaMinutes: order.eta_minutes }),
    });
  } catch (err) {
    console.error('Get order error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ─── Cancel order (customer) or update status (admin only) ───────
router.patch('/:id/status', authenticate, async (req, res) => {
  try {
    const { status, label } = req.body;
    if (!status) {
      return res.status(400).json({ error: 'Status is required' });
    }

    const order = await Order.findOne({ id: req.params.id }).lean();
    if (!order) {
      return res.status(404).json({ error: 'Order not found' });
    }

    const isOwner = order.user_id.toString() === req.user.id;
    const isAdmin = req.user.role === 'admin';

    if (!isOwner && !isAdmin) {
      return res.status(403).json({ error: 'Unauthorized' });
    }

    if (isOwner && !isAdmin) {
      if (status !== 'cancelled') {
        return res.status(403).json({
          error: 'Customers can only cancel orders. Status updates are handled by the restaurant and delivery partner.',
        });
      }
      const cancellable = ['confirmed', 'accepted', 'pending_payment'];
      if (!cancellable.includes(order.status)) {
        return res.status(400).json({ error: 'This order can no longer be cancelled' });
      }
    } else if (isAdmin) {
      const validStatuses = ['confirmed', 'accepted', 'preparing', 'on_the_way', 'delivered', 'cancelled'];
      if (!validStatuses.includes(status)) {
        return res.status(400).json({ error: 'Invalid status' });
      }
    }

    if (order.status === 'pending_payment' && status !== 'cancelled' && !isAdmin) {
      return res.status(400).json({ error: 'This order is waiting for payment. Complete checkout or cancel the order.' });
    }

    let trackingSet = {};
    if (status === 'on_the_way' && order.restaurant_id) {
      const r = await Restaurant.findById(order.restaurant_id).select('geo_lat geo_lng').lean();
      if (r && Number.isFinite(r.geo_lat) && Number.isFinite(r.geo_lng)) {
        trackingSet = {
          courier_lat: r.geo_lat,
          courier_lng: r.geo_lng,
          courier_progress: 0,
          tracking_updated_at: new Date(),
        };
      }
    } else if (status === 'delivered' && Number.isFinite(order.delivery_lat) && Number.isFinite(order.delivery_lng)) {
      trackingSet = {
        courier_lat: order.delivery_lat,
        courier_lng: order.delivery_lng,
        courier_progress: 1,
        tracking_updated_at: new Date(),
      };
    }

    await Order.updateOne({ id: req.params.id }, { $set: { status, ...trackingSet } });
    await OrderStatusHistory.create({ order_id: req.params.id, status, label: label || status });

    const ownerId = order.user_id?.toString?.() ?? String(order.user_id);
    emitOrderUpdate(
      req.params.id,
      {
        orderId: req.params.id,
        status,
        label: label || status,
      },
      { userId: ownerId },
    );

    if (trackingSet.courier_lat != null && trackingSet.courier_lng != null) {
      emitOrderTracking(req.params.id, {
        orderId: req.params.id,
        courierLat: trackingSet.courier_lat,
        courierLng: trackingSet.courier_lng,
      });
    }

    res.json({ success: true, status });
  } catch (err) {
    console.error('Update order status error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
