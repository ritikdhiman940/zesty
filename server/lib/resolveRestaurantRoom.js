import { Restaurant } from '../db.js';

/** Socket room id for restaurant panel alerts (Mongo _id string). */
export async function resolveRestaurantRoomId(order) {
  if (!order) return null;
  if (order.restaurant_id) return order.restaurant_id.toString();
  const name = order.restaurant_name;
  if (!name) return null;
  const r = await Restaurant.findOne({ name }).select('_id').lean();
  return r?._id?.toString() ?? null;
}
