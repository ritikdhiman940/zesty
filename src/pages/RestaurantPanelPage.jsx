import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import {
  Store,
  RefreshCw,
  Check,
  X,
  ChefHat,
  Truck,
  PackageCheck,
  Clock,
  MapPin,
  User,
  Settings,
  BarChart2,
  Trash2,
  Plus,
  Star,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api from '../utils/api';
import { connectSocket } from '../utils/realtime';

const ACTIONS = {
  accept: { label: 'Accept', Icon: Check, className: 'bg-emerald-600 hover:bg-emerald-500 text-white' },
  reject: { label: 'Reject', Icon: X, className: 'bg-red-600/90 hover:bg-red-500 text-white' },
  prepare: { label: 'Start preparing', Icon: ChefHat, className: 'bg-primary text-white' },
  out_for_delivery: { label: 'Out for delivery', Icon: Truck, className: 'bg-violet-600 hover:bg-violet-500 text-white' },
  complete: { label: 'Mark delivered', Icon: PackageCheck, className: 'bg-emerald-700 hover:bg-emerald-600 text-white' },
};

function actionLabel(action, orderStatus) {
  if (action === 'reject' && orderStatus === 'pending_payment') return 'Cancel unpaid';
  return ACTIONS[action]?.label ?? action;
}

function actionsForStatus(status) {
  if (status === 'pending_payment') return ['reject'];
  if (status === 'confirmed') return ['accept', 'reject'];
  if (status === 'accepted') return ['prepare', 'reject'];
  if (status === 'preparing') return ['out_for_delivery', 'reject'];
  if (status === 'on_the_way') return ['complete'];
  return [];
}

function statusStyle(status) {
  switch (status) {
    case 'pending_payment':
      return 'bg-amber-500/15 text-amber-300 border-amber-500/30';
    case 'confirmed':
      return 'bg-blue-500/15 text-blue-300 border-blue-500/30';
    case 'accepted':
      return 'bg-sky-500/15 text-sky-300 border-sky-500/30';
    case 'preparing':
      return 'bg-orange-500/15 text-orange-300 border-orange-500/30';
    case 'on_the_way':
      return 'bg-purple-500/15 text-purple-300 border-purple-500/30';
    case 'delivered':
      return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30';
    case 'cancelled':
      return 'bg-red-500/15 text-red-300 border-red-500/30';
    default:
      return 'bg-dark-600 text-slate-400 border-dark-border';
  }
}

const emptyNewItem = () => ({
  categoryName: 'Mains',
  name: '',
  price: '',
  description: '',
  image: '',
  isVeg: true,
});

export default function RestaurantPanelPage({ layout = 'default' }) {
  const isTablet = layout === 'tablet';
  const { loading: authLoading, user, refreshUser } = useAuth();
  const [tab, setTab] = useState('orders');
  const [meta, setMeta] = useState(null);
  const [orders, setOrders] = useState([]);
  const [insights, setInsights] = useState(null);
  const [menuForManager, setMenuForManager] = useState([]);
  const [loadState, setLoadState] = useState({ loading: true, error: '', status: 0 });
  const [busyKey, setBusyKey] = useState('');
  const [settings, setSettings] = useState({
    isOpen: true,
    deliveryFee: 0,
    minOrder: 0,
    deliveryTime: '',
    description: '',
  });
  const [settingsSaving, setSettingsSaving] = useState(false);
  const [newItem, setNewItem] = useState(emptyNewItem());
  const [addBusy, setAddBusy] = useState(false);
  const [verifiedRiders, setVerifiedRiders] = useState([]);
  const [kycForm, setKycForm] = useState({ kycGst: '', kycBusinessName: '' });
  const [kycBusy, setKycBusy] = useState(false);

  useEffect(() => {
    if (isTablet) setTab('orders');
  }, [isTablet]);

  useEffect(() => {
    const list = user?.managedOutlets;
    if (!list?.length) return;
    const saved = api.getActiveOutletId();
    if (!saved || !list.some((o) => o.id === saved)) {
      api.setActiveOutletId(list[0].id);
    }
  }, [user?.managedOutlets]);

  const onOutletChange = (id) => {
    api.setActiveOutletId(id);
    load();
  };

  const load = useCallback(async () => {
    setLoadState((s) => ({ ...s, error: '', status: 0 }));
    try {
      const data = await api.getRestaurantDashboard();
      setMeta(data.restaurant);
      setOrders(data.orders || []);
      setInsights(data.insights ?? null);
      setMenuForManager(data.menu || []);
      setVerifiedRiders(data.riders || []);
    } catch (e) {
      setMeta(null);
      setOrders([]);
      setInsights(null);
      setMenuForManager([]);
      setVerifiedRiders([]);
      const status = e.status || 0;
      setLoadState((s) => ({
        ...s,
        status,
        error: e.message || 'Could not load restaurant panel',
      }));
    } finally {
      setLoadState((s) => ({ ...s, loading: false }));
    }
  }, []);

  useEffect(() => {
    if (!authLoading) load();
  }, [authLoading, load]);

  useEffect(() => {
    const t = setInterval(() => load(), 60_000);
    return () => clearInterval(t);
  }, [load]);

  useEffect(() => {
    const rid = meta?.id;
    if (!rid) return;
    const socket = connectSocket();
    const join = () => socket.emit('restaurant:join', rid);
    socket.on('connect', join);
    join();

    const onNew = (payload) => {
      toast.success('New order', {
        description: `${payload.orderId} — ₹${Number(payload.total || 0).toFixed(0)} · ${payload.itemCount ?? '?'} items`,
        duration: 10_000,
      });
      load();
    };
    socket.on('restaurant:new_order', onNew);
    return () => {
      socket.off('restaurant:new_order', onNew);
      socket.emit('restaurant:leave', rid);
      socket.disconnect();
    };
  }, [meta?.id, load]);

  useEffect(() => {
    if (!meta) return;
    setSettings({
      isOpen: Boolean(meta.isOpen),
      deliveryFee: Number(meta.deliveryFee) || 0,
      minOrder: Number(meta.minOrder) || 0,
      deliveryTime: meta.deliveryTime || '',
      description: meta.description || '',
    });
  }, [meta]);

  const runAction = async (orderId, action) => {
    setBusyKey(`${orderId}:${action}`);
    try {
      await api.restaurantOrderAction(orderId, action);
      await load();
    } catch (e) {
      window.alert(e.message || 'Action failed');
    } finally {
      setBusyKey('');
    }
  };

  const saveSettings = async (e) => {
    e?.preventDefault();
    setSettingsSaving(true);
    try {
      const { restaurant } = await api.patchRestaurantProfile({
        isOpen: settings.isOpen,
        deliveryFee: settings.deliveryFee,
        minOrder: settings.minOrder,
        deliveryTime: settings.deliveryTime,
        description: settings.description,
      });
      setMeta(restaurant);
    } catch (err) {
      window.alert(err.message || 'Could not save settings');
    } finally {
      setSettingsSaving(false);
    }
  };

  const toggleItemAvailable = async (itemId, isAvailable) => {
    try {
      await api.restaurantPatchMenuItem(itemId, { isAvailable });
      await load();
    } catch (err) {
      window.alert(err.message || 'Update failed');
    }
  };

  const patchItemField = async (itemId, payload) => {
    try {
      await api.restaurantPatchMenuItem(itemId, payload);
      await load();
    } catch (err) {
      window.alert(err.message || 'Update failed');
    }
  };

  const removeMenuItem = async (itemId, name) => {
    if (!window.confirm(`Remove “${name}” from the menu?`)) return;
    try {
      await api.restaurantDeleteMenuItem(itemId);
      await load();
    } catch (err) {
      window.alert(err.message || 'Delete failed');
    }
  };

  const submitNewItem = async (e) => {
    e.preventDefault();
    if (!newItem.name.trim() || !newItem.categoryName.trim()) {
      window.alert('Category and dish name are required.');
      return;
    }
    const price = Number(newItem.price);
    if (!Number.isFinite(price) || price < 0) {
      window.alert('Valid price required.');
      return;
    }
    setAddBusy(true);
    try {
      await api.restaurantAddMenuItem({
        categoryName: newItem.categoryName.trim(),
        name: newItem.name.trim(),
        price,
        description: newItem.description.trim(),
        image: newItem.image.trim(),
        isVeg: newItem.isVeg,
      });
      setNewItem(emptyNewItem());
      await load();
    } catch (err) {
      window.alert(err.message || 'Could not add item');
    } finally {
      setAddBusy(false);
    }
  };

  const submitPartnerKyc = async (e) => {
    e.preventDefault();
    if (!kycForm.kycGst.trim() || !kycForm.kycBusinessName.trim()) {
      window.alert('GST and business name are required.');
      return;
    }
    setKycBusy(true);
    try {
      await api.submitRestaurantKyc({
        kycGst: kycForm.kycGst.trim(),
        kycBusinessName: kycForm.kycBusinessName.trim(),
      });
      window.alert('KYC submitted for platform admin review.');
      setKycForm({ kycGst: '', kycBusinessName: '' });
      await load();
      await refreshUser?.();
    } catch (err) {
      window.alert(err.message || 'Submit failed');
    } finally {
      setKycBusy(false);
    }
  };

  const assignRider = async (orderId, riderId) => {
    if (!riderId) return;
    try {
      await api.assignRiderToOrder(orderId, riderId);
      await load();
    } catch (err) {
      window.alert(err.message || 'Could not assign rider');
    }
  };

  if (authLoading || loadState.loading) {
    return (
      <div className="min-h-[calc(100vh-72px)] flex items-center justify-center">
        <div className="text-center">
          <div className="w-10 h-10 mx-auto border-3 border-primary/20 border-t-primary rounded-full animate-spin mb-4" />
          <p className="text-slate-400">Loading restaurant panel…</p>
        </div>
      </div>
    );
  }

  if (loadState.error && !meta) {
    return (
      <div className="min-h-[calc(100vh-72px)] flex items-center justify-center px-6">
        <div className="max-w-md text-center bg-dark-700 border border-dark-border rounded-2xl p-8">
          <Store className="mx-auto mb-4 text-slate-500" size={40} />
          <h1 className="font-heading text-xl font-bold mb-2">Restaurant panel unavailable</h1>
          <p className="text-slate-400 text-sm mb-4">{loadState.error}</p>
          {loadState.status === 429 || loadState.error.includes('Too many requests') ? (
            <p className="text-slate-500 text-xs mb-6">
              API rate limit reached. Wait a minute, restart the dev server, then click Retry.
            </p>
          ) : loadState.status === 403 ||
            /no restaurant|not assigned|restaurant panel access/i.test(loadState.error) ? (
            <p className="text-slate-500 text-xs mb-6">
              Run in server:{' '}
              <code className="text-xs bg-dark-900 px-1 rounded block mt-2 p-2">
                npm run ensure-restaurant -- &quot;Near You 1 — Spice Kitchen&quot;
              </code>
              Then sign out and log in as Restaurant admin.
            </p>
          ) : (
            <p className="text-slate-500 text-xs mb-6">Ensure MongoDB and the API server are running.</p>
          )}
          <div className="flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                setLoadState({ loading: true, error: '', status: 0 });
                load();
              }}
              className="px-5 py-2.5 bg-gradient-primary text-white rounded-full font-semibold text-sm"
            >
              Retry
            </button>
            <Link to="/auth" className="px-5 py-2.5 border border-dark-border rounded-full text-sm text-slate-300">
              Sign in again
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const awaitingPayment = orders.filter((o) => o.status === 'pending_payment');
  const active = orders.filter(
    (o) =>
      o.status !== 'delivered' &&
      o.status !== 'cancelled' &&
      o.status !== 'pending_payment',
  );
  const done = orders.filter((o) => o.status === 'delivered' || o.status === 'cancelled');

  return (
    <div
      className={`min-h-[calc(100vh-72px)] py-10 animate-fade-in ${isTablet ? 'text-lg [&_button]:min-h-[52px] [&_button]:px-5 [&_button]:text-base' : ''}`}
    >
      <div className={`max-w-5xl mx-auto px-6 ${isTablet ? 'max-w-4xl' : ''}`}>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
          <div>
            <div className="flex items-center gap-2 text-primary mb-1">
              <Store size={isTablet ? 36 : 28} />
              <h1 className="font-heading text-2xl font-extrabold">
                {isTablet ? 'Kitchen display · orders' : 'Partner dashboard'}
              </h1>
            </div>
            <p className="text-slate-400 text-sm">
              {meta?.name}
              {meta?.cuisine ? ` · ${meta.cuisine}` : ''}
              {meta?.isOpen === false ? (
                <span className="ml-2 text-amber-400 font-semibold">· Closed to customers</span>
              ) : null}
            </p>
          </div>
          <button
            type="button"
            onClick={() => load()}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-dark-border text-slate-300 hover:border-primary hover:text-primary text-sm font-medium transition-all"
          >
            <RefreshCw size={18} /> Refresh
          </button>
        </div>

        {!isTablet && (
          <p className="text-xs text-slate-500 mb-4">
            <Link to="/restaurant/tablet" target="_blank" rel="noreferrer" className="text-primary hover:underline">
              Open tablet / kiosk mode
            </Link>{' '}
            (large touch UI for in-store screens)
          </p>
        )}

        {user?.managedOutlets?.length > 1 && (
          <div className="mb-6 flex flex-wrap items-center gap-3">
            <span className="text-sm text-slate-400">Active outlet</span>
            <select
              value={api.getActiveOutletId() || user.managedOutlets[0]?.id || ''}
              onChange={(e) => onOutletChange(e.target.value)}
              className="px-4 py-2 rounded-xl bg-dark-800 border border-dark-border text-white text-sm min-w-[220px]"
            >
              {user.managedOutlets.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                  {o.outletLabel ? ` — ${o.outletLabel}` : ''}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className={`flex gap-2 mb-8 p-1 bg-dark-800 rounded-xl border border-dark-border w-fit ${isTablet ? 'hidden' : ''}`}>
          <button
            type="button"
            onClick={() => setTab('orders')}
            className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all ${tab === 'orders' ? 'bg-primary text-white' : 'text-slate-400 hover:text-white'}`}
          >
            Orders
          </button>
          <button
            type="button"
            onClick={() => setTab('manage')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all ${tab === 'manage' ? 'bg-primary text-white' : 'text-slate-400 hover:text-white'}`}
          >
            <Settings size={16} />
            Restaurant &amp; menu
          </button>
        </div>

        {isTablet && (
          <p className="text-slate-500 text-sm mb-6">
            Multi-outlet: use the outlet dropdown above if your account has more than one location.
          </p>
        )}

        {tab === 'orders' && (
          <>
            <p className="text-slate-500 text-sm mb-6">
              Live order queue for your venue (like a Zomato partner app): accept, prepare, dispatch, complete. Customer cart
              and &quot;My Orders&quot; are separate—this list is only your restaurant&apos;s tickets.
            </p>

            {awaitingPayment.length > 0 && (
              <section className="mb-10">
                <h2 className="font-heading font-bold text-lg mb-2 flex items-center gap-2 text-amber-300">
                  Awaiting customer payment ({awaitingPayment.length})
                </h2>
                <p className="text-slate-500 text-sm mb-4">
                  These are online checkouts not paid yet. They move to <strong className="text-slate-300">Active</strong>{' '}
                  automatically after Stripe payment. Unpaid orders are auto-cancelled after ~45 minutes.
                </p>
                <ul className="space-y-3">
                  {awaitingPayment.map((order) => (
                    <li
                      key={order.id}
                      className="bg-dark-800/80 border border-amber-500/25 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div>
                        <p className="font-mono text-sm text-amber-200">{order.id}</p>
                        <p className="text-xs text-slate-500 mt-1">
                          {order.placedAt ? new Date(order.placedAt).toLocaleString() : ''} · ₹
                          {Number(order.total || 0).toFixed(0)}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={busyKey.startsWith(`${order.id}:`)}
                        onClick={() => runAction(order.id, 'reject')}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold bg-red-600/90 hover:bg-red-500 text-white disabled:opacity-50"
                      >
                        <X size={16} />
                        Cancel unpaid
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <section className="mb-10">
              <h2 className="font-heading font-bold text-lg mb-4 flex items-center gap-2">Active ({active.length})</h2>
              {active.length === 0 ? (
                <div className="text-center py-14 border border-dashed border-dark-border rounded-2xl text-slate-500 text-sm">
                  No active orders right now.
                </div>
              ) : (
                <ul className="space-y-4">
                  {active.map((order) => (
                    <li
                      key={order.id}
                      className="bg-dark-700 border border-dark-border rounded-2xl p-5 space-y-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <p className="font-heading font-bold text-white">{order.id}</p>
                          <p className="text-xs text-slate-500 flex items-center gap-1 mt-1">
                            <Clock size={12} />{' '}
                            {order.placedAt ? new Date(order.placedAt).toLocaleString() : ''}
                          </p>
                        </div>
                        <span
                          className={`px-3 py-1 rounded-full text-xs font-semibold border ${statusStyle(order.status)}`}
                        >
                          {(order.status || '').replace(/_/g, ' ')}
                        </span>
                      </div>

                      <div className="grid sm:grid-cols-2 gap-3 text-sm">
                        <div className="flex items-start gap-2 text-slate-400">
                          <User size={16} className="shrink-0 mt-0.5 text-primary" />
                          <span>
                            <strong className="text-slate-200">{order.customerName}</strong>
                            {order.customerPhone ? (
                              <span className="block text-xs mt-0.5">{order.customerPhone}</span>
                            ) : null}
                            {order.customerEmail ? (
                              <span className="block text-xs">{order.customerEmail}</span>
                            ) : null}
                          </span>
                        </div>
                        <div className="flex items-start gap-2 text-slate-400">
                          <MapPin size={16} className="shrink-0 mt-0.5 text-primary" />
                          <span>
                            {order.deliveryAddress || '—'}
                            {order.deliveryInstructions ? (
                              <span className="block text-xs mt-1 text-slate-500">
                                Note: {order.deliveryInstructions}
                              </span>
                            ) : null}
                          </span>
                        </div>
                      </div>

                      <div className="text-sm">
                        <span className="text-slate-500">Items: </span>
                        <ul className="mt-1 space-y-0.5 text-slate-300">
                          {(order.items || []).map((it, i) => (
                            <li key={i}>
                              {it.quantity}× {it.name}{' '}
                              <span className="text-slate-500">₹{it.price}</span>
                            </li>
                          ))}
                        </ul>
                        <p className="mt-2 font-semibold text-primary">Total ₹{Number(order.total || 0).toFixed(0)}</p>
                      </div>

                      {(order.status === 'preparing' || order.status === 'on_the_way') &&
                        verifiedRiders.length > 0 && (
                          <div className="flex flex-wrap items-center gap-2 text-sm pt-2">
                            <span className="text-slate-500 shrink-0">Delivery rider</span>
                            {order.riderName ? (
                              <span className="text-emerald-400 font-medium">
                                {order.riderName}
                                {order.riderPhone ? ` · ${order.riderPhone}` : ''}
                              </span>
                            ) : (
                              <select
                                aria-label="Assign rider"
                                defaultValue=""
                                onChange={(e) => {
                                  const v = e.target.value;
                                  if (v) assignRider(order.id, v);
                                  e.target.value = '';
                                }}
                                className="px-3 py-2 rounded-xl bg-dark-900 border border-dark-border text-white text-sm max-w-xs"
                              >
                                <option value="">Assign verified rider…</option>
                                {verifiedRiders.map((r) => (
                                  <option key={r.id} value={r.id}>
                                    {r.name} ({r.vehicle || 'vehicle'})
                                  </option>
                                ))}
                              </select>
                            )}
                          </div>
                        )}

                      <div className="flex flex-wrap gap-2 pt-2 border-t border-dark-border">
                        {actionsForStatus(order.status).map((action) => {
                          const spec = ACTIONS[action];
                          const Icon = spec.Icon;
                          const disabled = busyKey !== '' && busyKey.startsWith(`${order.id}:`);
                          return (
                            <button
                              key={action}
                              type="button"
                              disabled={disabled}
                              onClick={() => runAction(order.id, action)}
                              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-opacity disabled:opacity-50 ${spec.className}`}
                            >
                              <Icon size={16} />
                              {actionLabel(action, order.status)}
                            </button>
                          );
                        })}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section>
              <h2 className="font-heading font-bold text-lg mb-4 text-slate-400">
                Completed / rejected ({done.length})
              </h2>
              {done.length === 0 ? (
                <p className="text-slate-600 text-sm">No history yet.</p>
              ) : (
                <ul className="space-y-2">
                  {done.slice(0, 25).map((order) => (
                    <li
                      key={order.id}
                      className="flex flex-wrap items-center justify-between gap-2 py-2 px-3 rounded-xl bg-dark-800/80 border border-dark-border text-sm"
                    >
                      <span className="font-mono text-xs text-slate-300">{order.id}</span>
                      <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${statusStyle(order.status)}`}>
                        {(order.status || '').replace(/_/g, ' ')}
                      </span>
                      <span className="text-slate-500">
                        {order.placedAt ? new Date(order.placedAt).toLocaleDateString() : ''}
                      </span>
                      <span className="text-primary font-semibold">₹{Number(order.total || 0).toFixed(0)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}

        {!isTablet && tab === 'manage' && (
          <div className="space-y-10">
            <section className="bg-dark-700 border border-dark-border rounded-2xl p-6">
              <h2 className="font-heading font-bold text-lg mb-2">Partner KYC (business verification)</h2>
              <p className="text-slate-500 text-sm mb-4">
                Required for degree-demo compliance flows. Status:{' '}
                <strong className="text-slate-200">{meta?.kycStatus || 'none'}</strong>
                {meta?.kycGst ? (
                  <span className="block text-xs mt-1 text-slate-600">
                    On file: {meta.kycBusinessName} · GST {meta.kycGst}
                  </span>
                ) : null}
              </p>
              {meta?.kycStatus !== 'verified' && (
                <form onSubmit={submitPartnerKyc} className="grid sm:grid-cols-2 gap-4 max-w-2xl">
                  <div>
                    <label className="text-xs text-slate-500 block mb-1">GSTIN</label>
                    <input
                      value={kycForm.kycGst}
                      onChange={(e) => setKycForm((f) => ({ ...f, kycGst: e.target.value }))}
                      className="w-full px-3 py-2 rounded-xl bg-dark-900 border border-dark-border text-white text-sm"
                      placeholder="22AAAAA0000A1Z5"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-slate-500 block mb-1">Legal / trade name</label>
                    <input
                      value={kycForm.kycBusinessName}
                      onChange={(e) => setKycForm((f) => ({ ...f, kycBusinessName: e.target.value }))}
                      className="w-full px-3 py-2 rounded-xl bg-dark-900 border border-dark-border text-white text-sm"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={kycBusy}
                    className="sm:col-span-2 px-5 py-2.5 rounded-xl border border-primary text-primary text-sm font-semibold hover:bg-primary/10 disabled:opacity-50 w-fit"
                  >
                    {kycBusy ? 'Submitting…' : 'Submit for admin review'}
                  </button>
                </form>
              )}
            </section>

            {insights && (
              <section>
                <h2 className="font-heading font-bold text-lg mb-4 flex items-center gap-2">
                  <BarChart2 size={20} className="text-primary" />
                  Today&apos;s pulse
                </h2>
                <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="bg-dark-700 border border-dark-border rounded-2xl p-5">
                    <p className="text-slate-500 text-xs font-medium uppercase tracking-wide">Completed today</p>
                    <p className="text-2xl font-extrabold text-white mt-1">{insights.today?.completedOrders ?? 0}</p>
                  </div>
                  <div className="bg-dark-700 border border-dark-border rounded-2xl p-5">
                    <p className="text-slate-500 text-xs font-medium uppercase tracking-wide">Gross (delivered)</p>
                    <p className="text-2xl font-extrabold text-primary mt-1">₹{insights.today?.grossInr ?? 0}</p>
                  </div>
                  <div className="bg-dark-700 border border-dark-border rounded-2xl p-5">
                    <p className="text-slate-500 text-xs font-medium uppercase tracking-wide">Active tickets</p>
                    <p className="text-2xl font-extrabold text-amber-300 mt-1">{insights.activeOrders ?? 0}</p>
                  </div>
                  <div className="bg-dark-700 border border-dark-border rounded-2xl p-5">
                    <p className="text-slate-500 text-xs font-medium uppercase tracking-wide flex items-center gap-1">
                      <Star size={14} className="text-amber-400" /> Reviews
                    </p>
                    <p className="text-2xl font-extrabold text-white mt-1">
                      {insights.reviews?.avgRating?.toFixed?.(1) ?? insights.reviews?.avgRating ?? '—'}
                      <span className="text-sm font-normal text-slate-500 ml-2">
                        ({insights.reviews?.count ?? 0})
                      </span>
                    </p>
                  </div>
                </div>
                <p className="text-slate-600 text-xs mt-3">
                  Orders started today (all statuses): {insights.today?.ordersStartedToday ?? 0}
                </p>
              </section>
            )}

            <section>
              <h2 className="font-heading font-bold text-lg mb-4">Opening hours &amp; delivery</h2>
              <p className="text-slate-500 text-sm mb-4">
                Toggle when you stop taking orders, adjust fees and ETA text customers see. Venue name, cuisine, and map
                pin are set by platform admin.
              </p>
              <form onSubmit={saveSettings} className="bg-dark-700 border border-dark-border rounded-2xl p-6 space-y-4 max-w-xl">
                <label className="flex items-center gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.isOpen}
                    onChange={(e) => setSettings((s) => ({ ...s, isOpen: e.target.checked }))}
                    className="w-4 h-4 rounded border-dark-border text-primary focus:ring-primary"
                  />
                  <span className="text-sm font-medium text-slate-200">Restaurant is open for orders</span>
                </label>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs text-slate-500 block mb-1">Delivery fee (₹)</label>
                    <input
                      type="number"
                      min={0}
                      value={settings.deliveryFee}
                      onChange={(e) => setSettings((s) => ({ ...s, deliveryFee: Number(e.target.value) || 0 }))}
                      className="w-full px-3 py-2 rounded-xl bg-dark-900 border border-dark-border text-white text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-slate-500 block mb-1">Minimum order (₹)</label>
                    <input
                      type="number"
                      min={0}
                      value={settings.minOrder}
                      onChange={(e) => setSettings((s) => ({ ...s, minOrder: Number(e.target.value) || 0 }))}
                      className="w-full px-3 py-2 rounded-xl bg-dark-900 border border-dark-border text-white text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label className="text-xs text-slate-500 block mb-1">Delivery time label (e.g. 25–35 min)</label>
                  <input
                    type="text"
                    value={settings.deliveryTime}
                    onChange={(e) => setSettings((s) => ({ ...s, deliveryTime: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl bg-dark-900 border border-dark-border text-white text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs text-slate-500 block mb-1">Short description (customer-facing)</label>
                  <textarea
                    value={settings.description}
                    onChange={(e) => setSettings((s) => ({ ...s, description: e.target.value }))}
                    rows={3}
                    className="w-full px-3 py-2 rounded-xl bg-dark-900 border border-dark-border text-white text-sm resize-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={settingsSaving}
                  className="px-5 py-2.5 rounded-xl bg-gradient-primary text-white text-sm font-semibold disabled:opacity-50"
                >
                  {settingsSaving ? 'Saving…' : 'Save settings'}
                </button>
              </form>
            </section>

            <section>
              <h2 className="font-heading font-bold text-lg mb-4">Menu</h2>
              <p className="text-slate-500 text-sm mb-4">
                Add dishes, mark out-of-stock (hidden from customers), or remove items. New categories are created
                automatically from the category name you type.
              </p>

              <div className="space-y-6 mb-8">
                {(menuForManager || []).map((cat) => (
                  <div key={cat.id} className="bg-dark-700 border border-dark-border rounded-2xl overflow-hidden">
                    <div className="px-4 py-3 border-b border-dark-border bg-dark-800/50">
                      <h3 className="font-heading font-bold text-slate-200">{cat.category}</h3>
                    </div>
                    <ul className="divide-y divide-dark-border">
                      {(cat.items || []).map((it) => (
                        <li key={it.id} className="p-4 flex flex-col lg:flex-row lg:items-center gap-3">
                          <div className="flex-1 min-w-0 space-y-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <input
                                type="text"
                                defaultValue={it.name}
                                key={`${it.id}-name`}
                                onBlur={(e) => {
                                  const v = e.target.value.trim();
                                  if (v && v !== it.name) patchItemField(it.id, { name: v });
                                }}
                                className="flex-1 min-w-[140px] px-2 py-1 rounded-lg bg-dark-900 border border-dark-border text-sm text-white"
                              />
                              <label className="flex items-center gap-2 text-xs text-slate-400 shrink-0">
                                <input
                                  type="checkbox"
                                  checked={it.isAvailable !== false}
                                  onChange={(e) => toggleItemAvailable(it.id, e.target.checked)}
                                />
                                Available
                              </label>
                            </div>
                            <div className="flex flex-wrap gap-2 items-center">
                              <span className="text-xs text-slate-500">₹</span>
                              <input
                                type="number"
                                min={0}
                                defaultValue={it.price}
                                key={`${it.id}-price`}
                                onBlur={(e) => {
                                  const p = Number(e.target.value);
                                  if (Number.isFinite(p) && p !== it.price) patchItemField(it.id, { price: p });
                                }}
                                className="w-24 px-2 py-1 rounded-lg bg-dark-900 border border-dark-border text-sm text-white"
                              />
                              <label className="flex items-center gap-1 text-xs text-slate-400">
                                <input
                                  type="checkbox"
                                  defaultChecked={it.isVeg}
                                  onChange={(e) => patchItemField(it.id, { isVeg: e.target.checked })}
                                />
                                Veg
                              </label>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => removeMenuItem(it.id, it.name)}
                            className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-red-500/40 text-red-400 text-xs font-semibold hover:bg-red-500/10"
                          >
                            <Trash2 size={14} /> Remove
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>

              <div className="bg-dark-700 border border-dark-border border-dashed rounded-2xl p-6">
                <h3 className="font-semibold text-slate-200 mb-4 flex items-center gap-2">
                  <Plus size={18} className="text-primary" /> Add menu item
                </h3>
                <form onSubmit={submitNewItem} className="grid sm:grid-cols-2 gap-4 max-w-3xl">
                  <div>
                    <label className="text-xs text-slate-500 block mb-1">Category</label>
                    <input
                      value={newItem.categoryName}
                      onChange={(e) => setNewItem((x) => ({ ...x, categoryName: e.target.value }))}
                      className="w-full px-3 py-2 rounded-xl bg-dark-900 border border-dark-border text-white text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-slate-500 block mb-1">Dish name</label>
                    <input
                      value={newItem.name}
                      onChange={(e) => setNewItem((x) => ({ ...x, name: e.target.value }))}
                      className="w-full px-3 py-2 rounded-xl bg-dark-900 border border-dark-border text-white text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-slate-500 block mb-1">Price (₹)</label>
                    <input
                      type="number"
                      min={0}
                      value={newItem.price}
                      onChange={(e) => setNewItem((x) => ({ ...x, price: e.target.value }))}
                      className="w-full px-3 py-2 rounded-xl bg-dark-900 border border-dark-border text-white text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-slate-500 block mb-1">Image URL (optional)</label>
                    <input
                      value={newItem.image}
                      onChange={(e) => setNewItem((x) => ({ ...x, image: e.target.value }))}
                      className="w-full px-3 py-2 rounded-xl bg-dark-900 border border-dark-border text-white text-sm"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="text-xs text-slate-500 block mb-1">Description</label>
                    <input
                      value={newItem.description}
                      onChange={(e) => setNewItem((x) => ({ ...x, description: e.target.value }))}
                      className="w-full px-3 py-2 rounded-xl bg-dark-900 border border-dark-border text-white text-sm"
                    />
                  </div>
                  <label className="flex items-center gap-2 text-sm text-slate-300 sm:col-span-2">
                    <input
                      type="checkbox"
                      checked={newItem.isVeg}
                      onChange={(e) => setNewItem((x) => ({ ...x, isVeg: e.target.checked }))}
                    />
                    Vegetarian
                  </label>
                  <button
                    type="submit"
                    disabled={addBusy}
                    className="sm:col-span-2 px-5 py-2.5 rounded-xl bg-dark-600 border border-dark-border text-white text-sm font-semibold hover:border-primary transition-colors disabled:opacity-50"
                  >
                    {addBusy ? 'Adding…' : 'Add to menu'}
                  </button>
                </form>
              </div>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
