import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';

// Load environment variables
dotenv.config();

const MONGODB_URL = process.env.MONGODB_URL || 'mongodb://localhost:27017/zesty';

// ─── Mongoose Models ─────────────────────────────────────────────
const userSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  password_hash: { type: String, required: true },
  phone: { type: String, default: '' },
  avatar: { type: String, default: '' },
  role: { type: String, default: 'user' },
  /** When role is restaurant_admin, this is the restaurant they manage */
  managed_restaurant_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Restaurant',
    default: null,
  },
  /** Multi-outlet: additional venues this manager can switch between (tablet + panel). */
  managed_restaurant_ids: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Restaurant',
  }],
  /** Delivery partner profile (role === 'rider') */
  rider_vehicle: { type: String, default: '' },
  rider_license_id: { type: String, default: '' },
  /** pending | verified | rejected */
  rider_kyc_status: { type: String, default: 'none' },
  loyalty_points: { type: Number, default: 0 },
  /** dark | light | system */
  theme_preference: { type: String, default: 'dark' },
  last_location: {
    lat: { type: Number, default: null },
    lng: { type: Number, default: null },
    label: { type: String, default: '' },
    updated_at: { type: Date, default: null },
  },
  /** Platform block — cannot login when true */
  is_blocked: { type: Boolean, default: false },
  /** Rider: online and available for assignment */
  rider_is_online: { type: Boolean, default: false },
  rider_document_urls: { type: [String], default: [] },
  rider_total_earnings: { type: Number, default: 0 },
  rider_completed_deliveries: { type: Number, default: 0 },
}, { timestamps: true });

userSchema.index({ role: 1, rider_kyc_status: 1 });

const restaurantSchema = new mongoose.Schema({
  name: { type: String, required: true },
  cuisine: { type: String, required: true },
  rating: { type: Number, default: 0 },
  delivery_time: String,
  delivery_fee: { type: Number, default: 0 },
  min_order: { type: Number, default: 0 },
  image: String,
  banner: String,
  is_open: { type: Boolean, default: true },
  tags: [String],
  description: String,
  address: String,
  /** e.g. "Andheri West" — shown in partner apps for multi-outlet */
  outlet_label: { type: String, default: '' },
  /** Same value across outlets = one brand / chain in reports */
  outlet_group_id: { type: String, default: '' },
  /** Partner KYC: none | pending | verified | rejected */
  kyc_status: { type: String, default: 'none' },
  kyc_gst: { type: String, default: '' },
  kyc_business_name: { type: String, default: '' },
  kyc_submitted_at: { type: Date, default: null },
  kyc_notes: { type: String, default: '' },
  /** Optional coordinates for “near me” (Compass: geo_lat, geo_lng) */
  geo_lat: { type: Number, default: null },
  geo_lng: { type: Number, default: null },
  /** Opening hours e.g. { mon: { open: '09:00', close: '23:00' }, ... } */
  opening_hours: { type: mongoose.Schema.Types.Mixed, default: {} },
  /** Platform commission % taken from this restaurant (admin) */
  commission_percent: { type: Number, default: 15 },
});

restaurantSchema.index({ cuisine: 1, is_open: 1 });
restaurantSchema.index({ geo_lat: 1, geo_lng: 1 });

const menuCategorySchema = new mongoose.Schema({
  restaurant_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant', required: true },
  name: { type: String, required: true },
  sort_order: { type: Number, default: 0 },
});

const menuItemSchema = new mongoose.Schema({
  category_id: { type: mongoose.Schema.Types.ObjectId, ref: 'MenuCategory', required: true },
  restaurant_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant', required: true },
  name: { type: String, required: true },
  price: { type: Number, required: true },
  description: String,
  image: String,
  rating: { type: Number, default: 0 },
  is_bestseller: { type: Boolean, default: false },
  is_veg: { type: Boolean, default: true },
  /** When false, item is hidden from customer menus (out of stock / paused). */
  is_available: { type: Boolean, default: true },
});

