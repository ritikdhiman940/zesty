import { Router } from 'express';
import mongoose from 'mongoose';
import Stripe from 'stripe';
import {
  Order,
  OrderItem,
  Restaurant,
  Payment,
  MenuItem,
  Coupon,
} from '../db.js';
import { authenticate } from '../middleware/auth.js';
import { predictEtaMinutes } from '../lib/delivery.js';
import { geocodeAddress } from '../lib/geocode.js';
import { finalizeOrderAfterOnlinePayment } from '../lib/finalizeOrder.js';
import { validateAndPriceOrder, applyCouponDiscount } from '../lib/orderPricing.js';

function ownerUserId(req) {
  if (!mongoose.Types.ObjectId.isValid(req.user.id)) return null;
  return new mongoose.Types.ObjectId(req.user.id);
}

const router = Router();

function getStripe() {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) return null;
  return new Stripe(key);
}

const DEFAULT_APP_URL = process.env.PUBLIC_APP_URL || 'http://localhost:5173';

/** Stripe Checkout params for INR — UPI must be enabled in Dashboard → Payment methods */
function buildCheckoutPaymentOptions(paymentMethod) {
  const preferUpi = paymentMethod === 'upi';
  const useAutomatic = process.env.STRIPE_CHECKOUT_AUTOMATIC_PM !== '0';

  if (preferUpi) {
    return {
      payment_method_types: ['upi', 'card'],
      payment_method_options: { upi: {} },
    };
  }
  if (useAutomatic) {
    return { automatic_payment_methods: { enabled: true } };
  }
  return {
    payment_method_types: ['card', 'upi'],
    payment_method_options: { upi: {} },
  };
}

async function createStripeCheckoutSession(stripe, base, paymentMethod) {
  const paymentOpts = buildCheckoutPaymentOptions(paymentMethod);
  const sessionBase = {
    ...base,
    ...paymentOpts,
    phone_number_collection: { enabled: true },
    locale: 'auto',
  };

  try {
    return await stripe.checkout.sessions.create(sessionBase);
  } catch (err) {
    const msg = String(err.message || '');
    const upiRejected =
      paymentMethod === 'upi' &&
      (msg.includes('upi') || msg.includes('payment_method_types') || err.code === 'parameter_invalid_enum');

    if (upiRejected) {
      console.warn('Stripe UPI not available on this account, falling back to automatic_payment_methods:', msg);
      const { payment_method_types, payment_method_options, automatic_payment_methods, ...rest } = sessionBase;
      return stripe.checkout.sessions.create({
        ...rest,
        automatic_payment_methods: { enabled: true },
      });
    }
    throw err;
  }
}

/**
 * Stripe must redirect back to the same browser origin where the JWT lives.
 * Vite often uses 5174/5175 when 5173 is taken — clients send clientOrigin from window.location.origin.
 */
