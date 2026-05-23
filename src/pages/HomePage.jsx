import { Link } from 'react-router-dom';
import { ArrowRight, Truck, Shield, Clock, Star, ChevronRight, Utensils, MapPin, Flame } from 'lucide-react';
import * as Framer from 'framer-motion';
import RestaurantCard from '../components/RestaurantCard';
import { testimonials, stats } from '../data/mockData';
import { useEffect, useState, useRef } from 'react';
import api from '../utils/api';
import { useAuth } from '../context/AuthContext';
import StaffRoleHome from './StaffRoleHome.jsx';

function AnimatedCounter({ end, suffix, duration = 2000 }) {
  const [count, setCount] = useState(0);
  const [started, setStarted] = useState(false);
  const ref = useRef();

  useEffect(() => {
    const observer = new IntersectionObserver(([e]) => { if (e.isIntersecting) setStarted(true); }, { threshold: 0.5 });
    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!started) return;
    let start = 0;
    const step = end / (duration / 16);
    const timer = setInterval(() => {
      start += step;
      if (start >= end) { setCount(end); clearInterval(timer); }
      else setCount(Math.floor(start));
    }, 16);
    return () => clearInterval(timer);
  }, [started, end, duration]);

  return <span ref={ref}>{count}{suffix}</span>;
}

function useScrollReveal() {
  const ref = useRef();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const observer = new IntersectionObserver(([e]) => { if (e.isIntersecting) setVisible(true); }, { threshold: 0.1 });
    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);

  return [ref, visible];
}

