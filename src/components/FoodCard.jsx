import { Plus, Minus, Star } from 'lucide-react';
import { useCart } from '../context/CartContext';

export default function FoodCard({ item, restaurantId, restaurantName, deliveryFee = 0, minOrder = 0, restaurantOpen = true }) {
  const { addItem, updateQuantity, getItemQuantity } = useCart();
  const quantity = getItemQuantity(item.id);
  const isVeg = item.isVeg ?? item.is_veg;
  const available = restaurantOpen && item.isAvailable !== false && item.is_available !== false;

  return (
    <div className={`group relative flex flex-col sm:flex-row bg-dark-700 border border-dark-border rounded-xl overflow-hidden transition-all duration-300 hover:border-dark-border-light hover:shadow-lg hover:shadow-black/20 ${!available ? 'opacity-75' : ''}`}>
      <div className="relative w-full sm:w-32 h-40 sm:h-auto flex-shrink-0 overflow-hidden">
        <img src={item.image} alt={item.name} loading="lazy" className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" />
        {!available && (
          <span className="absolute inset-0 z-10 bg-dark-900/70 flex items-center justify-center text-xs font-bold text-slate-200 uppercase tracking-wide">
            Currently unavailable
          </span>
        )}
        {(item.isBestseller || item.is_bestseller) && (
          <span className="absolute top-2 left-2 bg-amber-400 text-black text-[0.6rem] font-bold px-2 py-0.5 rounded-full animate-pulse">★ Bestseller</span>
        )}
        {isVeg && (
          <span className="absolute bottom-2 left-2 bg-emerald-500 text-white text-[0.55rem] font-bold px-1.5 py-0.5 rounded">VEG</span>
        )}
      </div>
      <div className="flex-1 p-3.5 flex flex-col">
        <div className="flex justify-between items-start mb-1">
          <h4 className="text-[0.95rem] font-semibold">{item.name}</h4>
          <span className="flex items-center gap-1 text-amber-400 text-xs font-semibold shrink-0 ml-2">
            <Star size={12} fill="currentColor" /> {item.rating}
          </span>
        </div>
        <p className="text-slate-500 text-xs leading-snug line-clamp-2 flex-1">{item.description}</p>
        <div className="flex items-center justify-between mt-2.5">
          <span className="font-bold text-primary text-lg">₹{Number(item.price).toFixed(0)}</span>
          {quantity === 0 ? (
            <button
              type="button"
              disabled={!available}
              onClick={() => available && addItem(item, restaurantId, restaurantName, deliveryFee, minOrder)}
              className="flex items-center gap-1 px-4 py-1.5 bg-primary/10 text-primary border border-primary rounded-full text-xs font-bold transition-all duration-300 hover:bg-primary hover:text-white hover:shadow-lg hover:shadow-primary/30 hover:-translate-y-0.5 active:scale-95 disabled:opacity-40 disabled:pointer-events-none"
            >
              <Plus size={14} /> ADD
            </button>
          ) : (
            <div className="flex items-center border border-primary rounded-full overflow-hidden">
              <button type="button" onClick={() => updateQuantity(item.id, quantity - 1)} className="w-8 h-8 flex items-center justify-center bg-primary text-white transition-colors hover:bg-primary-dark active:scale-95">
                <Minus size={14} />
              </button>
              <span className="px-3 font-bold text-sm">{quantity}</span>
              <button
                type="button"
                disabled={!available}
                onClick={() => available && addItem(item, restaurantId, restaurantName, deliveryFee, minOrder)}
                className="w-8 h-8 flex items-center justify-center bg-primary text-white transition-colors hover:bg-primary-dark active:scale-95 disabled:opacity-40"
              >
                <Plus size={14} />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
