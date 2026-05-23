import { Router } from 'express';
import mongoose from 'mongoose';
import { Review } from '../db.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

// ─── List reviews for a restaurant ───────────────────────────────
router.get('/restaurant/:restaurantId', async (req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({ error: 'Database not connected' });
    }
    const { restaurantId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(restaurantId)) {
      return res.status(400).json({ error: 'Invalid restaurant id' });
    }

    const reviews = await Review.find({ restaurant_id: restaurantId })
      .sort({ createdAt: -1 })
      .limit(50)
      .populate('user_id', 'name avatar')
      .lean();

    const avg = await Review.aggregate([
      { $match: { restaurant_id: new mongoose.Types.ObjectId(restaurantId) } },
      { $group: { _id: null, avgRating: { $avg: '$rating' }, count: { $sum: 1 } } },
    ]);

    res.json({
      reviews: reviews.map(r => ({
        id: r._id.toString(),
        rating: r.rating,
        comment: r.comment,
        createdAt: r.createdAt,
        user: r.user_id ? { name: r.user_id.name, avatar: r.user_id.avatar } : null,
      })),
      summary: {
        averageRating: avg[0]?.avgRating ? Math.round(avg[0].avgRating * 10) / 10 : 0,
        count: avg[0]?.count ?? 0,
      },
    });
  } catch (err) {
    console.error('List reviews error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ─── Create review (auth) ────────────────────────────────────────
router.post('/', authenticate, async (req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({ error: 'Database not connected' });
    }
    const { restaurant_id, rating, comment = '' } = req.body;
    if (!restaurant_id || !mongoose.Types.ObjectId.isValid(restaurant_id)) {
      return res.status(400).json({ error: 'Valid restaurant_id required' });
    }
    const r = Number(rating);
    if (!Number.isFinite(r) || r < 1 || r > 5) {
      return res.status(400).json({ error: 'rating must be 1–5' });
    }

    const existing = await Review.findOne({ user_id: req.user.id, restaurant_id });
    if (existing) {
      return res.status(409).json({ error: 'You already reviewed this restaurant' });
    }

    const review = await Review.create({
      user_id: req.user.id,
      restaurant_id,
      rating: r,
      comment: String(comment).slice(0, 2000),
    });

    const agg = await Review.aggregate([
      { $match: { restaurant_id: new mongoose.Types.ObjectId(restaurant_id) } },
      { $group: { _id: null, avgRating: { $avg: '$rating' } } },
    ]);
    const { Restaurant } = await import('../db.js');
    if (agg[0]?.avgRating != null) {
      await Restaurant.updateOne({ _id: restaurant_id }, { $set: { rating: Math.round(agg[0].avgRating * 10) / 10 } });
    }

    res.status(201).json({
      review: {
        id: review._id.toString(),
        rating: review.rating,
        comment: review.comment,
        createdAt: review.createdAt,
      },
    });
  } catch (err) {
    console.error('Create review error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
