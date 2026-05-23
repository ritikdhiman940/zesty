import { Router } from 'express';
import mongoose from 'mongoose';
import { Order, OrderItem, OrderStatusHistory, User } from '../db.js';
import { authenticate, requireRider } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { emitOrderUpdate, emitOrderTracking } from '../socket.js';
import { createNotification } from '../lib/notifications.js';

const router = Router();
const RIDER_EARNING_PERCENT = Number(process.env.RIDER_EARNING_PERCENT) || 0.12;

router.use(authenticate, requireRider);

async function requireVerifiedRider(req, res) {
  const u = await User.findById(req.user.id).lean();
  if (!u) {
    res.status(404).json({ error: 'User not found' });
    return null;
  }
  if (u.is_blocked) {
    res.status(403).json({ error: 'Account suspended' });
    return null;
  }
  if (u.rider_kyc_status !== 'verified') {
    res.status(403).json({ error: 'Rider KYC must be verified', riderKycStatus: u.rider_kyc_status || 'none' });
    return null;
  }
  return u;
}

router.get('/me', asyncHandler(async (req, res) => {
  const user = await requireVerifiedRider(req, res);
  if (!user) return;
  res.json({
    rider: {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      phone: user.phone,
      vehicle: user.rider_vehicle,
      licenseId: user.rider_license_id,
      kycStatus: user.rider_kyc_status,
      isOnline: Boolean(user.rider_is_online),
      totalEarnings: user.rider_total_earnings || 0,
      completedDeliveries: user.rider_completed_deliveries || 0,
      documents: user.rider_document_urls || [],
    },
  });
}));

router.patch('/availability', asyncHandler(async (req, res) => {
  const user = await User.findById(req.user.id);
  if (!user) return res.status(404).json({ error: 'User not found' });
  if (user.rider_kyc_status !== 'verified') {
    return res.status(403).json({ error: 'KYC must be verified before going online' });
  }
  user.rider_is_online = Boolean(req.body?.isOnline);
  await user.save();
  res.json({ isOnline: user.rider_is_online });
}));

router.patch('/profile', asyncHandler(async (req, res) => {
  const user = await User.findById(req.user.id);
  if (!user) return res.status(404).json({ error: 'User not found' });
  const { vehicle, licenseId, phone } = req.body || {};
  if (vehicle !== undefined) user.rider_vehicle = String(vehicle).slice(0, 80);
  if (licenseId !== undefined) user.rider_license_id = String(licenseId).slice(0, 60);
  if (phone !== undefined) user.phone = String(phone).slice(0, 20);
  if (Array.isArray(req.body?.documentUrls)) {
    user.rider_document_urls = req.body.documentUrls.slice(0, 10).map((u) => String(u).slice(0, 500));
    if (user.rider_kyc_status === 'none') user.rider_kyc_status = 'pending';
  }
  await user.save();
  res.json({ success: true });
}));

router.get('/earnings', asyncHandler(async (req, res) => {
  const user = await requireVerifiedRider(req, res);
  if (!user) return;

  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const riderOid = new mongoose.Types.ObjectId(req.user.id);

  const [todayOrders, weekAgg, allTime] = await Promise.all([
    Order.find({
      rider_id: riderOid,
      status: 'delivered',
      placed_at: { $gte: startOfDay },
    }).select('total delivery_fee').lean(),
    Order.aggregate([
      {
        $match: {
          rider_id: riderOid,
          status: 'delivered',
          placed_at: { $gte: new Date(Date.now() - 7 * 86400000) },
        },
      },
      { $group: { _id: null, sum: { $sum: { $ifNull: ['$total', 0] } }, count: { $sum: 1 } } },
    ]),
    Order.countDocuments({ rider_id: riderOid, status: 'delivered' }),
  ]);

  const todayEarnings = todayOrders.reduce(
    (s, o) => s + Math.round((o.total || 0) * RIDER_EARNING_PERCENT),
    0,
  );

  res.json({
    earnings: {
      today: todayEarnings,
      todayDeliveries: todayOrders.length,
      weekTotal: Math.round((weekAgg[0]?.sum || 0) * RIDER_EARNING_PERCENT),
      weekDeliveries: weekAgg[0]?.count || 0,
      allTimeEarnings: user.rider_total_earnings || 0,
      allTimeDeliveries: user.rider_completed_deliveries || allTime,
      ratePercent: RIDER_EARNING_PERCENT * 100,
    },
  });
}));

router.get('/orders', asyncHandler(async (req, res) => {
  const user = await requireVerifiedRider(req, res);
  if (!user) return;

  const riderOid = new mongoose.Types.ObjectId(req.user.id);
  const orders = await Order.find({
    rider_id: riderOid,
    status: { $in: ['accepted', 'preparing', 'on_the_way'] },
  })
    .sort({ placed_at: -1 })
    .limit(50)
    .lean();

  res.json({ orders: await formatRiderOrders(orders) });
}));

