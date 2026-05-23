import { Router } from 'express';
import mongoose from 'mongoose';
import { Restaurant, MenuCategory, MenuItem } from '../db.js';
import { cacheGet, cacheSet } from '../lib/redis.js';
import { distanceKm } from '../lib/geo.js';

const router = Router();

// ─── Distinct cuisines (for filters; must be before /:id) ─────────
router.get('/meta/cuisines', async (req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({ error: 'Database not connected' });
    }
    const cuisines = await Restaurant.distinct('cuisine', { cuisine: { $nin: [null, ''] } });
    cuisines.sort((a, b) => a.localeCompare(b));
    res.json({ cuisines });
  } catch (err) {
    console.error('Cuisines meta error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ─── Seed demo restaurants near a point (dev / ALLOW_SEED_NEAR) ──
router.post('/seed-near', async (req, res) => {
  try {
    if (process.env.NODE_ENV === 'production' && process.env.ALLOW_SEED_NEAR !== '1') {
      return res.status(403).json({ error: 'Seeding near location is disabled in production' });
    }
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({ error: 'Database not connected' });
    }

    const lat = Number(req.body?.lat);
    const lng = Number(req.body?.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      return res.status(400).json({ error: 'lat and lng are required' });
    }
    if (lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      return res.status(400).json({ error: 'Invalid coordinates' });
    }

    const { seedRestaurantsNearLocation } = await import('../lib/seedNearLocation.js');
    const force = req.body?.force === true;
    const result = await seedRestaurantsNearLocation(lat, lng, { skipIfNearby: !force });

    const { cacheDelPattern } = await import('../lib/redis.js');
    await cacheDelPattern('restaurants:*');

    res.status(result.skipped ? 200 : 201).json(result);
  } catch (err) {
    console.error('Seed near error:', err);
    res.status(500).json({ error: err.message || 'Could not seed restaurants' });
  }
});

// ─── List all restaurants ────────────────────────────────────────
router.get('/', async (req, res) => {
  try {
    // Check if MongoDB is connected
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({ error: 'Database not connected' });
    }

    const { cuisine, search } = req.query;
    let query = {};

    if (cuisine && cuisine !== 'All') {
      query.cuisine = cuisine;
    }

    if (search && String(search).trim()) {
      const rx = new RegExp(String(search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      query.$or = [
        { name: rx },
        { cuisine: rx },
        { description: rx },
        { tags: rx },
      ];
    }

    const minRating = req.query.minRating != null ? Number(req.query.minRating) : null;
    if (minRating != null && Number.isFinite(minRating)) {
      query.rating = { $gte: minRating };
    }
    const maxFee = req.query.maxDeliveryFee != null ? Number(req.query.maxDeliveryFee) : null;
    if (maxFee != null && Number.isFinite(maxFee)) {
      query.delivery_fee = { $lte: maxFee };
    }

    const qLat = req.query.lat != null ? Number(req.query.lat) : null;
    const qLng = req.query.lng != null ? Number(req.query.lng) : null;
    const radiusKm = Math.min(80, Math.max(1, Number(req.query.radiusKm) || 15));
    const useGeo = Number.isFinite(qLat) && Number.isFinite(qLng);

    const cacheKey = `restaurants:list:${JSON.stringify({
      ...query,
      minRating,
      maxFee,
      cuisine,
      search: req.query.search,
      useGeo,
      qLat,
      qLng,
      radiusKm,
    })}`;
    const cached = await cacheGet(cacheKey);
    if (cached) {
      return res.json(cached);
    }

    let restaurants = await Restaurant.find(query).sort({ rating: -1 });
    let asObjects = restaurants.map((r) => r.toObject());

    if (useGeo) {
      asObjects = asObjects
        .filter((r) => r.geo_lat != null && r.geo_lng != null)
        .map((r) => {
          const d = distanceKm(qLat, qLng, r.geo_lat, r.geo_lng);
          return { ...r, distanceKm: d };
        })
        .filter((r) => r.distanceKm <= radiusKm)
        .sort((a, b) => a.distanceKm - b.distanceKm);
    }

    const parsed = asObjects.map((r) => ({
      ...r,
      id: r._id.toString(),
      isOpen: r.is_open,
      deliveryTime: r.delivery_time,
      deliveryFee: r.delivery_fee,
      minOrder: r.min_order,
      ...(useGeo && Number.isFinite(r.distanceKm)
        ? { distanceKm: Math.round(r.distanceKm * 10) / 10 }
        : {}),
    }));

    const body = { restaurants: parsed, browseMode: useGeo ? 'near' : 'all' };
    await cacheSet(cacheKey, body, 45);
    res.json(body);
  } catch (err) {
    console.error('List restaurants error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ─── Get restaurant with menu ────────────────────────────────────
router.get('/:id', async (req, res) => {
  try {
    // Try to find by ID first, then by name if ID fails
    let restaurant;
    if (mongoose.Types.ObjectId.isValid(req.params.id)) {
      restaurant = await Restaurant.findById(req.params.id);
    }

    // If not found by ID, try to find by name (URL-encoded)
    if (!restaurant) {
      const decodedName = decodeURIComponent(req.params.id);
      restaurant = await Restaurant.findOne({ name: decodedName });
    }

    if (!restaurant) {
      return res.status(404).json({ error: 'Restaurant not found' });
    }

    const detailKey = `restaurants:detail:${restaurant._id.toString()}`;
    const cachedDetail = await cacheGet(detailKey);
    if (cachedDetail) {
      return res.json(cachedDetail);
    }

    const categories = await MenuCategory.find({ restaurant_id: restaurant._id }).sort('sort_order');
    const menu = [];

    for (const category of categories) {
      const items = await MenuItem.find({
        category_id: category._id,
        is_available: { $ne: false },
      });
      menu.push({
        id: category._id.toString(),
        category: category.name,
        items: items.map(item => {
          const o = item.toObject();
          return {
            id: item._id.toString(),
            name: o.name,
            price: o.price,
            description: o.description,
            image: o.image,
            rating: o.rating,
            isBestseller: Boolean(o.is_bestseller),
            isVeg: Boolean(o.is_veg),
            isAvailable: o.is_available !== false,
          };
        }),
      });
    }

    const payload = {
      restaurant: {
        ...restaurant.toObject(),
        id: restaurant._id.toString(),
        isOpen: restaurant.is_open,
        deliveryTime: restaurant.delivery_time,
        deliveryFee: restaurant.delivery_fee,
        minOrder: restaurant.min_order,
        menu,
      },
    };
    await cacheSet(detailKey, payload, 60);
    res.json(payload);
  } catch (err) {
    console.error('Get restaurant error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
