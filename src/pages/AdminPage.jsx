import { useState, useEffect } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { BarChart3, ShoppingBag, Users, DollarSign, Package, TrendingUp, Store, Clock, Star, Eye, X, ExternalLink, Bike } from 'lucide-react';
import api from '../utils/api';
import { useAuth } from '../context/AuthContext';

const emptyEditForm = () => ({
  name: '',
  cuisine: '',
  description: '',
  address: '',
  deliveryTime: '',
  deliveryFee: '',
  minOrder: '',
  isOpen: true,
  kycStatus: 'none',
  outletLabel: '',
  outletGroupId: '',
  kycNotes: '',
});

export default function AdminPage() {
  const { user, isAuthenticated, loading: authLoading } = useAuth();
  const [activeTab, setActiveTab] = useState('dashboard');
  const [stats, setStats] = useState(null);
  const [orders, setOrders] = useState([]);
  const [restaurants, setRestaurants] = useState([]);
  const [popularItems, setPopularItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editRestaurant, setEditRestaurant] = useState(null);
  const [editForm, setEditForm] = useState(emptyEditForm);
  const [editSaving, setEditSaving] = useState(false);
  const [editError, setEditError] = useState('');
  const [newRest, setNewRest] = useState({
    name: '',
    cuisine: '',
    address: '',
    description: '',
    deliveryTime: '25-35 min',
    deliveryFee: '40',
    minOrder: '99',
    image: '',
    geoLat: '',
    geoLng: '',
  });
  const [createBusy, setCreateBusy] = useState(false);
  const [createErr, setCreateErr] = useState('');
  const [menuForm, setMenuForm] = useState({
    restaurantId: '',
    categoryName: 'Mains',
    name: '',
    price: '',
    description: '',
  });
  const [menuBusy, setMenuBusy] = useState(false);
  const [menuErr, setMenuErr] = useState('');
  const [riders, setRiders] = useState([]);
  const [riderBusyId, setRiderBusyId] = useState('');

  useEffect(() => {
    if (!authLoading && isAuthenticated && user?.role === 'admin') loadData();
  }, [authLoading, isAuthenticated, user?.role]);

  const loadData = async () => {
    try {
      setLoading(true);
      const [statsData, ordersData, restData, popData, ridersData] = await Promise.all([
        api.getAdminStats().catch(() => ({ stats: {} })),
        api.getAdminOrders().catch(() => ({ orders: [] })),
        api.getRestaurants().catch(() => ({ restaurants: [] })),
        api.getPopularItems().catch(() => ({ popularItems: [] })),
        api.getAdminRiders().catch(() => ({ riders: [] })),
      ]);
      setStats(statsData.stats);
      setOrders(ordersData.orders || []);
      setRestaurants(restData.restaurants || []);
      setPopularItems(popData.popularItems || []);
      setRiders(ridersData.riders || []);
    } finally {
      setLoading(false);
    }
  };

  const adminStats = stats ? [
    { label: 'Total Revenue', value: `₹${stats.totalRevenue?.toFixed(0) || 0}`, icon: DollarSign, change: '+12.5%', color: '#10b981' },
    { label: 'Total Orders', value: stats.totalOrders || 0, icon: ShoppingBag, change: '+8.2%', color: '#3b82f6' },
    { label: 'Active Users', value: (stats.activeUsers || 0).toLocaleString(), icon: Users, change: '+5.1%', color: '#8b5cf6' },
    { label: 'Restaurants', value: stats.totalRestaurants || 0, icon: Store, change: '+2', color: '#f59e0b' },
  ] : [];

  const navItems = [
    { key: 'dashboard', icon: BarChart3, label: 'Dashboard' },
    { key: 'orders', icon: Package, label: 'Orders' },
    { key: 'restaurants', icon: Store, label: 'Restaurants' },
    { key: 'partners', icon: Bike, label: 'Riders & KYC' },
    { key: 'analytics', icon: TrendingUp, label: 'Analytics' },
  ];

  const openEdit = (r) => {
    setEditError('');
    setEditRestaurant(r);
    setEditForm({
      name: r.name || '',
      cuisine: r.cuisine || '',
      description: r.description || '',
      address: r.address || '',
      deliveryTime: r.deliveryTime || r.delivery_time || '',
      deliveryFee: String(r.deliveryFee ?? r.delivery_fee ?? ''),
      minOrder: String(r.minOrder ?? r.min_order ?? ''),
      isOpen: Boolean(r.isOpen ?? r.is_open ?? true),
      kycStatus: r.kycStatus || r.kyc_status || 'none',
      outletLabel: r.outletLabel || r.outlet_label || '',
      outletGroupId: r.outletGroupId || r.outlet_group_id || '',
      kycNotes: r.kycNotes || r.kyc_notes || '',
    });
  };

  const closeEdit = () => {
    setEditRestaurant(null);
    setEditError('');
    setEditForm(emptyEditForm());
  };

  const saveEdit = async () => {
    if (!editRestaurant?.id) return;
    setEditSaving(true);
    setEditError('');
    try {
      const { restaurant } = await api.adminUpdateRestaurant(editRestaurant.id, {
        name: editForm.name,
        cuisine: editForm.cuisine,
        description: editForm.description,
        address: editForm.address,
        deliveryTime: editForm.deliveryTime,
        deliveryFee: Number(editForm.deliveryFee) || 0,
        minOrder: Number(editForm.minOrder) || 0,
        isOpen: editForm.isOpen,
        kycStatus: editForm.kycStatus,
        outletLabel: editForm.outletLabel,
        outletGroupId: editForm.outletGroupId,
        kycNotes: editForm.kycNotes,
      });
      setRestaurants(prev => prev.map(x => (x.id === restaurant.id ? { ...x, ...restaurant, isOpen: restaurant.isOpen } : x)));
      closeEdit();
    } catch (e) {
      setEditError(e.message || 'Could not save restaurant');
    } finally {
      setEditSaving(false);
    }
  };

  const createRestaurant = async (e) => {
    e?.preventDefault();
    setCreateErr('');
    if (!newRest.name?.trim() || !newRest.cuisine?.trim()) {
      setCreateErr('Name and cuisine are required.');
      return;
    }
    setCreateBusy(true);
    try {
      const { restaurant } = await api.adminCreateRestaurant({
        name: newRest.name.trim(),
        cuisine: newRest.cuisine.trim(),
        address: newRest.address,
        description: newRest.description,
        deliveryTime: newRest.deliveryTime,
        deliveryFee: Number(newRest.deliveryFee) || 0,
        minOrder: Number(newRest.minOrder) || 0,
        image: newRest.image,
        geoLat: newRest.geoLat !== '' ? Number(newRest.geoLat) : null,
        geoLng: newRest.geoLng !== '' ? Number(newRest.geoLng) : null,
      });
      setRestaurants(prev => [{ ...restaurant, isOpen: restaurant.isOpen }, ...prev]);
      setMenuForm(f => ({ ...f, restaurantId: restaurant.id }));
      setNewRest({
        name: '',
        cuisine: '',
        address: '',
        description: '',
        deliveryTime: '25-35 min',
        deliveryFee: '40',
        minOrder: '99',
        image: '',
        geoLat: '',
        geoLng: '',
      });
    } catch (err) {
      setCreateErr(err.message || 'Could not create restaurant');
    } finally {
      setCreateBusy(false);
    }
  };

  const addMenuItem = async (e) => {
    e?.preventDefault();
    setMenuErr('');
    if (!menuForm.restaurantId || !menuForm.name?.trim() || !menuForm.categoryName?.trim()) {
      setMenuErr('Restaurant, category, and item name are required.');
      return;
    }
    const price = Number(menuForm.price);
    if (!Number.isFinite(price)) {
      setMenuErr('Valid price required.');
      return;
    }
    setMenuBusy(true);
    try {
      await api.adminAddMenuItem(menuForm.restaurantId, {
        categoryName: menuForm.categoryName.trim(),
        name: menuForm.name.trim(),
        price,
        description: menuForm.description || '',
      });
      setMenuForm(f => ({ ...f, name: '', price: '', description: '' }));
    } catch (err) {
      setMenuErr(err.message || 'Could not add menu item');
    } finally {
      setMenuBusy(false);
    }
  };

  if (authLoading) return (
    <div className="min-h-[calc(100vh-72px)] flex items-center justify-center">
      <div className="text-center">
        <div className="w-10 h-10 mx-auto border-3 border-primary/20 border-t-primary rounded-full animate-spin mb-4" />
        <p className="text-slate-400">Loading...</p>
      </div>
    </div>
  );

  if (!isAuthenticated) return <Navigate to="/auth" replace />;
  if (user?.role !== 'admin') {
    return (
      <div className="min-h-[calc(100vh-72px)] flex items-center justify-center px-6">
        <div className="text-center max-w-md">
          <h1 className="font-heading text-2xl font-bold mb-2">Admin only</h1>
          <p className="text-slate-400 mb-6">Sign in with an admin account (e.g. admin@zesty.com) to manage restaurants and orders.</p>
          <Link to="/" className="inline-block px-6 py-3 bg-gradient-primary text-white rounded-full font-semibold">Back home</Link>
        </div>
      </div>
    );
  }

  if (loading) return (
    <div className="min-h-[calc(100vh-72px)] flex items-center justify-center">
      <div className="text-center">
        <div className="w-10 h-10 mx-auto border-3 border-primary/20 border-t-primary rounded-full animate-spin mb-4" />
        <p className="text-slate-400">Loading admin dashboard...</p>
      </div>
    </div>
  );

  return (
    <div className="min-h-[calc(100vh-72px)] animate-fade-in">
      <div className="max-w-[1440px] mx-auto grid lg:grid-cols-[240px_1fr] min-h-[calc(100vh-72px)]">
        {/* Sidebar */}
        <aside className="hidden lg:block bg-dark-700 border-r border-dark-border sticky top-[var(--navbar-height)] h-[calc(100vh-var(--navbar-height))]">
          <div className="px-5 py-6 border-b border-dark-border"><h3 className="font-heading text-lg font-bold">🛠️ Admin Panel</h3></div>
          <nav className="p-2 space-y-0.5">{navItems.map(n => (
            <button key={n.key} onClick={() => setActiveTab(n.key)} className={`flex items-center gap-2.5 w-full px-4 py-3 rounded-xl text-sm font-medium transition-all ${activeTab === n.key ? 'bg-primary/10 text-primary' : 'text-slate-400 hover:bg-dark-600'}`}>
              <n.icon size={18} /> {n.label}
            </button>
          ))}</nav>
        </aside>

        {/* Mobile tabs */}
        <div className="lg:hidden flex gap-1 p-2 bg-dark-700 border-b border-dark-border overflow-x-auto">
          {navItems.map(n => <button key={n.key} onClick={() => setActiveTab(n.key)} className={`flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-medium whitespace-nowrap transition-all ${activeTab === n.key ? 'bg-primary text-white' : 'text-slate-400'}`}><n.icon size={14} /> {n.label}</button>)}
        </div>

        <main className="p-6 md:p-8 overflow-y-auto">
          {activeTab === 'dashboard' && (
            <>
              <div className="mb-7"><h1 className="font-heading text-2xl font-extrabold">Dashboard</h1><p className="text-slate-400 text-sm">Welcome back! Here&apos;s today&apos;s overview. Add venues and assign restaurant managers from the Restaurant management tab (or <code className="text-xs bg-dark-800 px-1 rounded">PUT /api/admin/assign-restaurant-manager</code>).</p></div>
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5 mb-7">
                {adminStats.map((stat, i) => {
                  const Icon = stat.icon;
                  return (
                    <div key={stat.label} className="bg-dark-700 border border-dark-border rounded-2xl p-6 transition-all duration-500 hover:-translate-y-1 hover:border-dark-border-light animate-fade-in-up" style={{ animationDelay: `${i * 0.08}s`, animationFillMode: 'both' }}>
                      <div className="flex justify-between items-center mb-3">
                        <span className="text-sm text-slate-500 font-medium">{stat.label}</span>
                        <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: `${stat.color}20`, color: stat.color }}><Icon size={20} /></div>
                      </div>
                      <div className="font-heading text-2xl font-extrabold mb-1">{stat.value}</div>
                      <div className="flex items-center gap-1 text-xs font-semibold" style={{ color: stat.color }}><TrendingUp size={14} /> {stat.change}</div>
                    </div>
                  );
                })}
              </div>

              <div className="grid lg:grid-cols-2 gap-5">
                {/* Bar Chart */}
                <div className="bg-dark-700 border border-dark-border rounded-2xl p-6">
                  <h3 className="font-heading text-lg font-bold mb-5">Orders This Week</h3>
                  <div className="flex items-end gap-4 h-48 pt-5">
                    {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d, i) => {
                      const h = [45, 62, 55, 78, 85, 92, 70][i];
                      return (
                        <div key={d} className="flex-1 flex flex-col items-center h-full justify-end group">
                          <span className="text-[0.65rem] font-semibold text-slate-500 mb-1 opacity-0 group-hover:opacity-100 transition-opacity">{Math.floor(h * 0.5)}</span>
                          <div className="w-full max-w-[40px] bg-gradient-to-t from-primary to-primary-light rounded-t-md transition-all duration-700 hover:brightness-110 cursor-pointer" style={{ height: `${h}%` }} />
                          <span className="text-[0.65rem] text-slate-500 mt-2">{d}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Popular Items */}
                <div className="bg-dark-700 border border-dark-border rounded-2xl p-6">
                  <h3 className="font-heading text-lg font-bold mb-5">Popular Items</h3>
                  <div className="space-y-3">
                    {popularItems.map((item, i) => (
                      <div key={item.name} className="flex items-center gap-3 p-3 bg-dark-900 rounded-xl transition-all hover:bg-dark-600">
                        <span className="font-heading font-extrabold text-primary text-sm w-7">#{i + 1}</span>
                        <div className="flex-1"><strong className="block text-sm">{item.name}</strong><small className="text-slate-500 text-[0.7rem]">{item.restaurant || ''}</small></div>
                        <div className="text-right"><span className="block text-xs text-slate-400">{item.orders} orders</span><span className="text-xs text-primary font-semibold">₹{Number(item.revenue).toLocaleString()}</span></div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </>
          )}

          {activeTab === 'orders' && (
            <>
              <div className="mb-7"><h1 className="font-heading text-2xl font-extrabold">Order Management</h1><p className="text-slate-400 text-sm">Track and manage all orders</p></div>
              <div className="bg-dark-700 border border-dark-border rounded-2xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead><tr className="bg-dark-500">
                      {['Order ID', 'Customer', 'Restaurant', 'Total', 'Status', 'Time', ''].map(h => <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">{h}</th>)}
                    </tr></thead>
                    <tbody>{orders.map(o => (
                      <tr key={o.id} className="border-t border-dark-border hover:bg-dark-600 transition-colors">
                        <td className="px-4 py-3 text-sm font-semibold">{o.id}</td>
                        <td className="px-4 py-3 text-sm">{o.customer}</td>
                        <td className="px-4 py-3 text-sm">{o.restaurant}</td>
                        <td className="px-4 py-3 text-sm">₹{o.total?.toFixed(0)}</td>
                        <td className="px-4 py-3"><span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${o.status === 'delivered' ? 'bg-emerald-500/10 text-emerald-400' : o.status === 'on_the_way' ? 'bg-purple-500/10 text-purple-400' : o.status === 'preparing' ? 'bg-amber-500/10 text-amber-400' : 'bg-blue-500/10 text-blue-400'}`}>{o.status?.replace(/_/g, ' ')}</span></td>
                        <td className="px-4 py-3 text-sm text-slate-500">{o.time ? new Date(o.time).toLocaleTimeString() : ''}</td>
                        <td className="px-4 py-3"><button className="p-2 border border-dark-border-light rounded-lg text-slate-400 hover:text-primary hover:border-primary transition-all"><Eye size={14} /></button></td>
                      </tr>
                    ))}</tbody>
                  </table>
                </div>
              </div>
            </>
          )}

          {activeTab === 'restaurants' && (
            <>
              <div className="mb-7">
                <h1 className="font-heading text-2xl font-extrabold">Restaurant management</h1>
                <p className="text-slate-400 text-sm mt-1">Create listings, add menu items, then open the public menu page.</p>
              </div>

              <div className="grid lg:grid-cols-2 gap-5 mb-8">
                <form onSubmit={createRestaurant} className="bg-dark-700 border border-dark-border rounded-2xl p-5 space-y-3">
                  <h3 className="font-heading font-bold text-sm">New restaurant</h3>
                  {createErr && <p className="text-xs text-red-400 bg-red-500/10 border border-red-500/30 rounded-lg px-3 py-2">{createErr}</p>}
                  <div className="grid sm:grid-cols-2 gap-2">
                    <input required placeholder="Name" value={newRest.name} onChange={e => setNewRest(s => ({ ...s, name: e.target.value }))} className="px-3 py-2 rounded-xl bg-dark-900 border border-dark-border text-sm" />
                    <input required placeholder="Cuisine" value={newRest.cuisine} onChange={e => setNewRest(s => ({ ...s, cuisine: e.target.value }))} className="px-3 py-2 rounded-xl bg-dark-900 border border-dark-border text-sm" />
                  </div>
                  <input placeholder="Address" value={newRest.address} onChange={e => setNewRest(s => ({ ...s, address: e.target.value }))} className="w-full px-3 py-2 rounded-xl bg-dark-900 border border-dark-border text-sm" />
                  <input placeholder="Image URL (optional)" value={newRest.image} onChange={e => setNewRest(s => ({ ...s, image: e.target.value }))} className="w-full px-3 py-2 rounded-xl bg-dark-900 border border-dark-border text-sm" />
                  <div className="grid grid-cols-3 gap-2">
                    <input placeholder="Delivery time" value={newRest.deliveryTime} onChange={e => setNewRest(s => ({ ...s, deliveryTime: e.target.value }))} className="px-3 py-2 rounded-xl bg-dark-900 border border-dark-border text-sm" />
                    <input type="number" placeholder="Fee ₹" value={newRest.deliveryFee} onChange={e => setNewRest(s => ({ ...s, deliveryFee: e.target.value }))} className="px-3 py-2 rounded-xl bg-dark-900 border border-dark-border text-sm" />
                    <input type="number" placeholder="Min order ₹" value={newRest.minOrder} onChange={e => setNewRest(s => ({ ...s, minOrder: e.target.value }))} className="px-3 py-2 rounded-xl bg-dark-900 border border-dark-border text-sm" />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input type="number" step="any" placeholder="geo_lat (near me)" value={newRest.geoLat} onChange={e => setNewRest(s => ({ ...s, geoLat: e.target.value }))} className="px-3 py-2 rounded-xl bg-dark-900 border border-dark-border text-sm" />
                    <input type="number" step="any" placeholder="geo_lng" value={newRest.geoLng} onChange={e => setNewRest(s => ({ ...s, geoLng: e.target.value }))} className="px-3 py-2 rounded-xl bg-dark-900 border border-dark-border text-sm" />
                  </div>
                  <button type="submit" disabled={createBusy} className="w-full py-2.5 rounded-xl bg-gradient-primary text-white text-sm font-semibold disabled:opacity-50">{createBusy ? 'Creating…' : 'Create restaurant'}</button>
                </form>

                <form onSubmit={addMenuItem} className="bg-dark-700 border border-dark-border rounded-2xl p-5 space-y-3">
                  <h3 className="font-heading font-bold text-sm">Add menu item</h3>
                  <p className="text-xs text-slate-500">Creates the category if it does not exist.</p>
                  {menuErr && <p className="text-xs text-red-400 bg-red-500/10 border border-red-500/30 rounded-lg px-3 py-2">{menuErr}</p>}
                  <select required value={menuForm.restaurantId} onChange={e => setMenuForm(f => ({ ...f, restaurantId: e.target.value }))} className="w-full px-3 py-2 rounded-xl bg-dark-900 border border-dark-border text-sm">
                    <option value="">Select restaurant</option>
                    {restaurants.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
                  </select>
                  <div className="grid sm:grid-cols-2 gap-2">
                    <input required placeholder="Category (e.g. Starters)" value={menuForm.categoryName} onChange={e => setMenuForm(f => ({ ...f, categoryName: e.target.value }))} className="px-3 py-2 rounded-xl bg-dark-900 border border-dark-border text-sm" />
                    <input required placeholder="Item name" value={menuForm.name} onChange={e => setMenuForm(f => ({ ...f, name: e.target.value }))} className="px-3 py-2 rounded-xl bg-dark-900 border border-dark-border text-sm" />
                  </div>
                  <div className="grid sm:grid-cols-2 gap-2">
                    <input required type="number" placeholder="Price ₹" value={menuForm.price} onChange={e => setMenuForm(f => ({ ...f, price: e.target.value }))} className="px-3 py-2 rounded-xl bg-dark-900 border border-dark-border text-sm" />
                    <input placeholder="Description (optional)" value={menuForm.description} onChange={e => setMenuForm(f => ({ ...f, description: e.target.value }))} className="px-3 py-2 rounded-xl bg-dark-900 border border-dark-border text-sm" />
                  </div>
                  <button type="submit" disabled={menuBusy} className="w-full py-2.5 rounded-xl border border-primary text-primary text-sm font-semibold hover:bg-primary/10 disabled:opacity-50">{menuBusy ? 'Adding…' : 'Add menu item'}</button>
                </form>
              </div>

              <div className="grid md:grid-cols-2 gap-4">
                {restaurants.map(r => (
                  <div key={r.id} className="flex bg-dark-700 border border-dark-border rounded-2xl overflow-hidden transition-all hover:border-dark-border-light hover:-translate-y-1 duration-300">
                    <img src={r.image} alt={r.name} className="w-40 h-auto object-cover hidden sm:block" />
                    <div className="p-5 flex-1">
                      <h3 className="font-heading font-bold mb-1">{r.name}</h3>
                      <p className="text-slate-500 text-xs mb-2.5">{r.cuisine} cuisine</p>
                      <div className="flex items-center gap-3 text-xs text-slate-400 mb-3 flex-wrap">
                        <span className="flex items-center gap-1 text-amber-400"><Star size={12} fill="currentColor" /> {r.rating}</span>
                        <span className="flex items-center gap-1"><Clock size={12} /> {r.deliveryTime}</span>
                        <span className={`px-2 py-0.5 rounded-full text-[0.65rem] font-semibold ${r.isOpen ? 'bg-emerald-500/10 text-emerald-400' : 'bg-red-500/10 text-red-400'}`}>{r.isOpen ? 'Open' : 'Closed'}</span>
                      </div>
                      <div className="flex gap-2 flex-wrap">
                        <button type="button" onClick={() => openEdit(r)} className="px-3 py-1.5 border border-dark-border-light rounded-full text-xs font-medium text-slate-300 hover:border-primary hover:text-primary transition-all">Edit</button>
                        <button type="button" onClick={() => window.open(`${window.location.origin}/restaurant/${r.id}`, '_blank', 'noopener,noreferrer')} className="inline-flex items-center gap-1 px-3 py-1.5 border border-dark-border-light rounded-full text-xs font-medium text-slate-300 hover:border-primary hover:text-primary transition-all">
                          Menu <ExternalLink size={12} />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}

          {activeTab === 'partners' && (
            <>
              <div className="mb-7">
                <h1 className="font-heading text-2xl font-extrabold">Riders &amp; KYC</h1>
                <p className="text-slate-400 text-sm mt-1">
                  Verify delivery partners before they appear in the restaurant assign list. Restaurant GST KYC is approved
                  under <strong className="text-slate-300">Restaurants → Edit</strong>.
                </p>
              </div>
              <div className="bg-dark-700 border border-dark-border rounded-2xl overflow-hidden">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-slate-500 border-b border-dark-border">
                      <th className="px-4 py-3 font-medium">Rider</th>
                      <th className="px-4 py-3 font-medium">Vehicle</th>
                      <th className="px-4 py-3 font-medium">License / ID</th>
                      <th className="px-4 py-3 font-medium">KYC</th>
                      <th className="px-4 py-3 font-medium">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {riders.map((r) => (
                      <tr key={r.id} className="border-t border-dark-border">
                        <td className="px-4 py-3">
                          <div className="font-medium text-slate-200">{r.name}</div>
                          <div className="text-xs text-slate-500">{r.email}</div>
                        </td>
                        <td className="px-4 py-3 text-slate-400">{r.vehicle || '—'}</td>
                        <td className="px-4 py-3 text-slate-400 font-mono text-xs">{r.licenseId || '—'}</td>
                        <td className="px-4 py-3">
                          <span
                            className={`px-2 py-1 rounded-full text-xs font-semibold ${
                              r.kycStatus === 'verified'
                                ? 'bg-emerald-500/15 text-emerald-400'
                                : r.kycStatus === 'pending'
                                  ? 'bg-amber-500/15 text-amber-400'
                                  : r.kycStatus === 'rejected'
                                    ? 'bg-red-500/15 text-red-400'
                                    : 'bg-dark-600 text-slate-400'
                            }`}
                          >
                            {r.kycStatus}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap gap-1">
                            {['verified', 'pending', 'rejected'].map((st) => (
                              <button
                                key={st}
                                type="button"
                                disabled={riderBusyId === r.id}
                                onClick={async () => {
                                  setRiderBusyId(r.id);
                                  try {
                                    await api.adminRiderKyc(r.id, st);
                                    await loadData();
                                  } catch (e) {
                                    window.alert(e.message || 'Update failed');
                                  } finally {
                                    setRiderBusyId('');
                                  }
                                }}
                                className="px-2 py-1 rounded-lg border border-dark-border text-xs hover:border-primary disabled:opacity-50"
                              >
                                {st}
                              </button>
                            ))}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {riders.length === 0 && (
                  <p className="text-center text-slate-500 text-sm py-12">No rider accounts. Seed DB or register users with role rider.</p>
                )}
              </div>
            </>
          )}

          {activeTab === 'analytics' && (
            <>
              <div className="mb-7"><h1 className="font-heading text-2xl font-extrabold">Analytics</h1><p className="text-slate-400 text-sm">Business performance insights</p></div>
              <div className="grid lg:grid-cols-2 gap-5">
                <div className="bg-dark-700 border border-dark-border rounded-2xl p-7">
                  <h3 className="font-heading font-bold mb-5">Revenue Breakdown</h3>
                  <div className="flex items-center gap-7">
                    <div className="w-36 h-36 shrink-0">
                      <svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="50" fill="none" stroke="#1e293b" strokeWidth="20"/>
                        <circle cx="60" cy="60" r="50" fill="none" stroke="#FF6B35" strokeWidth="20" strokeDasharray="125 189" strokeDashoffset="0" transform="rotate(-90 60 60)"/>
                        <circle cx="60" cy="60" r="50" fill="none" stroke="#3b82f6" strokeWidth="20" strokeDasharray="75 239" strokeDashoffset="-125" transform="rotate(-90 60 60)"/>
                        <circle cx="60" cy="60" r="50" fill="none" stroke="#10b981" strokeWidth="20" strokeDasharray="50 264" strokeDashoffset="-200" transform="rotate(-90 60 60)"/>
                      </svg>
                    </div>
                    <div className="space-y-2.5">{[['#FF6B35', 'Food Sales (40%)'], ['#3b82f6', 'Delivery Fees (24%)'], ['#10b981', 'Commissions (16%)'], ['#1e293b', 'Other (20%)']].map(([c, l]) =>
                      <div key={l} className="flex items-center gap-2 text-sm text-slate-400"><span className="w-3 h-3 rounded-sm inline-block" style={{ background: c }} />{l}</div>
                    )}</div>
                  </div>
                </div>

                <div className="bg-dark-700 border border-dark-border rounded-2xl p-7 text-center">
                  <h3 className="font-heading font-bold mb-5 text-left">Customer Satisfaction</h3>
                  <div className="font-heading text-5xl font-extrabold text-primary">4.7<small className="text-xl text-slate-500">/5</small></div>
                  <div className="flex justify-center gap-1 my-2">{[...Array(5)].map((_, i) => <Star key={i} size={20} fill="#FFB800" color="#FFB800" />)}</div>
                  <p className="text-slate-500 text-sm mb-5">Based on 12,450 reviews</p>
                  <div className="space-y-2">{[85, 72, 45, 15, 5].map((v, i) => (
                    <div key={i} className="flex items-center gap-2 text-xs text-slate-400"><span className="w-7">{5 - i}★</span>
                      <div className="flex-1 h-2 bg-dark-900 rounded-full overflow-hidden"><div className="h-full bg-gradient-to-r from-primary to-amber-400 rounded-full transition-all duration-1000" style={{ width: `${v}%` }} /></div>
                      <span className="w-8 text-right">{v}%</span>
                    </div>
                  ))}</div>
                </div>
              </div>
            </>
          )}
        </main>
      </div>

      {editRestaurant && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fade-in">
          <div className="bg-dark-700 border border-dark-border rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="flex items-center justify-between px-5 py-4 border-b border-dark-border">
              <h2 className="font-heading text-lg font-bold">Edit restaurant</h2>
              <button type="button" onClick={closeEdit} className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-dark-600"><X size={20} /></button>
            </div>
            <div className="p-5 space-y-4">
              {editError && <p className="text-sm text-red-400 bg-red-500/10 border border-red-500/30 rounded-xl px-3 py-2">{editError}</p>}
              <div><label className="block text-xs font-semibold text-slate-500 mb-1">Name</label>
                <input value={editForm.name} onChange={e => setEditForm(f => ({ ...f, name: e.target.value }))} className="w-full px-3 py-2 rounded-xl bg-dark-900 border border-dark-border text-sm outline-none focus:border-primary" /></div>
              <div><label className="block text-xs font-semibold text-slate-500 mb-1">Cuisine</label>
                <input value={editForm.cuisine} onChange={e => setEditForm(f => ({ ...f, cuisine: e.target.value }))} className="w-full px-3 py-2 rounded-xl bg-dark-900 border border-dark-border text-sm outline-none focus:border-primary" /></div>
              <div><label className="block text-xs font-semibold text-slate-500 mb-1">Description</label>
                <textarea value={editForm.description} onChange={e => setEditForm(f => ({ ...f, description: e.target.value }))} rows={3} className="w-full px-3 py-2 rounded-xl bg-dark-900 border border-dark-border text-sm outline-none focus:border-primary resize-none" /></div>
              <div><label className="block text-xs font-semibold text-slate-500 mb-1">Address</label>
                <input value={editForm.address} onChange={e => setEditForm(f => ({ ...f, address: e.target.value }))} className="w-full px-3 py-2 rounded-xl bg-dark-900 border border-dark-border text-sm outline-none focus:border-primary" /></div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="block text-xs font-semibold text-slate-500 mb-1">Delivery time</label>
                  <input value={editForm.deliveryTime} onChange={e => setEditForm(f => ({ ...f, deliveryTime: e.target.value }))} placeholder="25-35 min" className="w-full px-3 py-2 rounded-xl bg-dark-900 border border-dark-border text-sm outline-none focus:border-primary" /></div>
                <div><label className="block text-xs font-semibold text-slate-500 mb-1">Min order (₹)</label>
                  <input type="number" min={0} value={editForm.minOrder} onChange={e => setEditForm(f => ({ ...f, minOrder: e.target.value }))} className="w-full px-3 py-2 rounded-xl bg-dark-900 border border-dark-border text-sm outline-none focus:border-primary" /></div>
              </div>
              <div><label className="block text-xs font-semibold text-slate-500 mb-1">Delivery fee (₹)</label>
                <input type="number" min={0} value={editForm.deliveryFee} onChange={e => setEditForm(f => ({ ...f, deliveryFee: e.target.value }))} className="w-full px-3 py-2 rounded-xl bg-dark-900 border border-dark-border text-sm outline-none focus:border-primary" /></div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="block text-xs font-semibold text-slate-500 mb-1">Outlet label</label>
                  <input value={editForm.outletLabel} onChange={e => setEditForm(f => ({ ...f, outletLabel: e.target.value }))} placeholder="e.g. Andheri" className="w-full px-3 py-2 rounded-xl bg-dark-900 border border-dark-border text-sm outline-none focus:border-primary" /></div>
                <div><label className="block text-xs font-semibold text-slate-500 mb-1">Chain / group ID</label>
                  <input value={editForm.outletGroupId} onChange={e => setEditForm(f => ({ ...f, outletGroupId: e.target.value }))} placeholder="shared across outlets" className="w-full px-3 py-2 rounded-xl bg-dark-900 border border-dark-border text-sm outline-none focus:border-primary" /></div>
              </div>
              <div><label className="block text-xs font-semibold text-slate-500 mb-1">Partner KYC status</label>
                <select value={editForm.kycStatus} onChange={e => setEditForm(f => ({ ...f, kycStatus: e.target.value }))} className="w-full px-3 py-2 rounded-xl bg-dark-900 border border-dark-border text-sm outline-none focus:border-primary">
                  {['none', 'pending', 'verified', 'rejected'].map((s) => <option key={s} value={s}>{s}</option>)}
                </select></div>
              <div><label className="block text-xs font-semibold text-slate-500 mb-1">KYC admin notes</label>
                <input value={editForm.kycNotes} onChange={e => setEditForm(f => ({ ...f, kycNotes: e.target.value }))} className="w-full px-3 py-2 rounded-xl bg-dark-900 border border-dark-border text-sm outline-none focus:border-primary" /></div>
              <label className="flex items-center gap-2 cursor-pointer text-sm text-slate-300">
                <input type="checkbox" checked={editForm.isOpen} onChange={e => setEditForm(f => ({ ...f, isOpen: e.target.checked }))} className="rounded border-dark-border text-primary focus:ring-primary" />
                Restaurant is open for orders
              </label>
            </div>
            <div className="flex justify-end gap-2 px-5 py-4 border-t border-dark-border">
              <button type="button" onClick={closeEdit} className="px-4 py-2 rounded-full text-sm font-medium border border-dark-border-light text-slate-300 hover:border-primary">Cancel</button>
              <button type="button" disabled={editSaving} onClick={saveEdit} className="px-4 py-2 rounded-full text-sm font-semibold bg-gradient-primary text-white disabled:opacity-50">{editSaving ? 'Saving…' : 'Save'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
