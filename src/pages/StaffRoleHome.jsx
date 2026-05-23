import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Store,
  LayoutDashboard,
  Bike,
  Monitor,
  Package,
  ShieldCheck,
  UtensilsCrossed,
  Users,
} from 'lucide-react';
import * as Framer from 'framer-motion';

function HeroShell({ eyebrow, title, subtitle, children }) {
  return (
    <section className="relative bg-gradient-hero overflow-hidden py-16 md:py-22 border-b border-dark-border">
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div className="absolute -top-24 -right-24 w-[480px] h-[480px] bg-primary rounded-full blur-[120px] opacity-15" />
        <div className="absolute -bottom-32 -left-20 w-[380px] h-[380px] bg-blue-500 rounded-full blur-[100px] opacity-10" />
      </div>
      <div className="max-w-7xl mx-auto px-6 relative z-10 text-center md:text-left">
        <Framer.motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
        >
          <div className="inline-block px-4 py-2 bg-primary/10 border border-primary/30 rounded-full text-sm font-semibold text-primary mb-5">
            {eyebrow}
          </div>
          <h1 className="font-heading text-3xl sm:text-4xl md:text-5xl font-extrabold leading-tight mb-4">{title}</h1>
          <p className="text-slate-400 text-lg max-w-2xl md:mx-0 mx-auto leading-relaxed mb-10">{subtitle}</p>
          {children}
        </Framer.motion.div>
      </div>
    </section>
  );
}

function ActionCard({ to, icon: Icon, title, description, primary }) {
  return (
    <Link
      to={to}
      className={`group flex flex-col rounded-2xl border p-6 transition-all duration-300 hover:-translate-y-1 ${
        primary
          ? 'border-primary/40 bg-primary/10 shadow-[0_0_0_1px_rgba(255,107,53,0.25)] hover:shadow-[0_8px_30px_rgba(255,107,53,0.2)]'
          : 'border-dark-border bg-dark-900/80 hover:border-dark-border-light hover:bg-dark-800'
      }`}
    >
      <span className={`inline-flex w-11 h-11 rounded-xl items-center justify-center mb-4 ${primary ? 'bg-primary text-white' : 'bg-dark-700 text-primary'}`}>
        <Icon size={22} strokeWidth={2.25} />
      </span>
      <h3 className="font-heading font-bold text-lg mb-1 flex items-center gap-2">
        {title}
        <ArrowRight size={18} className="opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all text-primary" />
      </h3>
      <p className="text-slate-500 text-sm leading-relaxed">{description}</p>
    </Link>
  );
}

export default function StaffRoleHome({ user }) {
  const role = user?.role;
  const firstOutletId = user?.managedOutlets?.[0]?.id;

  if (role === 'restaurant_admin') {
    return (
      <div className="overflow-hidden">
        <HeroShell
          eyebrow="Restaurant partner"
          title={`Hi, ${user?.name?.split(' ')[0] || 'partner'}`}
          subtitle="Run your outlet from the panel: orders, menu, and tablet mode for the counter. Ordering as a customer isn’t available on this account — that keeps partner and diner flows separate."
        >
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 max-w-5xl">
            <ActionCard
              to="/restaurant/panel"
              icon={Store}
              title="Restaurant panel"
              description="Live orders, menu edits, outlet switcher, and operations."
              primary
            />
            <ActionCard
              to="/restaurant/tablet"
              icon={Monitor}
              title="Tablet / kiosk"
              description="Open fullscreen mode for in-store order display."
            />
            {firstOutletId ? (
              <ActionCard
                to={`/restaurant/${firstOutletId}`}
                icon={UtensilsCrossed}
                title="Preview public menu"
                description="See your listing as customers see it (read-only browse)."
              />
            ) : (
              <div className="rounded-2xl border border-dark-border bg-dark-900/60 p-6 flex flex-col justify-center">
                <p className="text-sm text-slate-500">
                  Once an outlet is linked to your account, you’ll get a shortcut to preview its menu here.
                </p>
              </div>
            )}
          </div>
        </HeroShell>
      </div>
    );
  }

  if (role === 'rider') {
    const kyc = user?.riderKycStatus || user?.rider_kyc_status || 'none';
    const kycPending = kyc === 'pending' || kyc === 'none';
    return (
      <div className="overflow-hidden">
        <HeroShell
          eyebrow="Delivery partner"
          title={`Welcome back, ${user?.name?.split(' ')[0] || 'rider'}`}
          subtitle="Pick up assigned orders, update status, and stay on route. Your home on Zesty is the rider workspace — not the customer menu."
        >
          {kycPending && (
            <div className="mb-8 max-w-2xl rounded-2xl border border-amber-500/35 bg-amber-500/10 px-5 py-4 text-left">
              <p className="text-sm text-amber-200/95 font-semibold mb-1">KYC status: {kyc === 'none' ? 'not submitted' : kyc}</p>
              <p className="text-xs text-amber-100/80">
                Complete verification in your profile if needed. Some regions may require admin approval before you appear on all assignment lists.
              </p>
            </div>
          )}
          <div className="grid sm:grid-cols-2 gap-4 max-w-3xl">
            <ActionCard
              to="/rider/panel"
              icon={Bike}
              title="Rider deliveries"
              description="View assigned jobs and move orders along the delivery pipeline."
              primary
            />
            <ActionCard
              to="/profile"
              icon={ShieldCheck}
              title="Profile & KYC"
              description="Vehicle, license details, and verification status."
            />
          </div>
          <p className="text-xs text-slate-600 mt-8 max-w-xl">
            Need to order food yourself? Use a separate customer account — partner accounts can’t use the cart by design.
          </p>
        </HeroShell>
      </div>
    );
  }

  if (role === 'admin') {
    return (
      <div className="overflow-hidden">
        <HeroShell
          eyebrow="Platform operations"
          title={`Hello, ${user?.name?.split(' ')[0] || 'admin'}`}
          subtitle="Manage restaurants, riders, and KYC from one place. Customer discovery pages stay separate so ops work stays focused."
        >
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 max-w-5xl">
            <ActionCard
              to="/admin"
              icon={LayoutDashboard}
              title="Platform admin"
              description="Restaurants, riders, approvals, and platform configuration."
              primary
            />
            <ActionCard
              to="/restaurants"
              icon={Package}
              title="Browse marketplace"
              description="Spot-check listings and menus like a customer would (read-only context)."
            />
            <ActionCard
              to="/profile"
              icon={Users}
              title="Your profile"
              description="Account details and preferences."
            />
          </div>
        </HeroShell>
      </div>
    );
  }

  return null;
}