router.get('/history', asyncHandler(async (req, res) => {
  const user = await requireVerifiedRider(req, res);
  if (!user) return;
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(50, Number(req.query.limit) || 20);
  const skip = (page - 1) * limit;
  const riderOid = new mongoose.Types.ObjectId(req.user.id);

  const [orders, total] = await Promise.all([
    Order.find({ rider_id: riderOid, status: 'delivered' })
      .sort({ placed_at: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Order.countDocuments({ rider_id: riderOid, status: 'delivered' }),
  ]);

  res.json({
    orders: await formatRiderOrders(orders),
    pagination: { page, limit, total },
  });
}));

router.patch('/orders/:orderId/location', asyncHandler(async (req, res) => {
  const user = await requireVerifiedRider(req, res);
  if (!user) return;
  const { lat, lng } = req.body || {};
  if (!Number.isFinite(Number(lat)) || !Number.isFinite(Number(lng))) {
    return res.status(400).json({ error: 'lat and lng required' });
  }
  const order = await Order.findOne({ id: req.params.orderId }).lean();
  if (!order || order.rider_id?.toString() !== req.user.id) {
    return res.status(404).json({ error: 'Order not found' });
  }
  if (order.status !== 'on_the_way') {
    return res.status(400).json({ error: 'Share location only while en route' });
  }
  const courier_lat = Number(lat);
  const courier_lng = Number(lng);
  await Order.updateOne(
    { id: order.id },
    { $set: { courier_lat, courier_lng, tracking_updated_at: new Date() } },
  );
  emitOrderTracking(order.id, { orderId: order.id, courierLat: courier_lat, courierLng: courier_lng });
  res.json({ success: true });
}));

router.post('/orders/:orderId/action', asyncHandler(async (req, res) => {
  const user = await requireVerifiedRider(req, res);
  if (!user) return;

  const { action } = req.body || {};
  const order = await Order.findOne({ id: req.params.orderId }).lean();
  if (!order) return res.status(404).json({ error: 'Order not found' });

  const ownerId = order.user_id?.toString?.() ?? String(order.user_id);
  const riderOid = req.user.id;

  if (action === 'accept') {
    if (order.rider_id && order.rider_id.toString() !== riderOid) {
      return res.status(400).json({ error: 'Already assigned to another rider' });
    }
    if (!['preparing', 'accepted', 'confirmed'].includes(order.status)) {
      return res.status(400).json({ error: 'Order not ready for pickup' });
    }
    await Order.updateOne(
      { id: order.id },
      { $set: { rider_id: new mongoose.Types.ObjectId(riderOid), delivery_phase: 'picked' } },
    );
    await OrderStatusHistory.create({ order_id: order.id, status: order.status, label: 'Rider accepted delivery' });
    return res.json({ success: true });
  }

  if (action === 'pickup') {
    if (order.rider_id?.toString() !== riderOid) {
      return res.status(403).json({ error: 'Not your order' });
    }
    await Order.updateOne(
      { id: order.id },
      { $set: { status: 'on_the_way', delivery_phase: 'picked' } },
    );
    await OrderStatusHistory.create({ order_id: order.id, status: 'on_the_way', label: 'Picked up' });
    emitOrderUpdate(order.id, { orderId: order.id, status: 'on_the_way', label: 'Picked up' }, { userId: ownerId });
    return res.json({ success: true, status: 'on_the_way' });
  }

  if (action === 'deliver') {
    if (order.rider_id?.toString() !== riderOid) {
      return res.status(403).json({ error: 'Not your order' });
    }
    if (order.status !== 'on_the_way') {
      return res.status(400).json({ error: 'Can only complete delivery while on the way' });
    }

    const trackingSet = {};
    if (Number.isFinite(order.delivery_lat) && Number.isFinite(order.delivery_lng)) {
      Object.assign(trackingSet, {
        courier_lat: order.delivery_lat,
        courier_lng: order.delivery_lng,
        courier_progress: 1,
        tracking_updated_at: new Date(),
      });
    }

    const earning = Math.round((order.total || 0) * RIDER_EARNING_PERCENT);
    const status = 'delivered';
    await Order.updateOne(
      { id: order.id },
      { $set: { status, delivery_phase: 'delivered', ...trackingSet } },
    );
    await OrderStatusHistory.create({ order_id: order.id, status, label: 'Delivered by rider' });
    await User.findByIdAndUpdate(riderOid, {
      $inc: { rider_total_earnings: earning, rider_completed_deliveries: 1 },
    });

    emitOrderUpdate(order.id, { orderId: order.id, status, label: 'Delivered' }, { userId: ownerId });
    await createNotification(ownerId, {
      type: 'order',
      title: 'Order delivered',
      body: `Your order ${order.id} has been delivered. Enjoy your meal!`,
      link: '/tracking',
    });

    const { cacheDelPattern } = await import('../lib/redis.js');
    await cacheDelPattern('restaurants:*');

    return res.json({ success: true, status, earning });
  }

  return res.status(400).json({ error: 'action must be accept, pickup, or deliver' });
}));

async function formatRiderOrders(orders) {
  const userIds = [...new Set(orders.map((o) => o.user_id?.toString()).filter(Boolean))];
  const customers = await User.find({ _id: { $in: userIds } }).select('name phone').lean();
  const custMap = Object.fromEntries(customers.map((c) => [c._id.toString(), c]));

  return Promise.all(
    orders.map(async (order) => {
      const items = await OrderItem.find({ order_id: order.id }).lean();
      const c = custMap[order.user_id?.toString()];
      return {
        id: order.id,
        status: order.status,
        deliveryPhase: order.delivery_phase,
        total: order.total,
        placedAt: order.placed_at,
        restaurantName: order.restaurant_name,
        deliveryAddress: order.delivery_address,
        deliveryInstructions: order.delivery_instructions,
        customerName: c?.name || 'Customer',
        customerPhone: c?.phone || '',
        deliveryLat: order.delivery_lat,
        deliveryLng: order.delivery_lng,
        courierLat: order.courier_lat,
        courierLng: order.courier_lng,
        items: items.map((i) => ({
          name: i.item_name,
          price: i.item_price,
          quantity: i.quantity,
        })),
      };
    }),
  );
}

export default router;
