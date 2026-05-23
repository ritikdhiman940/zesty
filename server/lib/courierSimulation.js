import mongoose from 'mongoose';
import { Order, Restaurant } from '../db.js';
import { emitOrderTracking } from '../socket.js';
import { lerp } from './geo.js';

/**
 * Periodically advances courier position for orders that are out for delivery.
 */
export function startCourierSimulation(intervalMs = 12_000) {
  const tick = async () => {
    if (mongoose.connection.readyState !== 1) return;

    const orders = await Order.find({
      status: 'on_the_way',
      $or: [{ rider_id: null }, { rider_id: { $exists: false } }],
    }).lean();
    for (const o of orders) {
      if (o.rider_id) continue;
      if (!o.restaurant_id || !Number.isFinite(o.delivery_lat) || !Number.isFinite(o.delivery_lng)) continue;

      const r = await Restaurant.findById(o.restaurant_id).select('geo_lat geo_lng').lean();
      if (!r || !Number.isFinite(r.geo_lat) || !Number.isFinite(r.geo_lng)) continue;

      let p = o.courier_progress;
      if (p == null || !Number.isFinite(p)) p = 0;
      p = Math.min(0.985, p + 0.055);

      const lat = lerp(r.geo_lat, o.delivery_lat, p);
      const lng = lerp(r.geo_lng, o.delivery_lng, p);

      await Order.updateOne(
        { id: o.id },
        {
          $set: {
            courier_lat: lat,
            courier_lng: lng,
            courier_progress: p,
            tracking_updated_at: new Date(),
          },
        }
      );

      emitOrderTracking(o.id, { orderId: o.id, courierLat: lat, courierLng: lng });
    }
  };

  setInterval(() => {
    tick().catch((e) => console.error('Courier simulation tick:', e));
  }, intervalMs);
}
