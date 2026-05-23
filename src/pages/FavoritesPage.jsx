import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Heart } from 'lucide-react';
import RestaurantCard from '../components/RestaurantCard';
import { useFavorites } from '../context/FavoritesContext';
import api from '../utils/api';

export default function FavoritesPage() {
  const { ids } = useFavorites();
  const [restaurants, setRestaurants] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (ids.length === 0) {
      setRestaurants([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    api.getRestaurants()
      .then(data => {
        const set = new Set(ids);
        setRestaurants((data.restaurants || []).filter(r => set.has(String(r.id))));
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [ids]);

  return (
    <div className="animate-fade-in py-10 min-h-[calc(100vh-72px)]">
      <div className="max-w-7xl mx-auto px-6">
        <div className="flex items-center gap-3 mb-8">
          <Heart className="text-primary fill-primary" size={32} />
          <div>
            <h1 className="font-heading text-3xl font-extrabold">Favorite restaurants</h1>
            <p className="text-slate-400 text-sm mt-1">Saved on this device</p>
          </div>
        </div>

        {loading ? (
          <div className="text-center py-20">
            <div className="w-10 h-10 mx-auto border-3 border-primary/20 border-t-primary rounded-full animate-spin mb-4" />
            <p className="text-slate-400">Loading...</p>
          </div>
        ) : restaurants.length === 0 ? (
          <div className="text-center py-20 bg-dark-800 border border-dark-border rounded-2xl">
            <Heart size={56} className="mx-auto mb-4 text-slate-600" />
            <h2 className="font-heading text-xl font-bold mb-2">No favorites yet</h2>
            <p className="text-slate-400 mb-6 max-w-md mx-auto">Tap the heart on a restaurant card to save it here.</p>
            <Link to="/restaurants" className="inline-flex px-7 py-3 bg-gradient-primary text-white rounded-full font-semibold glow-shadow">Browse restaurants</Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {restaurants.map(r => (
              <RestaurantCard key={r.id} restaurant={r} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
