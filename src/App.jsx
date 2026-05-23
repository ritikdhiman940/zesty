import { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import { OrderProvider } from './context/OrderContext';
import { FavoritesProvider } from './context/FavoritesContext';
import { NotificationProvider } from './context/NotificationContext';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import ProtectedRoute, { BlockStaffOnly } from './components/ProtectedRoute';
import ErrorBoundary from './components/ErrorBoundary';
import ScrollToTop from './components/ScrollToTop';
import CustomerOrderAlerts from './components/CustomerOrderAlerts.jsx';
import { RestaurantCardSkeleton } from './components/ui/Skeleton.jsx';

const HomePage = lazy(() => import('./pages/HomePage.jsx'));
const AuthPage = lazy(() => import('./pages/AuthPage.jsx'));
const RestaurantsPage = lazy(() => import('./pages/RestaurantsPage.jsx'));
const MenuPage = lazy(() => import('./pages/MenuPage.jsx'));
const CartPage = lazy(() => import('./pages/CartPage.jsx'));
const CheckoutPage = lazy(() => import('./pages/CheckoutPage.jsx'));
const CheckoutSuccessPage = lazy(() => import('./pages/CheckoutSuccessPage.jsx'));
const TrackingPage = lazy(() => import('./pages/TrackingPage.jsx'));
const ProfilePage = lazy(() => import('./pages/ProfilePage.jsx'));
const AdminPage = lazy(() => import('./pages/AdminPage.jsx'));
const RestaurantPanelPage = lazy(() => import('./pages/RestaurantPanelPage.jsx'));
const RestaurantTabletPage = lazy(() => import('./pages/RestaurantTabletPage.jsx'));
const RiderPanelPage = lazy(() => import('./pages/RiderPanelPage.jsx'));
const FavoritesPage = lazy(() => import('./pages/FavoritesPage.jsx'));

function PageFallback() {
  return (
    <div className="max-w-7xl mx-auto px-6 py-16">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {[1, 2, 3, 4, 5, 6].map((k) => (
          <RestaurantCardSkeleton key={k} />
        ))}
      </div>
    </div>
  );
}

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <CustomerOrderAlerts />
        <FavoritesProvider>
          <NotificationProvider>
          <CartProvider>
            <OrderProvider>
              <ScrollToTop />
              <div className="app">
                <Navbar />
                <ErrorBoundary>
                  <main className="app__main">
                    <Suspense fallback={<PageFallback />}>
                      <Routes>
                        <Route path="/" element={<HomePage />} />
                        <Route path="/auth" element={<AuthPage />} />
                        <Route path="/restaurants" element={<RestaurantsPage />} />
                        <Route
                          path="/restaurant/panel"
                          element={
                            <ProtectedRoute restaurantOnly>
                              <RestaurantPanelPage />
                            </ProtectedRoute>
                          }
                        />
                        <Route
                          path="/restaurant/tablet"
                          element={
                            <ProtectedRoute restaurantOnly>
                              <RestaurantTabletPage />
                            </ProtectedRoute>
                          }
                        />
                        <Route path="/restaurant/:id" element={<MenuPage />} />
                        <Route
                          path="/cart"
                          element={
                            <BlockStaffOnly>
                              <CartPage />
                            </BlockStaffOnly>
                          }
                        />
                        <Route
                          path="/checkout"
                          element={
                            <ProtectedRoute customerOnly>
                              <CheckoutPage />
                            </ProtectedRoute>
                          }
                        />
                        <Route
                          path="/checkout/success"
                          element={
                            <ProtectedRoute customerOnly>
                              <CheckoutSuccessPage />
                            </ProtectedRoute>
                          }
                        />
                        <Route
                          path="/tracking"
                          element={
                            <ProtectedRoute customerOnly>
                              <TrackingPage />
                            </ProtectedRoute>
                          }
                        />
                        <Route
                          path="/tracking/:orderId"
                          element={
                            <ProtectedRoute customerOnly>
                              <TrackingPage />
                            </ProtectedRoute>
                          }
                        />
                        <Route
                          path="/orders"
                          element={
                            <ProtectedRoute customerOnly>
                              <TrackingPage />
                            </ProtectedRoute>
                          }
                        />
                        <Route
                          path="/favorites"
                          element={
                            <BlockStaffOnly>
                              <FavoritesPage />
                            </BlockStaffOnly>
                          }
                        />
                        <Route
                          path="/profile"
                          element={
                            <ProtectedRoute>
                              <ProfilePage />
                            </ProtectedRoute>
                          }
                        />
                        <Route
                          path="/rider/panel"
                          element={
                            <ProtectedRoute riderOnly>
                              <RiderPanelPage />
                            </ProtectedRoute>
                          }
                        />
                        <Route
                          path="/admin"
                          element={
                            <ProtectedRoute adminOnly>
                              <AdminPage />
                            </ProtectedRoute>
                          }
                        />
                      </Routes>
                    </Suspense>
                  </main>
                </ErrorBoundary>
                <Footer />
              </div>
            </OrderProvider>
          </CartProvider>
          </NotificationProvider>
        </FavoritesProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
