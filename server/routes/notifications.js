import { Router } from 'express';
import mongoose from 'mongoose';
import { Notification } from '../db.js';
import { authenticate } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/asyncHandler.js';

const router = Router();

function uid(req) {
  return new mongoose.Types.ObjectId(req.user.id);
}

router.get('/', authenticate, asyncHandler(async (req, res) => {
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
  const unreadOnly = req.query.unread === 'true';

  const filter = { user_id: uid(req) };
  if (unreadOnly) filter.read = false;

  const [notifications, unreadCount] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1 }).limit(limit).lean(),
    Notification.countDocuments({ user_id: uid(req), read: false }),
  ]);

  res.json({
    notifications: notifications.map((n) => ({
      id: n._id.toString(),
      type: n.type,
      title: n.title,
      body: n.body,
      link: n.link,
      read: n.read,
      createdAt: n.createdAt,
    })),
    unreadCount,
  });
}));

router.patch('/read-all', authenticate, asyncHandler(async (req, res) => {
  await Notification.updateMany({ user_id: uid(req), read: false }, { $set: { read: true } });
  res.json({ success: true });
}));

router.patch('/:id/read', authenticate, asyncHandler(async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(400).json({ error: 'Invalid id' });
  }
  await Notification.updateOne(
    { _id: req.params.id, user_id: uid(req) },
    { $set: { read: true } },
  );
  res.json({ success: true });
}));

export default router;
