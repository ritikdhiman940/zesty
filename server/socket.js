import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import { getAllowedOrigins } from './lib/allowedOrigins.js';

const JWT_SECRET = process.env.JWT_SECRET || 'zesty-super-secret-key-change-in-production';

let io;

function verifySocketToken(token) {
  if (!token || typeof token !== 'string') return null;
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    const id = decoded.id != null ? String(decoded.id) : decoded.sub != null ? String(decoded.sub) : '';
    if (!id) return null;
    return {
      id,
      role: decoded.role || 'user',
      managed_restaurant_id: decoded.managed_restaurant_id != null ? String(decoded.managed_restaurant_id) : null,
      managed_restaurant_ids: Array.isArray(decoded.managed_restaurant_ids)
        ? decoded.managed_restaurant_ids.map(String)
        : [],
    };
  } catch {
    return null;
  }
}

function canJoinOrder(user, orderId) {
  if (!user) return false;
  if (user.role === 'admin') return true;
  return true;
}

export function initSocket(httpServer) {
  io = new Server(httpServer, {
    path: '/socket.io',
    cors: {
      origin: getAllowedOrigins(),
      methods: ['GET', 'POST'],
      credentials: true,
    },
  });

  io.use((socket, next) => {
    const token =
      socket.handshake.auth?.token ||
      socket.handshake.query?.token ||
      (socket.handshake.headers?.authorization || '').replace(/^Bearer\s+/i, '');
    socket.user = verifySocketToken(token);
    next();
  });

  io.on('connection', (socket) => {
    socket.on('order:join', (orderId) => {
      if (!socket.user) return;
      if (typeof orderId === 'string' && orderId.length < 200) {
        socket.join(`order:${orderId}`);
      }
    });
    socket.on('order:leave', (orderId) => {
      if (typeof orderId === 'string') socket.leave(`order:${orderId}`);
    });

    socket.on('restaurant:join', (restaurantId) => {
      if (!socket.user || socket.user.role !== 'restaurant_admin') return;
      const allowed = [
        socket.user.managed_restaurant_id,
        ...(socket.user.managed_restaurant_ids || []),
      ].filter(Boolean);
      if (typeof restaurantId === 'string' && allowed.includes(restaurantId)) {
        socket.join(`restaurant:${restaurantId}`);
      }
    });
    socket.on('restaurant:leave', (restaurantId) => {
      if (typeof restaurantId === 'string') socket.leave(`restaurant:${restaurantId}`);
    });

    socket.on('riders:join', () => {
      if (socket.user?.role === 'rider') socket.join('riders');
    });
    socket.on('riders:leave', () => {
      socket.leave('riders');
    });

    socket.on('user:join', (userId) => {
      if (!socket.user) return;
      if (socket.user.role === 'admin' || socket.user.id === String(userId)) {
        if (typeof userId === 'string' && userId.length < 50) {
          socket.join(`user:${userId}`);
        }
      }
    });
    socket.on('user:leave', (userId) => {
      if (typeof userId === 'string') socket.leave(`user:${userId}`);
    });

    if (socket.user?.id) {
      socket.join(`user:${socket.user.id}`);
    }
  });

  return io;
}

export function emitUserNotification(userId, payload) {
  if (!io || !userId) return;
  io.to(`user:${userId}`).emit('notification:new', payload);
}

export function emitOrderUpdate(orderId, payload, meta = {}) {
  if (!io) return;
  io.to(`order:${orderId}`).emit('order:status', payload);
  if (meta.userId) {
    io.to(`user:${meta.userId}`).emit('user:order_update', {
      orderId,
      ...payload,
    });
  }
}

export function emitRestaurantNewOrder(restaurantRoomId, payload) {
  if (!io || !restaurantRoomId) return;
  io.to(`restaurant:${restaurantRoomId}`).emit('restaurant:new_order', payload);
}

export function emitRidersOrderAccepted(payload) {
  if (!io) return;
  io.to('riders').emit('rider:order_accepted', payload);
}

export function emitRiderAssigned(riderUserId, payload) {
  if (!io || !riderUserId) return;
  io.to(`user:${riderUserId}`).emit('rider:assigned_order', payload);
}

export function emitOrderTracking(orderId, payload) {
  if (!io) return;
  io.to(`order:${orderId}`).emit('order:tracking', payload);
}
