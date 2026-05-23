import { useState, useEffect } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { User, Mail, Phone, MapPin, Edit3, Save, LogOut, Package, Clock, Plus, Trash2, Gift } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useOrders } from '../context/OrderContext';
import api from '../utils/api';

export default function ProfilePage() {
  const { user, isAuthenticated, logout, updateProfile, refreshUser } = useAuth();
  const { orders, loadOrders, setCurrentOrder } = useOrders();
  const navigate = useNavigate();
  const [isEditing, setIsEditing] = useState(false);
  const [editData, setEditData] = useState({ name: '', email: '', phone: '' });
  const [activeTab, setActiveTab] = useState('profile');
  const [newAddr, setNewAddr] = useState({ label: 'Home', address: '', isDefault: false });
  const [addrBusy, setAddrBusy] = useState(false);

  const isStaff = user?.role === 'admin' || user?.role === 'restaurant_admin' || user?.role === 'rider';

  useEffect(() => {
    if (!isStaff) loadOrders();
  }, [loadOrders, isStaff]);

  useEffect(() => {
    if (isStaff) setActiveTab((t) => (t === 'orders' ? 'profile' : t));
  }, [isStaff]);

  if (!isAuthenticated) return <Navigate to="/auth" replace />;

  const handleEdit = () => { setEditData({ name: user.name, email: user.email, phone: user.phone || '' }); setIsEditing(true); };
  const handleSave = async () => { await updateProfile(editData); setIsEditing(false); };

  const tabs = [
    { key: 'profile', icon: User, label: 'Profile Info' },
    ...(!isStaff ? [{ key: 'orders', icon: Package, label: 'Order History' }] : []),
    { key: 'addresses', icon: MapPin, label: 'Addresses' },
  ];

  return (
    <div className="py-10 min-h-[calc(100vh-72px)] animate-fade-in">
      <div className="max-w-7xl mx-auto px-6 grid lg:grid-cols-[280px_1fr] gap-8">
        {/* Sidebar */}
        <div className="lg:sticky sticky-below-nav self-start space-y-4">
          <div className="text-center bg-dark-700 border border-dark-border rounded-2xl p-8">
            <div className="w-20 h-20 mx-auto mb-4 bg-gradient-primary rounded-full flex items-center justify-center text-3xl font-extrabold text-white shadow-lg shadow-primary/30">{user?.avatar}</div>
            <h2 className="font-heading text-xl font-bold">{user?.name}</h2>
            <p className="text-slate-500 text-sm">{user?.email}</p>
            <div className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 border border-primary/30 text-primary text-sm font-semibold">
              <Gift size={16} />
              {Number(user?.loyalty_points ?? 0).toLocaleString()} loyalty pts
            </div>
          </div>
          <div className="bg-dark-700 border border-dark-border rounded-2xl overflow-hidden">
            {tabs.map(tab => (
              <button key={tab.key} onClick={() => setActiveTab(tab.key)} className={`flex items-center gap-2.5 w-full px-5 py-3.5 text-sm font-medium border-l-[3px] transition-all ${activeTab === tab.key ? 'border-l-primary text-primary bg-primary/5' : 'border-l-transparent text-slate-400 hover:bg-dark-600'}`}>
                <tab.icon size={18} /> {tab.label}
              </button>
            ))}
            <button onClick={() => { logout(); navigate('/'); }} className="flex items-center gap-2.5 w-full px-5 py-3.5 text-sm font-medium border-l-[3px] border-l-transparent text-slate-400 hover:text-red-400 hover:bg-red-400/5 transition-all">
              <LogOut size={18} /> Logout
            </button>
          </div>
        </div>

        {/* Main */}
        <div className="bg-dark-700 border border-dark-border rounded-2xl p-8 animate-fade-in-up">
          {activeTab === 'profile' && (
            <>
              <div className="flex justify-between items-center mb-7">
                <h2 className="font-heading text-xl font-bold">Profile Information</h2>
                <button onClick={isEditing ? handleSave : handleEdit} className={`flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-semibold transition-all ${isEditing ? 'bg-gradient-primary text-white glow-shadow' : 'border-2 border-dark-border-light text-slate-300 hover:border-primary hover:text-primary'}`}>
                  {isEditing ? <><Save size={16} /> Save</> : <><Edit3 size={16} /> Edit</>}
                </button>
              </div>
              <div className="grid md:grid-cols-2 gap-6">
                {[{ icon: User, label: 'Full Name', key: 'name' }, { icon: Mail, label: 'Email', key: 'email' }, { icon: Phone, label: 'Phone', key: 'phone' }].map(field => (
                  <div key={field.key}>
                    <label className="flex items-center gap-1.5 text-xs text-slate-500 font-medium mb-1.5"><field.icon size={14} /> {field.label}</label>
                    {isEditing ? <input value={editData[field.key]} onChange={e => setEditData({ ...editData, [field.key]: e.target.value })} className="w-full px-4 py-2.5 bg-dark-900 border border-dark-border rounded-xl text-white outline-none focus:border-primary transition-colors" />
                      : <p className="text-sm">{user?.[field.key] || 'Not set'}</p>}
                  </div>
                ))}
                <div><label className="flex items-center gap-1.5 text-xs text-slate-500 font-medium mb-1.5"><Clock size={14} /> Member Since</label>
                  <p className="text-sm">{new Date(user?.joinedDate).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}</p></div>
              </div>
            </>
          )}

          {activeTab === 'orders' && !isStaff && (
            <>
              <h2 className="font-heading text-xl font-bold mb-6">Order History</h2>
              {orders.length > 0 ? (
                <div className="space-y-3">{orders.map((order, i) => (
                  <div key={order.id} className="bg-dark-900 border border-dark-border rounded-xl p-5 animate-fade-in-up" style={{ animationDelay: `${i * 0.05}s`, animationFillMode: 'both' }}>
                    <div className="flex justify-between items-center mb-2"><div><strong>{order.id}</strong><span className="text-slate-500 text-xs ml-2">{new Date(order.placedAt).toLocaleDateString()}</span></div>
                      <span
                        className={`px-3 py-1 rounded-full text-xs font-semibold ${
                          order.status === 'delivered'
                            ? 'bg-emerald-500/10 text-emerald-400'
                            : order.status === 'on_the_way'
                              ? 'bg-purple-500/10 text-purple-400'
                              : order.status === 'pending_payment'
                                ? 'bg-amber-500/10 text-amber-400'
                                : order.status === 'accepted'
                                  ? 'bg-sky-500/10 text-sky-400'
                                  : order.status === 'preparing'
                                  ? 'bg-orange-500/10 text-orange-300'
                                  : 'bg-blue-500/10 text-blue-400'
                        }`}
                      >
                        {(order.status || 'pending').replace(/_/g, ' ')}
                      </span></div>
                    <p className="text-slate-400 text-sm mb-2">{order.restaurantName}</p>
                    <div className="flex flex-wrap gap-1.5 mb-3">{order.items.map(it => <span key={it.id} className="px-2.5 py-1 bg-dark-700 rounded-full text-xs text-slate-400">{it.quantity}× {it.name}</span>)}</div>
                    <div className="flex justify-between items-center"><strong className="text-primary">₹{Number(order.total).toFixed(0)}</strong>
                      <button
                        type="button"
                        onClick={() => {
                          setCurrentOrder(order);
                          navigate('/tracking');
                        }}
                        className="px-4 py-1.5 border border-dark-border-light rounded-full text-xs font-medium text-slate-300 hover:border-primary hover:text-primary transition-all"
                      >
                        Track
                      </button></div>
                  </div>
                ))}</div>
              ) : <div className="text-center py-16 text-slate-500"><Package size={48} className="mx-auto mb-4 opacity-30" /><h3 className="font-bold mb-1 text-white">No orders yet</h3><p className="text-sm">Your history appears here</p></div>}
            </>
          )}

          {activeTab === 'addresses' && (
            <>
              <h2 className="font-heading text-xl font-bold mb-6">Saved Addresses</h2>
              <form
                className="mb-8 p-5 bg-dark-900 border border-dark-border rounded-xl space-y-4"
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!newAddr.address.trim()) return;
                  setAddrBusy(true);
                  try {
                    await api.addAddress(newAddr);
                    setNewAddr({ label: 'Home', address: '', isDefault: false });
                    await refreshUser();
                  } catch {
                    /* handled by api */
                  } finally {
                    setAddrBusy(false);
                  }
                }}
              >
                <p className="text-sm text-slate-400">Saved to your account (MongoDB).</p>
                <div className="flex flex-wrap gap-2">
                  {['Home', 'Work', 'Other'].map(l => (
                    <button key={l} type="button" onClick={() => setNewAddr({ ...newAddr, label: l })}
                      className={`px-4 py-2 rounded-full border text-sm font-medium ${newAddr.label === l ? 'border-primary bg-primary/10 text-primary' : 'border-dark-border text-slate-400'}`}>{l}</button>
                  ))}
                </div>
                <textarea value={newAddr.address} onChange={e => setNewAddr({ ...newAddr, address: e.target.value })} rows={2} placeholder="Full address"
                  className="w-full px-4 py-3 bg-dark-800 border border-dark-border rounded-xl text-white text-sm outline-none focus:border-primary resize-none" />
                <label className="flex items-center gap-2 text-sm text-slate-400">
                  <input type="checkbox" checked={newAddr.isDefault} onChange={e => setNewAddr({ ...newAddr, isDefault: e.target.checked })} className="rounded" />
                  Set as default
                </label>
                <button type="submit" disabled={addrBusy} className="px-6 py-2.5 bg-gradient-primary text-white rounded-full font-semibold text-sm disabled:opacity-50">
                  {addrBusy ? 'Saving…' : <><Plus size={16} className="inline mr-1" /> Save address</>}
                </button>
              </form>
              {user?.addresses?.length > 0 ? (
                <div className="space-y-3">{user.addresses.map(addr => (
                  <div key={addr.id} className="bg-dark-900 border border-dark-border rounded-xl p-5 flex justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2 mb-2"><MapPin size={16} className="text-primary" /><strong className="text-sm">{addr.label}</strong>
                        {addr.isDefault && <span className="px-2.5 py-0.5 bg-primary/10 text-primary rounded-full text-[0.65rem] font-semibold">Default</span>}</div>
                      <p className="text-slate-400 text-sm">{addr.address}</p>
                    </div>
                    <button type="button" onClick={async () => {
                      if (!confirm('Delete this address?')) return;
                      try {
                        await api.deleteAddress(addr.id);
                        await refreshUser();
                      } catch { /* noop */ }
                    }} className="shrink-0 self-start p-2 text-slate-500 hover:text-red-400 transition-colors" aria-label="Delete address"><Trash2 size={18} /></button>
                  </div>
                ))}</div>
              ) : <div className="text-center py-8 text-slate-500"><MapPin size={48} className="mx-auto mb-4 opacity-30" /><h3 className="font-bold mb-1 text-white">No saved addresses</h3><p className="text-sm">Add one above or at checkout</p></div>}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
