import { Link } from 'react-router-dom';
import { Star, Clock, Bike, Heart } from 'lucide-react';
import { useFavorites } from '../context/FavoritesContext';

export default function RestaurantCard({ restaurant }) {
  const { toggle, isFavorite } = useFavorites();
  const tags = restaurant.tags || [];
  const fee = Number(restaurant.deliveryFee ?? restaurant.delivery_fee ?? 0);

  return (
    <Link to={`/restaurant/${restaurant.id}`} className="group block bg-dark-700 border border-dark-border rounded-2xl overflow-hidden transition-all duration-500 hover-lift hover:border-primary/50 relative">
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          toggle(restaurant.id);
        }}
        className="absolute top-3 right-3 z-20 p-2 rounded-full bg-black/50 text-white hover:bg-black/70 transition-colors"
        aria-label={isFavorite(restaurant.id) ? 'Remove from favorites' : 'Add to favorites'}
      >
        <Heart size={18} className={isFavorite(restaurant.id) ? 'fill-primary text-primary' : ''} />
      </button>
      <div className="relative h-48 overflow-hidden">
        <img src={restaurant.image} alt={restaurant.name} loading="lazy"
          className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110" />
        {!restaurant.isOpen && (
          <div className="absolute inset-0 bg-black/70 flex items-center justify-center backdrop-blur-sm">
            <span className="bg-red-500 text-white px-4 py-1.5 rounded-full text-sm font-semibold animate-pulse">Currently Closed</span>
          </div>
        )}
        <div className="absolute bottom-3 left-3 flex gap-1.5">
          {tags.slice(0, 2).map(tag => (
            <span key={tag} className="px-2.5 py-1 bg-black/60 backdrop-blur-md rounded-full text-xs font-medium text-white/90">{tag}</span>
          ))}
        </div>
        <div className="absolute inset-0 bg-gradient-to-t from-dark-700/80 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
      </div>
      <div className="p-4">
        <h3 className="font-heading text-lg font-bold mb-2 group-hover:text-primary transition-colors duration-300">{restaurant.name}</h3>
        <div className="flex items-center gap-2 text-sm text-slate-400 flex-wrap">
          <span className="flex items-center gap-1 text-amber-400 font-semibold"><Star size={14} fill="currentColor" /> {restaurant.rating}</span>
          <span className="opacity-30">•</span>
          <span className="flex items-center gap-1"><Clock size={14} /> {restaurant.deliveryTime}</span>
          <span className="opacity-30">•</span>
          <span className="flex items-center gap-1"><Bike size={14} /> ₹{fee.toFixed(0)}</span>
          {Number.isFinite(Number(restaurant.distanceKm)) && (
            <>
              <span className="opacity-30">•</span>
              <span className="text-emerald-400/90">{Number(restaurant.distanceKm).toFixed(1)} km</span>
            </>
          )}
        </div>
        <p className="text-slate-500 text-sm mt-2">{restaurant.cuisine} cuisine</p>
      </div>
    </Link>
  );
}
