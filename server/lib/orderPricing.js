import mongoose from 'mongoose';
import { MenuItem, Restaurant } from '../db.js';

const TAX_RATE = Number(process.env.ORDER_TAX_RATE) || 0.05;

/**
 * Validate cart lines against DB and compute totals server-side.
 * @param {{ menuItemId?: string, id?: string, name: string, price: number, quantity: number }[]} items
 * @param {string} restaurantId
 */
export async function validateAndPriceOrder(items, restaurantId) {
  if (!items?.length) {
    throw Object.assign(new Error('Order must contain at least one item'), { status: 400 });
  }
  if (!mongoose.Types.ObjectId.isValid(restaurantId)) {
    throw Object.assign(new Error('Invalid restaurant'), { status: 400 });
  }

  const restaurant = await Restaurant.findById(restaurantId).lean();
  if (!restaurant) {
    throw Object.assign(new Error('Restaurant not found'), { status: 404 });
  }
  if (!restaurant.is_open) {
    throw Object.assign(new Error('Restaurant is currently closed'), { status: 400 });
  }

  const ids = items
    .map((it) => it.menuItemId || it.id)
    .filter((id) => id && mongoose.Types.ObjectId.isValid(String(id)));

  const restOid = new mongoose.Types.ObjectId(restaurantId);
  const availableFilter = { is_available: { $ne: false } };

  const menuItems = ids.length
    ? await MenuItem.find({
        _id: { $in: ids.map((id) => new mongoose.Types.ObjectId(String(id))) },
        restaurant_id: restOid,
        ...availableFilter,
      }).lean()
    : [];

  /** Fallback: all available items at this restaurant (for name-only cart lines) */
  const allAtRestaurant = menuItems.length
    ? menuItems
    : await MenuItem.find({ restaurant_id: restOid, ...availableFilter }).lean();

  const byId = Object.fromEntries(allAtRestaurant.map((m) => [m._id.toString(), m]));
  const byName = Object.fromEntries(allAtRestaurant.map((m) => [m.name.toLowerCase(), m]));

  const priced = [];
  let subtotal = 0;

  for (const line of items) {
    const qty = Math.max(1, Math.min(99, Number(line.quantity) || 1));
    const key = line.menuItemId || line.id;
    let menu = key && byId[String(key)] ? byId[String(key)] : byName[(line.name || '').toLowerCase()];

    if (!menu) {
      throw Object.assign(new Error(`Item unavailable: ${line.name}`), { status: 400 });
    }

    const unitPrice = menu.price;
    subtotal += unitPrice * qty;
    priced.push({
      menu_item_id: menu._id,
      name: menu.name,
      price: unitPrice,
      quantity: qty,
      is_veg: menu.is_veg,
    });
  }

  const deliveryFee = Number(restaurant.delivery_fee) || 0;
  const tax = Math.round(subtotal * TAX_RATE);
  const total = subtotal + tax + deliveryFee;

  if (restaurant.min_order && subtotal < restaurant.min_order) {
    throw Object.assign(
      new Error(`Minimum order is ₹${restaurant.min_order}`),
      { status: 400 },
    );
  }

  return {
    restaurant,
    items: priced,
    subtotal,
    tax,
    deliveryFee,
    total,
  };
}

/**
 * Apply coupon discount to subtotal (before tax).
 */
export function applyCouponDiscount(subtotal, coupon) {
  if (!coupon || !coupon.is_active) return { discount: 0, couponCode: null };
  const now = new Date();
  if (coupon.valid_from && now < new Date(coupon.valid_from)) return { discount: 0, couponCode: null };
  if (coupon.valid_until && now > new Date(coupon.valid_until)) return { discount: 0, couponCode: null };
  if (coupon.min_order && subtotal < coupon.min_order) {
    throw Object.assign(new Error(`Coupon requires minimum order of ₹${coupon.min_order}`), { status: 400 });
  }
  let discount = 0;
  if (coupon.discount_type === 'percent') {
    discount = Math.round((subtotal * Math.min(100, coupon.discount_value)) / 100);
    if (coupon.max_discount) discount = Math.min(discount, coupon.max_discount);
  } else {
    discount = Math.min(subtotal, coupon.discount_value);
  }
  return { discount, couponCode: coupon.code };
}
