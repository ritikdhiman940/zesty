import { Router } from 'express';
import mongoose from 'mongoose';
import {
  Order,
  OrderItem,
  OrderStatusHistory,
  User,
  Restaurant,
  MenuCategory,
  MenuItem,
  Review,
} from '../db.js';
import {
  authenticate,
  requireRestaurantAdmin,
  resolveOutletRestaurantId,
  getManagedRestaurantIdStrings,
} from '../middleware/auth.js';
import { emitOrderUpdate, emitOrderTracking, emitRidersOrderAccepted, emitRiderAssigned } from '../socket.js';

const router = Router();

router.use(authenticate, requireRestaurantAdmin);

function managedRestaurantObjectId(req) {
  return resolveOutletRestaurantId(req);
}

function orderMatchesRestaurant(order, restId, restName) {
  if (!order) return false;
  if (order.restaurant_id && order.restaurant_id.toString() === restId.toString()) return true;
  if (!order.restaurant_id && restName && order.restaurant_name === restName) return true;
  return false;
}

/** Drop abandoned Stripe checkouts so they do not clutter the partner queue. */
async function cancelStalePendingPayments(rid, restName, maxAgeMinutes = 45) {
  const cutoff = new Date(Date.now() - maxAgeMinutes * 60 * 1000);
  const match = {
    status: 'pending_payment',
    placed_at: { $lt: cutoff },
    $or: [{ restaurant_id: rid }, { restaurant_id: null, restaurant_name: restName }],
  };
  const stale = await Order.find(match).select('id').lean();
  if (!stale.length) return 0;
  const ids = stale.map((o) => o.id);
  await Order.updateMany({ id: { $in: ids } }, { $set: { status: 'cancelled', payment_status: 'cancelled' } });
  await OrderStatusHistory.insertMany(
    ids.map((orderId) => ({
      order_id: orderId,
      status: 'cancelled',
      label: 'Payment not completed — order auto-cancelled',
    })),
  );
  return ids.length;
}