menuItemSchema.index({ restaurant_id: 1, is_available: 1 });
menuItemSchema.index({ name: 'text', description: 'text' });

const addressSchema = new mongoose.Schema({
  user_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  label: { type: String, default: 'Home' },
  address: { type: String, required: true },
  is_default: { type: Boolean, default: false },
}, { timestamps: true });

const orderSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  user_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  restaurant_name: String,
  subtotal: Number,
  tax: Number,
  delivery_fee: Number,
  total: Number,
  status: { type: String, default: 'confirmed' },
  payment_method: String,
  delivery_address: String,
  delivery_instructions: String,
  estimated_delivery: String,
  /** predicted minutes (ML-style heuristic) */
  eta_minutes: { type: Number, default: 35 },
  restaurant_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant', default: null },
  /** cod | paid | pending | failed — omit default so each create sets explicitly */
  payment_status: { type: String },
  stripe_checkout_session_id: { type: String, default: '' },
  stripe_payment_intent_id: { type: String, default: '' },
  delivery_lat: { type: Number, default: null },
  delivery_lng: { type: Number, default: null },
  /** Live courier position (updated while status is on_the_way) */
  courier_lat: { type: Number, default: null },
  courier_lng: { type: Number, default: null },
  /** 0–1 along restaurant → destination segment */
  courier_progress: { type: Number, default: null },
  tracking_updated_at: { type: Date, default: null },
  /** Assigned delivery partner (user role rider) */
  rider_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  coupon_code: { type: String, default: '' },
  discount: { type: Number, default: 0 },
  /** picked | on_the_way — granular delivery phase */
  delivery_phase: { type: String, default: '' },
}, { timestamps: { createdAt: 'placed_at', updatedAt: true } });

orderSchema.index({ user_id: 1, placed_at: -1 });
orderSchema.index({ restaurant_id: 1, status: 1 });
orderSchema.index({ rider_id: 1, status: 1 });

const paymentSchema = new mongoose.Schema(
  {
    order_id: { type: String, required: true, unique: true },
    user_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    /** stripe | cod */
    provider: { type: String, required: true },
    amount_inr: { type: Number, required: true },
    currency: { type: String, default: 'INR' },
    /**
     * stripe: pending | succeeded | failed | cancelled
     * cod: cod (cash due on delivery)
     */
    status: { type: String, required: true },
    stripe_checkout_session_id: { type: String, default: '' },
    stripe_payment_intent_id: { type: String, default: '' },
  },
  { timestamps: true }
);

const orderItemSchema = new mongoose.Schema({
  order_id: String,
  menu_item_id: { type: mongoose.Schema.Types.ObjectId, ref: 'MenuItem', default: null },
  item_name: String,
  item_price: Number,
  quantity: { type: Number, default: 1 },
});

orderItemSchema.index({ order_id: 1 });

const orderStatusHistorySchema = new mongoose.Schema({
  order_id: String,
  status: String,
  label: String,
}, { timestamps: { createdAt: 'created_at', updatedAt: false } });

const reviewSchema = new mongoose.Schema({
  user_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  restaurant_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant', required: true },
  rating: { type: Number, required: true, min: 1, max: 5 },
  comment: { type: String, default: '' },
}, { timestamps: true });

/** Aggregated item affinity for “AI” recommendations (updated on each order) */
const userTasteSchema = new mongoose.Schema({
  user_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
  item_scores: { type: mongoose.Schema.Types.Mixed, default: {} },
}, { timestamps: true });

/** Server-side cart (one per user) */
const cartSchema = new mongoose.Schema({
  user_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
  restaurant_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant', default: null },
  restaurant_name: { type: String, default: '' },
  items: [{
    menu_item_id: { type: mongoose.Schema.Types.ObjectId, ref: 'MenuItem' },
    name: String,
    price: Number,
    quantity: { type: Number, default: 1 },
    image: String,
    is_veg: Boolean,
  }],
}, { timestamps: true });

