import { Link } from 'react-router-dom';
import { Trash2, Plus, Minus, ShoppingBag, ArrowRight, ArrowLeft } from 'lucide-react';
import { useCart } from '../context/CartContext';

export default function CartPage() {
  const { items, restaurantName, restaurantId, updateQuantity, removeItem, clearCart, subtotal, tax, deliveryFee, total, itemCount } = useCart();

  if (items.length === 0) return (
    <div className="min-h-[calc(100vh-72px)] flex items-center justify-center">
      <div className="text-center animate-fade-in-up">
        <span className="text-7xl block mb-5">🛒</span>
        <h2 className="font-heading text-2xl font-bold mb-2">Your cart is empty</h2>
        <p className="text-slate-400 mb-7 max-w-sm">Looks like you haven't added anything yet. Browse our restaurants!</p>
        <Link to="/restaurants" className="inline-flex items-center gap-2 px-7 py-3 bg-gradient-primary text-white rounded-full font-semibold glow-shadow transition-all hover:-translate-y-1">
          <ShoppingBag size={20} /> Browse Restaurants
        </Link>
      </div>
    </div>
  );

  return (
    <div className="py-10 min-h-[calc(100vh-72px)] animate-fade-in">
      <div className="max-w-7xl mx-auto px-6">
        <div className="mb-8">
          <Link to="/restaurants" className="inline-flex items-center gap-1.5 text-primary font-medium text-sm mb-3 hover:underline"><ArrowLeft size={18} /> Continue Shopping</Link>
          <h1 className="font-heading text-3xl font-extrabold">Your Cart</h1>
          <p className="text-slate-400">from <strong className="text-white">{restaurantName}</strong> • {itemCount} items</p>
        </div>

        <div className="grid lg:grid-cols-[1fr_380px] gap-8">
          <div className="space-y-3">
            {items.map((item, i) => (
              <div key={item.id} className="flex items-center gap-4 bg-dark-700 border border-dark-border rounded-xl p-4 transition-all duration-300 hover:border-dark-border-light animate-fade-in-up" style={{ animationDelay: `${i * 0.05}s`, animationFillMode: 'both' }}>
                <img src={item.image} alt={item.name} className="w-20 h-20 rounded-lg object-cover shrink-0" />
                <div className="flex-1 min-w-0">
                  <h3 className="font-semibold text-sm truncate">{item.name}</h3>
                  <p className="text-slate-500 text-xs truncate">{item.description}</p>
                  <span className="text-slate-400 text-sm">₹{item.price.toFixed(0)}</span>
                </div>
                <div className="flex items-center gap-4 shrink-0">
                  <div className="flex items-center border border-dark-border rounded-full overflow-hidden">
                    <button onClick={() => updateQuantity(item.id, item.quantity - 1)} className="w-8 h-8 flex items-center justify-center hover:bg-dark-500 transition-colors"><Minus size={14} /></button>
                    <span className="px-3 font-semibold text-sm">{item.quantity}</span>
                    <button onClick={() => updateQuantity(item.id, item.quantity + 1)} className="w-8 h-8 flex items-center justify-center hover:bg-dark-500 transition-colors"><Plus size={14} /></button>
                  </div>
                  <span className="font-bold w-16 text-right">₹{(item.price * item.quantity).toFixed(0)}</span>
                  <button onClick={() => removeItem(item.id)} className="p-2 text-slate-500 rounded-full transition-all hover:text-red-400 hover:bg-red-400/10"><Trash2 size={16} /></button>
                </div>
              </div>
            ))}
            <button onClick={clearCart} className="flex items-center gap-2 text-red-400 text-sm font-medium py-2 hover:underline"><Trash2 size={14} /> Clear Cart</button>
          </div>

          <div className="lg:sticky lg:top-24 self-start">
            <div className="bg-dark-700 border border-dark-border rounded-2xl p-7">
              <h3 className="font-heading text-xl font-bold mb-5">Order Summary</h3>
              {[['Subtotal', subtotal], ['Tax (5%)', tax], ['Delivery Fee', deliveryFee]].map(([label, val]) => (
                <div key={label} className="flex justify-between py-2 text-sm"><span className="text-slate-400">{label}</span><span>₹{val.toFixed(0)}</span></div>
              ))}
              <div className="h-px bg-dark-border my-3" />
              <div className="flex justify-between py-2 font-bold text-lg"><span>Total</span><span className="text-primary">₹{total.toFixed(0)}</span></div>
              {!restaurantId ? (
                <p className="text-amber-400 text-sm mt-5 text-center">Cart is outdated — clear cart and add items from a restaurant menu again.</p>
              ) : (
              <Link to="/checkout" className="flex items-center justify-center gap-2 w-full mt-5 py-3.5 bg-gradient-primary text-white rounded-full font-semibold glow-shadow transition-all hover:-translate-y-0.5 active:scale-[0.98]">
                Proceed to Checkout <ArrowRight size={18} />
              </Link>
              )}
              <p className="text-center text-xs text-slate-500 mt-3">🔒 Secure checkout with encrypted payment</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
