import { useState, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, SlidersHorizontal, X, Plus } from 'lucide-react';
import RestaurantCard from '../components/RestaurantCard';
import api from '../utils/api';

const ICONS = ['🍽️', '🍛', '🥘', '🍕', '🍔', '🥡', '🥢', '🌮', '🥗', '🍜', '🧁', '🍰'];

export default function RestaurantsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const searchQuery = searchParams.get('q') ?? '';
  const [debouncedSearch, setDebouncedSearch] = useState(searchQuery);
  const [selectedCuisine, setSelectedCuisine] = useState('All');
  const [sortBy, setSortBy] = useState('rating');
  const [showFilters, setShowFilters] = useState(false);
  const [minRating, setMinRating] = useState(0);
  const [maxDeliveryFee, setMaxDeliveryFee] = useState(200);
  /** 'near' uses lat/lng; 'all' lists everywhere */
  const [browseMode, setBrowseMode] = useState('near');
  /** undefined = resolving; null = none; object = coords */
  const [userPos, setUserPos] = useState(undefined);
  const [restaurants, setRestaurants] = useState([]);
  const [cuisineChips, setCuisineChips] = useState([{ name: 'All', icon: '🍽️' }]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [seedingNear, setSeedingNear] = useState(false);
  const [listVersion, setListVersion] = useState(0);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(searchQuery.trim()), 350);
    return () => clearTimeout(t);
  }, [searchQuery]);

  const setSearchQueryInUrl = (value) => {
    const next = new URLSearchParams(searchParams);
    const trimmed = value.trim();
    if (trimmed) next.set('q', trimmed);
    else next.delete('q');
    setSearchParams(next, { replace: true });
  };

  useEffect(() => {
    api.getRestaurantCuisines()
      .then(data => {
        const list = (data.cuisines || []).map((name, i) => ({
          name,
          icon: ICONS[(i + 1) % ICONS.length],
        }));
        setCuisineChips([{ name: 'All', icon: '🍽️' }, ...list]);
      })
      .catch(() => setCuisineChips([{ name: 'All', icon: '🍽️' }]));
  }, []);

  useEffect(() => {
    let cancelled = false;

    const savedFromProfile = () => {
      try {
        const raw = localStorage.getItem('zesty_user');
        if (!raw) return null;
        const u = JSON.parse(raw);
        if (u?.last_location?.lat != null && u?.last_location?.lng != null) {
          return { lat: u.last_location.lat, lng: u.last_location.lng };
        }
      } catch {
        /* ignore */
      }
      return null;
    };

    if (browseMode === 'all') {
      setUserPos(null);
      return () => {
        cancelled = true;
      };
    }

    setUserPos(undefined);

    if (!navigator.geolocation) {
      setUserPos(savedFromProfile());
      return () => {
        cancelled = true;
      };
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (cancelled) return;
        const c = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setUserPos(c);
        const token = localStorage.getItem('zesty_token');
        if (token) {
          api
            .updatePreferences({ last_location: { lat: c.lat, lng: c.lng, label: 'Current location' } })
            .catch(() => {});
        }
      },
      () => {
        if (cancelled) return;
        setUserPos(savedFromProfile());
      },
      { maximumAge: 600_000, timeout: 14_000, enableHighAccuracy: false }
    );

    return () => {
      cancelled = true;
    };
  }, [browseMode]);

  useEffect(() => {
    if (browseMode === 'near' && userPos === undefined) return;

    setLoading(true);
    setLoadError('');
    const params = {
      cuisine: selectedCuisine !== 'All' ? selectedCuisine : undefined,
      search: debouncedSearch || undefined,
      minRating: minRating > 0 ? minRating : undefined,
      maxDeliveryFee: maxDeliveryFee < 200 ? maxDeliveryFee : undefined,
    };
    if (browseMode === 'near' && userPos) {
      params.lat = userPos.lat;
      params.lng = userPos.lng;
      params.radiusKm = 25;
    }

    api
      .getRestaurants(params)
      .then((data) => {
        setRestaurants(data.restaurants || []);
        setLoading(false);
      })
      .catch((err) => {
        setLoadError(err.message || 'Could not load restaurants');
        setRestaurants([]);
        setLoading(false);
      });
  }, [browseMode, userPos, selectedCuisine, debouncedSearch, minRating, maxDeliveryFee, listVersion]);

  const handleSeedNear = async (force = false) => {
    if (!userPos) return;
    setSeedingNear(true);
    setLoadError('');
    try {
      await api.seedRestaurantsNear(userPos.lat, userPos.lng, { force });
      setListVersion((v) => v + 1);
    } catch (err) {
      setLoadError(err.message || 'Could not add restaurants near you');
    } finally {
      setSeedingNear(false);
    }
  };

  const sortedRestaurants = useMemo(() => {
    const list = [...restaurants];
    switch (sortBy) {
      case 'rating':
        list.sort((a, b) => (b.rating || 0) - (a.rating || 0));
        break;
      case 'delivery': {
        const parseMin = (t) => {
          const m = String(t || '').match(/(\d+)/);
          return m ? parseInt(m[1], 10) : 999;
        };
        list.sort((a, b) => parseMin(a.deliveryTime) - parseMin(b.deliveryTime));
        break;
      }
      case 'price':
        list.sort((a, b) => (Number(a.deliveryFee) || 0) - (Number(b.deliveryFee) || 0));
        break;
      case 'distance': {
        list.sort((a, b) => (Number(a.distanceKm) || 1e9) - (Number(b.distanceKm) || 1e9));
        break;
      }
      default:
        break;
    }
    return list;
  }, [restaurants, sortBy]);

  return (
    <div className="animate-fade-in">
      <div className="py-10 bg-dark-800 border-b border-dark-border">
        <div className="max-w-7xl mx-auto px-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h1 className="font-heading text-3xl font-extrabold">
                {browseMode === 'near' ? 'Restaurants near you' : 'All restaurants'}
              </h1>
              <p className="text-slate-400 mt-1">
                {browseMode === 'near' && userPos
                  ? `Within ~25 km of your location · ${restaurants.length} places`
                  : browseMode === 'near' && !userPos
                    ? `Location unavailable — showing all restaurants · ${restaurants.length} places (enable location or pick Everywhere for the full list)`
                    : `Discover ${restaurants.length} restaurants`}
              </p>
            </div>
            <div className="flex gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setBrowseMode('near')}
                className={`px-4 py-2 rounded-full text-sm font-semibold border transition-all ${
                  browseMode === 'near'
                    ? 'border-primary text-primary bg-primary/10'
                    : 'border-dark-border text-slate-400 hover:border-primary/50'
                }`}
              >
                Near me
              </button>
              <button
                type="button"
                onClick={() => setBrowseMode('all')}
                className={`px-4 py-2 rounded-full text-sm font-semibold border transition-all ${
                  browseMode === 'all'
                    ? 'border-primary text-primary bg-primary/10'
                    : 'border-dark-border text-slate-400 hover:border-primary/50'
                }`}
              >
                Everywhere
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-6 py-6">
        {loadError && (
          <div className="mb-5 p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-sm">
            {loadError}. Ensure MongoDB is running, <code className="text-xs bg-dark-900 px-1 rounded">MONGODB_URL</code> is set in <code className="text-xs bg-dark-900 px-1 rounded">server/.env</code>, and add restaurants in Compass (or run <code className="text-xs bg-dark-900 px-1 rounded">npm run seed</code> in the server folder for sample data).
          </div>
        )}

        <div className="flex gap-3 mb-5">
          <div className="flex-1 flex items-center gap-2.5 bg-dark-700 border border-dark-border rounded-full px-5 py-3 transition-all duration-300 focus-within:border-primary focus-within:shadow-[0_0_15px_rgba(255,107,53,0.15)]">
            <Search size={20} className="text-slate-500" />
            <input type="text" placeholder="Search restaurants, cuisines..." value={searchQuery} onChange={e => setSearchQueryInUrl(e.target.value)}
              className="flex-1 bg-transparent border-none outline-none text-white text-sm" />
            {searchQuery && <button type="button" onClick={() => setSearchQueryInUrl('')} className="text-slate-500 hover:text-white transition-colors"><X size={16} /></button>}
          </div>
          <button type="button" onClick={() => setShowFilters(!showFilters)}
            className={`flex items-center gap-2 px-5 py-3 bg-dark-700 border rounded-full font-medium text-sm transition-all duration-300 ${showFilters ? 'border-primary text-primary' : 'border-dark-border text-slate-400 hover:border-primary hover:text-primary'}`}>
            <SlidersHorizontal size={18} /> Filters
          </button>
        </div>

        <div className="flex gap-2.5 mb-5 overflow-x-auto pb-1 scrollbar-hide">
          {cuisineChips.map(cat => (
            <button key={cat.name} type="button" onClick={() => setSelectedCuisine(cat.name)}
              className={`flex items-center gap-1.5 px-5 py-2.5 rounded-full font-medium text-sm whitespace-nowrap transition-all duration-300 border ${selectedCuisine === cat.name ? 'border-primary text-primary bg-primary/10 shadow-lg shadow-primary/10' : 'border-dark-border bg-dark-700 text-slate-400 hover:border-primary/50 hover:text-primary'}`}>
              <span className="text-lg">{cat.icon}</span> {cat.name}
            </button>
          ))}
        </div>

        {showFilters && (
          <div className="flex flex-col gap-4 mb-5 px-4 py-4 bg-dark-700 rounded-xl animate-fade-in border border-dark-border">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="text-sm text-slate-500">Sort by:</span>
              {[{ key: 'rating', label: 'Rating' }, { key: 'delivery', label: 'Delivery Time' }, { key: 'price', label: 'Delivery Fee' }, ...(browseMode === 'near' && restaurants.some(r => Number.isFinite(Number(r.distanceKm))) ? [{ key: 'distance', label: 'Distance' }] : [])].map(s => (
                <button key={s.key} type="button" onClick={() => setSortBy(s.key)}
                  className={`px-4 py-1.5 rounded-full text-sm font-medium transition-all duration-300 ${sortBy === s.key ? 'bg-primary text-white shadow-md shadow-primary/30' : 'text-slate-400 hover:text-white'}`}>
                  {s.label}
                </button>
              ))}
            </div>
            <div className="grid sm:grid-cols-2 gap-4 text-sm">
              <label className="text-slate-400">
                Min rating: <strong className="text-white">{minRating.toFixed(1)}</strong>
                <input type="range" min="0" max="5" step="0.5" value={minRating} onChange={e => setMinRating(Number(e.target.value))}
                  className="block w-full mt-2 accent-primary" />
              </label>
              <label className="text-slate-400">
                Max delivery fee (₹): <strong className="text-white">{maxDeliveryFee}</strong>
                <input type="range" min="0" max="200" step="10" value={maxDeliveryFee} onChange={e => setMaxDeliveryFee(Number(e.target.value))}
                  className="block w-full mt-2 accent-primary" />
              </label>
            </div>
          </div>
        )}

        {loading || (browseMode === 'near' && userPos === undefined) ? (
          <div className="text-center py-20">
            <div className="w-10 h-10 mx-auto border-3 border-primary/20 border-t-primary rounded-full animate-spin mb-4" />
            <p className="text-slate-400">Loading restaurants...</p>
          </div>
        ) : (
          <>
            <p className="text-slate-500 text-sm mb-5">{sortedRestaurants.length} restaurants found</p>
            {sortedRestaurants.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {sortedRestaurants.map((r, i) => (
                  <div key={r.id} className="animate-fade-in-up" style={{ animationDelay: `${i * 0.05}s`, animationFillMode: 'both' }}>
                    <RestaurantCard restaurant={r} />
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-20">
                <span className="text-6xl block mb-4">🔍</span>
                <h3 className="font-heading text-xl font-bold mb-2">No restaurants found</h3>
                <p className="text-slate-400 mb-6 max-w-md mx-auto">
                  {browseMode === 'near' && userPos === null ? (
                    <>
                      Location permission unavailable — showing <strong className="text-slate-300">all restaurants</strong> without distance. Turn on location for nearby filtering, or use <strong className="text-slate-300">Everywhere</strong>.
                    </>
                  ) : browseMode === 'near' && userPos ? (
                    <>
                      No restaurants within 25 km of your location. Add demo partners near you, switch to{' '}
                      <strong className="text-slate-300">Everywhere</strong>, or clear filters.
                    </>
                  ) : (
                    <>
                      Add documents to the <strong className="text-slate-300">restaurants</strong> collection in MongoDB Compass, or run{' '}
                      <code className="text-xs bg-dark-900 px-1 rounded">npm run seed</code> from the server folder.
                    </>
                  )}
                </p>
                <div className="flex flex-wrap items-center justify-center gap-3">
                  {browseMode === 'near' && userPos && (
                    <button
                      type="button"
                      disabled={seedingNear}
                      onClick={() => handleSeedNear(false)}
                      className="inline-flex items-center gap-2 px-6 py-2.5 bg-gradient-primary text-white rounded-full font-semibold glow-shadow transition-all hover:-translate-y-0.5 disabled:opacity-60"
                    >
                      <Plus size={18} />
                      {seedingNear ? 'Adding…' : 'Add restaurants near me'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => { setSearchQueryInUrl(''); setSelectedCuisine('All'); }}
                    className="px-6 py-2.5 border border-dark-border-light text-slate-300 rounded-full font-semibold transition-all hover:border-primary hover:text-primary"
                  >
                    Clear filters
                  </button>
                  {browseMode === 'near' && !userPos && (
                    <button
                      type="button"
                      onClick={() => setBrowseMode('all')}
                      className="px-6 py-2.5 border border-primary/40 text-primary rounded-full font-semibold"
                    >
                      Show everywhere
                    </button>
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
