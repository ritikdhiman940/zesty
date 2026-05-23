import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

function LoadingScreen() {
  return (
    <div className="min-h-[calc(100vh-72px)] flex items-center justify-center">
      <div className="w-10 h-10 border-3 border-primary/20 border-t-primary rounded-full animate-spin" />
    </div>
  );
}

/** Guests allowed; authenticated platform/restaurant staff redirected to their panel. */
export function BlockStaffOnly({ children }) {
  const { isAuthenticated, loading, user } = useAuth();

  if (loading) return <LoadingScreen />;

  if (isAuthenticated && user?.role === 'admin') {
    return <Navigate to="/admin" replace />;
  }
  if (isAuthenticated && user?.role === 'restaurant_admin') {
    return <Navigate to="/restaurant/panel" replace />;
  }
  if (isAuthenticated && user?.role === 'rider') {
    return <Navigate to="/rider/panel" replace />;
  }

  return children;
}

export default function ProtectedRoute({ children, adminOnly = false, restaurantOnly = false, riderOnly = false, customerOnly = false }) {
  const { isAuthenticated, loading, user } = useAuth();
  const location = useLocation();

  if (loading) {
    return <LoadingScreen />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/auth" replace state={{ from: location.pathname }} />;
  }

  if (adminOnly && user?.role !== 'admin') {
    return <Navigate to="/" replace />;
  }

  if (restaurantOnly && user?.role !== 'restaurant_admin') {
    return <Navigate to="/" replace />;
  }

  if (riderOnly && user?.role !== 'rider') {
    return <Navigate to="/" replace />;
  }

  if (customerOnly) {
    if (user?.role === 'admin') return <Navigate to="/admin" replace />;
    if (user?.role === 'restaurant_admin') return <Navigate to="/restaurant/panel" replace />;
    if (user?.role === 'rider') return <Navigate to="/rider/panel" replace />;
  }

  return children;
}