router.get('/outlets', async (req, res) => {
  try {
    const ids = getManagedRestaurantIdStrings(req);
    if (!ids.length) return res.json({ outlets: [] });
    const oids = ids.map((id) => new mongoose.Types.ObjectId(id));
    const docs = await Restaurant.find({ _id: { $in: oids } })
      .select('name cuisine outlet_label outlet_group_id kyc_status address')
      .lean();
    const rank = new Map(ids.map((id, i) => [id, i]));
    docs.sort((a, b) => (rank.get(a._id.toString()) ?? 0) - (rank.get(b._id.toString()) ?? 0));
    res.json({
      outlets: docs.map((r) => ({
        id: r._id.toString(),
        name: r.name,
        cuisine: r.cuisine,
        outletLabel: r.outlet_label || '',
        outletGroupId: r.outlet_group_id || '',
        kycStatus: r.kyc_status || 'none',
        address: r.address || '',
      })),
    });
  } catch (err) {
    console.error('Restaurant outlets error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/** Allowed transitions from the restaurant panel */
const ACTIONS = {
  accept: { next: 'accepted', from: ['confirmed'] },
  reject: { next: 'cancelled', from: ['confirmed', 'accepted', 'preparing', 'pending_payment'] },
  prepare: { next: 'preparing', from: ['accepted'] },
  out_for_delivery: { next: 'on_the_way', from: ['preparing'] },
  complete: { next: 'delivered', from: ['on_the_way'] },
};

/** One request for panel boot (avoids rate-limit bursts from 5 parallel calls). */
router.get('/dashboard', async (req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({ error: 'Database not connected' });
    }
    const rid = managedRestaurantObjectId(req);
    if (!rid) {
      return res.status(403).json({ error: 'No restaurant is assigned to this account' });
    }
    const rest = await Restaurant.findById(rid).lean();
    if (!rest) return res.status(404).json({ error: 'Restaurant not found' });

    await cancelStalePendingPayments(rid, rest.name);

    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    const matchRest = {
      $or: [{ restaurant_id: rid }, { restaurant_id: null, restaurant_name: rest.name }],
    };

    const [orders, todayDelivered, todayAll, activeCount, reviewAgg, categories, riders] = await Promise.all([
      Order.find(matchRest).sort({ placed_at: -1 }).limit(150).lean(),
      Order.find({ ...matchRest, status: 'delivered', placed_at: { $gte: startOfDay } }).lean(),
      Order.find({ ...matchRest, placed_at: { $gte: startOfDay } }).lean(),
      Order.countDocuments({
        ...matchRest,
        status: { $nin: ['delivered', 'cancelled', 'pending_payment'] },
      }),
      Review.aggregate([
        { $match: { restaurant_id: rid } },
        { $group: { _id: null, avgRating: { $avg: '$rating' }, reviewCount: { $sum: 1 } } },
      ]),
      MenuCategory.find({ restaurant_id: rid }).sort('sort_order').lean(),
      User.find({ role: 'rider', rider_kyc_status: 'verified' }).select('name phone rider_vehicle').sort({ name: 1 }).lean(),
    ]);

    const userIds = [...new Set(orders.map((o) => o.user_id?.toString()).filter(Boolean))];
    const riderIds = [...new Set(orders.map((o) => o.rider_id?.toString()).filter(Boolean))];
    const [users, orderRiders] = await Promise.all([
      User.find({ _id: { $in: userIds } }).select('name email phone').lean(),
      riderIds.length
        ? User.find({ _id: { $in: riderIds } }).select('name phone').lean()
        : Promise.resolve([]),
    ]);
    const userMap = Object.fromEntries(users.map((u) => [u._id.toString(), u]));
    const riderMap = Object.fromEntries(orderRiders.map((u) => [u._id.toString(), u]));

    const orderItems = await OrderItem.find({
      order_id: { $in: orders.map((o) => o.id) },
    }).lean();
    const itemsByOrder = {};
    for (const it of orderItems) {
      if (!itemsByOrder[it.order_id]) itemsByOrder[it.order_id] = [];
      itemsByOrder[it.order_id].push(it);
    }

    const ordersOut = orders.map((order) => {
      const items = itemsByOrder[order.id] || [];
      const u = userMap[order.user_id?.toString()];
      const ridKey = order.rider_id?.toString();
      const rider = ridKey ? riderMap[ridKey] : null;
      return {
        id: order.id,
        status: order.status,
        payment_status: order.payment_status,
        payment_method: order.payment_method,
        total: order.total,
        placedAt: order.placed_at,
        restaurantName: order.restaurant_name,
        deliveryAddress: order.delivery_address,
        deliveryInstructions: order.delivery_instructions,
        customerName: u?.name || 'Customer',
        customerEmail: u?.email,
        customerPhone: u?.phone,
        riderId: ridKey || null,
        riderName: rider?.name || null,
        riderPhone: rider?.phone || null,
        itemCount: items.reduce((s, i) => s + (i.quantity || 0), 0),
        items: items.map((i) => ({
          name: i.item_name,
          price: i.item_price,
          quantity: i.quantity,
        })),
      };
    });

    const menu = [];
    for (const category of categories) {
      const items = await MenuItem.find({ category_id: category._id }).sort({ name: 1 }).lean();
      menu.push({
        id: category._id.toString(),
        category: category.name,
        items: items.map((o) => ({
          id: o._id.toString(),
          name: o.name,
          price: o.price,
          description: o.description,
          image: o.image,
          isVeg: Boolean(o.is_veg),
          isAvailable: o.is_available !== false,
          isBestseller: Boolean(o.is_bestseller),
        })),
      });
    }

    const grossInr = todayDelivered.reduce((s, o) => s + (Number(o.total) || 0), 0);
    const rev = reviewAgg[0];

    res.json({
      restaurant: {
        id: rest._id.toString(),
        name: rest.name,
        cuisine: rest.cuisine,
        isOpen: rest.is_open,
        address: rest.address || '',
        description: rest.description || '',
        deliveryTime: rest.delivery_time || '',
        deliveryFee: rest.delivery_fee ?? 0,
        minOrder: rest.min_order ?? 0,
        rating: rest.rating ?? 0,
        outletLabel: rest.outlet_label || '',
        outletGroupId: rest.outlet_group_id || '',
        kycStatus: rest.kyc_status || 'none',
        kycGst: rest.kyc_gst || '',
        kycBusinessName: rest.kyc_business_name || '',
      },
      orders: ordersOut,
      insights: {
        today: {
          completedOrders: todayDelivered.length,
          grossInr: Math.round(grossInr),
          ordersStartedToday: todayAll.length,
        },
        activeOrders: activeCount,
        reviews: {
          avgRating: rev ? Math.round(rev.avgRating * 10) / 10 : 0,
          count: rev ? rev.reviewCount : 0,
        },
      },
      menu,
      riders: riders.map((u) => ({
        id: u._id.toString(),
        name: u.name,
        phone: u.phone || '',
        vehicle: u.rider_vehicle || '',
      })),
    });
  } catch (err) {
    console.error('Restaurant dashboard error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/me', async (req, res) => {
  try {
    const rid = managedRestaurantObjectId(req);
    if (!rid) return res.status(400).json({ error: 'Invalid restaurant' });
    const r = await Restaurant.findById(rid).lean();
    if (!r) return res.status(404).json({ error: 'Restaurant not found' });
    res.json({
      restaurant: {
        id: r._id.toString(),
        name: r.name,
        cuisine: r.cuisine,
        isOpen: r.is_open,
        address: r.address || '',
        description: r.description || '',
        deliveryTime: r.delivery_time || '',
        deliveryFee: r.delivery_fee ?? 0,
        minOrder: r.min_order ?? 0,
        rating: r.rating ?? 0,
        outletLabel: r.outlet_label || '',
        outletGroupId: r.outlet_group_id || '',
        kycStatus: r.kyc_status || 'none',
        kycGst: r.kyc_gst || '',
        kycBusinessName: r.kyc_business_name || '',
      },
    });
  } catch (err) {
    console.error('Restaurant me error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/orders', async (req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({ error: 'Database not connected' });
    }
    const rid = managedRestaurantObjectId(req);
    if (!rid) return res.status(400).json({ error: 'Invalid restaurant' });
    const rest = await Restaurant.findById(rid).lean();
    if (!rest) return res.status(404).json({ error: 'Restaurant not found' });

    await cancelStalePendingPayments(rid, rest.name);

    const orders = await Order.find({
      $or: [{ restaurant_id: rid }, { restaurant_id: null, restaurant_name: rest.name }],
    })
      .sort({ placed_at: -1 })
      .limit(150)
      .lean();

    const userIds = [...new Set(orders.map((o) => o.user_id?.toString()).filter(Boolean))];
    const riderIds = [...new Set(orders.map((o) => o.rider_id?.toString()).filter(Boolean))];
    const users = await User.find({ _id: { $in: userIds } })
      .select('name email phone')
      .lean();
    const userMap = Object.fromEntries(users.map((u) => [u._id.toString(), u]));
    const riders = riderIds.length
      ? await User.find({ _id: { $in: riderIds } }).select('name phone').lean()
      : [];
    const riderMap = Object.fromEntries(riders.map((u) => [u._id.toString(), u]));

    const out = await Promise.all(
      orders.map(async (order) => {
        const items = await OrderItem.find({ order_id: order.id }).lean();
        const u = userMap[order.user_id?.toString()];
        const ridKey = order.rider_id?.toString();
        const rider = ridKey ? riderMap[ridKey] : null;
        return {
          id: order.id,
          status: order.status,
          payment_status: order.payment_status,
          payment_method: order.payment_method,
          total: order.total,
          placedAt: order.placed_at,
          restaurantName: order.restaurant_name,
          deliveryAddress: order.delivery_address,
          deliveryInstructions: order.delivery_instructions,
          customerName: u?.name || 'Customer',
          customerEmail: u?.email,
          customerPhone: u?.phone,
          riderId: ridKey || null,
          riderName: rider?.name || null,
          riderPhone: rider?.phone || null,
          itemCount: items.reduce((s, i) => s + (i.quantity || 0), 0),
          items: items.map((i) => ({
            name: i.item_name,
            price: i.item_price,
            quantity: i.quantity,
          })),
        };
      })
    );

    res.json({ orders: out });
  } catch (err) {
    console.error('Restaurant orders list error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/** Operational settings managers control day-to-day (Zomato partner–style). Platform admin still owns name/cuisine/location. */
router.patch('/profile', async (req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({ error: 'Database not connected' });
    }
    const rid = managedRestaurantObjectId(req);
    if (!rid) return res.status(400).json({ error: 'Invalid restaurant' });

    const b = req.body || {};
    const updates = {};
    if (b.isOpen !== undefined) updates.is_open = Boolean(b.isOpen);
    if (b.deliveryFee !== undefined) updates.delivery_fee = Math.max(0, Number(b.deliveryFee) || 0);
    if (b.minOrder !== undefined) updates.min_order = Math.max(0, Number(b.minOrder) || 0);
    if (b.deliveryTime !== undefined) {
      updates.delivery_time = String(b.deliveryTime || '').trim() || undefined;
    }
    if (b.description !== undefined) updates.description = String(b.description || '');

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ error: 'No valid fields to update (isOpen, deliveryFee, minOrder, deliveryTime, description)' });
    }

    const restaurant = await Restaurant.findByIdAndUpdate(rid, { $set: updates }, { new: true }).lean();
    if (!restaurant) return res.status(404).json({ error: 'Restaurant not found' });

    const { cacheDelPattern } = await import('../lib/redis.js');
    await cacheDelPattern('restaurants:*');

    const r = restaurant;
    res.json({
      restaurant: {
        id: r._id.toString(),
        name: r.name,
        cuisine: r.cuisine,
        isOpen: r.is_open,
        address: r.address || '',
        description: r.description || '',
        deliveryTime: r.delivery_time || '',
        deliveryFee: r.delivery_fee ?? 0,
        minOrder: r.min_order ?? 0,
        rating: r.rating ?? 0,
        outletLabel: r.outlet_label || '',
        outletGroupId: r.outlet_group_id || '',
        kycStatus: r.kyc_status || 'none',
        kycGst: r.kyc_gst || '',
        kycBusinessName: r.kyc_business_name || '',
      },
    });
  } catch (err) {
    console.error('Restaurant profile patch error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/** Partner submits GST / trade name — platform admin verifies (KYC). */
router.post('/kyc', async (req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({ error: 'Database not connected' });
    }
    const rid = managedRestaurantObjectId(req);
    if (!rid) return res.status(400).json({ error: 'Invalid restaurant' });
    const b = req.body || {};
    const gst = String(b.kycGst || b.kyc_gst || '').trim().slice(0, 32);
    const businessName = String(b.kycBusinessName || b.kyc_business_name || '').trim().slice(0, 200);
    if (!gst || !businessName) {
      return res.status(400).json({ error: 'kycGst and kycBusinessName are required' });
    }
    const restaurant = await Restaurant.findByIdAndUpdate(
      rid,
      {
        $set: {
          kyc_gst: gst,
          kyc_business_name: businessName,
          kyc_status: 'pending',
          kyc_submitted_at: new Date(),
        },
      },
      { new: true },
    ).lean();
    if (!restaurant) return res.status(404).json({ error: 'Restaurant not found' });
    const { cacheDelPattern } = await import('../lib/redis.js');
    await cacheDelPattern('restaurants:*');
    const r = restaurant;
    res.json({
      restaurant: {
        id: r._id.toString(),
        kycStatus: r.kyc_status,
        kycGst: r.kyc_gst,
        kycBusinessName: r.kyc_business_name,
      },
      message: 'KYC submitted. Platform admin will review.',
    });
  } catch (err) {
    console.error('Restaurant KYC submit error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/verified-riders', async (req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({ error: 'Database not connected' });
    }
    const riders = await User.find({ role: 'rider', rider_kyc_status: 'verified' })
      .select('name phone rider_vehicle')
      .sort({ name: 1 })
      .lean();
    res.json({
      riders: riders.map((u) => ({
        id: u._id.toString(),
        name: u.name,
        phone: u.phone || '',
        vehicle: u.rider_vehicle || '',
      })),
    });
  } catch (err) {
    console.error('Verified riders list error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/orders/:orderId/assign-rider', async (req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({ error: 'Database not connected' });
    }
    const rid = managedRestaurantObjectId(req);
    if (!rid) return res.status(400).json({ error: 'Invalid restaurant' });
    const rest = await Restaurant.findById(rid).lean();
    if (!rest) return res.status(404).json({ error: 'Restaurant not found' });

    const { riderId } = req.body || {};
    if (!riderId || !mongoose.Types.ObjectId.isValid(String(riderId))) {
      return res.status(400).json({ error: 'Valid riderId required' });
    }
    const rider = await User.findById(riderId).lean();
    if (!rider || rider.role !== 'rider' || rider.rider_kyc_status !== 'verified') {
      return res.status(400).json({ error: 'Rider not found or KYC not verified' });
    }

    const order = await Order.findOne({ id: req.params.orderId }).lean();
    if (!order) return res.status(404).json({ error: 'Order not found' });
    if (!orderMatchesRestaurant(order, rid, rest.name)) {
      return res.status(403).json({ error: 'This order is not for your restaurant' });
    }
    if (order.status !== 'on_the_way' && order.status !== 'preparing') {
      return res.status(400).json({ error: 'Assign rider when order is preparing or out for delivery' });
    }

    await Order.updateOne({ id: order.id }, { $set: { rider_id: new mongoose.Types.ObjectId(riderId) } });
    await OrderStatusHistory.create({
      order_id: order.id,
      status: order.status,
      label: `Rider assigned: ${rider.name}`,
    });

    emitRiderAssigned(String(riderId), {
      orderId: order.id,
      restaurantName: rest.name,
      label: `You were assigned delivery ${order.id} at ${rest.name}`,
    });

    const { cacheDelPattern } = await import('../lib/redis.js');
    await cacheDelPattern('restaurants:*');

    res.json({ success: true, orderId: order.id, riderId: String(riderId) });
  } catch (err) {
    console.error('Assign rider error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/insights', async (req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({ error: 'Database not connected' });
    }
    const rid = managedRestaurantObjectId(req);
    if (!rid) return res.status(400).json({ error: 'Invalid restaurant' });
    const rest = await Restaurant.findById(rid).lean();
    if (!rest) return res.status(404).json({ error: 'Restaurant not found' });

    const matchRest = {
      $or: [{ restaurant_id: rid }, { restaurant_id: null, restaurant_name: rest.name }],
    };

    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);

    const [todayDelivered, todayAll, activeCount, reviewAgg] = await Promise.all([
      Order.find({ ...matchRest, status: 'delivered', placed_at: { $gte: startOfDay } }).lean(),
      Order.find({ ...matchRest, placed_at: { $gte: startOfDay } }).lean(),
      Order.countDocuments({
        ...matchRest,
        status: { $nin: ['delivered', 'cancelled', 'pending_payment'] },
      }),
      Review.aggregate([
        { $match: { restaurant_id: rid } },
        { $group: { _id: null, avgRating: { $avg: '$rating' }, reviewCount: { $sum: 1 } } },
      ]),
    ]);

    const grossInr = todayDelivered.reduce((s, o) => s + (Number(o.total) || 0), 0);
    const rev = reviewAgg[0];

    res.json({
      today: {
        completedOrders: todayDelivered.length,
        grossInr: Math.round(grossInr),
        ordersStartedToday: todayAll.length,
      },
      activeOrders: activeCount,
      reviews: {
        avgRating: rev ? Math.round(rev.avgRating * 10) / 10 : 0,
        count: rev ? rev.reviewCount : 0,
      },
    });
  } catch (err) {
    console.error('Restaurant insights error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/** Full menu including unavailable items (manager view). */
router.get('/menu', async (req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({ error: 'Database not connected' });
    }
    const rid = managedRestaurantObjectId(req);
    if (!rid) return res.status(400).json({ error: 'Invalid restaurant' });

    const categories = await MenuCategory.find({ restaurant_id: rid }).sort('sort_order').lean();
    const menu = [];

    for (const category of categories) {
      const items = await MenuItem.find({ category_id: category._id }).sort({ name: 1 }).lean();
      menu.push({
        id: category._id.toString(),
        category: category.name,
        items: items.map((o) => ({
          id: o._id.toString(),
          name: o.name,
          price: o.price,
          description: o.description || '',
          image: o.image || '',
          isVeg: Boolean(o.is_veg),
          isBestseller: Boolean(o.is_bestseller),
          isAvailable: o.is_available !== false,
        })),
      });
    }

    res.json({ menu });
  } catch (err) {
    console.error('Restaurant menu list error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/menu-items', async (req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({ error: 'Database not connected' });
    }
    const rid = managedRestaurantObjectId(req);
    if (!rid) return res.status(400).json({ error: 'Invalid restaurant' });

    const b = req.body || {};
    const categoryName = (b.categoryName || b.category || '').trim();
    const name = (b.name || '').trim();
    const price = Number(b.price);
    if (!categoryName || !name || !Number.isFinite(price)) {
      return res.status(400).json({ error: 'categoryName, name, and price are required' });
    }

    let category = await MenuCategory.findOne({ restaurant_id: rid, name: categoryName });
    if (!category) {
      const last = await MenuCategory.findOne({ restaurant_id: rid }).sort({ sort_order: -1 }).select('sort_order').lean();
      const sort_order = (last?.sort_order ?? -1) + 1;
      category = await MenuCategory.create({
        restaurant_id: rid,
        name: categoryName,
        sort_order,
      });
    }

    const item = await MenuItem.create({
      category_id: category._id,
      restaurant_id: rid,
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
    console.error('Restaurant add menu item error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.patch('/menu-items/:itemId', async (req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({ error: 'Database not connected' });
    }
    const rid = managedRestaurantObjectId(req);
    if (!rid) return res.status(400).json({ error: 'Invalid restaurant' });

    const { itemId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(itemId)) {
      return res.status(400).json({ error: 'Invalid item id' });
    }

    const existing = await MenuItem.findById(itemId).lean();
    if (!existing || existing.restaurant_id.toString() !== rid.toString()) {
      return res.status(404).json({ error: 'Menu item not found' });
    }

    const b = req.body || {};
    const updates = {};
    if (b.name !== undefined) updates.name = String(b.name || '').trim();
    if (b.price !== undefined) updates.price = Math.max(0, Number(b.price) || 0);
    if (b.description !== undefined) updates.description = String(b.description || '');
    if (b.image !== undefined) updates.image = String(b.image || '');
    if (b.isVeg !== undefined) updates.is_veg = Boolean(b.isVeg);
    if (b.is_veg !== undefined) updates.is_veg = Boolean(b.is_veg);
    if (b.isBestseller !== undefined) updates.is_bestseller = Boolean(b.isBestseller);
    if (b.is_bestseller !== undefined) updates.is_bestseller = Boolean(b.is_bestseller);
    if (b.isAvailable !== undefined) updates.is_available = Boolean(b.isAvailable);
    if (b.is_available !== undefined) updates.is_available = Boolean(b.is_available);

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ error: 'No valid fields to update' });
    }

    if (updates.name === '') delete updates.name;

    const item = await MenuItem.findByIdAndUpdate(itemId, { $set: updates }, { new: true }).lean();
    const { cacheDelPattern } = await import('../lib/redis.js');
    await cacheDelPattern('restaurants:*');

    res.json({
      item: {
        id: item._id.toString(),
        name: item.name,
        price: item.price,
        description: item.description || '',
        image: item.image || '',
        isVeg: Boolean(item.is_veg),
        isBestseller: Boolean(item.is_bestseller),
        isAvailable: item.is_available !== false,
      },
    });
  } catch (err) {
    console.error('Restaurant patch menu item error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.delete('/menu-items/:itemId', async (req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({ error: 'Database not connected' });
    }
    const rid = managedRestaurantObjectId(req);
    if (!rid) return res.status(400).json({ error: 'Invalid restaurant' });

    const { itemId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(itemId)) {
      return res.status(400).json({ error: 'Invalid item id' });
    }

    const existing = await MenuItem.findById(itemId).lean();
    if (!existing || existing.restaurant_id.toString() !== rid.toString()) {
      return res.status(404).json({ error: 'Menu item not found' });
    }

    await MenuItem.deleteOne({ _id: itemId });
    const { cacheDelPattern } = await import('../lib/redis.js');
    await cacheDelPattern('restaurants:*');

    res.json({ success: true });
  } catch (err) {
    console.error('Restaurant delete menu item error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/orders/:orderId/action', async (req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({ error: 'Database not connected' });
    }
    const rid = managedRestaurantObjectId(req);
    if (!rid) return res.status(400).json({ error: 'Invalid restaurant' });
    const rest = await Restaurant.findById(rid).lean();
    if (!rest) return res.status(404).json({ error: 'Restaurant not found' });

    const { action } = req.body || {};
    const rule = ACTIONS[action];
    if (!rule) {
      return res.status(400).json({
        error: 'Invalid action',
        allowed: Object.keys(ACTIONS),
      });
    }

    const order = await Order.findOne({ id: req.params.orderId }).lean();
    if (!order) return res.status(404).json({ error: 'Order not found' });

    if (!orderMatchesRestaurant(order, rid, rest.name)) {
      return res.status(403).json({ error: 'This order is not for your restaurant' });
    }

    if (order.status === 'pending_payment' && rule.next !== 'cancelled') {
      return res.status(400).json({ error: 'Order is still awaiting payment' });
    }

    if (!rule.from.includes(order.status)) {
      return res.status(400).json({
        error: `Cannot ${action} while order status is "${order.status}"`,
      });
    }

    const status = rule.next;
    let trackingSet = {};

    if (status === 'on_the_way') {
      const geoId = order.restaurant_id || rid;
      const r = await Restaurant.findById(geoId).select('geo_lat geo_lng').lean();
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

    const labels = {
      accepted: 'Restaurant accepted the order',
      cancelled: action === 'reject' ? 'Restaurant rejected the order' : 'Order cancelled',
      preparing: 'Restaurant is preparing your order',
      on_the_way: 'Out for delivery',
      delivered: 'Delivered',
    };

    await Order.updateOne({ id: order.id }, { $set: { status, ...trackingSet } });
    await OrderStatusHistory.create({
      order_id: order.id,
      status,
      label: labels[status] || status,
    });

    emitOrderUpdate(
      order.id,
      {
        orderId: order.id,
        status,
        label: labels[status] || status,
      },
      { userId: order.user_id?.toString?.() ?? String(order.user_id) },
    );

    if (status === 'accepted') {
      emitRidersOrderAccepted({
        orderId: order.id,
        restaurantName: rest.name,
        status: 'accepted',
        label: `${rest.name} accepted order ${order.id} — open Rider app for assignments`,
      });
    }

    if (trackingSet.courier_lat != null && trackingSet.courier_lng != null) {
      emitOrderTracking(order.id, {
        orderId: order.id,
        courierLat: trackingSet.courier_lat,
        courierLng: trackingSet.courier_lng,
      });
    }

    const { cacheDelPattern } = await import('../lib/redis.js');
    await cacheDelPattern('restaurants:*');

    res.json({ success: true, status, orderId: order.id });
  } catch (err) {
    console.error('Restaurant order action error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
