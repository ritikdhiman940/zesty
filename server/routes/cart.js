import { Router } from 'express';
import mongoose from 'mongoose';
import { Cart, MenuItem } from '../db.js';
import { authenticate } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/asyncHandler.js';

const router = Router();

function uid(req) {
  return new mongoose.Types.ObjectId(req.user.id);
}

router.get('/', authenticate, asyncHandler(async (req, res) => {
  const cart = await Cart.findOne({ user_id: uid(req) }).lean();
  res.json({
    cart: cart
      ? {
          restaurantId: cart.restaurant_id?.toString() || null,
          restaurantName: cart.restaurant_name,
          items: cart.items || [],
          updatedAt: cart.updatedAt,
        }
      : { restaurantId: null, restaurantName: '', items: [] },
  });
}));

router.put('/', authenticate, asyncHandler(async (req, res) => {
  const { restaurantId, restaurantName, items } = req.body || {};
  if (!Array.isArray(items)) {
    return res.status(400).json({ error: 'items array required' });
  }

  const sanitized = [];
  for (const line of items.slice(0, 50)) {
    const menuItemId = line.menuItemId || line.id;
    if (!menuItemId || !mongoose.Types.ObjectId.isValid(String(menuItemId))) continue;
    const menu = await MenuItem.findById(menuItemId).lean();
    if (!menu || menu.is_available === false) continue;
    if (restaurantId && menu.restaurant_id.toString() !== String(restaurantId)) continue;
    sanitized.push({
      menu_item_id: menu._id,
      name: menu.name,
      price: menu.price,
      quantity: Math.max(1, Math.min(99, Number(line.quantity) || 1)),
      image: menu.image || '',
      is_veg: menu.is_veg,
    });
  }

  const cart = await Cart.findOneAndUpdate(
    { user_id: uid(req) },
    {
      $set: {
        user_id: uid(req),
        restaurant_id: restaurantId && mongoose.Types.ObjectId.isValid(restaurantId)
          ? new mongoose.Types.ObjectId(restaurantId)
          : null,
        restaurant_name: restaurantName || '',
        items: sanitized,
      },
    },
    { upsert: true, new: true },
  ).lean();

  res.json({
    cart: {
      restaurantId: cart.restaurant_id?.toString() || null,
      restaurantName: cart.restaurant_name,
      items: cart.items,
    },
  });
}));

router.delete('/', authenticate, asyncHandler(async (req, res) => {
  await Cart.deleteOne({ user_id: uid(req) });
  res.json({ success: true });
}));

export default router;
