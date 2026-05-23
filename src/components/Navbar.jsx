import { useState, useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ShoppingCart,
  User,
  Menu,
  X,
  LogOut,
  ChefHat,
  Search,
  Heart,
  Sun,
  Moon,
  Monitor,
  Store,
  LayoutDashboard,
  Bike,
  Bell,
} from 'lucide-react';
import { useNotifications } from '../context/NotificationContext';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext.jsx';
import VoiceSearch from './VoiceSearch.jsx';

export default function Navbar() {
  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { itemCount } = useCart();
  const { isAuthenticated, user, logout } = useAuth();
  const { unreadCount } = useNotifications();
  const { theme, setTheme } = useTheme();
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [showThemeMenu, setShowThemeMenu] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const navRef = useRef(null);

  const role = user?.role;
  const isStaff = role === 'admin' || role === 'restaurant_admin' || role === 'rider';

  const navLinks = [
    { path: '/', label: 'Home' },
    { path: '/restaurants', label: 'Restaurants' },
  ];
  if (isAuthenticated && !isStaff) {
    navLinks.push({ path: '/favorites', label: 'Favorites', Icon: Heart });
    navLinks.push({ path: '/orders', label: 'My Orders' });
  }
  if (isAuthenticated && role === 'restaurant_admin') {
    navLinks.push({ path: '/restaurant/panel', label: 'Restaurant panel', Icon: Store });
  }
  if (isAuthenticated && role === 'rider') {
    navLinks.push({ path: '/rider/panel', label: 'Rider app', Icon: Bike });
  }
  if (isAuthenticated && role === 'admin') {
    navLinks.push({ path: '/admin', label: 'Platform admin', Icon: LayoutDashboard });
  }

  const menuOpen = showUserMenu || showThemeMenu || mobileMenuOpen;

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 20);
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    setMobileMenuOpen(false);
    setShowUserMenu(false);
    setShowThemeMenu(false);
  }, [location]);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setShowUserMenu(false);
        setShowThemeMenu(false);
        setMobileMenuOpen(false);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [menuOpen]);

  const closeMenus = () => {
    setShowUserMenu(false);
    setShowThemeMenu(false);
    setMobileMenuOpen(false);
  };

  return (
    <>
      {menuOpen && (
        <button
          type="button"
          className="fixed inset-0 z-[90] cursor-default bg-black/40 md:bg-transparent"
          aria-label="Close menu"
          onClick={closeMenus}
        />
      )}

      <nav
        ref={navRef}
        className={`fixed top-0 left-0 right-0 z-[100] overflow-visible transition-all duration-300 ${
          isScrolled
            ? 'bg-dark-900/98 border-b border-dark-border shadow-lg shadow-black/25'
            : 'bg-dark-900/95 backdrop-blur-xl border-b border-dark-border/80'
        }`}
        style={{ minHeight: 'var(--navbar-height)' }}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-[var(--navbar-height)] flex items-center gap-3 sm:gap-4">
          <Link
            to="/"
            className="flex items-center gap-2 font-heading text-xl sm:text-2xl font-extrabold text-primary shrink-0"
          >
            <ChefHat size={28} className="animate-bounce-subtle hidden sm:block" />
            <ChefHat size={24} className="animate-bounce-subtle sm:hidden" />
            <span>Zesty</span>
          </Link>

          <div
            className={`hidden lg:flex flex-1 max-w-sm items-center gap-2 bg-dark-700 border border-dark-border rounded-full px-4 py-2 ${
              isStaff ? 'opacity-50 pointer-events-none' : ''
            }`}
          >
            <Search size={18} className="text-slate-500 shrink-0" />
            <input
              type="text"
              placeholder={isStaff ? 'Customer search only' : 'Search restaurants...'}
              onClick={() => !isStaff && navigate('/restaurants')}
              readOnly
              className="flex-1 bg-transparent border-none outline-none text-slate-200 text-sm placeholder:text-slate-500 cursor-pointer min-w-0"
            />
            {!isStaff && <VoiceSearch className="shrink-0" />}
          </div>

          <div className="hidden md:flex items-center gap-1 overflow-x-auto max-w-[42vw] lg:max-w-none scrollbar-none shrink min-w-0">
            {navLinks.map((link) => {
              const Icon = link.Icon;
              const active = location.pathname === link.path;
              return (
                <Link
                  key={link.path}
                  to={link.path}
                  className={`px-3 py-2 rounded-full font-medium text-sm whitespace-nowrap transition-all inline-flex items-center gap-1.5 shrink-0 ${
                    active ? 'text-primary bg-primary/10' : 'text-slate-400 hover:text-primary hover:bg-primary/5'
                  }`}
                >
                  {Icon && <Icon size={15} className={active ? 'text-primary' : ''} />}
                  {link.label}
                </Link>
              );
            })}
          </div>

          <div className="flex items-center gap-1 sm:gap-2 ml-auto shrink-0">
            <div className="md:hidden">{!isStaff && <VoiceSearch />}</div>

            <div className="relative z-[110]">
              <button
                type="button"
                onClick={() => {
                  setShowThemeMenu((v) => !v);
                  setShowUserMenu(false);
                }}
                className="p-2 rounded-xl text-slate-400 transition-all hover:text-primary hover:bg-primary/10"
                aria-label="Theme"
              >
                {theme === 'dark' ? <Moon size={20} /> : theme === 'light' ? <Sun size={20} /> : <Monitor size={20} />}
              </button>
              {showThemeMenu && (
                <div className="absolute top-full right-0 mt-2 w-44 bg-dark-700 border border-dark-border rounded-xl shadow-2xl shadow-black/50 overflow-hidden animate-dropdown-in py-1">
                  {[
                    { mode: 'light', label: 'Light', Glyph: Sun },
                    { mode: 'dark', label: 'Dark', Glyph: Moon },
                    { mode: 'system', label: 'System', Glyph: Monitor },
                  ].map((row) => {
                    const ThemeIcon = row.Glyph;
                    return (
                      <button
                        key={row.mode}
                        type="button"
                        onClick={() => {
                          setTheme(row.mode);
                          setShowThemeMenu(false);
                        }}
                        className={`flex items-center gap-2 w-full px-3 py-2.5 text-sm text-left transition-colors hover:bg-dark-600 ${
                          theme === row.mode ? 'text-primary' : 'text-slate-300'
                        }`}
                      >
                        <ThemeIcon size={16} /> {row.label}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {!isStaff && isAuthenticated && (
              <Link
                to="/profile?tab=notifications"
                className="relative p-2 rounded-xl text-slate-400 hover:text-primary hover:bg-primary/10 hidden sm:flex"
                aria-label="Notifications"
              >
                <Bell size={20} />
                {unreadCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 bg-primary text-white text-[0.6rem] font-bold rounded-full flex items-center justify-center">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </Link>
            )}

            {!isStaff && (
              <Link
                to="/cart"
                className="relative p-2 rounded-xl text-slate-400 transition-all hover:text-primary hover:bg-primary/10"
              >
                <ShoppingCart size={20} />
                {itemCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-5 h-5 bg-primary text-white text-[0.65rem] font-bold rounded-full flex items-center justify-center">
                    {itemCount}
                  </span>
                )}
              </Link>
            )}

            {isAuthenticated ? (
              <div className="relative z-[110]">
                <button
                  type="button"
                  onClick={() => {
                    setShowUserMenu((v) => !v);
                    setShowThemeMenu(false);
                  }}
                  className="p-1 rounded-full"
                  aria-label="Account menu"
                >
                  <div className="w-9 h-9 rounded-full bg-gradient-primary flex items-center justify-center font-bold text-sm text-white shadow-lg shadow-primary/30">
                    {user?.avatar}
                  </div>
                </button>
                {showUserMenu && (
                  <div className="absolute top-full right-0 mt-2 w-56 bg-dark-700 border border-dark-border rounded-xl shadow-2xl shadow-black/50 overflow-hidden animate-dropdown-in z-[110]">
                    <div className="p-4 border-b border-dark-border">
                      <p className="font-semibold text-sm">{user?.name}</p>
                      <p className="text-xs text-slate-500 truncate">{user?.email}</p>
                    </div>
                    {role === 'restaurant_admin' && (
                      <>
                        <Link
                          to="/restaurant/panel"
                          onClick={closeMenus}
                          className="flex items-center gap-2.5 px-4 py-3 text-sm text-slate-300 hover:bg-dark-600"
                        >
                          <Store size={16} /> Restaurant panel
                        </Link>
                        <Link
                          to="/restaurant/tablet"
                          target="_blank"
                          rel="noreferrer"
                          onClick={closeMenus}
                          className="flex items-center gap-2.5 px-4 py-3 text-sm text-slate-300 hover:bg-dark-600"
                        >
                          <Monitor size={16} /> Tablet / kiosk
                        </Link>
                      </>
                    )}
                    {role === 'rider' && (
                      <Link
                        to="/rider/panel"
                        onClick={closeMenus}
                        className="flex items-center gap-2.5 px-4 py-3 text-sm text-slate-300 hover:bg-dark-600"
                      >
                        <Bike size={16} /> Rider deliveries
                      </Link>
                    )}
                    {role === 'admin' && (
                      <Link
                        to="/admin"
                        onClick={closeMenus}
                        className="flex items-center gap-2.5 px-4 py-3 text-sm text-slate-300 hover:bg-dark-600"
                      >
                        <LayoutDashboard size={16} /> Platform admin
                      </Link>
                    )}
                    <Link
                      to="/profile"
                      onClick={closeMenus}
                      className="flex items-center gap-2.5 px-4 py-3 text-sm text-slate-300 hover:bg-dark-600"
                    >
                      <User size={16} /> Profile
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        logout();
                        navigate('/');
                        closeMenus();
                      }}
                      className="flex items-center gap-2.5 px-4 py-3 text-sm text-slate-300 w-full hover:bg-dark-600 hover:text-red-400"
                    >
                      <LogOut size={16} /> Logout
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <Link
                to="/auth"
                className="hidden sm:inline-flex px-4 py-2 bg-gradient-primary text-white rounded-full font-semibold text-sm hover:shadow-lg hover:shadow-primary/30"
              >
                Sign In
              </Link>
            )}

            <button
              type="button"
              className="md:hidden p-2 text-slate-400"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Menu"
            >
              {mobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div
            className="md:hidden border-t border-dark-border bg-dark-900 px-4 py-4 flex flex-col gap-1 z-[105] relative shadow-xl"
            style={{ maxHeight: 'calc(100vh - var(--navbar-height))', overflowY: 'auto' }}
          >
            {!isStaff && (
              <button
                type="button"
                onClick={() => {
                  navigate('/restaurants');
                  closeMenus();
                }}
                className="flex items-center gap-2 w-full px-4 py-3 mb-2 bg-dark-700 border border-dark-border rounded-xl text-sm text-slate-300"
              >
                <Search size={18} /> Search restaurants
              </button>
            )}
            {navLinks.map((link) => {
              const Icon = link.Icon;
              const active = location.pathname === link.path;
              return (
                <Link
                  key={link.path}
                  to={link.path}
                  onClick={closeMenus}
                  className={`px-4 py-3 rounded-xl font-medium text-sm flex items-center gap-2 ${
                    active ? 'text-primary bg-primary/10' : 'text-slate-300 hover:bg-dark-700'
                  }`}
                >
                  {Icon && <Icon size={18} />}
                  {link.label}
                </Link>
              );
            })}
            {!isAuthenticated && (
              <Link
                to="/auth"
                onClick={closeMenus}
                className="mt-2 px-4 py-3 bg-gradient-primary text-white rounded-xl font-semibold text-center text-sm"
              >
                Sign In
              </Link>
            )}
          </div>
        )}
      </nav>
    </>
  );
}
