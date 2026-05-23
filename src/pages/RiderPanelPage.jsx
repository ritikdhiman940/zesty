import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { Bike, MapPin, PackageCheck, RefreshCw, User, AlertCircle, Power, IndianRupee, History } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api from '../utils/api';
import { connectSocket } from '../utils/realtime';

export default function RiderPanelPage() {
  const { user } = useAuth();
  const [orders, setOrders] = useState([]);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [busyId, setBusyId] = useState('');
  const [isOnline, setIsOnline] = useState(false);
  const [earnings, setEarnings] = useState(null);

  const load = useCallback(async () => {
    setErr('');
    try {
      const [me, o, earn] = await Promise.all([
        api.getRiderMe(),
        api.getRiderOrders(),
        api.getRiderEarnings().catch(() => ({ earnings: null })),
      ]);
      setMeta(me.rider);
      setIsOnline(Boolean(me.rider?.isOnline));
      setOrders(o.orders || []);
      setEarnings(earn.earnings);
    } catch (e) {
      setMeta(null);
      setOrders([]);
      setErr(e.message || 'Could not load rider app');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!meta?.id || !user) return;
    const uid = String(user._id ?? user.id ?? '');
    if (!uid) return;

    const socket = connectSocket();
    const onConnect = () => {
      socket.emit('riders:join');
      socket.emit('user:join', uid);
    };
    socket.on('connect', onConnect);
    onConnect();

    const onAccepted = (p) => {
      toast.success('Restaurant accepted an order', {
        description: p.label || `${p.restaurantName || 'Restaurant'} · ${p.orderId}`,
        duration: 9000,
      });
      load();
    };
    const onAssigned = (p) => {
      toast.success('New assignment', {
        description: p.label || `Order ${p.orderId}`,
        duration: 12_000,
      });
      load();
    };
    socket.on('rider:order_accepted', onAccepted);
    socket.on('rider:assigned_order', onAssigned);
    return () => {
      socket.off('rider:order_accepted', onAccepted);
      socket.off('rider:assigned_order', onAssigned);
      socket.emit('riders:leave');
      socket.emit('user:leave', uid);
      socket.disconnect();
    };
  }, [meta?.id, user, load]);

  const toggleOnline = async () => {
    try {
      const next = !isOnline;
      await api.setRiderAvailability(next);
      setIsOnline(next);
      toast.message(next ? 'You are online' : 'You are offline');
    } catch (e) {
      toast.error(e.message);
    }
  };

  const markPickup = async (orderId) => {
    setBusyId(orderId);
    try {
      await api.riderPostOrderAction(orderId, 'pickup');
      await load();
      toast.success('Marked as picked up — share location while en route');
    } catch (e) {
      toast.error(e.message || 'Action failed');
    } finally {
      setBusyId('');
    }
  };

  const markDelivered = async (orderId) => {
    setBusyId(orderId);
    try {
      await api.riderPostOrderAction(orderId, 'deliver');
      await load();
    } catch (e) {
      window.alert(e.message || 'Action failed');
    } finally {
      setBusyId('');
    }
  };

  const shareDemoLocation = async (orderId) => {
    if (!navigator.geolocation) {
      window.alert('Geolocation not available — use HTTPS or localhost');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          await api.riderPatchOrderLocation(orderId, pos.coords.latitude, pos.coords.longitude);
          window.alert('Location shared with customer tracking.');
        } catch (e) {
          window.alert(e.message || 'Update failed');
        }
      },
      () => window.alert('Location permission denied'),
    );
  };

  if (loading) {
    return (
      <div className="min-h-[calc(100vh-72px)] flex items-center justify-center">
        <div className="w-10 h-10 border-3 border-primary/20 border-t-primary rounded-full animate-spin" />
      </div>
    );
  }

  if (err && !meta) {
    return (
      <div className="min-h-[calc(100vh-72px)] flex items-center justify-center px-6">
        <div className="max-w-md text-center bg-dark-700 border border-dark-border rounded-2xl p-8">
          <AlertCircle className="mx-auto mb-4 text-amber-400" size={40} />
          <h1 className="font-heading text-xl font-bold mb-2">Rider app</h1>
          <p className="text-slate-400 text-sm mb-6">{err}</p>
          <p className="text-slate-500 text-xs mb-6">
            Demo account (after fresh seed): <code className="bg-dark-900 px-1 rounded">rider@zesty.com</code> /{' '}
            <code className="bg-dark-900 px-1 rounded">ZestyRider!123</code>
          </p>
          <Link to="/auth" className="text-primary font-semibold hover:underline">
            Sign in
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-72px)] py-10 animate-fade-in px-6">
      <div className="max-w-lg mx-auto">
        <div className="flex items-center justify-between gap-4 mb-8">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-primary/15 flex items-center justify-center">
              <Bike className="text-primary" size={28} />
            </div>
            <div>
              <h1 className="font-heading text-xl font-extrabold">Rider</h1>
              <p className="text-slate-400 text-sm">{meta?.name}</p>
              <p className="text-emerald-400 text-xs font-semibold mt-0.5">KYC: {meta?.kycStatus}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleOnline}
              className={`px-4 py-2 rounded-xl text-sm font-semibold flex items-center gap-2 border ${isOnline ? 'border-emerald-500 text-emerald-400 bg-emerald-500/10' : 'border-dark-border text-slate-400'}`}
            >
              <Power size={16} /> {isOnline ? 'Online' : 'Offline'}
            </button>
            <button
              type="button"
              onClick={() => load()}
              className="p-3 rounded-xl border border-dark-border text-slate-400 hover:text-primary"
              aria-label="Refresh"
            >
              <RefreshCw size={20} />
            </button>
          </div>
        </div>

        {earnings && (
          <div className="grid grid-cols-2 gap-3 mb-6">
            <div className="bg-dark-700 border border-dark-border rounded-xl p-4">
              <IndianRupee className="text-primary mb-1" size={20} />
              <p className="text-2xl font-bold">₹{earnings.today}</p>
              <p className="text-xs text-slate-500">Today ({earnings.todayDeliveries} trips)</p>
            </div>
            <div className="bg-dark-700 border border-dark-border rounded-xl p-4">
              <History className="text-primary mb-1" size={20} />
              <p className="text-2xl font-bold">{earnings.allTimeDeliveries}</p>
              <p className="text-xs text-slate-500">All-time deliveries</p>
            </div>
          </div>
        )}

        <p className="text-slate-500 text-sm mb-6">
          Assigned deliveries for your account. Mark delivered when the handoff is complete (partner workflow demo).
        </p>

        {orders.length === 0 ? (
          <div className="text-center py-16 border border-dashed border-dark-border rounded-2xl text-slate-500 text-sm">
            No active runs. Restaurant managers assign you from the partner panel when an order is preparing or out for
            delivery.
          </div>
        ) : (
          <ul className="space-y-4">
            {orders.map((order) => (
              <li key={order.id} className="bg-dark-700 border border-dark-border rounded-2xl p-5 space-y-3">
                <div className="flex justify-between items-start gap-2">
                  <span className="font-mono text-xs text-primary font-bold">{order.id}</span>
                  <span className="text-xs font-semibold text-amber-400 uppercase">{order.status?.replace(/_/g, ' ')}</span>
                </div>
                <p className="text-slate-400 text-sm">{order.restaurantName}</p>
                <div className="flex items-start gap-2 text-sm text-slate-300">
                  <User size={16} className="shrink-0 mt-0.5 text-primary" />
                  <span>{order.customerName}</span>
                </div>
                <div className="flex items-start gap-2 text-sm text-slate-400">
                  <MapPin size={16} className="shrink-0 mt-0.5 text-primary" />
                  <span>{order.deliveryAddress || '—'}</span>
                </div>
                <p className="text-primary font-bold">₹{Number(order.total || 0).toFixed(0)}</p>
                <div className="flex flex-col gap-2 pt-3 border-t border-dark-border">
                  {order.status === 'on_the_way' && (
                    <>
                      <button
                        type="button"
                        onClick={() => shareDemoLocation(order.id)}
                        className="w-full py-3 rounded-xl border border-dark-border text-slate-300 text-sm font-semibold hover:border-primary"
                      >
                        Share my location (demo)
                      </button>
                      <button
                        type="button"
                        disabled={busyId === order.id}
                        onClick={() => markDelivered(order.id)}
                        className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-bold disabled:opacity-50"
                      >
                        <PackageCheck size={18} />
                        Mark delivered
                      </button>
                    </>
                  )}
                  {order.status === 'preparing' && (
                    <button
                      type="button"
                      disabled={busyId === order.id}
                      onClick={() => markPickup(order.id)}
                      className="w-full py-3 rounded-xl bg-primary/90 hover:bg-primary text-white text-sm font-bold disabled:opacity-50"
                    >
                      Mark picked up &amp; start delivery
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
