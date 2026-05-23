import { useEffect, useState, useCallback, useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Package, ChefHat, Bike, CheckCircle, Clock, MapPin, AlertCircle } from 'lucide-react';
import { useOrders } from '../context/OrderContext';
import { useOrderTracking } from '../hooks/useOrderTracking';
import OrderTrackingMap from '../components/OrderTrackingMap.jsx';
import api from '../utils/api';

const statusSteps = [
  { key: 'confirmed', label: 'Order Confirmed', icon: Package, desc: 'Your order has been received' },
  { key: 'accepted', label: 'Accepted by restaurant', icon: Package, desc: 'The restaurant accepted your order' },
  { key: 'preparing', label: 'Preparing', icon: ChefHat, desc: 'Restaurant is preparing your food' },
  { key: 'on_the_way', label: 'On The Way', icon: Bike, desc: 'Your order is out for delivery' },
  { key: 'delivered', label: 'Delivered', icon: CheckCircle, desc: 'Enjoy your meal!' },
];

export default function TrackingPage() {
  const { orderId: routeOrderId } = useParams();
  const { orders, currentOrder, applyRemoteOrderUpdate, updateCourierPosition, loadOrders, setCurrentOrder } = useOrders();

  useEffect(() => {
    if (orders.length === 0) loadOrders();
  }, [orders.length, loadOrders]);

  useEffect(() => {
    if (!routeOrderId || !orders.length) return;
    const match = orders.find((o) => o.id === routeOrderId);
    if (match) setCurrentOrder(match);
  }, [routeOrderId, orders, setCurrentOrder]);

  const order = useMemo(() => {
    if (!orders.length) return null;
    if (routeOrderId) {
      const byRoute = orders.find((o) => o.id === routeOrderId);
      if (byRoute) return byRoute;
    }
    if (currentOrder?.id) {
      const match = orders.find((o) => o.id === currentOrder.id);
      if (match) return match;
    }
    const active = orders.find(
      (x) =>
        x.status !== 'delivered' &&
        x.status !== 'cancelled'
    );
    if (active) return active;
    return orders[0];
  }, [currentOrder, orders, routeOrderId]);

  const [liveStatus, setLiveStatus] = useState(null);
  const isAwaitingPayment = order?.status === 'pending_payment';
  const effectiveStatus = liveStatus || order?.status;

  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [timeLeft, setTimeLeft] = useState(35 * 60);
  const [liveCourier, setLiveCourier] = useState(null);

  /* Payment verified on another tab / webhook — refresh stuck pending_payment */
  useEffect(() => {
    if (!order?.id || order.status !== 'pending_payment') return;
    let cancelled = false;
    let attempts = 0;
    const maxAttempts = 45;
    const tick = async () => {
      if (cancelled || attempts >= maxAttempts) return;
      attempts += 1;
      try {
        const { order: fresh } = await api.getOrder(order.id);
        if (cancelled || !fresh) return;
        if (fresh.status !== 'pending_payment') {
          await loadOrders();
          setCurrentOrder(fresh);
        }
      } catch {
        /* ignore */
      }
    };
    tick();
    const interval = setInterval(tick, 2000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [order?.id, order?.status, loadOrders, setCurrentOrder]);

  /**
   * Refresh order state from the API — live WebSocket updates fail when the client
   * doesn’t reach the same host as Socket.IO (e.g. no Vite proxy, or VITE_SOCKET_ORIGIN unset in prod).
   * Polling keeps tracking in sync after restaurant / rider status changes.
   */
  useEffect(() => {
    if (!order?.id || isAwaitingPayment) return;
    if (order.status === 'delivered' || order.status === 'cancelled') return;
    let cancelled = false;
    const sync = async () => {
      if (cancelled) return;
      try {
        await loadOrders();
        if (!cancelled) setLiveStatus(null);
      } catch {
        /* ignore */
      }
    };
    sync();
    const interval = setInterval(sync, 5000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [order?.id, order?.status, isAwaitingPayment, loadOrders]);

  const onSocketStatus = useCallback(
    (payload) => {
      if (!payload?.status || !order?.id || payload.orderId !== order.id) return;
      setLiveStatus(payload.status);
      applyRemoteOrderUpdate(order.id, payload.status, payload.label || payload.status);
    },
    [order?.id, applyRemoteOrderUpdate]
  );

  const onCourierTracking = useCallback(
    (payload) => {
      if (!order?.id || payload.orderId !== order.id) return;
      const lat = payload.courierLat;
      const lng = payload.courierLng;
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
      setLiveCourier({ lat, lng });
      updateCourierPosition(order.id, lat, lng);
    },
    [order?.id, updateCourierPosition]
  );

  useOrderTracking(order?.id, { onStatus: onSocketStatus, onTracking: onCourierTracking });

  /* Sync ETA timer + server courier snapshot when the active order changes */
  useEffect(() => {
    if (!order) return;
    const etaSec = (order.etaMinutes || 35) * 60;
    setTimeLeft(etaSec);
    setLiveStatus(null);
    if (Number.isFinite(order.courierLat) && Number.isFinite(order.courierLng)) {
      setLiveCourier({ lat: order.courierLat, lng: order.courierLng });
    } else {
      setLiveCourier(null);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps -- snapshot fields only
  }, [order?.id, order?.courierLat, order?.courierLng, order?.etaMinutes]);

  useEffect(() => {
    if (!order || isAwaitingPayment) {
      setCurrentStepIndex(-1);
      return;
    }
    const idx = statusSteps.findIndex((s) => s.key === effectiveStatus);
    setCurrentStepIndex(Math.max(0, idx >= 0 ? idx : 0));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [effectiveStatus, order?.id, isAwaitingPayment]);

  useEffect(() => {
    if (!order || effectiveStatus === 'delivered' || isAwaitingPayment) return;
    const t = setInterval(() => setTimeLeft((p) => (p > 0 ? p - 1 : 0)), 1000);
    return () => clearInterval(t);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [order?.id, effectiveStatus, isAwaitingPayment]);

  const fmt = (s) =>
    `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, '0')}`;

  const mapsQuery = encodeURIComponent(order?.address?.street || '');
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${mapsQuery}`;

  if (!order)
    return (
      <div className="min-h-[calc(100vh-72px)] flex items-center justify-center">
        <div className="text-center animate-fade-in-up">
          <span className="text-7xl block mb-4">📦</span>
          <h2 className="font-heading text-2xl font-bold mb-2">No Active Orders</h2>
          <p className="text-slate-400 mb-6">You don't have any orders to track.</p>
          <Link
            to="/restaurants"
            className="px-7 py-3 bg-gradient-primary text-white rounded-full font-semibold glow-shadow"
          >
            Order Now
          </Link>
        </div>
      </div>
    );

  return (
    <div className="py-10 min-h-[calc(100vh-72px)] animate-fade-in">
      <div className="max-w-7xl mx-auto px-6">
        <div className="mb-8">
          <h1 className="font-heading text-3xl font-extrabold">Order Tracking</h1>
          <p className="text-slate-400">
            Order ID: <strong className="text-white">{order.id}</strong>
          </p>
          {!isAwaitingPayment && (
            <p className="text-xs text-emerald-400/90 mt-1">● Live updates via WebSocket</p>
          )}
        </div>

        {isAwaitingPayment && (
          <div className="mb-6 flex items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-100">
            <AlertCircle className="shrink-0 mt-0.5" size={20} />
            <div>
              <p className="font-semibold text-amber-200">Awaiting payment</p>
              <p className="text-amber-100/90 mt-1">
                Finish paying in Stripe. After payment, this page will show live tracking. You can also open the
                success link from Stripe’s receipt email.
              </p>
              <Link to="/checkout" className="inline-block mt-2 text-primary font-semibold hover:underline">
                Back to checkout
              </Link>
            </div>
          </div>
        )}

        <div className="grid lg:grid-cols-[1fr_360px] gap-8">
          <div className="space-y-6">
            <div className="bg-dark-700 border border-dark-border rounded-2xl p-6 animate-fade-in-up">
              <div className="flex items-center gap-4 mb-4">
                <Clock size={24} className="text-primary" />
                <div>
                  <span className="block text-sm text-slate-500">
                    {isAwaitingPayment
                      ? 'Payment'
                      : effectiveStatus === 'delivered'
                        ? 'Delivered!'
                        : 'Estimated Delivery'}
                  </span>
                  <span className="block font-heading text-3xl font-bold text-primary">
                    {isAwaitingPayment
                      ? 'Stripe'
                      : effectiveStatus === 'delivered'
                        ? '✅ Complete'
                        : fmt(timeLeft)}
                  </span>
                </div>
              </div>
              {!isAwaitingPayment && effectiveStatus !== 'delivered' && currentStepIndex >= 0 && (
                <div className="h-1.5 bg-dark-900 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-primary to-primary-light rounded-full transition-all duration-1000"
                    style={{ width: `${((currentStepIndex + 1) / statusSteps.length) * 100}%` }}
                  />
                </div>
              )}
              {!isAwaitingPayment && effectiveStatus !== 'delivered' && timeLeft === 0 && (
                <p className="text-xs text-slate-500 mt-3 leading-relaxed">
                  The countdown was an estimate only. Your order completes when the restaurant and delivery steps show{' '}
                  <strong className="text-slate-400">Delivered</strong> — this page refreshes status every few seconds.
                </p>
              )}
            </div>

            {!isAwaitingPayment && currentStepIndex >= 0 && (
              <div
                className="bg-dark-700 border border-dark-border rounded-2xl p-6 space-y-0 animate-fade-in-up"
                style={{ animationDelay: '0.1s', animationFillMode: 'both' }}
              >
                {statusSteps.map((step, i) => {
                  const Icon = step.icon;
                  const done = i <= currentStepIndex;
                  const current = i === currentStepIndex;
                  return (
                    <div key={step.key} className="flex items-center gap-4 py-4 relative">
                      {i < statusSteps.length - 1 && (
                        <div
                          className={`absolute left-[19px] top-[52px] w-0.5 h-[calc(100%-32px)] transition-colors duration-500 ${done ? 'bg-emerald-500' : 'bg-dark-border'}`}
                        />
                      )}
                      <div
                        className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 z-10 border-2 transition-all duration-500 ${done ? 'bg-emerald-500/10 border-emerald-500 text-emerald-400' : current ? 'bg-primary/10 border-primary text-primary' : 'bg-dark-900 border-dark-border text-slate-500'}`}
                      >
                        <Icon size={20} />
                      </div>
                      <div className="flex-1">
                        <strong
                          className={`block text-sm transition-colors ${done ? 'text-emerald-400' : current ? 'text-primary' : 'text-slate-400'}`}
                        >
                          {step.label}
                        </strong>
                        <span className="text-xs text-slate-500">{step.desc}</span>
                      </div>
                      {current && effectiveStatus !== 'delivered' && (
                        <div className="relative w-3 h-3">
                          <div className="absolute inset-0 bg-primary rounded-full animate-ping opacity-75" />
                          <div className="absolute inset-0 bg-primary rounded-full" />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            <div
              className="bg-dark-700 border border-dark-border rounded-2xl p-4 animate-fade-in-up"
              style={{ animationDelay: '0.15s', animationFillMode: 'both' }}
            >
              <h3 className="font-heading font-bold text-sm mb-3 flex items-center gap-2">
                <MapPin size={16} className="text-primary" /> Live map
              </h3>
              <OrderTrackingMap
                restaurantLat={order.restaurantLat}
                restaurantLng={order.restaurantLng}
                deliveryLat={order.deliveryLat}
                deliveryLng={order.deliveryLng}
                courierLat={liveCourier?.lat}
                courierLng={liveCourier?.lng}
                deliveryAddress={order.address?.street || ''}
                restaurantName={order.restaurantName || ''}
              />
              <a
                href={mapsUrl}
                target="_blank"
                rel="noreferrer"
                className="mt-3 inline-block text-primary text-xs font-semibold hover:underline"
              >
                Open address in Google Maps app
              </a>
            </div>
          </div>

          <div className="lg:sticky lg:top-24 self-start">
            <div className="bg-dark-700 border border-dark-border rounded-2xl p-6">
              <h3 className="font-heading font-bold mb-1">Order Details</h3>
              <p className="text-slate-500 text-xs mb-4">
                from <strong className="text-slate-300">{order.restaurantName}</strong>
              </p>
              {order.items.map((it) => (
                <div key={it.id} className="flex justify-between py-1 text-xs text-slate-400">
                  <span>
                    {it.quantity}× {it.name}
                  </span>
                  <span>₹{((it.price || 0) * it.quantity).toFixed(0)}</span>
                </div>
              ))}
              <div className="h-px bg-dark-border my-3" />
              {Array.isArray(order.payments) && order.payments.length > 0 && (
                <div className="mb-3">
                  <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-1.5">Payment</h4>
                  {order.payments.map((p) => (
                    <div key={p.id} className="flex justify-between text-xs text-slate-400 py-0.5">
                      <span className="capitalize">{p.provider}</span>
                      <span>
                        {p.status} · ₹{Number(p.amountInr || 0).toFixed(0)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
              <div className="flex justify-between font-bold">
                <span>{isAwaitingPayment ? 'Total (due)' : 'Total Paid'}</span>
                <span className="text-primary">₹{Number(order.total || 0).toFixed(0)}</span>
              </div>
              <div className="h-px bg-dark-border my-3" />
              <h4 className="flex items-center gap-1 text-sm font-semibold mb-1">
                <MapPin size={14} /> Delivery Address
              </h4>
              <p className="text-slate-400 text-xs">{order.address?.street || 'Not provided'}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
