import { useEffect } from 'react';
import { toast } from 'sonner';
import { useAuth } from '../context/AuthContext';
import { connectSocket } from '../utils/realtime';

function customerUserId(user) {
  if (!user) return '';
  const id = user._id ?? user.id;
  return id != null ? String(id) : '';
}

/**
 * Subscribes customers to `user:order_update` so order status popups appear app-wide
 * (not only on the tracking page).
 */
export default function CustomerOrderAlerts() {
  const { user, isAuthenticated, loading } = useAuth();

  useEffect(() => {
    if (loading || !isAuthenticated) return;
    const role = user?.role || 'user';
    if (role === 'admin' || role === 'restaurant_admin' || role === 'rider') return;

    const uid = customerUserId(user);
    if (!uid) return;

    const socket = connectSocket();
    const subscribe = () => {
      socket.emit('user:join', uid);
    };
    socket.on('connect', subscribe);
    subscribe();

    socket.on('user:order_update', (p) => {
      const label = p.label || p.status || 'Status updated';
      const prefix = p.orderId ? `${p.orderId} — ` : '';
      toast.success('Order update', {
        description: `${prefix}${label}`,
        duration: 8000,
      });
    });

    return () => {
      socket.off('user:order_update');
      socket.emit('user:leave', uid);
      socket.disconnect();
    };
  }, [loading, isAuthenticated, user]);

  return null;
}