const favoriteSchema = new mongoose.Schema({
  user_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  restaurant_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant', default: null },
  menu_item_id: { type: mongoose.Schema.Types.ObjectId, ref: 'MenuItem', default: null },
}, { timestamps: true });
favoriteSchema.index({ user_id: 1, restaurant_id: 1 }, { unique: true, partialFilterExpression: { menu_item_id: null } });
favoriteSchema.index({ user_id: 1, menu_item_id: 1 }, { unique: true, partialFilterExpression: { menu_item_id: { $type: 'objectId' } } });

const notificationSchema = new mongoose.Schema({
  user_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  type: { type: String, default: 'info' },
  title: { type: String, required: true },
  body: { type: String, default: '' },
  link: { type: String, default: '' },
  read: { type: Boolean, default: false },
  meta: { type: mongoose.Schema.Types.Mixed, default: {} },
}, { timestamps: true });
notificationSchema.index({ user_id: 1, createdAt: -1 });

const couponSchema = new mongoose.Schema({
  code: { type: String, required: true, unique: true, uppercase: true, trim: true },
  restaurant_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant', default: null },
  description: { type: String, default: '' },
  discount_type: { type: String, enum: ['percent', 'flat'], default: 'percent' },
  discount_value: { type: Number, required: true },
  max_discount: { type: Number, default: null },
  min_order: { type: Number, default: 0 },
  is_active: { type: Boolean, default: true },
  valid_from: { type: Date, default: null },
  valid_until: { type: Date, default: null },
  usage_limit: { type: Number, default: null },
  used_count: { type: Number, default: 0 },
}, { timestamps: true });

const platformSettingsSchema = new mongoose.Schema({
  key: { type: String, required: true, unique: true },
  value: { type: mongoose.Schema.Types.Mixed, default: {} },
}, { timestamps: true });

// ─── Models ──────────────────────────────────────────────────────
export const User = mongoose.model('User', userSchema);
export const Restaurant = mongoose.model('Restaurant', restaurantSchema);
export const MenuCategory = mongoose.model('MenuCategory', menuCategorySchema);
export const MenuItem = mongoose.model('MenuItem', menuItemSchema);
export const Address = mongoose.model('Address', addressSchema);
export const Order = mongoose.model('Order', orderSchema);
export const OrderItem = mongoose.model('OrderItem', orderItemSchema);
export const OrderStatusHistory = mongoose.model('OrderStatusHistory', orderStatusHistorySchema);
export const Payment = mongoose.model('Payment', paymentSchema);
export const Review = mongoose.model('Review', reviewSchema);
export const UserTaste = mongoose.model('UserTaste', userTasteSchema);
export const Cart = mongoose.model('Cart', cartSchema);
export const Favorite = mongoose.model('Favorite', favoriteSchema);
export const Notification = mongoose.model('Notification', notificationSchema);
export const Coupon = mongoose.model('Coupon', couponSchema);
export const PlatformSettings = mongoose.model('PlatformSettings', platformSettingsSchema);

// ─── Database Connection ─────────────────────────────────────────
export async function initDatabase() {
  try {
    console.log('🔄 Connecting to MongoDB...');
    await mongoose.connect(MONGODB_URL, {
      serverSelectionTimeoutMS: 5000, // Timeout after 5s instead of 30s
    });
    console.log('📡 Connected to MongoDB');

    const needsAvailFix = await MenuItem.countDocuments({
      $or: [{ is_available: { $exists: false } }, { is_available: null }],
    });
    if (needsAvailFix > 0) {
      await MenuItem.updateMany(
        { $or: [{ is_available: { $exists: false } }, { is_available: null }] },
        { $set: { is_available: true } },
      );
    }

    // Seed data
    await seedDatabase();
    /** Demo rider is only created inside seed when DB was empty; create if missing (fixes rider login on existing DBs). */
    await ensureDemoRiderExists();
  } catch (error) {
    console.error('❌ MongoDB connection error:', error.message);
    console.log('⚠️  Server will start without database connection');
    console.log('💡 Make sure MongoDB is running and accessible');
    // Don't throw error - let server start anyway
  }
}