function CustomerHome() {
  const [featured, setFeatured] = useState([]);
  const [featuredError, setFeaturedError] = useState('');
  const [howRef, howVisible] = useScrollReveal();
  const [featRef, featVisible] = useScrollReveal();
  const [whyRef, whyVisible] = useScrollReveal();
  const [testRef, testVisible] = useScrollReveal();

  const [trending, setTrending] = useState([]);

  const [featuredLabel, setFeaturedLabel] = useState('');

  useEffect(() => {
    let cancelled = false;
    setFeaturedError('');
    setFeaturedLabel('');

    const saved = () => {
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

    const load = async (coords) => {
      try {
        const params = coords
          ? { lat: coords.lat, lng: coords.lng, radiusKm: 25 }
          : {};
        const data = await api.getRestaurants(params);
        if (cancelled) return;
        const list = data.restaurants || [];
        const openOnly = list.filter((r) => r.isOpen);
        setFeatured((openOnly.length ? openOnly : list).slice(0, 4));
        if (coords) setFeaturedLabel('Near you');
      } catch (err) {
        if (!cancelled) {
          setFeatured([]);
          setFeaturedError(err.message || 'Could not load restaurants');
        }
      }
    };

    if (!navigator.geolocation) {
      load(saved());
      return () => {
        cancelled = true;
      };
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (cancelled) return;
        load({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      },
      () => {
        if (cancelled) return;
        load(saved());
      },
      { maximumAge: 600_000, timeout: 10_000, enableHighAccuracy: false }
    );

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    api.getTrendingItems()
      .then((d) => setTrending(d.items || []))
      .catch(() => setTrending([]));
  }, []);

  return (
    <div className="overflow-hidden">
      {/* ===== HERO ===== */}
      <section className="relative bg-gradient-hero overflow-hidden py-20 md:py-28">
        {/* Animated Background Shapes */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          <div className="absolute -top-24 -right-24 w-[500px] h-[500px] bg-primary rounded-full blur-[120px] opacity-15 animate-pulse-glow" />
          <div className="absolute -bottom-36 -left-24 w-[400px] h-[400px] bg-blue-500 rounded-full blur-[120px] opacity-10" />
          <div className="absolute top-1/2 left-1/2 w-[300px] h-[300px] bg-purple-500 rounded-full blur-[120px] opacity-10" />
        </div>

        <div className="max-w-7xl mx-auto px-6 grid lg:grid-cols-2 gap-12 items-center relative z-10">
          <Framer.motion.div
            className="animate-fade-in-up text-center lg:text-left order-2 lg:order-1"
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
          >
            <div className="inline-block px-4 py-2 bg-primary/10 border border-primary/30 rounded-full text-sm font-semibold text-primary mb-6">
              🔥 #1 Food Delivery Platform
            </div>
            <h1 className="font-heading text-4xl sm:text-5xl md:text-6xl font-extrabold leading-[1.08] mb-6">
              Delicious Food,<br />
              <span className="text-gradient">Delivered Fast</span>
            </h1>
            <p className="text-lg text-slate-400 leading-relaxed mb-8 max-w-lg mx-auto lg:mx-0 animate-fade-in-up-delayed">
              Order from the best local restaurants with easy, contactless delivery. Fresh meals at your doorstep in minutes.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center lg:justify-start mb-8 animate-fade-in-up-delayed2">
              <Link to="/restaurants" className="inline-flex items-center justify-center gap-2 px-8 py-3.5 bg-gradient-primary text-white rounded-full font-semibold text-lg glow-shadow transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_6px_25px_rgba(255,107,53,0.4)] active:scale-95">
                Order Now <ArrowRight size={20} />
              </Link>
              <Link to="/restaurants" className="inline-flex items-center justify-center gap-2 px-8 py-3.5 border-2 border-dark-border-light text-white rounded-full font-semibold text-lg transition-all duration-300 hover:border-primary hover:text-primary">
                Explore Menu
              </Link>
            </div>
            <div className="flex items-center gap-2 justify-center lg:justify-start text-sm text-slate-400">
              <div className="flex gap-0.5">{[...Array(5)].map((_, i) => <Star key={i} size={14} fill="#FFB800" color="#FFB800" />)}</div>
              <span>4.8 rating from 50K+ users</span>
            </div>
          </Framer.motion.div>

          <div className="relative flex justify-center order-1 lg:order-2 animate-fade-in">
            <div className="relative">
              <img src="https://images.unsplash.com/photo-1504674900247-0877df9cc836?w=600&h=600&fit=crop" alt="Delicious food"
                className="w-72 h-72 md:w-96 md:h-96 lg:w-[420px] lg:h-[420px] object-cover rounded-full border-4 border-primary/30 shadow-[0_0_80px_rgba(255,107,53,0.3)] animate-pulse-glow" />
              {/* Floating Cards */}
              {[
                { icon: Truck, title: 'Free Delivery', sub: 'On orders ₹25+', pos: 'top-6 -left-8', delay: 'animate-float' },
                { icon: Clock, title: '25 min', sub: 'Avg delivery', pos: 'top-1/2 -right-10', delay: 'animate-float-delayed' },
                { icon: Utensils, title: '500+', sub: 'Restaurants', pos: 'bottom-6 left-2', delay: 'animate-float-delayed2' },
              ].map(card => (
                <div key={card.title} className={`absolute ${card.pos} hidden md:flex items-center gap-2.5 glass-card rounded-xl px-4 py-3 shadow-xl shadow-black/30 ${card.delay}`}>
                  <card.icon size={20} className="text-primary" />
                  <div><p className="text-sm font-bold">{card.title}</p><p className="text-[0.7rem] text-slate-500">{card.sub}</p></div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ===== TRENDING (behavior-based aggregate) ===== */}
      <section className="py-16 bg-dark-900 border-y border-dark-border">
        <div className="max-w-7xl mx-auto px-6">
          <div className="flex items-center gap-2 mb-8">
            <Flame className="text-primary" size={28} />
            <div>
              <h2 className="font-heading text-2xl md:text-3xl font-extrabold">Trending across Zesty</h2>
              <p className="text-slate-400 text-sm">Popular dishes ordered right now</p>
            </div>
          </div>
          <div className="flex gap-4 overflow-x-auto pb-2 scrollbar-hide">
            {trending.length === 0 ? (
              <p className="text-slate-500 text-sm">Place orders to see trending items.</p>
            ) : (
              trending.slice(0, 12).map((it) => (
                <Framer.motion.div
                  key={it.id}
                  whileHover={{ y: -4 }}
                  className="min-w-[200px] bg-dark-700 border border-dark-border rounded-xl overflow-hidden shrink-0"
                >
                  <img src={it.image || 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=400'} alt="" className="h-28 w-full object-cover" />
                  <div className="p-3">
                    <p className="font-semibold text-sm line-clamp-1">{it.name}</p>
                    <p className="text-xs text-slate-500">{it.restaurant?.name}</p>
                    <p className="text-primary font-bold mt-1">₹{it.price}</p>
                  </div>
                </Framer.motion.div>
              ))
            )}
          </div>
        </div>
      </section>

      {/* ===== STATS ===== */}
      <section className="py-10 border-y border-dark-border bg-dark-900">
        <div className="max-w-7xl mx-auto px-6 grid grid-cols-2 md:grid-cols-4 gap-6">
          {stats.map(stat => (
            <div key={stat.label} className="text-center py-6 group">
              <div className="font-heading text-4xl md:text-5xl font-extrabold text-primary transition-transform duration-300 group-hover:scale-110">
                <AnimatedCounter end={stat.value} suffix={stat.suffix} />
              </div>
              <div className="text-slate-400 text-sm mt-1">{stat.label}</div>
            </div>
          ))}
        </div>
      </section>

      {/* ===== HOW IT WORKS ===== */}
      <section ref={howRef} className="py-20 md:py-24">
        <div className="max-w-7xl mx-auto px-6">
          <div className={`text-center mb-14 transition-all duration-700 ${howVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'}`}>
            <span className="inline-block px-4 py-1.5 bg-primary/10 text-primary rounded-full text-sm font-semibold border border-primary/20 mb-3">Simple Process</span>
            <h2 className="font-heading text-3xl md:text-4xl font-extrabold">How It Works</h2>
            <p className="text-slate-400 text-lg mt-3">Order your favorite food in just 3 simple steps</p>
          </div>
          <div className="flex flex-col md:flex-row items-center justify-center gap-6">
            {[
              { num: '01', icon: '🍕', title: 'Choose Restaurant', desc: 'Browse through hundreds of restaurants and explore their menus' },
              { num: '02', icon: '🛒', title: 'Place Your Order', desc: 'Select your favorite dishes, customize and add them to cart' },
              { num: '03', icon: '🚀', title: 'Fast Delivery', desc: 'Track your order in real-time until it reaches your doorstep' },
            ].map((step, i) => (
              <div key={step.num} className={`flex items-center gap-4 md:gap-6 ${howVisible ? 'animate-fade-in-up' : 'opacity-0'}`} style={{ animationDelay: `${i * 0.15}s`, animationFillMode: 'both' }}>
                <div className="relative bg-dark-700 border border-dark-border rounded-2xl p-8 text-center flex-1 max-w-[280px] transition-all duration-500 hover:-translate-y-3 hover:border-primary hover:shadow-[0_0_30px_rgba(255,107,53,0.2)] group">
                  <span className="absolute top-3 right-4 font-heading text-4xl font-extrabold text-primary/10 group-hover:text-primary/20 transition-colors">{step.num}</span>
                  <div className="text-4xl mb-4">{step.icon}</div>
                  <h3 className="font-heading text-lg font-bold mb-2">{step.title}</h3>
                  <p className="text-slate-400 text-sm">{step.desc}</p>
                </div>
                {i < 2 && <ChevronRight size={24} className="text-primary/40 hidden md:block rotate-0 shrink-0" />}
                {i < 2 && <ChevronRight size={24} className="text-primary/40 md:hidden rotate-90 shrink-0" />}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ===== FEATURED RESTAURANTS ===== */}
      <section ref={featRef} className="py-20 md:py-24 bg-dark-800">
        <div className="max-w-7xl mx-auto px-6">
          <div className={`text-center mb-14 transition-all duration-700 ${featVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'}`}>
            <span className="inline-block px-4 py-1.5 bg-primary/10 text-primary rounded-full text-sm font-semibold border border-primary/20 mb-3">Top Picks</span>
            <h2 className="font-heading text-3xl md:text-4xl font-extrabold">Featured Restaurants{featuredLabel ? ` — ${featuredLabel}` : ''}</h2>
            <p className="text-slate-400 text-lg mt-3">Handpicked restaurants loved by our community</p>
          </div>
          {featuredError && (
            <p className="text-center text-amber-400/90 text-sm mb-6 max-w-2xl mx-auto">{featuredError}. Connect MongoDB and add restaurants in Compass, or run <code className="text-xs bg-dark-900 px-1 rounded">npm run seed</code> in the server folder.</p>
          )}
          <div className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 ${featVisible ? 'animate-fade-in-up' : 'opacity-0'}`}>
            {featured.length > 0 ? (
              featured.map(r => <RestaurantCard key={r.id} restaurant={r} />)
            ) : (
              !featuredError && <p className="col-span-full text-center text-slate-500 py-6">No restaurants yet — add them in MongoDB Compass.</p>
            )}
          </div>
          <div className="text-center mt-10">
            <Link to="/restaurants" className="inline-flex items-center gap-2 px-8 py-3 bg-gradient-primary text-white rounded-full font-semibold glow-shadow transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_6px_25px_rgba(255,107,53,0.4)]">
              View All Restaurants <ArrowRight size={18} />
            </Link>
          </div>
        </div>
      </section>

      {/* ===== WHY CHOOSE US ===== */}
      <section ref={whyRef} className="py-20 md:py-24">
        <div className="max-w-7xl mx-auto px-6">
          <div className={`text-center mb-14 transition-all duration-700 ${whyVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'}`}>
            <span className="inline-block px-4 py-1.5 bg-primary/10 text-primary rounded-full text-sm font-semibold border border-primary/20 mb-3">Why Zesty?</span>
            <h2 className="font-heading text-3xl md:text-4xl font-extrabold">Why Choose Us</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              { icon: Truck, title: 'Fast Delivery', desc: 'Get your food delivered within 30 minutes with our express service.' },
              { icon: Shield, title: 'Secure Payments', desc: 'Your transactions are protected with industry-standard encryption.' },
              { icon: MapPin, title: 'Live Tracking', desc: 'Track your order in real-time from restaurant to your doorstep.' },
              { icon: Star, title: 'Best Quality', desc: 'We partner only with top-rated restaurants for the best quality.' },
            ].map((item, i) => (
              <div key={item.title} className={`bg-dark-700 border border-dark-border rounded-2xl p-8 text-center transition-all duration-500 hover:-translate-y-3 hover:border-primary group ${whyVisible ? 'animate-fade-in-up' : 'opacity-0'}`}
                style={{ animationDelay: `${i * 0.1}s`, animationFillMode: 'both' }}>
                <div className="w-16 h-16 mx-auto mb-4 rounded-xl bg-primary/10 text-primary flex items-center justify-center transition-all duration-300 group-hover:bg-primary group-hover:text-white group-hover:scale-110 group-hover:shadow-lg group-hover:shadow-primary/30">
                  <item.icon size={28} />
                </div>
                <h3 className="font-heading font-bold mb-2">{item.title}</h3>
                <p className="text-slate-400 text-sm">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ===== TESTIMONIALS ===== */}
      <section ref={testRef} className="py-20 md:py-24 bg-dark-800">
        <div className="max-w-7xl mx-auto px-6">
          <div className={`text-center mb-14 transition-all duration-700 ${testVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'}`}>
            <span className="inline-block px-4 py-1.5 bg-primary/10 text-primary rounded-full text-sm font-semibold border border-primary/20 mb-3">Reviews</span>
            <h2 className="font-heading text-3xl md:text-4xl font-extrabold">What Our Users Say</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {testimonials.map((t, i) => (
              <div key={t.id} className={`bg-dark-700 border border-dark-border rounded-2xl p-7 transition-all duration-500 hover:border-primary/50 hover:-translate-y-2 ${testVisible ? 'animate-fade-in-up' : 'opacity-0'}`}
                style={{ animationDelay: `${i * 0.15}s`, animationFillMode: 'both' }}>
                <div className="flex gap-0.5 mb-4">{[...Array(t.rating)].map((_, j) => <Star key={j} size={16} fill="#FFB800" color="#FFB800" />)}</div>
                <p className="text-slate-400 text-sm leading-relaxed mb-5 italic">"{t.text}"</p>
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-gradient-primary text-white flex items-center justify-center font-bold text-sm">{t.avatar}</div>
                  <span className="font-medium text-sm">{t.name}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ===== CTA ===== */}
      <section className="py-20 bg-gradient-cta text-center">
        <div className="max-w-2xl mx-auto px-6">
          <h2 className="font-heading text-3xl md:text-4xl font-extrabold text-white mb-4 animate-fade-in">Ready to order your favorite meal?</h2>
          <p className="text-white/85 text-lg mb-8">Join thousands of satisfied customers and experience the best food delivery service.</p>
          <Link to="/restaurants" className="inline-flex items-center gap-2 px-8 py-3.5 bg-white text-dark-900 rounded-full font-semibold text-lg transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_8px_25px_rgba(255,255,255,0.3)] active:scale-95">
            Get Started <ArrowRight size={20} />
          </Link>
        </div>
      </section>
    </div>
  );
}

export default function HomePage() {
  const { user, isAuthenticated, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center gap-3 px-6">
        <span className="w-10 h-10 border-2 border-primary/30 border-t-primary rounded-full animate-spin" aria-hidden />
        <p className="text-slate-500 text-sm">Loading your workspace…</p>
      </div>
    );
  }
  const role = user?.role;
  const useStaffHome =
    isAuthenticated && (role === 'admin' || role === 'restaurant_admin' || role === 'rider');
  if (useStaffHome) return <StaffRoleHome user={user} />;
  return <CustomerHome />;
}
