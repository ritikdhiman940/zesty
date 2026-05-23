import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { User } from '../db.js';

const JWT_SECRET = process.env.JWT_SECRET || 'zesty-super-secret-key-change-in-production';

/** All outlet IDs this restaurant manager may operate (token + fallback single). */
export function getManagedRestaurantIdStrings(req) {
  const raw = [];
  const single = req.user?.managed_restaurant_id;
  if (single != null && String(single).trim()) raw.push(String(single));
  const list = req.user?.managed_restaurant_ids;
  if (Array.isArray(list)) {
    for (const x of list) {
      const s = String(x);
      if (s && !raw.includes(s)) raw.push(s);
    }
  }
  return raw.filter((id) => mongoose.Types.ObjectId.isValid(id));
}

/** Active outlet from `X-Zesty-Outlet-Id` header when valid; else first assigned outlet. */
export function resolveOutletRestaurantId(req) {
  const allowed = getManagedRestaurantIdStrings(req);
  if (!allowed.length) return null;
  const header = req.headers['x-zesty-outlet-id'];
  const pick = header && allowed.includes(String(header)) ? String(header) : allowed[0];
  return new mongoose.Types.ObjectId(pick);
}

export function generateToken(user) {
  const id = user._id != null ? String(user._id) : String(user.id);
  const outletIds = [];
  const mr = user.managed_restaurant_id ?? user.managedRestaurantId;
  if (mr != null && String(mr).length > 0) {
    outletIds.push(String(mr));
  }
  const multi = user.managed_restaurant_ids;
  if (Array.isArray(multi)) {
    for (const x of multi) {
      const s = String(x);
      if (s && !outletIds.includes(s)) outletIds.push(s);
    }
  }

  const payload = {
    id,
    email: user.email,
    role: user.role || 'user',
  };
  if (outletIds.length) {
    payload.managed_restaurant_ids = outletIds;
    payload.managed_restaurant_id = outletIds[0];
  } else if (mr != null && String(mr).length > 0) {
    payload.managed_restaurant_id = String(mr);
  }
  return jwt.sign(payload, JWT_SECRET, { expiresIn: '7d' });
}

export async function authenticate(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    const id =
      decoded.id != null
        ? String(decoded.id)
        : decoded.sub != null
          ? String(decoded.sub)
          : '';
    if (!id) {
      return res.status(401).json({ error: 'Invalid token payload' });
    }
    const multi =
      Array.isArray(decoded.managed_restaurant_ids)
        ? decoded.managed_restaurant_ids.map(String)
        : [];
    req.user = {
      ...decoded,
      id,
      role: decoded.role || 'user',
      managed_restaurant_id:
        decoded.managed_restaurant_id != null ? String(decoded.managed_restaurant_id) : null,
      managed_restaurant_ids: multi,
    };

    if (mongoose.connection.readyState === 1) {
      const dbUser = await User.findById(id)
        .select('is_blocked role managed_restaurant_id managed_restaurant_ids')
        .lean();
      if (!dbUser) {
        return res.status(401).json({ error: 'User not found' });
      }
      if (dbUser.is_blocked) {
        return res.status(403).json({ error: 'Account suspended' });
      }
      req.user.role = dbUser.role || req.user.role;
      if (dbUser.managed_restaurant_id) {
        req.user.managed_restaurant_id = String(dbUser.managed_restaurant_id);
      }
      if (Array.isArray(dbUser.managed_restaurant_ids) && dbUser.managed_restaurant_ids.length) {
        req.user.managed_restaurant_ids = dbUser.managed_restaurant_ids.map((x) => String(x));
        if (!req.user.managed_restaurant_id) {
          req.user.managed_restaurant_id = req.user.managed_restaurant_ids[0];
        }
      }
    }

    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

/** Alias for route files that prefer this name */
export const verifyToken = authenticate;

export function requireAdmin(req, res, next) {
  if (req.user?.role !== 'admin') {
    return res.status(403).json({ error: 'Admin access required' });
  }
  next();
}

export const isAdmin = requireAdmin;

export function requireRestaurantAdmin(req, res, next) {
  if (req.user?.role !== 'restaurant_admin') {
    return res.status(403).json({ error: 'Restaurant panel access required' });
  }
  const ids = getManagedRestaurantIdStrings(req);
  if (!ids.length) {
    return res.status(403).json({ error: 'No restaurant is assigned to this account' });
  }
  next();
}

export function requireRider(req, res, next) {
  if (req.user?.role !== 'rider') {
    return res.status(403).json({ error: 'Rider access required' });
  }
  next();
}
