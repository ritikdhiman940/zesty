import { Notification } from '../db.js';
import { emitUserNotification } from '../socket.js';

/**
 * Persist an in-app notification and push via Socket.io.
 * @param {string} userId
 * @param {{ type?: string, title: string, body?: string, link?: string, meta?: object }} payload
 */
export async function createNotification(userId, payload) {
  if (!userId) return null;
  const doc = await Notification.create({
    user_id: userId,
    type: payload.type || 'info',
    title: payload.title,
    body: payload.body || '',
    link: payload.link || '',
    meta: payload.meta || {},
  });
  const n = {
    id: doc._id.toString(),
    type: doc.type,
    title: doc.title,
    body: doc.body,
    link: doc.link,
    read: false,
    createdAt: doc.createdAt,
  };
  emitUserNotification(String(userId), n);
  return n;
}
