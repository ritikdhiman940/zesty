import { Router } from 'express';
import mongoose from 'mongoose';
import {
  User,
  Restaurant,
  Order,
  OrderItem,
  MenuCategory,
  MenuItem,
} from '../db.js';
import { authenticate, requireAdmin } from '../middleware/auth.js';

const router = Router();

router.use(authenticate, requireAdmin);

// ─── Users ───────────────────────────────────────────────────────
router.get('/users', async (req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({ error: 'Database not connected' });
    }
    const role = req.query.role;
    const filter = role ? { role } : {};
    const users = await User.find(filter)
      .select('name email phone role is_blocked loyalty_points createdAt rider_kyc_status')
      .sort({ createdAt: -1 })
      .limit(200)
      .lean();
    res.json({
      users: users.map((u) => ({
        id: u._id.toString(),
        name: u.name,
        email: u.email,
        phone: u.phone,
        role: u.role,
        isBlocked: Boolean(u.is_blocked),
        loyaltyPoints: u.loyalty_points,
        riderKycStatus: u.rider_kyc_status,
        joinedAt: u.createdAt,
      })),
    });
  } catch (err) {
    console.error('Admin users error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.patch('/users/:userId/block', async (req, res) => {
  try {
    const { userId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(400).json({ error: 'Invalid user id' });
    }
    const { blocked } = req.body || {};
    const user = await User.findByIdAndUpdate(userId, { $set: { is_blocked: Boolean(blocked) } }, { new: true });
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.json({ id: user._id.toString(), isBlocked: user.is_blocked });
  } catch (err) {
    console.error('Admin block user error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ─── Restaurants list ────────────────────────────────────────────
router.get('/restaurants', async (req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({ error: 'Database not connected' });
    }
    const restaurants = await Restaurant.find().sort({ name: 1 }).lean();
    res.json({
      restaurants: restaurants.map((r) => ({
        id: r._id.toString(),
        name: r.name,
        cuisine: r.cuisine,
        rating: r.rating,
        isOpen: r.is_open,
        kycStatus: r.kyc_status,
        commissionPercent: r.commission_percent,
        address: r.address,
      })),
    });
  } catch (err) {
    console.error('Admin restaurants list error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/settings', async (req, res) => {
  try {
    const { PlatformSettings } = await import('../db.js');
    const doc = await PlatformSettings.findOne({ key: 'platform' }).lean();
    res.json({
      settings: doc?.value || {
        defaultCommissionPercent: 15,
        riderEarningPercent: 12,
      },
    });
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.put('/settings', async (req, res) => {
  try {
    const { PlatformSettings } = await import('../db.js');
    const value = req.body || {};
    await PlatformSettings.findOneAndUpdate(
      { key: 'platform' },
      { $set: { key: 'platform', value } },
      { upsert: true },
    );
    res.json({ success: true, settings: value });
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ─── Riders (KYC / onboarding) ───────────────────────────────────
router.get('/riders', async (req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({ error: 'Database not connected' });
    }
    const riders = await User.find({ role: 'rider' })
      .select('name email phone rider_vehicle rider_license_id rider_kyc_status createdAt')
      .sort({ createdAt: -1 })
      .lean();
    res.json({
      riders: riders.map((u) => ({
        id: u._id.toString(),
        name: u.name,
        email: u.email,
        phone: u.phone,
        vehicle: u.rider_vehicle,
        licenseId: u.rider_license_id,
        kycStatus: u.rider_kyc_status || 'none',
        joinedAt: u.createdAt,
      })),
    });
  } catch (err) {
    console.error('Admin riders list error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.patch('/users/:userId/rider-kyc', async (req, res) => {
  try {
    const { userId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(400).json({ error: 'Invalid user id' });
    }
    const { status } = req.body || {};
    const allowed = ['pending', 'verified', 'rejected', 'none'];
    if (!allowed.includes(status)) {
      return res.status(400).json({ error: `status must be one of: ${allowed.join(', ')}` });
    }
    const user = await User.findById(userId);
    if (!user || user.role !== 'rider') {
      return res.status(404).json({ error: 'Rider user not found' });
    }
    user.rider_kyc_status = status;
    await user.save();
    const { password_hash: _p, ...safe } = user.toObject();
    res.json({
      user: {
        id: safe._id.toString(),
        riderKycStatus: user.rider_kyc_status,
      },
    });
  } catch (err) {
    console.error('Admin rider KYC error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ─── Dashboard stats ─────────────────────────────────────────────
router.get('/stats', async (req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({ error: 'Database not connected' });
    }

    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);

    const [
      totalOrders,
      totalUsers,
      totalRestaurants,
      todayOrders,
      revenueAgg,
      todayRevenueAgg,
    ] = await Promise.all([
      Order.countDocuments(),
      User.countDocuments(),
      Restaurant.countDocuments(),
      Order.countDocuments({ placed_at: { $gte: startOfDay } }),
      Order.aggregate([{ $group: { _id: null, sum: { $sum: { $ifNull: ['$total', 0] } } } }]),
      Order.aggregate([
        { $match: { placed_at: { $gte: startOfDay } } },
        { $group: { _id: null, sum: { $sum: { $ifNull: ['$total', 0] } } } },
      ]),
    ]);

    const totalRevenue = revenueAgg[0]?.sum ?? 0;
    const todayRevenue = todayRevenueAgg[0]?.sum ?? 0;

    res.json({
      stats: {
        totalRevenue,
        totalOrders,
        activeUsers: totalUsers,
        totalRestaurants,
        todayOrders,
        todayRevenue,
      },
    });
  } catch (err) {
    console.error('Admin stats error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ─── All orders (admin) ──────────────────────────────────────────
router.get('/orders', async (req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({ error: 'Database not connected' });
    }

    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
    const skip = (page - 1) * limit;

    const [orders, total] = await Promise.all([
      Order.find().sort({ placed_at: -1 }).skip(skip).limit(limit).lean(),
      Order.countDocuments(),
    ]);

    const userIds = [...new Set(orders.map(o => o.user_id?.toString()).filter(Boolean))];
    const users = await User.find({ _id: { $in: userIds } }).lean();
    const userMap = Object.fromEntries(users.map(u => [u._id.toString(), u]));

    const result = orders.map(order => ({
      id: order.id,
      customer: userMap[order.user_id?.toString()]?.name || 'Unknown',
      email: userMap[order.user_id?.toString()]?.email,
      restaurant: order.restaurant_name,
      total: order.total,
      status: order.status,
      paymentMethod: order.payment_method,
      time: order.placed_at,
    }));

    res.json({
      orders: result,
      pagination: { page, limit, total },
    });
  } catch (err) {
    console.error('Admin orders error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ─── Popular items ───────────────────────────────────────────────
router.get('/popular-items', async (req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({ error: 'Database not connected' });
    }

    const popular = await OrderItem.aggregate([
      {
        $group: {
          _id: '$item_name',
          orders: { $sum: '$quantity' },
          revenue: { $sum: { $multiply: [{ $ifNull: ['$item_price', 0] }, { $ifNull: ['$quantity', 0] }] } },
        },
      },
      { $sort: { orders: -1 } },
      { $limit: 10 },
      {
        $project: {
          _id: 0,
          name: '$_id',
          orders: 1,
          revenue: 1,
          restaurant: { $literal: '' },
        },
      },
    ]);

    res.json({ popularItems: popular });
  } catch (err) {
    console.error('Popular items error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ─── Create restaurant (admin) — optional vs inserting in Compass ─
router.post('/restaurants', async (req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({ error: 'Database not connected' });
    }

    const b = req.body || {};
    const name = b.name?.trim();
    const cuisine = b.cuisine?.trim();
    if (!name || !cuisine) {
      return res.status(400).json({ error: 'name and cuisine are required' });
    }

    const restaurant = await Restaurant.create({
      name,
      cuisine,
      rating: Number(b.rating) || 0,
      delivery_time: b.delivery_time || b.deliveryTime || '',
      delivery_fee: Number(b.delivery_fee ?? b.deliveryFee ?? 0),
      min_order: Number(b.min_order ?? b.minOrder ?? 0),
      description: b.description || '',
      address: b.address || '',
      image: b.image || '',
      banner: b.banner || b.image || '',
      tags: Array.isArray(b.tags) ? b.tags : [],
      is_open: b.is_open !== undefined ? Boolean(b.is_open) : (b.isOpen !== undefined ? Boolean(b.isOpen) : true),
      geo_lat: b.geo_lat != null ? Number(b.geo_lat) : (b.geoLat != null ? Number(b.geoLat) : null),
      geo_lng: b.geo_lng != null ? Number(b.geo_lng) : (b.geoLng != null ? Number(b.geoLng) : null),
    });

    const r = restaurant.toObject();
    const { cacheDelPattern } = await import('../lib/redis.js');
    await cacheDelPattern('restaurants:*');

    res.status(201).json({
      restaurant: {
        ...r,
        id: r._id.toString(),
        isOpen: r.is_open,
        deliveryTime: r.delivery_time,
        deliveryFee: r.delivery_fee,
        minOrder: r.min_order,
      },
    });
  } catch (err) {
    console.error('Admin create restaurant error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ─── Add menu item (creates category if missing) ─────────────────
router.post('/restaurants/:restaurantId/menu-items', async (req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({ error: 'Database not connected' });
    }

    const { restaurantId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(restaurantId)) {
      return res.status(400).json({ error: 'Invalid restaurant id' });
    }

    const b = req.body || {};
    const categoryName = (b.categoryName || b.category || '').trim();
    const name = (b.name || '').trim();
    const price = Number(b.price);
    if (!categoryName || !name || !Number.isFinite(price)) {
      return res.status(400).json({ error: 'categoryName, name, and price are required' });
    }

    const restaurant = await Restaurant.findById(restaurantId).lean();
    if (!restaurant) {
      return res.status(404).json({ error: 'Restaurant not found' });
    }

    let category = await MenuCategory.findOne({ restaurant_id: restaurantId, name: categoryName });
    if (!category) {
      const last = await MenuCategory.findOne({ restaurant_id: restaurantId }).sort({ sort_order: -1 }).select('sort_order').lean();
      const sort_order = (last?.sort_order ?? -1) + 1;
      category = await MenuCategory.create({
        restaurant_id: restaurantId,
        name: categoryName,
        sort_order,
      });
    }

    const item = await MenuItem.create({
      category_id: category._id,
      restaurant_id: restaurantId,
      name,
      price,
      description: b.description || '',
      image: b.image || '',
      rating: Number(b.rating) || 0,
      is_veg: b.isVeg !== undefined ? Boolean(b.isVeg) : (b.is_veg !== undefined ? Boolean(b.is_veg) : true),
      is_bestseller: Boolean(b.isBestseller ?? b.is_bestseller),
      is_available: b.isAvailable !== undefined ? Boolean(b.isAvailable) : (b.is_available !== undefined ? Boolean(b.is_available) : true),
    });

    const { cacheDelPattern } = await import('../lib/redis.js');
    await cacheDelPattern('restaurants:*');

    const io = item.toObject();
    res.status(201).json({
      item: {
        id: io._id.toString(),
        name: io.name,
        price: io.price,
        categoryId: category._id.toString(),
        categoryName: category.name,
      },
    });
  } catch (err) {
    console.error('Admin add menu item error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ─── Update restaurant (admin) ───────────────────────────────────
router.patch('/restaurants/:id', async (req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({ error: 'Database not connected' });
    }

    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ error: 'Invalid restaurant id' });
    }

    const body = req.body || {};
    const updates = {};

    const mapField = (key, outKey, transform) => {
      if (body[key] === undefined) return;
      updates[outKey] = transform ? transform(body[key]) : body[key];
    };

    mapField('name', 'name');
    mapField('cuisine', 'cuisine');
    mapField('description', 'description');
    mapField('address', 'address');
    mapField('image', 'image');
    mapField('banner', 'banner');
    mapField('delivery_time', 'delivery_time');
    mapField('deliveryTime', 'delivery_time');
    mapField('delivery_fee', 'delivery_fee', v => Number(v));
    mapField('deliveryFee', 'delivery_fee', v => Number(v));
    mapField('min_order', 'min_order', v => Number(v));
    mapField('minOrder', 'min_order', v => Number(v));
    mapField('rating', 'rating', v => Number(v));
    mapField('geo_lat', 'geo_lat', v => (v != null ? Number(v) : null));
    mapField('geo_lng', 'geo_lng', v => (v != null ? Number(v) : null));

    if (body.is_open !== undefined) updates.is_open = Boolean(body.is_open);
    if (body.isOpen !== undefined) updates.is_open = Boolean(body.isOpen);

    if (Array.isArray(body.tags)) updates.tags = body.tags;

    const kycAllowed = ['none', 'pending', 'verified', 'rejected'];
    if (body.kyc_status !== undefined && kycAllowed.includes(body.kyc_status)) {
      updates.kyc_status = body.kyc_status;
    }
    if (body.kycStatus !== undefined && kycAllowed.includes(body.kycStatus)) {
      updates.kyc_status = body.kycStatus;
    }
    if (body.kyc_notes !== undefined) updates.kyc_notes = String(body.kyc_notes || '').slice(0, 1000);
    if (body.kycNotes !== undefined) updates.kyc_notes = String(body.kycNotes || '').slice(0, 1000);
    if (body.outlet_label !== undefined) updates.outlet_label = String(body.outlet_label || '').slice(0, 120);
    if (body.outletLabel !== undefined) updates.outlet_label = String(body.outletLabel || '').slice(0, 120);
    if (body.outlet_group_id !== undefined) updates.outlet_group_id = String(body.outlet_group_id || '').slice(0, 80);
    if (body.outletGroupId !== undefined) updates.outlet_group_id = String(body.outletGroupId || '').slice(0, 80);

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ error: 'No valid fields to update' });
    }

    const restaurant = await Restaurant.findByIdAndUpdate(id, { $set: updates }, { new: true });
    if (!restaurant) {
      return res.status(404).json({ error: 'Restaurant not found' });
    }

    const r = restaurant.toObject();
    const { cacheDelPattern } = await import('../lib/redis.js');
    await cacheDelPattern('restaurants:*');

    res.json({
      restaurant: {
        ...r,
        id: r._id.toString(),
        isOpen: r.is_open,
        deliveryTime: r.delivery_time,
        deliveryFee: r.delivery_fee,
        minOrder: r.min_order,
      },
    });
  } catch (err) {
    console.error('Admin update restaurant error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/** Dev / ops: grant a user access to the restaurant order panel (they must log in again for a new JWT) */
router.put('/assign-restaurant-manager', async (req, res) => {
  try {
    const { email, restaurantId, restaurantIds } = req.body || {};
    const idList = [];
    if (restaurantId && mongoose.Types.ObjectId.isValid(String(restaurantId))) {
      idList.push(String(restaurantId));
    }
    if (Array.isArray(restaurantIds)) {
      for (const x of restaurantIds) {
        const s = String(x);
        if (mongoose.Types.ObjectId.isValid(s) && !idList.includes(s)) idList.push(s);
      }
    }
    if (!email?.trim() || idList.length === 0) {
      return res.status(400).json({ error: 'email and restaurantId or restaurantIds[] required' });
    }

    for (const id of idList) {
      const r = await Restaurant.findById(id);
      if (!r) return res.status(404).json({ error: `Restaurant not found: ${id}` });
    }

    const user = await User.findOne({
      email: new RegExp(`^${email.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'),
    });
    if (!user) return res.status(404).json({ error: 'User not found — user must register first' });
    user.role = 'restaurant_admin';
    user.managed_restaurant_id = new mongoose.Types.ObjectId(idList[0]);
    user.managed_restaurant_ids = idList.map((id) => new mongoose.Types.ObjectId(id));
    await user.save();
    const { password_hash: _p, ...safe } = user.toObject();
    res.json({
      message: 'User upgraded to restaurant manager. They should log out and log in again (or use a fresh session).',
      user: {
        ...safe,
        managed_restaurant_id: user.managed_restaurant_id?.toString(),
        managed_restaurant_ids: (user.managed_restaurant_ids || []).map((x) => x.toString()),
      },
    });
  } catch (err) {
    console.error('Assign restaurant manager error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
