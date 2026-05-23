import { Router } from 'express';
import mongoose from 'mongoose';
import { Restaurant, Order } from '../db.js';
import { predictEtaMinutes } from '../lib/delivery.js';

const router = Router();

/** POST /api/delivery/estimate { restaurantId, userLat?, userLng? } */
router.post('/estimate', async (req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({ error: 'Database not connected' });
    }
    const { restaurantId, userLat, userLng } = req.body || {};
    if (!restaurantId || !mongoose.Types.ObjectId.isValid(restaurantId)) {
      return res.status(400).json({ error: 'restaurantId required' });
    }

    const restaurant = await Restaurant.findById(restaurantId).lean();
    if (!restaurant) {
      return res.status(404).json({ error: 'Restaurant not found' });
    }

    const pendingOrders = await Order.countDocuments({
      status: { $in: ['confirmed', 'preparing'] },
      restaurant_name: restaurant.name,
    });

    const eta = predictEtaMinutes({
      userLat: userLat != null ? Number(userLat) : null,
      userLng: userLng != null ? Number(userLng) : null,
      restaurant,
      queueLoad: pendingOrders * 3,
    });

    const etaIso = new Date(Date.now() + eta * 60 * 1000).toISOString();

    res.json({
      etaMinutes: eta,
      estimatedDelivery: etaIso,
      restaurantName: restaurant.name,
    });
  } catch (err) {
    console.error('ETA estimate error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
