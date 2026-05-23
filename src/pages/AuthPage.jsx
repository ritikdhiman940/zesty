import { useState } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { Mail, Lock, User, Eye, EyeOff, ChefHat, Store, LayoutDashboard, Bike } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

/** Shown on sign-in so users know which account type they’re using (demo passwords match seeded DB). */
const LOGIN_ROLE_OPTIONS = [
  {
    id: 'customer',
    label: 'Customer',
    description: 'Order food, favourites & tracking',
    email: '',
    password: '',
    Icon: User,
  },
  {
    id: 'restaurant_admin',
    label: 'Restaurant admin',
    description: 'Partner dashboard, outlets & menu',
    email: 'restaurant@zesty.com',
    password: 'ZestyRestaurant!123',
    Icon: Store,
  },
  {
    id: 'admin',
    label: 'Platform admin',
    description: 'Restaurants, riders & KYC',
    email: 'admin@zesty.com',
    password: 'admin123',
    Icon: LayoutDashboard,
  },
  {
    id: 'rider',
    label: 'Rider',
    description: 'Assigned deliveries',
    email: 'rider@zesty.com',
    password: 'ZestyRider!123',
    Icon: Bike,
  },
];

/** Sign-up: same roles as sign-in; only Customer and Rider can self-register. */
const REGISTER_ROLE_OPTIONS = [
  { id: 'customer', label: 'Customer', description: 'Order food, favourites & tracking', Icon: User, allowSignup: true },
  { id: 'restaurant_admin', label: 'Restaurant admin', description: 'Partner dashboard — access is issued by Zesty', Icon: Store, allowSignup: false },
  { id: 'admin', label: 'Platform admin', description: 'Internal team — no public signup', Icon: LayoutDashboard, allowSignup: false },
  { id: 'rider', label: 'Rider', description: 'Deliver orders (KYC pending until approved)', Icon: Bike, allowSignup: true },
];

