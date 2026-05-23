import { Router } from 'express';
import mongoose from 'mongoose';
import { Coupon } from '../db.js';
import { authenticate, requireAdmin, requireRestaurantAdmin, resolveOutletRestaurantId } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { applyCouponDiscount } from '../lib/orderPricing.js';

const router = Router();

/** Validate coupon for checkout (customer) */
router.post('/validate', authenticate, asyncHandler(async (req, res) => {
  const { code, restaurantId, subtotal } = req.body || {};
  if (!code?.trim()) return res.status(400).json({ error: 'Coupon code required' });

  const coupon = await Coupon.findOne({
    code: String(code).trim().toUpperCase(),
    is_active: true,
  }).lean();

  if (!coupon) return res.status(404).json({ error: 'Invalid coupon code' });

  if (coupon.restaurant_id && restaurantId && coupon.restaurant_id.toString() !== String(restaurantId)) {
    return res.status(400).json({ error: 'Coupon not valid for this restaurant' });
  }

  if (coupon.usage_limit != null && coupon.used_count >= coupon.usage_limit) {
    return res.status(400).json({ error: 'Coupon usage limit reached' });
  }

  try {
    const { discount, couponCode } = applyCouponDiscount(Number(subtotal) || 0, coupon);
    res.json({
      valid: true,
      code: couponCode,
      discount,
      description: coupon.description,
      discountType: coupon.discount_type,
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
}));

/** Restaurant panel — list/create coupons for active outlet */
const restaurantRouter = Router();
restaurantRouter.use(authenticate, requireRestaurantAdmin);

restaurantRouter.get('/', asyncHandler(async (req, res) => {
  const rid = resolveOutletRestaurantId(req);
  if (!rid) return res.status(403).json({ error: 'No outlet selected' });
  const coupons = await Coupon.find({ restaurant_id: rid }).sort({ createdAt: -1 }).lean();
  res.json({ coupons });
}));

restaurantRouter.post('/', asyncHandler(async (req, res) => {
  const rid = resolveOutletRestaurantId(req);
  if (!rid) return res.status(403).json({ error: 'No outlet selected' });
  const b = req.body || {};
  const code = String(b.code || '').trim().toUpperCase();
  if (!code) return res.status(400).json({ error: 'code required' });

  const coupon = await Coupon.create({
    code,
    restaurant_id: rid,
    description: b.description || '',
    discount_type: b.discountType === 'flat' ? 'flat' : 'percent',
    discount_value: Number(b.discountValue) || 10,
    max_discount: b.maxDiscount != null ? Number(b.maxDiscount) : null,
    min_order: Number(b.minOrder) || 0,
    is_active: b.isActive !== false,
    valid_from: b.validFrom ? new Date(b.validFrom) : null,
    valid_until: b.validUntil ? new Date(b.validUntil) : null,
    usage_limit: b.usageLimit != null ? Number(b.usageLimit) : null,
  });

  res.status(201).json({ coupon });
}));

restaurantRouter.patch('/:id', asyncHandler(async (req, res) => {
  const rid = resolveOutletRestaurantId(req);
  const coupon = await Coupon.findOne({ _id: req.params.id, restaurant_id: rid });
  if (!coupon) return res.status(404).json({ error: 'Coupon not found' });
  const b = req.body || {};
  if (b.isActive !== undefined) coupon.is_active = Boolean(b.isActive);
  if (b.description !== undefined) coupon.description = b.description;
  await coupon.save();
  res.json({ coupon });
}));

/** Admin — platform-wide coupons */
const adminRouter = Router();
adminRouter.use(authenticate, requireAdmin);

adminRouter.get('/', asyncHandler(async (req, res) => {
  const coupons = await Coupon.find().sort({ createdAt: -1 }).limit(100).lean();
  res.json({ coupons });
}));

adminRouter.post('/', asyncHandler(async (req, res) => {
  const b = req.body || {};
  const code = String(b.code || '').trim().toUpperCase();
  if (!code) return res.status(400).json({ error: 'code required' });
  const coupon = await Coupon.create({
    code,
    restaurant_id: b.restaurantId && mongoose.Types.ObjectId.isValid(b.restaurantId)
      ? new mongoose.Types.ObjectId(b.restaurantId)
      : null,
    description: b.description || '',
    discount_type: b.discountType === 'flat' ? 'flat' : 'percent',
    discount_value: Number(b.discountValue) || 10,
    max_discount: b.maxDiscount != null ? Number(b.maxDiscount) : null,
    min_order: Number(b.minOrder) || 0,
    is_active: true,
  });
  res.status(201).json({ coupon });
}));

export { restaurantRouter as restaurantCouponRoutes, adminRouter as adminCouponRoutes };
export default router;
