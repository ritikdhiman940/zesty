import { useEffect, useRef } from 'react';
import { connectSocket } from '../utils/realtime';

export function useOrderTracking(orderId, handlers) {
  const isFn = typeof handlers === 'function';
  const onStatus = isFn ? handlers : handlers?.onStatus;
  const onTracking = isFn ? undefined : handlers?.onTracking;
  const statusRef = useRef(onStatus);
  const trackingRef = useRef(onTracking);
  statusRef.current = onStatus;
  trackingRef.current = onTracking;

  useEffect(() => {
    if (!orderId) return;

    const socket = connectSocket();
    const joinOrder = () => socket.emit('order:join', orderId);
    socket.on('connect', joinOrder);
    joinOrder();

    const onStatusMsg = (payload) => {
      statusRef.current?.(payload);
    };
    const onTrackMsg = (payload) => {
      if (!payload?.orderId || payload.orderId !== orderId) return;
      trackingRef.current?.(payload);
    };

    socket.on('order:status', onStatusMsg);
    socket.on('order:tracking', onTrackMsg);

    return () => {
      socket.emit('order:leave', orderId);
      socket.off('order:status', onStatusMsg);
      socket.off('order:tracking', onTrackMsg);
      socket.disconnect();
    };
  }, [orderId]);
}
