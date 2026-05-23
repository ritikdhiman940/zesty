import { useState, useEffect } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { MapPin, CreditCard, Wallet, Banknote, Check, ChevronRight } from 'lucide-react';
import { toast } from 'sonner';
import { useCart } from '../context/CartContext';
import { useOrders } from '../context/OrderContext';
import { useAuth } from '../context/AuthContext';
import api from '../utils/api';

export default function CheckoutPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { items, restaurantName, restaurantId, subtotal, tax, deliveryFee, total, clearCart } = useCart();
  const { placeOrder } = useOrders();
  const { isAuthenticated, user } = useAuth();
  const [step, setStep] = useState(1);
  const [isProcessing, setIsProcessing] = useState(false);
  const [orderPlaced, setOrderPlaced] = useState(false);
  const [orderError, setOrderError] = useState('');
  const [address, setAddress] = useState({ label: 'Home', street: '', instructions: '' });
  const [paymentMethod, setPaymentMethod] = useState('card');
  const [couponCode, setCouponCode] = useState('');
  const [couponDiscount, setCouponDiscount] = useState(0);
  const [couponMessage, setCouponMessage] = useState('');
  const [stripeHint, setStripeHint] = useState('');

  useEffect(() => {
    if (searchParams.get('cancelled') === '1') {
      toast.message('Payment was cancelled. You can choose a method and try again.');
      navigate('/checkout', { replace: true });
    }
  }, [searchParams, navigate]);

  useEffect(() => {
    api
      .getPaymentConfig()
      .then((d) => {
        if (d.upiSetupHint) setStripeHint(d.upiSetupHint);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!user?.addresses?.length) return;
    const def = user.addresses.find(a => a.isDefault) || user.addresses[0];
    if (def?.address) {
      setAddress(prev => (prev.street ? prev : { ...prev, street: def.address, label: def.label || prev.label }));
    }
  }, [user]);

  if (!isAuthenticated) return <Navigate to="/auth" replace state={{ from: '/checkout' }} />;
  if (items.length === 0 && !orderPlaced) return <Navigate to="/cart" replace />;

  const discountedSubtotal = Math.max(0, subtotal - couponDiscount);
  const discountedTax = Math.round(discountedSubtotal * 0.05);
  const orderTotal = discountedSubtotal + discountedTax + deliveryFee;

  const applyCoupon = async () => {
    setCouponMessage('');
    if (!couponCode.trim()) return;
    try {
      const data = await api.validateCoupon(couponCode.trim(), restaurantId, subtotal);
      setCouponDiscount(data.discount || 0);
      setCouponMessage(data.valid ? `Saved ₹${data.discount}` : '');
      toast.success(`Coupon applied: −₹${data.discount}`);
    } catch (err) {
      setCouponDiscount(0);
      setCouponMessage(err.message);
      toast.error(err.message);
    }
  };

  const handlePlaceOrder = async () => {
    setOrderError('');
    if (!restaurantId) {
      setOrderError('Cart is missing restaurant info. Go back to the menu and add items again.');
      return;
    }
    if (!address.street?.trim()) {
      setOrderError('Please enter a delivery address.');
      setStep(1);
      return;
    }
    setIsProcessing(true);
    try {
      if (paymentMethod === 'cod') {
        const result = await placeOrder({
          items: items.map((it) => ({
            ...it,
            menuItemId: it.menuItemId || it.id,
          })),
          restaurantName,
          restaurantId,
          subtotal: discountedSubtotal,
          tax: discountedTax,
          deliveryFee,
          total: orderTotal,
          couponCode: couponDiscount > 0 ? couponCode : undefined,
          address,
          paymentMethod: 'cod',
          userName: user.name,
          userEmail: user.email,
          userLat: user?.last_location?.lat,
          userLng: user?.last_location?.lng,
        });
        if (result.success) {
          setOrderPlaced(true);
          clearCart();
        } else {
          setOrderError(result.error || 'Could not place order. Please try again.');
        }
        setIsProcessing(false);
        return;
      }

      const { url } = await api.createCheckoutSession({
        items: items.map((it) => ({ ...it, menuItemId: it.menuItemId || it.id })),
        restaurantName,
        restaurantId,
        subtotal: discountedSubtotal,
        tax: discountedTax,
        deliveryFee,
        total: orderTotal,
        couponCode: couponDiscount > 0 ? couponCode : undefined,
        address,
        paymentMethod,
        userName: user.name,
        userEmail: user.email,
        userLat: user?.last_location?.lat,
        userLng: user?.last_location?.lng,
        clientOrigin: typeof window !== 'undefined' ? window.location.origin : undefined,
      });
      if (url) {
        window.location.href = url;
        return;
      }
      setOrderError('Could not start payment. Check that STRIPE_SECRET_KEY is set on the server.');
    } catch (err) {
      const msg = err.message || 'Payment could not be started.';
      setOrderError(msg);
      toast.error(msg);
    }
    setIsProcessing(false);
  };

  if (orderPlaced) return (
    <div className="min-h-[calc(100vh-72px)] flex items-center justify-center px-6">
      <div className="text-center max-w-md animate-fade-in-up">
        <div className="w-20 h-20 mx-auto mb-6 bg-emerald-500 rounded-full flex items-center justify-center text-white animate-check-pop shadow-lg shadow-emerald-500/30"><Check size={48} /></div>
        <h1 className="font-heading text-3xl font-extrabold mb-2">Order Placed! 🎉</h1>
        <p className="text-slate-400 mb-8">Your order has been confirmed and is being prepared.</p>
        <div className="flex gap-3 justify-center">
          <button onClick={() => navigate('/tracking')} className="px-7 py-3 bg-gradient-primary text-white rounded-full font-semibold glow-shadow transition-all hover:-translate-y-0.5 flex items-center gap-2">Track Order <ChevronRight size={18} /></button>
          <button onClick={() => navigate('/')} className="px-7 py-3 border-2 border-dark-border-light text-white rounded-full font-semibold transition-all hover:border-primary">Home</button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="py-10 min-h-[calc(100vh-72px)] animate-fade-in">
      <div className="max-w-7xl mx-auto px-6">
        <h1 className="font-heading text-3xl font-extrabold mb-7">Checkout</h1>

        {/* Steps */}
        <div className="flex items-center justify-center gap-0 mb-10 max-w-md mx-auto">
          {['Delivery', 'Payment', 'Confirm'].map((label, i) => (
            <div key={label} className="flex items-center">
              <div className="flex items-center gap-2">
                <div className={`w-9 h-9 rounded-full flex items-center justify-center font-bold text-sm border-2 transition-all duration-500 ${step > i + 1 ? 'bg-primary border-primary text-white' : step === i + 1 ? 'border-primary text-primary' : 'border-dark-border text-slate-500'}`}>
                  {step > i + 1 ? <Check size={16} /> : i + 1}
                </div>
                <span className={`text-sm font-medium transition-colors ${step >= i + 1 ? 'text-white' : 'text-slate-500'}`}>{label}</span>
              </div>
              {i < 2 && <div className={`w-12 h-0.5 mx-2 transition-colors duration-500 ${step > i + 1 ? 'bg-primary' : 'bg-dark-border'}`} />}
            </div>
          ))}
        </div>

        <div className="grid lg:grid-cols-[1fr_360px] gap-8">
          <div className="bg-dark-700 border border-dark-border rounded-2xl p-8 animate-fade-in-up">
            {step === 1 && (
              <>
                <h2 className="font-heading text-xl font-bold flex items-center gap-2 mb-6"><MapPin size={22} className="text-primary" /> Delivery Address</h2>
                <div className="space-y-5">
                  <div><label className="block text-sm font-semibold mb-2">Address Label</label>
                    <div className="flex gap-2">{['Home', 'Work', 'Other'].map(l => <button key={l} onClick={() => setAddress({ ...address, label: l })} className={`px-5 py-2 rounded-full border text-sm font-medium transition-all ${address.label === l ? 'border-primary bg-primary/10 text-primary' : 'border-dark-border text-slate-400 hover:border-primary/50'}`}>{l}</button>)}</div>
                  </div>
                  <div><label className="block text-sm font-semibold mb-2">Delivery Address</label>
                    <textarea value={address.street} onChange={e => setAddress({ ...address, street: e.target.value })} rows="3" placeholder="Enter your full delivery address..."
                      className="w-full px-4 py-3 bg-dark-900 border border-dark-border rounded-xl text-white resize-none outline-none transition-all focus:border-primary focus:shadow-[0_0_0_3px_rgba(255,107,53,0.15)]" />
                  </div>
                  <div><label className="block text-sm font-semibold mb-2">Delivery Instructions (Optional)</label>
                    <input type="text" value={address.instructions} onChange={e => setAddress({ ...address, instructions: e.target.value })} placeholder="e.g., Ring the doorbell"
                      className="w-full px-4 py-3 bg-dark-900 border border-dark-border rounded-xl text-white outline-none transition-all focus:border-primary focus:shadow-[0_0_0_3px_rgba(255,107,53,0.15)]" />
                  </div>
                  <button onClick={() => setStep(2)} disabled={!address.street} className="flex items-center justify-center gap-2 w-full py-3.5 bg-gradient-primary text-white rounded-full font-semibold glow-shadow transition-all hover:-translate-y-0.5 disabled:opacity-50 disabled:cursor-not-allowed active:scale-[0.98]">Continue to Payment <ChevronRight size={18} /></button>
                </div>
              </>
            )}

            {step === 2 && (
              <>
                <h2 className="font-heading text-xl font-bold flex items-center gap-2 mb-6"><CreditCard size={22} className="text-primary" /> Payment Method</h2>
                <p className="text-xs text-slate-500 mb-2">
                  Online payments use <strong className="text-slate-400">Stripe Checkout</strong> in{' '}
                  <strong className="text-slate-400">INR</strong>. UPI shows when enabled on your Stripe account.
                </p>
                {stripeHint ? (
                  <p className="text-xs text-amber-200/90 bg-amber-500/10 border border-amber-500/25 rounded-lg px-3 py-2 mb-4">
                    {stripeHint}
                  </p>
                ) : null}
                <div className="space-y-3 mb-6">
                  {[
                    { key: 'card', icon: CreditCard, title: 'Card / wallets', sub: 'Stripe — cards and local methods if enabled' },
                    { key: 'upi', icon: Wallet, title: 'UPI (GPay, PhonePe, Paytm)', sub: 'Stripe Checkout with UPI first (QR / VPA)' },
                    { key: 'cod', icon: Banknote, title: 'Cash on Delivery', sub: 'Pay when food arrives' },
                  ].map((opt) => (
                    <button key={opt.key} type="button" onClick={() => setPaymentMethod(opt.key)}
                      className={`flex items-center gap-4 w-full p-5 rounded-xl border-2 transition-all duration-300 text-left ${paymentMethod === opt.key ? 'border-primary bg-primary/5' : 'border-dark-border hover:border-dark-border-light'}`}>
                      <opt.icon size={24} className="text-primary shrink-0" />
                      <div className="flex-1"><strong className="block">{opt.title}</strong><small className="text-slate-500 text-xs">{opt.sub}</small></div>
                      <div className={`w-5 h-5 rounded-full border-2 ${paymentMethod === opt.key ? 'border-primary' : 'border-dark-border'} relative`}>
                        {paymentMethod === opt.key && <div className="absolute inset-[3px] bg-primary rounded-full" />}
                      </div>
                    </button>
                  ))}
                </div>
                <div className="flex gap-3 justify-end">
                  <button onClick={() => setStep(1)} className="px-6 py-2.5 border-2 border-dark-border-light text-white rounded-full font-semibold transition-all hover:border-primary">Back</button>
                  <button onClick={() => setStep(3)} className="px-6 py-2.5 bg-gradient-primary text-white rounded-full font-semibold glow-shadow transition-all hover:-translate-y-0.5 flex items-center gap-2 active:scale-[0.98]">Review Order <ChevronRight size={18} /></button>
                </div>
              </>
            )}

            {step === 3 && (
              <>
                <h2 className="font-heading text-xl font-bold mb-6">Review Your Order</h2>
                <div className="space-y-4 mb-6">
                  {[
                    { emoji: '📍', title: 'Delivery Address', content: `${address.label}: ${address.street}` },
                    { emoji: '💳', title: 'Payment', content: paymentMethod === 'card' ? 'Card (Stripe)' : paymentMethod === 'upi' ? 'UPI / Card (Stripe)' : 'Cash on Delivery' },
                  ].map(block => (
                    <div key={block.title} className="bg-dark-900 rounded-xl p-4"><h4 className="font-semibold mb-1">{block.emoji} {block.title}</h4><p className="text-slate-400 text-sm">{block.content}</p></div>
                  ))}
                  <div className="bg-dark-900 rounded-xl p-4">
                    <h4 className="font-semibold mb-2">🍽️ Items from {restaurantName}</h4>
                    {items.map(it => <div key={it.id} className="flex justify-between py-1 text-sm text-slate-400"><span>{it.name} × {it.quantity}</span><span>₹{(it.price * it.quantity).toFixed(0)}</span></div>)}
                  </div>
                </div>
                <div className="flex gap-3 justify-end">
                  <button onClick={() => setStep(2)} className="px-6 py-2.5 border-2 border-dark-border-light text-white rounded-full font-semibold transition-all hover:border-primary">Back</button>
                  <button onClick={handlePlaceOrder} disabled={isProcessing} className="px-6 py-2.5 bg-gradient-primary text-white rounded-full font-semibold glow-shadow transition-all hover:-translate-y-0.5 disabled:opacity-50 active:scale-[0.98] flex items-center gap-2">
                    {isProcessing ? (
                      <>
                        <span className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />{' '}
                        {paymentMethod === 'cod' ? 'Placing order…' : 'Redirecting to Stripe…'}
                      </>
                    ) : (
                      <>
                        {paymentMethod === 'cod' ? 'Place order' : 'Pay with Stripe'} — ₹{orderTotal.toFixed(0)}
                      </>
                    )}
                  </button>
                </div>
                {orderError && (
                  <p className="mt-4 text-sm text-red-400">{orderError}</p>
                )}
              </>
            )}
          </div>

          {/* Sidebar */}
          <div className="lg:sticky lg:top-24 self-start">
            <div className="bg-dark-700 border border-dark-border rounded-2xl p-6">
              <h3 className="font-heading font-bold mb-1">Order Summary</h3>
              <p className="text-slate-500 text-xs mb-4">from {restaurantName}</p>
              {items.map(it => <div key={it.id} className="flex justify-between text-xs text-slate-400 py-1"><span>{it.quantity}× {it.name}</span><span>₹{(it.price * it.quantity).toFixed(0)}</span></div>)}
              <div className="h-px bg-dark-border my-3" />
              <div className="flex gap-2 mt-4 mb-2">
                <input type="text" value={couponCode} onChange={(e) => setCouponCode(e.target.value.toUpperCase())} placeholder="Coupon code"
                  className="flex-1 px-3 py-2 bg-dark-900 border border-dark-border rounded-lg text-sm text-white outline-none focus:border-primary" />
                <button type="button" onClick={applyCoupon} className="px-3 py-2 text-sm font-semibold rounded-lg border border-primary text-primary hover:bg-primary/10">Apply</button>
              </div>
              {couponMessage && <p className="text-xs text-primary mb-2">{couponMessage}</p>}
              {[['Subtotal', discountedSubtotal], ...(couponDiscount > 0 ? [['Coupon', -couponDiscount]] : []), ['Tax (5%)', discountedTax], ['Delivery Fee', deliveryFee]].map(([l, v]) => (
                <div key={l} className="flex justify-between py-1 text-sm"><span className="text-slate-400">{l}</span><span className={v < 0 ? 'text-green-400' : ''}>{v < 0 ? `−₹${Math.abs(v).toFixed(0)}` : `₹${v.toFixed(0)}`}</span></div>
              ))}
              <div className="h-px bg-dark-border my-3" />
              <div className="flex justify-between font-bold text-lg"><span>Total</span><span className="text-primary">₹{orderTotal.toFixed(0)}</span></div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
