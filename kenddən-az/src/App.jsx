import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AppProvider, useApp } from './context/AppContextAPI';
import { ToastProvider } from './components/shared/Toast';

// Pages
import HomePage from './pages/HomePage';
import ProductPage from './pages/ProductPage';
import OrdersPage from './pages/OrdersPage';
import OrderDetailPage from './pages/OrderDetailPage';

// Lazy-load digər səhifələr (mövcuddursa)
import { lazy, Suspense } from 'react';

const AuthPage        = lazy(() => import('./pages/AuthPage'));
const CartPage        = lazy(() => import('./pages/CartPage'));
const FavoritesPage   = lazy(() => import('./pages/FavoritesPage'));
const VendorPage      = lazy(() => import('./pages/VendorStorePage'));
const VendorDashboard = lazy(() => import('./pages/VendorDashboard'));
const AdminDashboard  = lazy(() => import('./pages/AdminDashboard'));
const ProfilePage     = lazy(() => import('./pages/ProfilePage'));
const NotFoundPage    = lazy(() => import('./pages/NotFoundPage'));

// Loading fallback
function PageLoader() {
  return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="w-8 h-8 border-4 border-forest-200 border-t-forest-600 rounded-full animate-spin" />
    </div>
  );
}

// Protected route — giriş tələb edir
function PrivateRoute({ children, roles }) {
  const { currentUser, authLoading } = useApp();
  if (authLoading) return <PageLoader />;
  if (!currentUser) return <Navigate to="/auth" replace />;
  if (roles && !roles.includes(currentUser.role)) return <Navigate to="/" replace />;
  return children;
}

// Layout — header + main + footer
import Layout from './components/shared/Layout';

function AppRoutes() {
  return (
    <BrowserRouter>
      <Suspense fallback={<PageLoader />}>
        <Routes>
          {/* Public routes — Layout ilə */}
          <Route element={<Layout />}>
            <Route path="/"               element={<HomePage />} />
            <Route path="/product/:id"    element={<ProductPage />} />
            <Route path="/vendor/:id"     element={<VendorPage />} />
            <Route path="/favorites"      element={<FavoritesPage />} />

            {/* Auth tələb edən routes */}
            <Route path="/cart"           element={<PrivateRoute><CartPage /></PrivateRoute>} />
            <Route path="/orders"         element={<PrivateRoute><OrdersPage /></PrivateRoute>} />
            <Route path="/orders/:orderId" element={<PrivateRoute><OrderDetailPage /></PrivateRoute>} />
            <Route path="/profile"        element={<PrivateRoute><ProfilePage /></PrivateRoute>} />

            {/* Vendor panel — role=2 */}
            <Route path="/vendor-dashboard" element={
              <PrivateRoute roles={[2, 3]}><VendorDashboard /></PrivateRoute>
            } />

            {/* Admin panel — role=3 */}
            <Route path="/admin"          element={
              <PrivateRoute roles={[3]}><AdminDashboard /></PrivateRoute>
            } />
          </Route>

          {/* Auth səhifəsi — Layout-suz */}
          <Route path="/auth"             element={<AuthPage />} />

          {/* 404 */}
          <Route path="*"                 element={<NotFoundPage />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <AppProvider>
        <AppRoutes />
      </AppProvider>
    </ToastProvider>
  );
}