export default function AuthPage() {
  const [isLogin, setIsLogin] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [loginRole, setLoginRole] = useState('customer');
  const [registerRole, setRegisterRole] = useState('customer');
  const [formData, setFormData] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = location.state?.from || '/';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);
    if (!formData.email || !formData.password) { setError('Please fill in all fields'); setIsLoading(false); return; }
    if (!isLogin && !formData.name) { setError('Please enter your name'); setIsLoading(false); return; }
    if (!isLogin) {
      const regOpt = REGISTER_ROLE_OPTIONS.find((o) => o.id === registerRole);
      if (regOpt && !regOpt.allowSignup) {
        setError('This account type uses Sign In, not Create Account. Switch to the Sign In tab.');
        setIsLoading(false);
        return;
      }
    }
    await new Promise(resolve => setTimeout(resolve, 800));
    const accountType = registerRole === 'rider' ? 'rider' : 'customer';
    const result = isLogin
      ? await login(formData.email, formData.password)
      : await register(formData.name, formData.email, formData.password, accountType);
    if (result.success) navigate(redirectTo, { replace: true });
    else setError(result.error || 'Something went wrong');
    setIsLoading(false);
  };

  const applyLoginRole = (roleId) => {
    setLoginRole(roleId);
    setError('');
    const opt = LOGIN_ROLE_OPTIONS.find((o) => o.id === roleId);
    if (!opt) return;
    setFormData((prev) => ({
      ...prev,
      email: opt.email,
      password: opt.password,
    }));
  };

  return (
    <div className="min-h-[calc(100vh-72px)] flex items-center justify-center px-6 py-10 relative overflow-hidden">
      {/* Background shapes */}
      <div className="absolute -top-48 -right-24 w-[500px] h-[500px] bg-primary rounded-full blur-[140px] opacity-10 pointer-events-none" />
      <div className="absolute -bottom-48 -left-24 w-[400px] h-[400px] bg-blue-500 rounded-full blur-[140px] opacity-10 pointer-events-none" />

      <div className="w-full max-w-lg glass-card rounded-3xl p-8 sm:p-10 shadow-2xl shadow-black/30 relative z-10 animate-fade-in-up">
        <div className="text-center mb-7">
          <Link to="/" className="inline-flex items-center gap-2 text-primary font-heading text-2xl font-extrabold mb-5">
            <ChefHat size={36} /> <span>Zesty</span>
          </Link>
          <h1 className="font-heading text-2xl font-bold">{isLogin ? 'Welcome Back!' : 'Create Account'}</h1>
          <p className="text-slate-400 text-sm mt-1">
            {isLogin ? 'Choose how you’re signing in, then enter your details' : 'Choose account type, then create your profile'}
          </p>
        </div>

        {/* Tabs */}
        <div className="flex bg-dark-900 rounded-full p-1 mb-6">
          {['Sign In', 'Sign Up'].map((tab, i) => (
            <button
              key={tab}
              type="button"
              onClick={() => {
                setIsLogin(i === 0);
                setError('');
                if (i === 0) applyLoginRole(loginRole);
              }}
              className={`flex-1 py-2.5 rounded-full font-semibold text-sm transition-all duration-300 ${(i === 0 ? isLogin : !isLogin) ? 'bg-primary text-white shadow-lg shadow-primary/30' : 'text-slate-500'}`}
            >
              {tab}
            </button>
          ))}
        </div>

        {isLogin && (
          <div className="mb-6">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-3">I am signing in as</p>
            <div className="grid grid-cols-2 gap-2 sm:gap-3">
              {LOGIN_ROLE_OPTIONS.map((opt) => {
                const Icon = opt.Icon;
                const active = loginRole === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => applyLoginRole(opt.id)}
                    className={`text-left rounded-2xl border p-3 sm:p-3.5 transition-all duration-200 ${
                      active
                        ? 'border-primary bg-primary/15 shadow-[0_0_0_1px_rgba(255,107,53,0.35)]'
                        : 'border-dark-border bg-dark-900/80 hover:border-dark-border-light hover:bg-dark-800'
                    }`}
                  >
                    <div className="flex items-start gap-2">
                      <span className={`shrink-0 mt-0.5 ${active ? 'text-primary' : 'text-slate-500'}`}>
                        <Icon size={18} strokeWidth={2.25} />
                      </span>
                      <span className="min-w-0">
                        <span className={`block text-xs sm:text-sm font-bold leading-tight ${active ? 'text-primary' : 'text-slate-200'}`}>
                          {opt.label}
                        </span>
                        <span className="block text-[0.65rem] sm:text-[0.7rem] text-slate-500 leading-snug mt-0.5">{opt.description}</span>
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
            {loginRole !== 'customer' && (
              <p className="text-[0.65rem] text-slate-500 mt-3 leading-relaxed">
                Demo email and password are filled below if your database was seeded. Customer accounts use{' '}
                <strong className="text-slate-400">Sign Up</strong> or any email you registered.
              </p>
            )}
            {loginRole === 'rider' && (
              <p className="text-[0.65rem] text-amber-500/90 mt-2 leading-relaxed">
                Demo password is <strong className="text-amber-400/95">ZestyRider!123</strong> (not “zesty”). After a server restart, the demo rider is created automatically if missing.
              </p>
            )}
          </div>
        )}

        {!isLogin && (
          <div className="mb-6">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-3">I am creating an account as</p>
            <div className="grid grid-cols-2 gap-2 sm:gap-3">
              {REGISTER_ROLE_OPTIONS.map((opt) => {
                const Icon = opt.Icon;
                const active = registerRole === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setRegisterRole(opt.id);
                      setError('');
                    }}
                    className={`text-left rounded-2xl border p-3 sm:p-3.5 transition-all duration-200 ${
                      active
                        ? 'border-primary bg-primary/15 shadow-[0_0_0_1px_rgba(255,107,53,0.35)]'
                        : 'border-dark-border bg-dark-900/80 hover:border-dark-border-light hover:bg-dark-800'
                    }`}
                  >
                    <div className="flex items-start gap-2">
                      <span className={`shrink-0 mt-0.5 ${active ? 'text-primary' : 'text-slate-500'}`}>
                        <Icon size={18} strokeWidth={2.25} />
                      </span>
                      <span className="min-w-0">
                        <span className={`block text-xs sm:text-sm font-bold leading-tight ${active ? 'text-primary' : 'text-slate-200'}`}>
                          {opt.label}
                        </span>
                        <span className="block text-[0.65rem] sm:text-[0.7rem] text-slate-500 leading-snug mt-0.5">{opt.description}</span>
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
            {!REGISTER_ROLE_OPTIONS.find((o) => o.id === registerRole)?.allowSignup && (
              <p className="text-[0.65rem] text-slate-500 mt-3 leading-relaxed">
                Use the <strong className="text-slate-400">Sign In</strong> tab with credentials issued by Zesty (or seeded demo accounts).
              </p>
            )}
          </div>
        )}

        {error && <div className="bg-red-500/10 border border-red-500/30 text-red-400 px-4 py-2.5 rounded-xl text-sm mb-4 animate-fade-in">{error}</div>}

        <form onSubmit={handleSubmit} className="space-y-4">
          {!isLogin && (
            <div className="flex items-center bg-dark-900 border border-dark-border rounded-xl transition-all duration-300 focus-within:border-primary focus-within:shadow-[0_0_0_3px_rgba(255,107,53,0.2)]">
              <span className="px-3.5 text-slate-500"><User size={18} /></span>
              <input type="text" placeholder="Full Name" value={formData.name} onChange={e => setFormData({ ...formData, name: e.target.value })}
                className="flex-1 py-3.5 pr-4 bg-transparent border-none outline-none text-white text-sm" />
            </div>
          )}
          <div className="flex items-center bg-dark-900 border border-dark-border rounded-xl transition-all duration-300 focus-within:border-primary focus-within:shadow-[0_0_0_3px_rgba(255,107,53,0.2)]">
            <span className="px-3.5 text-slate-500"><Mail size={18} /></span>
            <input type="email" placeholder="Email Address" value={formData.email} onChange={e => setFormData({ ...formData, email: e.target.value })}
              className="flex-1 py-3.5 pr-4 bg-transparent border-none outline-none text-white text-sm" />
          </div>
          <div className="flex items-center bg-dark-900 border border-dark-border rounded-xl transition-all duration-300 focus-within:border-primary focus-within:shadow-[0_0_0_3px_rgba(255,107,53,0.2)]">
            <span className="px-3.5 text-slate-500"><Lock size={18} /></span>
            <input type={showPassword ? 'text' : 'password'} placeholder="Password" value={formData.password} onChange={e => setFormData({ ...formData, password: e.target.value })}
              className="flex-1 py-3.5 bg-transparent border-none outline-none text-white text-sm" />
            <button type="button" onClick={() => setShowPassword(!showPassword)} className="px-3.5 text-slate-500 hover:text-slate-300 transition-colors">
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
          {isLogin && <div className="text-right"><a href="#" className="text-primary text-sm hover:underline">Forgot password?</a></div>}
          <button
            type="submit"
            disabled={
              isLoading ||
              (!isLogin && !REGISTER_ROLE_OPTIONS.find((o) => o.id === registerRole)?.allowSignup)
            }
            className="w-full py-3.5 bg-gradient-primary text-white rounded-full font-semibold text-sm transition-all duration-300 hover:-translate-y-0.5 glow-shadow disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 active:scale-[0.98]"
          >
            {isLoading ? <span className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : (isLogin ? 'Sign In' : 'Create Account')}
          </button>
        </form>

        <div className="flex items-center gap-4 my-6">
          <div className="flex-1 h-px bg-dark-border" /><span className="text-xs text-slate-500">or continue with</span><div className="flex-1 h-px bg-dark-border" />
        </div>

        <div className="flex gap-3">
          {['Google', 'Facebook'].map(provider => (
            <button key={provider} className="flex-1 flex items-center justify-center gap-2 py-3 bg-dark-900 border border-dark-border rounded-xl font-medium text-sm transition-all duration-300 hover:border-dark-border-light hover:bg-dark-700">
              {provider}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
