import http from 'http';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { sanitizeInput } from './middleware/sanitize.js';
import path from 'path';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';
import { initDatabase } from './db.js';
import { initSocket } from './socket.js';
import { startCourierSimulation } from './lib/courierSimulation.js';
import { getAllowedOrigins } from './lib/allowedOrigins.js';

import authRoutes from './routes/auth.js';
import restaurantRoutes from './routes/restaurants.js';
import orderRoutes from './routes/orders.js';
import adminRoutes from './routes/admin.js';
import addressRoutes from './routes/addresses.js';
import reviewRoutes from './routes/reviews.js';
import recommendationRoutes from './routes/recommendations.js';
import deliveryRoutes from './routes/delivery.js';
import paymentsRouter, { handleStripeWebhook } from './routes/payments.js';
import restaurantPanelRoutes from './routes/restaurantPanel.js';
import riderRoutes from './routes/rider.js';
import cartRoutes from './routes/cart.js';
import favoritesRoutes from './routes/favorites.js';
import notificationsRoutes from './routes/notifications.js';
import couponsRouter, { restaurantCouponRoutes, adminCouponRoutes } from './routes/coupons.js';
import configRoutes from './routes/config.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const server = http.createServer(app);
initSocket(server);

const PORT = process.env.PORT || 3001;

const corsOrigins = getAllowedOrigins();

// ─── Middleware ──────────────────────────────────────────────────
app.use(helmet({
  contentSecurityPolicy: false,
  crossOriginEmbedderPolicy: false,
}));
app.use(cors({
  origin: corsOrigins,
  credentials: true,
}));
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 40,
  message: { error: 'Too many attempts. Try again later.' },
});
const isProduction = process.env.NODE_ENV === 'production';
const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: Number(process.env.API_RATE_LIMIT_MAX) || (isProduction ? 200 : 1500),
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests. Slow down.' },
  skip: (req) => {
    if (isProduction) return false;
    const ip = String(req.ip || '');
    return ip === '127.0.0.1' || ip === '::1' || ip === '::ffff:127.0.0.1';
  },
});
app.use('/api/auth/login', authLimiter);
app.use('/api/auth/register', authLimiter);
app.use('/api/', apiLimiter);
app.post(
  '/api/payments/webhook',
  express.raw({ type: 'application/json' }),
  (req, res, next) => {
    handleStripeWebhook(req, res).catch(next);
  }
);
app.use(express.json({ limit: '10mb' }));
app.use(sanitizeInput);

// ─── Request logging ─────────────────────────────────────────────
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const duration = Date.now() - start;
    const statusColor = res.statusCode >= 400 ? '\x1b[31m' : res.statusCode >= 300 ? '\x1b[33m' : '\x1b[32m';
    console.log(`${statusColor}${req.method}\x1b[0m ${req.originalUrl} → ${res.statusCode} (${duration}ms)`);
  });
  next();
});

// ─── Routes ──────────────────────────────────────────────────────
app.use('/api/auth', authRoutes);
app.use('/api/restaurants', restaurantRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/addresses', addressRoutes);
app.use('/api/reviews', reviewRoutes);
app.use('/api/recommendations', recommendationRoutes);
app.use('/api/delivery', deliveryRoutes);
app.use('/api/payments', paymentsRouter);
app.use('/api/restaurant', restaurantPanelRoutes);
app.use('/api/rider', riderRoutes);
app.use('/api/cart', cartRoutes);
app.use('/api/favorites', favoritesRoutes);
app.use('/api/notifications', notificationsRoutes);
app.use('/api/coupons', couponsRouter);
app.use('/api/config', configRoutes);
app.use('/api/restaurant/coupons', restaurantCouponRoutes);
app.use('/api/admin/coupons', adminCouponRoutes);

app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
  });
});

app.use('/api', (req, res) => {
  res.status(404).json({ error: 'API route not found' });
});

// ─── Serve static files from React build ─────────────────────────
app.use(express.static(path.join(__dirname, '../dist')));

// ─── Handle client-side routing ──────────────────────────────────
app.get(/^\/(?!api).*/, (req, res) => {
  res.sendFile(path.join(__dirname, '../dist/index.html'));
});

// ─── Global error handler ────────────────────────────────────────
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ error: 'Internal server error' });
});

// ─── Start (after DB init) ───────────────────────────────────────
function shutdown(signal) {
  return new Promise((resolve) => {
    server.close(() => {
      console.log(`\n🛑 Server closed (${signal})`);
      resolve();
    });
    setTimeout(resolve, 2000);
  });
}

async function start() {
  await initDatabase();
  startCourierSimulation(12_000);

  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.error(
        `\n❌ Port ${PORT} is already in use. Stop the other API process, or set PORT=3002 in server/.env\n`,
      );
    } else {
      console.error('Server error:', err);
    }
    process.exit(1);
  });

  server.listen(PORT, '0.0.0.0', () => {
    const extra = (process.env.CORS_ORIGINS || '').split(',').filter(Boolean).length;
    console.log(`\n🚀 Zesty API + WebSocket at http://localhost:${PORT}`);
    console.log(`📡 Health: http://localhost:${PORT}/api/health`);
    console.log(`🔌 Socket.io path: /socket.io (CORS matches Express + ${extra} extra origin(s) from CORS_ORIGINS)`);
    console.log(`🔑 Admin: admin@zesty.com / admin123`);
    console.log(`🍳 Restaurant panel (if DB seeded empty): restaurant@zesty.com / ZestyRestaurant!123\n`);
  });
}

process.once('SIGINT', async () => {
  await shutdown('SIGINT');
  process.exit(0);
});
process.once('SIGTERM', async () => {
  await shutdown('SIGTERM');
  process.exit(0);
});
/** Nodemon restart — release port before the new process starts */
process.once('SIGUSR2', async () => {
  await shutdown('SIGUSR2');
  process.kill(process.pid, 'SIGUSR2');
});

start().catch(err => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
