import { Router } from 'express';
import mongoose from 'mongoose';
import { Address } from '../db.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

router.use(authenticate);

function formatAddress(doc) {
  if (!doc) return null;
  const a = doc.toObject ? doc.toObject() : { ...doc };
  return {
    id: a._id?.toString(),
    label: a.label,
    address: a.address,
    isDefault: Boolean(a.is_default),
  };
}

// ─── Get user's addresses ────────────────────────────────────────
router.get('/', async (req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({ error: 'Database not connected' });
    }
    const list = await Address.find({ user_id: req.user.id }).sort({ is_default: -1, _id: -1 }).lean();
    res.json({ addresses: list.map(a => formatAddress(a)) });
  } catch (err) {
    console.error('Get addresses error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ─── Add address ─────────────────────────────────────────────────
router.post('/', async (req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({ error: 'Database not connected' });
    }
    const { label = 'Home', address, isDefault = false } = req.body;
    if (!address) {
      return res.status(400).json({ error: 'Address is required' });
    }

    if (isDefault) {
      await Address.updateMany({ user_id: req.user.id }, { $set: { is_default: false } });
    }

    const created = await Address.create({
      user_id: req.user.id,
      label,
      address,
      is_default: Boolean(isDefault),
    });

    res.status(201).json({ address: formatAddress(created) });
  } catch (err) {
    console.error('Add address error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ─── Update address ──────────────────────────────────────────────
router.put('/:id', async (req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({ error: 'Database not connected' });
    }
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ error: 'Invalid address id' });
    }

    const { label, address, isDefault } = req.body;
    const existing = await Address.findOne({ _id: req.params.id, user_id: req.user.id });
    if (!existing) {
      return res.status(404).json({ error: 'Address not found' });
    }

    if (isDefault) {
      await Address.updateMany({ user_id: req.user.id }, { $set: { is_default: false } });
    }

    const updates = {};
    if (label !== undefined) updates.label = label;
    if (address !== undefined) updates.address = address;
    if (isDefault !== undefined) updates.is_default = Boolean(isDefault);

    const updated = await Address.findByIdAndUpdate(req.params.id, { $set: updates }, { new: true });
    res.json({ address: formatAddress(updated) });
  } catch (err) {
    console.error('Update address error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ─── Delete address ──────────────────────────────────────────────
router.delete('/:id', async (req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({ error: 'Database not connected' });
    }
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ error: 'Invalid address id' });
    }

    const result = await Address.deleteOne({ _id: req.params.id, user_id: req.user.id });
    if (result.deletedCount === 0) {
      return res.status(404).json({ error: 'Address not found' });
    }
    res.json({ success: true });
  } catch (err) {
    console.error('Delete address error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
