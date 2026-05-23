import { Router } from 'express';
import mongoose from 'mongoose';
import { Favorite, Restaurant, MenuItem } from '../db.js';
import { authenticate } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/asyncHandler.js';

const router = Router();

function uid(req) {
  return new mongoose.Types.ObjectId(req.user.id);
}

router.get('/', authenticate, asyncHandler(async (req, res) => {
  const list = await Favorite.find({ user_id: uid(req) }).sort({ createdAt: -1 }).lean();
  const restIds = list.filter((f) => f.restaurant_id && !f.menu_item_id).map((f) => f.restaurant_id);
  const itemIds = list.filter((f) => f.menu_item_id).map((f) => f.menu_item_id);

  const [restaurants, items] = await Promise.all([
    restIds.length ? Restaurant.find({ _id: { $in: restIds } }).lean() : [],
    itemIds.length ? MenuItem.find({ _id: { $in: itemIds } }).lean() : [],
  ]);

  const rMap = Object.fromEntries(restaurants.map((r) => [r._id.toString(), r]));
  const iMap = Object.fromEntries(items.map((i) => [i._id.toString(), i]));

  res.json({
    favorites: list.map((f) => {
      if (f.menu_item_id) {
        const item = iMap[f.menu_item_id.toString()];
        return {
          id: f._id.toString(),
          type: 'item',
          menuItemId: f.menu_item_id.toString(),
          restaurantId: item?.restaurant_id?.toString(),
          name: item?.name,
          price: item?.price,
          image: item?.image,
          isVeg: item?.is_veg,
        };
      }
      const r = rMap[f.restaurant_id?.toString()];
      return {
        id: f._id.toString(),
        type: 'restaurant',
        restaurantId: f.restaurant_id?.toString(),
        name: r?.name,
        cuisine: r?.cuisine,
        rating: r?.rating,
        image: r?.image,
        deliveryTime: r?.delivery_time,
      };
    }),
  });
}));

router.post('/', authenticate, asyncHandler(async (req, res) => {
  const { restaurantId, menuItemId } = req.body || {};
  if (!restaurantId && !menuItemId) {
    return res.status(400).json({ error: 'restaurantId or menuItemId required' });
  }

  const doc = { user_id: uid(req) };
  if (menuItemId && mongoose.Types.ObjectId.isValid(menuItemId)) {
    doc.menu_item_id = new mongoose.Types.ObjectId(menuItemId);
    const item = await MenuItem.findById(menuItemId).lean();
    if (!item) return res.status(404).json({ error: 'Menu item not found' });
    doc.restaurant_id = item.restaurant_id;
  } else if (restaurantId && mongoose.Types.ObjectId.isValid(restaurantId)) {
    doc.restaurant_id = new mongoose.Types.ObjectId(restaurantId);
    doc.menu_item_id = null;
  } else {
    return res.status(400).json({ error: 'Invalid id' });
  }

  try {
    const fav = await Favorite.create(doc);
    res.status(201).json({ id: fav._id.toString() });
  } catch (err) {
    if (err.code === 11000) return res.json({ success: true, duplicate: true });
    throw err;
  }
}));

router.delete('/:id', authenticate, asyncHandler(async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(400).json({ error: 'Invalid id' });
  }
  await Favorite.deleteOne({ _id: req.params.id, user_id: uid(req) });
  res.json({ success: true });
}));

router.delete('/', authenticate, asyncHandler(async (req, res) => {
  const { restaurantId, menuItemId } = req.query;
  const q = { user_id: uid(req) };
  if (menuItemId) q.menu_item_id = menuItemId;
  else if (restaurantId) {
    q.restaurant_id = restaurantId;
    q.menu_item_id = null;
  } else {
    return res.status(400).json({ error: 'restaurantId or menuItemId query required' });
  }
  await Favorite.deleteOne(q);
  res.json({ success: true });
}));

export default router;