// ─── Seed data ───────────────────────────────────────────────────
// Restaurants and menus are expected in MongoDB (e.g. via Compass).
// Optional sample data: from server folder run `npm run seed`.
async function seedDatabase() {
  if (mongoose.connection.readyState !== 1) return;

  const userCount = await User.countDocuments();
  if (userCount > 0) return;

  console.log('🌱 Creating default admin user. Add restaurants in MongoDB Compass (collections: restaurants, menucategories, menuitems).');
  const adminHash = bcrypt.hashSync('admin123', 10);
  await User.create({
    name: 'Admin',
    email: 'admin@zesty.com',
    password_hash: adminHash,
    phone: '+91 98765 43210',
    avatar: 'A',
    role: 'admin',
  });
  console.log('✅ Admin: admin@zesty.com / admin123');

  const firstRest = await Restaurant.findOne().sort({ _id: 1 });
  if (firstRest) {
    const restHash = bcrypt.hashSync('ZestyRestaurant!123', 10);
    await User.create({
      name: `${firstRest.name} — Manager`,
      email: 'restaurant@zesty.com',
      password_hash: restHash,
      avatar: 'R',
      role: 'restaurant_admin',
      managed_restaurant_id: firstRest._id,
    });
    console.log(`✅ Restaurant panel: restaurant@zesty.com / ZestyRestaurant!123 → ${firstRest.name}`);

    const secondRest = await Restaurant.findOne({ _id: { $ne: firstRest._id } }).sort({ _id: 1 });
    if (secondRest) {
      const groupId = `chain-${firstRest._id.toString().slice(-6)}`;
      await Restaurant.updateMany(
        { _id: { $in: [firstRest._id, secondRest._id] } },
        { $set: { outlet_group_id: groupId } },
      );
      await Restaurant.findByIdAndUpdate(firstRest._id, { $set: { outlet_label: 'Flagship' } });
      await Restaurant.findByIdAndUpdate(secondRest._id, { $set: { outlet_label: 'Express' } });
      await User.updateOne(
        { email: 'restaurant@zesty.com' },
        {
          $addToSet: { managed_restaurant_ids: secondRest._id },
        },
      );
      console.log(`✅ Multi-outlet demo: manager also has ${secondRest.name} (switch outlet in panel header)`);
    }

    const riderHash = bcrypt.hashSync('ZestyRider!123', 10);
    await User.create({
      name: 'Demo Rider',
      email: 'rider@zesty.com',
      password_hash: riderHash,
      avatar: '🏍',
      role: 'rider',
      rider_vehicle: 'Motorbike',
      rider_license_id: 'DL-12-DEMO-0001',
      rider_kyc_status: 'verified',
    });
    console.log('✅ Rider app: rider@zesty.com / ZestyRider!123 (KYC verified)');
  } else {
    console.log('ℹ️  No restaurant in DB yet — add one, then create a user with role restaurant_admin + managed_restaurant_id');
  }
}

/** Ensures rider@zesty.com exists so demo login works even when users were seeded without this account. */
async function ensureDemoRiderExists() {
  if (mongoose.connection.readyState !== 1) return;
  const exists = await User.findOne({ email: { $regex: /^rider@zesty\.com$/i } });
  if (exists) return;
  const riderHash = bcrypt.hashSync('ZestyRider!123', 10);
  await User.create({
    name: 'Demo Rider',
    email: 'rider@zesty.com',
    password_hash: riderHash,
    avatar: '🏍',
    role: 'rider',
    rider_vehicle: 'Motorbike',
    rider_license_id: 'DL-12-DEMO-0001',
    rider_kyc_status: 'verified',
  });
  console.log('✅ Demo rider created (was missing): rider@zesty.com / ZestyRider!123');
}

