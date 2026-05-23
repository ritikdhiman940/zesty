import { Router } from 'express';
import mongoose from 'mongoose';
import {
  Restaurant,
  MenuItem,
  OrderItem,
  UserTaste,
  User,
} from '../db.js';
import { authenticate } from '../middleware/auth.js';
import { distanceKm } from '../lib/geo.js';

const router = Router();

// ─── Personalized recommendations (behavior-based “AI”) ───────
router.get('/personal', authenticate, async (req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({ error: 'Database not connected' });
    }

    const taste = await UserTaste.findOne({ user_id: req.user.id }).lean();
    const scores = taste?.item_scores && typeof taste.item_scores === 'object' ? taste.item_scores : {};
    const topNames = Object.entries(scores)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([name]) => name);

    if (topNames.length === 0) {
      return res.json({ items: [], message: 'Order a few meals to unlock personalized picks.' });
    }

    const items = await MenuItem.find({ name: { $in: topNames } })
      .populate('restaurant_id', 'name cuisine image')
      .limit(12)
      .lean();

    const ranked = items.map((it) => ({
      id: it._id.toString(),
      name: it.name,
      price: it.price,
      image: it.image,
      rating: it.rating,
      score: scores[it.name] || 0,
      restaurant: it.restaurant_id
        ? {
            id: it.restaurant_id._id?.toString(),
            name: it.restaurant_id.name,
            cuisine: it.restaurant_id.cuisine,
            image: it.restaurant_id.image,
          }
        : null,
    }));

    ranked.sort((a, b) => b.score - a.score);
    res.json({ items: ranked });
  } catch (err) {
    console.error('Personal recommendations error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ─── Trending items globally ─────────────────────────────────────
router.get('/trending', async (req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({ error: 'Database not connected' });
    }

    const top = await OrderItem.aggregate([
      { $group: { _id: '$item_name', orders: { $sum: '$quantity' } } },
      { $sort: { orders: -1 } },
      { $limit: 15 },
    ]);

    const names = top.map(t => t._id).filter(Boolean);
    const menu = await MenuItem.find({ name: { $in: names } })
      .populate('restaurant_id', 'name cuisine image')
      .lean();

    const orderMap = Object.fromEntries(top.map(t => [t._id, t.orders]));
    const items = menu.map(it => ({
      id: it._id.toString(),
      name: it.name,
      price: it.price,
      image: it.image,
      orders: orderMap[it.name] || 0,
      restaurant: it.restaurant_id
        ? { id: it.restaurant_id._id?.toString(), name: it.restaurant_id.name, image: it.restaurant_id.image }
        : null,
    }));
    items.sort((a, b) => b.orders - a.orders);

    res.json({ items });
  } catch (err) {
    console.error('Trending error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ─── Frequently bought together (same order co-occurrence) ─────
router.get('/frequently-bought', async (req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({ error: 'Database not connected' });
    }

    const seed = String(req.query.with || '').trim();
    if (!seed) {
      return res.status(400).json({ error: 'Query param "with" (item name) required' });
    }

    const ordersWithSeed = await OrderItem.distinct('order_id', { item_name: new RegExp(seed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') });
    if (!ordersWithSeed.length) {
      return res.json({ items: [] });
    }

    const others = await OrderItem.aggregate([
      { $match: { order_id: { $in: ordersWithSeed }, item_name: { $ne: seed } } },
      { $group: { _id: '$item_name', count: { $sum: '$quantity' } } },
      { $sort: { count: -1 } },
      { $limit: 8 },
    ]);

    const names = others.map(o => o._id);
    const menu = await MenuItem.find({ name: { $in: names } }).populate('restaurant_id', 'name').lean();
    const cMap = Object.fromEntries(others.map(o => [o._id, o.count]));

    res.json({
      items: menu.map(it => ({
        id: it._id.toString(),
        name: it.name,
        price: it.price,
        image: it.image,
        coPurchaseScore: cMap[it.name] || 0,
        restaurantName: it.restaurant_id?.name,
        restaurantId: it.restaurant_id?._id?.toString(),
      })),
    });
  } catch (err) {
    console.error('Frequently bought error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ─── Surprise me — random dish ───────────────────────────────────
router.get('/surprise', async (req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({ error: 'Database not connected' });
    }

    const [pick] = await MenuItem.aggregate([{ $sample: { size: 1 } }]);
    if (!pick) {
      return res.json({ item: null, message: 'No menu items in database' });
    }

    const full = await MenuItem.findById(pick._id).populate('restaurant_id').lean();
    if (!full) return res.json({ item: null });

    res.json({
      item: {
        id: full._id.toString(),
        name: full.name,
        price: full.price,
        description: full.description,
        image: full.image,
        restaurant: full.restaurant_id
          ? {
              id: full.restaurant_id._id.toString(),
              name: full.restaurant_id.name,
              cuisine: full.restaurant_id.cuisine,
            }
          : null,
      },
    });
  } catch (err) {
    console.error('Surprise error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ─── Nearby restaurants (geo filter) ───────────────────────────
router.get('/nearby', async (req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({ error: 'Database not connected' });
    }

    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);
    const radiusKm = Math.min(50, Math.max(1, Number(req.query.radius) || 10));

    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      return res.status(400).json({ error: 'lat and lng query params required' });
    }

    const restaurants = await Restaurant.find({
      geo_lat: { $ne: null },
      geo_lng: { $ne: null },
    }).lean();

    const scored = restaurants
      .map((r) => {
        const dist = distanceKm(lat, lng, r.geo_lat, r.geo_lng);
        return { ...r, distanceKm: dist };
      })
      .filter((r) => r.distanceKm <= radiusKm)
      .sort((a, b) => a.distanceKm - b.distanceKm);

    const parsed = scored.map(r => ({
      ...r,
      id: r._id.toString(),
      isOpen: r.is_open,
      deliveryTime: r.delivery_time,
      deliveryFee: r.delivery_fee,
      minOrder: r.min_order,
      distanceKm: Math.round(r.distanceKm * 10) / 10,
    }));

    res.json({ restaurants: parsed });
  } catch (err) {
    console.error('Nearby error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
