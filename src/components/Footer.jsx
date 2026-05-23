import { Link } from 'react-router-dom';
import { ChefHat, Mail, Phone, MapPin, Globe, Sparkles, Heart } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Footer() {
  const { user, isAuthenticated } = useAuth();
  const isStaff = isAuthenticated && (user?.role === 'admin' || user?.role === 'restaurant_admin' || user?.role === 'rider');

  const quick = [{ label: 'Home', to: '/' }, { label: 'Restaurants', to: '/restaurants' }];
  if (!isStaff) quick.push({ label: 'Cart', to: '/cart' });
  quick.push({ label: 'My Account', to: '/profile' });
  return (
    <footer className="bg-dark-800 border-t border-dark-border pt-16">
      <div className="max-w-7xl mx-auto px-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10 mb-12">
          <div>
            <Link to="/" className="flex items-center gap-2 font-heading text-xl font-extrabold text-primary mb-4">
              <ChefHat size={28} /> <span>Zesty</span>
            </Link>
            <p className="text-slate-400 text-sm leading-relaxed mb-5">
              India's favourite food delivery platform. Swadisht khana, aapke darwaze tak! 🇮🇳
            </p>
            <div className="flex gap-3">
              {[Globe, Sparkles, Heart].map((Icon, i) => (
                <a key={i} href="#" className="w-10 h-10 rounded-full bg-dark-700 border border-dark-border flex items-center justify-center text-slate-400 transition-all duration-300 hover:border-primary hover:text-primary hover:bg-primary/10 hover:-translate-y-1">
                  <Icon size={18} />
                </a>
              ))}
            </div>
          </div>

          {[
            { title: 'Quick Links', links: quick },
            { title: 'Support', links: [{ label: 'Help Center' }, { label: 'Terms of Service' }, { label: 'Privacy Policy' }, { label: 'Refund Policy' }] },
          ].map(col => (
            <div key={col.title}>
              <h4 className="font-heading font-semibold text-white mb-4">{col.title}</h4>
              <div className="flex flex-col gap-2">
                {col.links.map(link => (
                  link.to ? (
                    <Link key={link.label} to={link.to} className="text-slate-400 text-sm transition-colors hover:text-primary">{link.label}</Link>
                  ) : (
                    <a key={link.label} href="#" className="text-slate-400 text-sm transition-colors hover:text-primary">{link.label}</a>
                  )
                ))}
              </div>
            </div>
          ))}

          <div>
            <h4 className="font-heading font-semibold text-white mb-4">Contact Us</h4>
            <div className="flex flex-col gap-3">
              {[
                { Glyph: Mail, text: 'support@zesty.in' },
                { Glyph: Phone, text: '+91 98765 43210' },
                { Glyph: MapPin, text: 'Mumbai, Maharashtra 400001' },
              ].map((row) => {
                const IconComp = row.Glyph;
                return (
                  <a key={row.text} href="#" className="flex items-center gap-2 text-slate-400 text-sm transition-colors hover:text-primary">
                    <IconComp size={14} /> {row.text}
                  </a>
                );
              })}
            </div>
          </div>
        </div>

        <div className="border-t border-dark-border py-5 text-center">
          <p className="text-slate-500 text-sm">&copy; {new Date().getFullYear()} Zesty Food Delivery India. All rights reserved. 🍛</p>
        </div>
      </div>
    </footer>
  );
}
