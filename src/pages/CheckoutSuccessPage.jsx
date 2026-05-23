import { useEffect, useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { Check, ChevronRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useOrders } from '../context/OrderContext';
import api from '../utils/api';

export default function CheckoutSuccessPage() {
  const { isAuthenticated } = useAuth();
  const { clearCart } = useCart();
  const { loadOrders, setCurrentOrder } = useOrders();
  const [searchParams] = useSearchParams();
  const sessionId = searchParams.get('session_id');
  const [state, setState] = useState({ loading: true, error: '', paid: false, orderId: '' });

  useEffect(() => {
    if (!sessionId) {
      setState({ loading: false, error: 'Missing payment session.', paid: false, orderId: '' });
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        let data = null;
        for (let attempt = 0; attempt < 15; attempt++) {
          if (cancelled) return;
          data = await api.getPaymentSessionStatus(sessionId);
          if (data.paid || data.paymentStatus === 'unpaid') break;
          await new Promise((r) => setTimeout(r, 600));
        }
        if (cancelled) return;
        if (!data) {
          setState({
            loading: false,
            error: 'Could not confirm this session with the server.',
            paid: false,
            orderId: '',
          });
          return;
        }
        const paid = Boolean(data.paid);
        setState({
          loading: false,
          error: '',
          paid,
          orderId: data.orderId || '',
        });
        if (paid) {
          clearCart();
          await loadOrders();
          if (data.orderId) {
            try {
              const { order } = await api.getOrder(data.orderId);
              setCurrentOrder(order);
            } catch {
              /* list already refreshed in loadOrders */
            }
          }
        } else if (data.paymentStatus === 'unpaid') {
          setState((s) => ({
            ...s,
            paid: false,
            error: 'Payment was not completed. You can return to checkout and try again.',
          }));
        } else {
          setState((s) => ({
            ...s,
            paid: false,
            error:
              'Payment is still processing or could not be confirmed yet. If the amount was debited, open Order History or Tracking in a minute.',
            orderId: s.orderId || data.orderId || '',
          }));
        }
      } catch (e) {
        if (!cancelled) {
          setState({ loading: false, error: e.message || 'Could not verify payment', paid: false, orderId: '' });
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [sessionId, loadOrders, clearCart, setCurrentOrder]);

  if (!isAuthenticated) return <Navigate to="/auth" replace />;

  if (!sessionId) {
    return (
      <div className="min-h-[calc(100vh-72px)] flex items-center justify-center px-6">
        <p className="text-slate-400">Invalid return URL.</p>
        <Link to="/checkout" className="ml-4 text-primary font-semibold">
          Back to checkout
        </Link>
      </div>
    );
  }

  if (state.loading) {
    return (
      <div className="min-h-[calc(100vh-72px)] flex flex-col items-center justify-center gap-4">
        <div className="w-10 h-10 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
        <p className="text-slate-400">Confirming payment with Stripe…</p>
      </div>
    );
  }

  if (state.error && !state.paid) {
    return (
      <div className="min-h-[calc(100vh-72px)] flex items-center justify-center px-6">
        <div className="max-w-md text-center">
          <h1 className="font-heading text-2xl font-bold mb-2">Payment status</h1>
          <p className="text-red-400 text-sm mb-6">{state.error}</p>
          <Link to="/checkout" className="px-6 py-3 bg-gradient-primary text-white rounded-full font-semibold">
            Back to checkout
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-72px)] flex items-center justify-center px-6">
      <div className="text-center max-w-md animate-fade-in-up">
        <div className="w-20 h-20 mx-auto mb-6 bg-emerald-500 rounded-full flex items-center justify-center text-white animate-check-pop shadow-lg shadow-emerald-500/30">
          <Check size={48} />
        </div>
        <h1 className="font-heading text-3xl font-extrabold mb-2">Payment successful</h1>
        <p className="text-slate-400 mb-2">Your order is confirmed and being prepared.</p>
        {state.orderId && (
          <p className="text-xs text-slate-500 mb-8">
            Order ID: <strong className="text-slate-300">{state.orderId}</strong>
          </p>
        )}
        <div className="flex gap-3 justify-center flex-wrap">
          <Link
            to="/tracking"
            className="px-7 py-3 bg-gradient-primary text-white rounded-full font-semibold glow-shadow transition-all hover:-translate-y-0.5 inline-flex items-center gap-2"
          >
            Track order <ChevronRight size={18} />
          </Link>
          <Link to="/" className="px-7 py-3 border-2 border-dark-border-light text-white rounded-full font-semibold hover:border-primary">
            Home
          </Link>
        </div>
      </div>
    </div>
  );
}
