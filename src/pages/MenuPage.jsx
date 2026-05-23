import { useState, useEffect, useMemo } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { Star, Clock, Bike, MapPin, ArrowLeft, ShoppingCart, Sparkles, MessageSquare, Send } from 'lucide-react';
import FoodCard from '../components/FoodCard';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import api from '../utils/api';
import { toast } from 'sonner';

export default function MenuPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { itemCount, total, restaurantId, items: cartItems } = useCart();
  const { isAuthenticated } = useAuth();
  const [restaurant, setRestaurant] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [reviewsData, setReviewsData] = useState(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewBusy, setReviewBusy] = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const [surpriseLoading, setSurpriseLoading] = useState(false);

  useEffect(() => {
    setLoading(true);
    api.getRestaurant(id)
      .then(data => {
        setRestaurant(data.restaurant);
        setLoading(false);
      })
      .catch(() => {
        setError(true);
        setLoading(false);
      });
  }, [id]);

  useEffect(() => {
    if (!id) return;
    api.getReviews(id)
      .then(setReviewsData)
      .catch(() => setReviewsData(null));
  }, [id]);

  const suggestionSeedName = useMemo(() => {
    if (restaurantId === restaurant?.id && cartItems?.length) return cartItems[0].name;
    const flat = (restaurant?.menu || []).flatMap((c) => c.items || []);
    return flat[0]?.name || '';
  }, [restaurantId, restaurant?.id, restaurant?.menu, cartItems]);

  useEffect(() => {
    if (!suggestionSeedName) {
      setSuggestions([]);
      return;
    }
    api.getFrequentlyBoughtWith(suggestionSeedName)
      .then((d) => setSuggestions(d.items || []))
      .catch(() => setSuggestions([]));
  }, [suggestionSeedName]);

  const handleSurprise = async () => {
    setSurpriseLoading(true);
    try {
      const data = await api.getSurpriseItem();
      if (!data.item) {
        toast.message(data.message || 'No dishes available yet.');
        return;
      }
      toast.success(`Surprise: ${data.item.name}`);
      const rid = data.item.restaurant?.id;
      if (rid) navigate(`/restaurant/${rid}`);
    } catch (e) {
      toast.error(e.message || 'Could not pick a dish');
    } finally {
      setSurpriseLoading(false);
    }
  };

  const submitReview = async (e) => {
    e.preventDefault();
    if (!isAuthenticated) {
      toast.error('Sign in to leave a review');
      return;
    }
    setReviewBusy(true);
    try {
      await api.postReview({
        restaurant_id: id,
        rating: reviewRating,
        comment: reviewComment.trim(),
      });
      toast.success('Thanks for your review!');
      setReviewComment('');
      const next = await api.getReviews(id);
      setReviewsData(next);
      const r = await api.getRestaurant(id);
      setRestaurant(r.restaurant);
    } catch (err) {
      toast.error(err.message || 'Could not post review');
    } finally {
      setReviewBusy(false);
    }
  };

  if (loading) return (
    <div className="min-h-[calc(100vh-72px)] flex items-center justify-center">
      <div className="text-center">
        <div className="w-10 h-10 mx-auto border-3 border-primary/20 border-t-primary rounded-full animate-spin mb-4" />
        <p className="text-slate-400">Loading menu...</p>
      </div>
    </div>
  );

  if (error || !restaurant) return (
    <div className="text-center py-32"><h2 className="font-heading text-2xl mb-4">Restaurant not found</h2>
      <Link to="/restaurants" className="px-6 py-2.5 bg-gradient-primary text-white rounded-full font-semibold">Back to Restaurants</Link></div>
  );

  return (
    <div className="animate-fade-in">
      {/* Banner */}
      <div className="relative h-64 md:h-80 overflow-hidden">
        <img src={restaurant.banner} alt={restaurant.name} className="w-full h-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-dark-900/95 via-dark-900/40 to-transparent" />
        <Link to="/restaurants" className="absolute top-5 left-5 flex items-center gap-2 text-white font-medium px-4 py-2 bg-black/40 backdrop-blur-md rounded-full transition-all hover:bg-black/60">
          <ArrowLeft size={20} /> Back
        </Link>
      </div>

      <div className="max-w-7xl mx-auto px-6">
        {/* Info Card */}
        <div className="flex flex-col md:flex-row justify-between gap-6 bg-dark-700 border border-dark-border rounded-2xl p-7 -mt-12 relative z-10 shadow-xl shadow-black/20 animate-fade-in-up">
          <div className="flex-1">
            <h1 className="font-heading text-2xl md:text-3xl font-extrabold mb-2">{restaurant.name}</h1>
            <p className="text-slate-400 text-sm mb-3 max-w-xl">{restaurant.description}</p>
            <div className="flex items-center gap-2 text-sm text-slate-400 flex-wrap mb-3">
              <span className="flex items-center gap-1 text-amber-400 font-semibold"><Star size={16} fill="currentColor" /> {restaurant.rating}</span>
              <span className="opacity-30">•</span><span className="flex items-center gap-1"><Clock size={16} /> {restaurant.deliveryTime}</span>
              <span className="opacity-30">•</span><span className="flex items-center gap-1"><Bike size={16} /> ₹{restaurant.deliveryFee}</span>
              <span className="opacity-30">•</span><span className="flex items-center gap-1"><MapPin size={16} /> {restaurant.address}</span>
            </div>
            <div className="flex gap-2 flex-wrap items-center">{(restaurant.tags || []).map(tag => <span key={tag} className="px-3 py-1 bg-primary/10 text-primary rounded-full text-xs font-medium">{tag}</span>)}
              <button
                type="button"
                onClick={handleSurprise}
                disabled={surpriseLoading}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-500/15 text-amber-400 border border-amber-500/30 hover:bg-amber-500/25 transition-colors disabled:opacity-50"
              >
                <Sparkles size={14} /> {surpriseLoading ? 'Picking…' : 'Surprise me'}
              </button>
            </div>
          </div>
          <div className="text-right shrink-0">
            <span className={`inline-block px-4 py-1.5 rounded-full text-sm font-semibold ${restaurant.isOpen ? 'bg-emerald-500/10 text-emerald-400' : 'bg-red-500/10 text-red-400'}`}>
              ● {restaurant.isOpen ? 'Open Now' : 'Closed'}
            </span>
            <p className="text-slate-500 text-sm mt-2">Min. order: ₹{restaurant.minOrder}</p>
          </div>
        </div>

        {/* Smart suggestions */}
        {suggestions.length > 0 && (
          <div className="mt-8 pb-2 border-b border-dark-border">
            <h3 className="font-heading text-lg font-bold mb-3 flex items-center gap-2">
              <Sparkles size={18} className="text-primary" /> Frequently bought together
            </h3>
            <p className="text-xs text-slate-500 mb-4">Based on orders that included <strong className="text-slate-400">{suggestionSeedName}</strong></p>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {suggestions.map((sug) => {
                const same = sug.restaurantId === restaurant.id;
                const itemShape = {
                  id: sug.id,
                  name: sug.name,
                  price: sug.price,
                  image: sug.image,
                  rating: 4.5,
                  description: '',
                };
                return (
                  <div key={sug.id}>
                    {same ? (
                      <FoodCard
                        item={itemShape}
                        restaurantId={restaurant.id}
                        restaurantName={restaurant.name}
                        deliveryFee={restaurant.deliveryFee}
                        minOrder={restaurant.minOrder}
                        restaurantOpen={restaurant.isOpen !== false}
                      />
                    ) : (
                      <div className="flex flex-col sm:flex-row bg-dark-700 border border-dark-border rounded-xl overflow-hidden">
                        <div className="relative w-full sm:w-28 h-32 sm:h-auto shrink-0">
                          <img src={sug.image} alt="" className="w-full h-full object-cover" loading="lazy" />
                        </div>
                        <div className="p-4 flex-1 flex flex-col justify-center">
                          <p className="font-semibold text-sm">{sug.name}</p>
                          <p className="text-xs text-slate-500 mt-1">{sug.restaurantName || 'Another restaurant'}</p>
                          <p className="text-primary font-bold mt-2">₹{Number(sug.price).toFixed(0)}</p>
                          {sug.restaurantId && (
                            <Link
                              to={`/restaurant/${sug.restaurantId}`}
                              className="mt-3 text-xs font-semibold text-primary hover:underline"
                            >
                              View restaurant menu →
                            </Link>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Menu */}
        <div className="grid lg:grid-cols-[220px_1fr] gap-8 mt-8 pb-28">
          <div className="hidden lg:block">
            <h3 className="font-heading text-lg font-bold mb-4">Menu</h3>
            <nav className="sticky sticky-below-nav flex flex-col gap-1">
              {(restaurant.menu || []).map(cat => (
                <a key={cat.category} href={`#${cat.category.replace(/\s/g, '-')}`}
                  className="flex justify-between px-3.5 py-2.5 rounded-xl text-sm text-slate-400 transition-all hover:bg-dark-700 hover:text-primary">
                  {cat.category} <span className="text-slate-600 text-xs">({(cat.items || []).length})</span>
                </a>
              ))}
            </nav>
          </div>
          <div>
            {(!restaurant.menu || restaurant.menu.length === 0) ? (
              <p className="text-slate-400 py-8">No menu yet. In MongoDB Compass, add documents to <strong className="text-slate-300">menucategories</strong> (with <code className="text-xs">restaurant_id</code>) and <strong className="text-slate-300">menuitems</strong> (with <code className="text-xs">category_id</code> and <code className="text-xs">restaurant_id</code>).</p>
            ) : (
              restaurant.menu.map((cat) => (
                <div key={cat.category} id={cat.category.replace(/\s/g, '-')} className="mb-10">
                  <h2 className="font-heading text-xl font-bold mb-5 pb-3 border-b-2 border-dark-border">{cat.category}</h2>
                  <div className="grid md:grid-cols-2 gap-4">
                    {(cat.items || []).map((item, i) => (
                      <div key={item.id} className="animate-fade-in-up" style={{ animationDelay: `${i * 0.05}s`, animationFillMode: 'both' }}>
                        <FoodCard item={item} restaurantId={restaurant.id} restaurantName={restaurant.name} deliveryFee={restaurant.deliveryFee} minOrder={restaurant.minOrder} restaurantOpen={restaurant.isOpen !== false} />
                      </div>
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Reviews */}
        <div className="mt-16 pb-24 border-t border-dark-border pt-12">
          <h3 className="font-heading text-xl font-bold mb-2 flex items-center gap-2">
            <MessageSquare size={22} className="text-primary" /> Reviews
          </h3>
          {reviewsData?.summary && (
            <p className="text-slate-400 text-sm mb-6">
              {reviewsData.summary.count} review{reviewsData.summary.count === 1 ? '' : 's'} · Avg{' '}
              <span className="text-amber-400 font-semibold">{reviewsData.summary.averageRating?.toFixed(1) ?? '—'}</span>
            </p>
          )}

          {isAuthenticated && (
            <form onSubmit={submitReview} className="mb-10 p-5 bg-dark-700 border border-dark-border rounded-xl space-y-4">
              <p className="text-sm text-slate-400">Share your experience</p>
              <label className="block text-xs text-slate-500">Rating (1–5)</label>
              <input
                type="range"
                min="1"
                max="5"
                step="1"
                value={reviewRating}
                onChange={(e) => setReviewRating(Number(e.target.value))}
                className="w-full max-w-xs accent-primary"
              />
              <span className="text-primary font-bold ml-2">{reviewRating}</span>
              <textarea
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                rows={3}
                placeholder="What did you like?"
                className="w-full px-4 py-3 bg-dark-900 border border-dark-border rounded-xl text-white text-sm outline-none focus:border-primary resize-none"
              />
              <button
                type="submit"
                disabled={reviewBusy}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-gradient-primary text-white rounded-full text-sm font-semibold disabled:opacity-50"
              >
                <Send size={16} /> {reviewBusy ? 'Posting…' : 'Post review'}
              </button>
            </form>
          )}

          <div className="space-y-4">
            {(reviewsData?.reviews || []).length === 0 && (
              <p className="text-slate-500 text-sm">No reviews yet. Be the first!</p>
            )}
            {(reviewsData?.reviews || []).map((r) => (
              <div key={r.id} className="bg-dark-700 border border-dark-border rounded-xl p-5">
                <div className="flex items-center gap-3 mb-2">
                  <span className="w-10 h-10 rounded-full bg-gradient-primary flex items-center justify-center text-white font-bold text-sm">
                    {r.user?.avatar || r.user?.name?.charAt(0) || '?'}
                  </span>
                  <div>
                    <p className="font-semibold text-sm">{r.user?.name || 'Customer'}</p>
                    <p className="text-xs text-slate-500">{new Date(r.createdAt).toLocaleDateString()}</p>
                  </div>
                  <span className="ml-auto text-amber-400 text-sm font-semibold flex items-center gap-1">
                    <Star size={14} fill="currentColor" /> {r.rating}
                  </span>
                </div>
                {r.comment ? <p className="text-slate-300 text-sm leading-relaxed">{r.comment}</p> : null}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Floating Cart */}
      {itemCount > 0 && restaurantId === restaurant.id && (
        <div className="fixed bottom-0 left-0 right-0 z-50 bg-dark-900/95 backdrop-blur-xl border-t border-dark-border py-3.5 animate-slide-up">
          <div className="max-w-7xl mx-auto px-6 flex items-center justify-between">
            <div className="flex gap-4 items-center">
              <span className="font-semibold">{itemCount} items</span>
              <span className="font-bold text-xl text-primary">₹{total.toFixed(0)}</span>
            </div>
            <Link to="/cart" className="flex items-center gap-2 px-6 py-2.5 bg-gradient-primary text-white rounded-full font-semibold glow-shadow transition-all hover:-translate-y-0.5 active:scale-95">
              <ShoppingCart size={18} /> View Cart
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
