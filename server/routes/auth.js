import { Router } from 'express';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { User, Address } from '../db.js';
import { generateToken, authenticate } from '../middleware/auth.js';

const router = Router();

function normalizeEmail(email) {
  return String(email ?? '').trim().toLowerCase();
}

async function findUserByEmailCaseInsensitive(emailNorm) {
  if (!emailNorm) return null;
  return User.findOne({
    $expr: { $eq: [{ $toLower: '$email' }, emailNorm] },
  });
}

/** Public user JSON: string `id`, no password, no raw `_id`. */
function stripUserForClient(doc) {
  const { password_hash, __v, ...rest } = doc;
  const oid = rest._id;
  const id = oid != null ? String(oid) : String(rest.id || '');
  const { _id, ...fields } = rest;
  return { id, ...fields };
}

// ─── Register ────────────────────────────────────────────────────
router.post('/register', async (req, res) => {
  try {
    // Check if MongoDB is connected
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({ error: 'Database not connected' });
    }

    const { name, email, password, accountType } = req.body;
    const emailNorm = normalizeEmail(email);

    if (!name || !emailNorm || !password) {
      return res.status(400).json({ error: 'Name, email, and password are required' });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters' });
    }

    const type = String(accountType || 'customer').toLowerCase();
    if (type === 'restaurant_admin' || type === 'admin') {
      return res.status(403).json({
        error: 'This account type cannot be created here. Use Sign In if you already have access, or contact Zesty.',
      });
    }
    const isRider = type === 'rider';
    if (!isRider && type !== 'customer' && type !== 'user') {
      return res.status(400).json({ error: 'Invalid account type' });
    }

    const existing = await findUserByEmailCaseInsensitive(emailNorm);
    if (existing) {
      return res.status(409).json({ error: 'Email already registered' });
    }

    const passwordHash = bcrypt.hashSync(password, 10);
    const avatar = isRider ? '🏍' : name.charAt(0).toUpperCase();

    const user = await User.create({
      name,
      email: emailNorm,
      password_hash: passwordHash,
      avatar,
      role: isRider ? 'rider' : 'user',
      ...(isRider
        ? { rider_kyc_status: 'pending', rider_vehicle: '', rider_license_id: '' }
        : {}),
    });

    const token = generateToken(user);
    const addresses = await Address.find({ user_id: user._id }).lean();
    const addrFmt = addresses.map(a => ({
      id: a._id.toString(),
      label: a.label,
      address: a.address,
      isDefault: Boolean(a.is_default),
    }));

    res.status(201).json({
      token,
      user: { ...stripUserForClient(user.toObject()), addresses: addrFmt, joinedDate: user.createdAt },
    });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ─── Login ───────────────────────────────────────────────────────
router.post('/login', async (req, res) => {
  try {
    // Check if MongoDB is connected
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({ error: 'Database not connected' });
    }

    const { email, password } = req.body;
    const emailNorm = normalizeEmail(email);

    if (!emailNorm || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    const user = await findUserByEmailCaseInsensitive(emailNorm);
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const validPassword = bcrypt.compareSync(password, user.password_hash);
    if (!validPassword) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    if (user.is_blocked) {
      return res.status(403).json({ error: 'Your account has been suspended. Contact support.' });
    }

    const token = generateToken(user);
    const addresses = await Address.find({ user_id: user._id }).lean();
    const addrFmt = addresses.map(a => ({
      id: a._id.toString(),
      label: a.label,
      address: a.address,
      isDefault: Boolean(a.is_default),
    }));

    res.json({
      token,
      user: {
        ...stripUserForClient(user.toObject()),
        addresses: addrFmt,
        joinedDate: user.createdAt,
      },
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ─── Get Current User ────────────────────────────────────────────
router.get('/me', authenticate, async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    const addresses = await Address.find({ user_id: user._id }).lean();

    const outletObjectIds = [];
    if (user.managed_restaurant_id) outletObjectIds.push(user.managed_restaurant_id);
    if (Array.isArray(user.managed_restaurant_ids)) {
      for (const x of user.managed_restaurant_ids) {
        if (x && !outletObjectIds.some((o) => o.toString() === x.toString())) {
          outletObjectIds.push(x);
        }
      }
    }
    let managedOutlets = [];
    if (outletObjectIds.length > 0 && mongoose.connection.readyState === 1) {
      const { Restaurant } = await import('../db.js');
      const or = await Restaurant.find({ _id: { $in: outletObjectIds } })
        .select('name cuisine outlet_label outlet_group_id kyc_status')
        .lean();
      const rank = new Map(outletObjectIds.map((id, i) => [id.toString(), i]));
      or.sort((a, b) => (rank.get(a._id.toString()) ?? 0) - (rank.get(b._id.toString()) ?? 0));
      managedOutlets = or.map((r) => ({
        id: r._id.toString(),
        name: r.name,
        cuisine: r.cuisine,
        outletLabel: r.outlet_label || '',
        outletGroupId: r.outlet_group_id || '',
        kycStatus: r.kyc_status || 'none',
      }));
    }

    const addrFmt = addresses.map(a => ({
      id: a._id.toString(),
      label: a.label,
      address: a.address,
      isDefault: Boolean(a.is_default),
    }));
    const base = stripUserForClient(user.toObject());
    res.json({
      user: {
        ...base,
        addresses: addrFmt,
        joinedDate: user.createdAt,
        managedOutlets: base.role === 'restaurant_admin' ? managedOutlets : undefined,
        riderKycStatus: base.role === 'rider' ? (base.rider_kyc_status || 'none') : undefined,
        riderVehicle: base.role === 'rider' ? (base.rider_vehicle || '') : undefined,
      },
    });
  } catch (err) {
    console.error('Get me error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ─── Update Profile ──────────────────────────────────────────────
router.put('/profile', authenticate, async (req, res) => {
  try {
    const { name, phone } = req.body;
    const user = await User.findByIdAndUpdate(
      req.user.id,
      { name, phone },
      { new: true }
    );

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    const addresses = await Address.find({ user_id: user._id }).lean();
    const addrFmt2 = addresses.map(a => ({
      id: a._id.toString(),
      label: a.label,
      address: a.address,
      isDefault: Boolean(a.is_default),
    }));
    res.json({
      user: {
        ...stripUserForClient(user.toObject()),
        addresses: addrFmt2,
        joinedDate: user.createdAt,
      },
    });
  } catch (err) {
    console.error('Update profile error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ─── User preferences (theme, location for maps / ETA) ───────────
router.put('/preferences', authenticate, async (req, res) => {
  try {
    const { theme_preference, last_location } = req.body || {};
    const updates = {};
    if (theme_preference && ['dark', 'light', 'system'].includes(theme_preference)) {
      updates.theme_preference = theme_preference;
    }
    if (last_location && typeof last_location === 'object') {
      updates.last_location = {
        lat: last_location.lat != null ? Number(last_location.lat) : null,
        lng: last_location.lng != null ? Number(last_location.lng) : null,
        label: String(last_location.label || '').slice(0, 200),
        updated_at: new Date(),
      };
    }
    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ error: 'No valid preference fields' });
    }

    const user = await User.findByIdAndUpdate(req.user.id, { $set: updates }, { new: true });
    const addresses = await Address.find({ user_id: user._id }).lean();
    const addrFmt = addresses.map(a => ({
      id: a._id.toString(),
      label: a.label,
      address: a.address,
      isDefault: Boolean(a.is_default),
    }));
    res.json({
      user: {
        ...stripUserForClient(user.toObject()),
        addresses: addrFmt,
        joinedDate: user.createdAt,
      },
    });
  } catch (err) {
    console.error('Preferences error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