function trustedReturnBase(body) {
  const fallback = String(DEFAULT_APP_URL).replace(/\/$/, '');
  const raw = typeof body?.clientOrigin === 'string' ? body.clientOrigin.trim() : '';
  if (!raw) return fallback;
  let parsed;
  try {
    parsed = new URL(raw);
  } catch {
    return fallback;
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return fallback;
  const host = parsed.hostname;
  const localDev = host === 'localhost' || host === '127.0.0.1';
  let matchesEnv = false;
  try {
    matchesEnv = host === new URL(fallback).hostname;
  } catch {
    /* ignore */
  }
  if (!localDev && !matchesEnv) return fallback;
  return `${parsed.protocol}//${parsed.host}`;
}

router.get('/config', authenticate, (_req, res) => {
  const stripe = getStripe();
  res.json({
    stripeConfigured: Boolean(stripe),
    currency: 'inr',
    upiAvailable: Boolean(stripe),
    upiSetupHint:
      'In Stripe Dashboard → Settings → Payment methods, turn on UPI. Your account must accept INR. In test mode, pick UPI on Checkout and scan the test QR.',
  });
});

// ─── Create Stripe Checkout for card / UPI ───────────────────────
router.post('/create-checkout-session', authenticate, async (req, res) => {
  try {
    const stripe = getStripe();
    if (!stripe) {
      return res.status(503).json({ error: 'Stripe is not configured. Set STRIPE_SECRET_KEY in server/.env' });
    }

    const {
      items,
      restaurantName,
      address,
      paymentMethod,
      restaurantId,
      userLat,
      userLng,
      userEmail,
      couponCode,
    } = req.body;

    if (!['card', 'upi'].includes(paymentMethod)) {
      return res.status(400).json({ error: 'Checkout session is only for card or UPI payments' });
    }
    if (!items?.length) {
      return res.status(400).json({ error: 'Order must contain at least one item' });
    }

    const uid = ownerUserId(req);
    if (!uid) return res.status(400).json({ error: 'Invalid user id' });

    let ridStr =
      restaurantId && mongoose.Types.ObjectId.isValid(restaurantId) ? String(restaurantId) : null;
    if (!ridStr && items[0]) {
      const firstId = items[0].menuItemId || items[0].id;
      if (firstId && mongoose.Types.ObjectId.isValid(String(firstId))) {
        const mi = await MenuItem.findById(firstId).select('restaurant_id').lean();
        if (mi?.restaurant_id) ridStr = String(mi.restaurant_id);
      }
    }
    if (!ridStr) {
      return res.status(400).json({ error: 'restaurantId is required' });
    }

    let priced;
    try {
      priced = await validateAndPriceOrder(items, ridStr);
    } catch (e) {
      return res.status(e.status || 400).json({ error: e.message });
    }

    const restaurantDoc = priced.restaurant;
    let subtotal = priced.subtotal;
    let discount = 0;
    if (couponCode) {
      const coupon = await Coupon.findOne({ code: String(couponCode).trim().toUpperCase(), is_active: true }).lean();
      if (coupon) {
        try {
          const applied = applyCouponDiscount(subtotal, coupon);
          discount = applied.discount;
          if (discount > 0) await Coupon.updateOne({ _id: coupon._id }, { $inc: { used_count: 1 } });
        } catch (e) {
          return res.status(400).json({ error: e.message });
        }
      }
    }
    subtotal = Math.max(0, subtotal - discount);
    const tax = Math.round(subtotal * (Number(process.env.ORDER_TAX_RATE) || 0.05));
    const deliveryFee = priced.deliveryFee;
    const total = subtotal + tax + deliveryFee;

    const amountInPaise = Math.round(Number(total) * 100);
    if (!Number.isFinite(amountInPaise) || amountInPaise < 50) {
      return res.status(400).json({ error: 'Invalid total amount (minimum ₹0.50 for Stripe test mode)' });
    }

    const orderId = `ZST-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;

    let etaMinutes = 35;
    if (restaurantDoc) {
      const pendingOrders = await Order.countDocuments({
        status: { $in: ['confirmed', 'preparing', 'pending_payment'] },
        restaurant_name: restaurantDoc.name,
      });
      etaMinutes = predictEtaMinutes({
        userLat: userLat != null ? Number(userLat) : null,
        userLng: userLng != null ? Number(userLng) : null,
        restaurant: restaurantDoc,
        queueLoad: pendingOrders * 3,
      });
    }

    const estimatedDelivery = new Date(Date.now() + etaMinutes * 60 * 1000).toISOString();
    const rid = restaurantDoc?._id ?? null;
    const street = address?.street || '';
    const { lat: delivery_lat, lng: delivery_lng } = await geocodeAddress(street);

    await Order.create({
      id: orderId,
      user_id: uid,
      restaurant_name: restaurantName || restaurantDoc?.name || 'Restaurant',
      restaurant_id: rid,
      subtotal,
      tax,
      delivery_fee: deliveryFee,
      total,
      discount,
      status: 'pending_payment',
      payment_status: 'pending',
      payment_method: paymentMethod,
      delivery_address: street,
      delivery_instructions: address?.instructions || '',
      estimated_delivery: estimatedDelivery,
      eta_minutes: etaMinutes,
      delivery_lat,
      delivery_lng,
    });

    await OrderItem.insertMany(
      priced.items.map((item) => ({
        order_id: orderId,
        menu_item_id: item.menu_item_id,
        item_name: item.name,
        item_price: item.price,
        quantity: item.quantity,
      })),
    );

    await Payment.create({
      order_id: orderId,
      user_id: uid,
      provider: 'stripe',
      amount_inr: Number(total) || 0,
      currency: 'INR',
      status: 'pending',
    });

    const returnBase = trustedReturnBase(req.body);

    const session = await createStripeCheckoutSession(
      stripe,
      {
        mode: 'payment',
        customer_email: userEmail || undefined,
        client_reference_id: orderId,
        metadata: { order_id: orderId, user_id: String(req.user.id), payment_preference: paymentMethod },
        success_url: `${returnBase}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${returnBase}/checkout?cancelled=1`,
        line_items: [
          {
            price_data: {
              currency: 'inr',
              product_data: {
                name: `Zesty — ${restaurantName || 'Order'}`,
                description: `Order ${orderId} (${items.length} items)`,
              },
              unit_amount: amountInPaise,
            },
            quantity: 1,
          },
        ],
      },
      paymentMethod,
    );

    await Order.updateOne(
      { id: orderId },
      {
        $set: {
          stripe_checkout_session_id: session.id,
          stripe_payment_intent_id: session.payment_intent || '',
        },
      }
    );

    await Payment.updateOne(
      { order_id: orderId },
      {
        $set: {
          stripe_checkout_session_id: session.id,
          stripe_payment_intent_id: session.payment_intent || '',
        },
      }
    );

    res.json({ url: session.url, orderId, sessionId: session.id });
  } catch (err) {
    console.error('Stripe checkout error:', err);
    res.status(500).json({ error: err.message || 'Could not start payment' });
  }
});

// ─── After redirect: confirm payment if webhook not yet processed ──
router.get('/session-status', authenticate, async (req, res) => {
  try {
    const stripe = getStripe();
    const sessionId = String(req.query.session_id || '').trim();
    if (!stripe || !sessionId) {
      return res.status(400).json({ error: 'session_id required' });
    }

    const session = await stripe.checkout.sessions.retrieve(sessionId);
    const orderId = session.metadata?.order_id || session.client_reference_id;
    if (!orderId) {
      return res.status(400).json({ error: 'Invalid session' });
    }

    const uid =
      mongoose.Types.ObjectId.isValid(req.user.id) ? new mongoose.Types.ObjectId(req.user.id) : null;
    if (!uid) {
      return res.status(400).json({ error: 'Invalid user id' });
    }

    const order = await Order.findOne({ id: orderId, user_id: uid }).lean();
    if (!order) {
      return res.status(404).json({ error: 'Order not found' });
    }

    if (session.payment_status === 'paid') {
      await finalizeOrderAfterOnlinePayment(orderId);
      await Payment.updateOne(
        { order_id: orderId },
        {
          $set: {
            status: 'succeeded',
            stripe_checkout_session_id: session.id,
            stripe_payment_intent_id: session.payment_intent || '',
          },
        }
      );
    }

    let fresh = await Order.findOne({ id: orderId }).lean();
    if (session.payment_status === 'paid' && fresh?.status === 'pending_payment') {
      await finalizeOrderAfterOnlinePayment(orderId);
      fresh = await Order.findOne({ id: orderId }).lean();
    }

    res.json({
      paymentStatus: session.payment_status,
      orderId,
      orderStatus: fresh?.status,
      paid: fresh?.status === 'confirmed' && fresh?.payment_status === 'paid',
    });
  } catch (err) {
    console.error('Session status error:', err);
    res.status(500).json({ error: err.message || 'Could not verify payment' });
  }
});

export default router;

/** Raw-body Stripe webhook (mounted separately in index.js) */
export async function handleStripeWebhook(req, res) {
  const stripe = getStripe();
  const whSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!stripe || !whSecret) {
    return res.status(503).send('Stripe webhook not configured');
  }

  let event;
  try {
    event = stripe.webhooks.constructEvent(req.body, req.headers['stripe-signature'], whSecret);
  } catch (err) {
    console.error('Webhook signature error:', err.message);
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  if (event.type === 'checkout.session.completed') {
    const session = event.data.object;
    const orderId = session.metadata?.order_id || session.client_reference_id;
    if (orderId && session.payment_status === 'paid') {
      try {
        await finalizeOrderAfterOnlinePayment(orderId);
        await Order.updateOne(
          { id: orderId },
          {
            $set: {
              stripe_payment_intent_id: session.payment_intent || '',
            },
          }
        );
        await Payment.updateOne(
          { order_id: orderId },
          {
            $set: {
              status: 'succeeded',
              stripe_checkout_session_id: session.id,
              stripe_payment_intent_id: session.payment_intent || '',
            },
          }
        );
      } catch (e) {
        console.error('Finalize order webhook error:', e);
      }
    }
  }

  res.json({ received: true });
}
