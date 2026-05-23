import { io } from 'socket.io-client';

/** Matches Vite proxy in dev; set `VITE_SOCKET_ORIGIN` in production if API is on another host. */
export const SOCKET_ORIGIN = import.meta.env.VITE_SOCKET_ORIGIN || '';

export function connectSocket() {
  const token = typeof localStorage !== 'undefined' ? localStorage.getItem('zesty_token') : null;
  return io(SOCKET_ORIGIN, {
    path: '/socket.io',
    transports: ['websocket', 'polling'],
    autoConnect: true,
    auth: token ? { token } : {},
  });
}
