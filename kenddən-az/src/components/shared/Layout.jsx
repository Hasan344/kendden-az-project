import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import { ShoppingCart, Heart, User, Home, Package, Store, Shield } from 'lucide-react';
import { useApp } from '../../context/AppContextAPI';
import { clsx } from 'clsx';

function Navbar() {
  const { currentUser, cartCount, logout } = useApp();
  const navigate  = useNavigate();
  const location  = useLocation();
  const isActive  = (path) => location.pathname === path;

  return (
    <header className="sticky top-0 z-50 bg-white border-b border-earth-100 shadow-sm">
      <div className="max-w-7xl mx-auto px-4 h-14 flex items-center justify-between gap-4">
        {/* Logo */}
        <button
          onClick={() => navigate('/')}
          className="font-display font-bold text-xl text-forest-700 flex-shrink-0"
        >
          🌿 Kənddən.az
        </button>

        {/* Desktop nav */}
        <nav className="hidden md:flex items-center gap-1">
          {[
            { path: '/',          label: 'Ana səhifə', icon: Home },
            { path: '/favorites', label: 'Sevimlilər', icon: Heart },
            { path: '/orders',    label: 'Sifarişlər', icon: Package },
          ].map(({ path, label, icon: Icon }) => (
            <button
              key={path}
              onClick={() => navigate(path)}
              className={clsx(
                'flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium transition-colors',
                isActive(path)
                  ? 'bg-forest-50 text-forest-700'
                  : 'text-earth-600 hover:bg-earth-50 hover:text-bark'
              )}
            >
              <Icon size={15} />
              {label}
            </button>
          ))}

          {/* Vendor panel */}
          {currentUser?.role >= 2 && (
            <button
              onClick={() => navigate('/vendor-dashboard')}
              className={clsx(
                'flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium transition-colors',
                isActive('/vendor-dashboard')
                  ? 'bg-forest-50 text-forest-700'
                  : 'text-earth-600 hover:bg-earth-50 hover:text-bark'
              )}
            >
              <Store size={15} /> Mağazam
            </button>
          )}

          {/* Admin panel */}
          {currentUser?.role === 3 && (
            <button
              onClick={() => navigate('/admin')}
              className={clsx(
                'flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium transition-colors',
                isActive('/admin')
                  ? 'bg-forest-50 text-forest-700'
                  : 'text-earth-600 hover:bg-earth-50 hover:text-bark'
              )}
            >
              <Shield size={15} /> Admin
            </button>
          )}
        </nav>

        {/* Right actions */}
        <div className="flex items-center gap-2">
          {/* Cart */}
          <button
            onClick={() => navigate(currentUser ? '/cart' : '/auth')}
            className="relative w-9 h-9 flex items-center justify-center rounded-xl hover:bg-earth-50 transition-colors"
          >
            <ShoppingCart size={18} className="text-earth-700" />
            {cartCount > 0 && (
              <span className="absolute -top-1 -right-1 w-4 h-4 bg-forest-600 text-white text-[10px] font-bold rounded-full flex items-center justify-center">
                {cartCount > 9 ? '9+' : cartCount}
              </span>
            )}
          </button>

          {/* User */}
          {currentUser ? (
            <div className="flex items-center gap-1">
              <button
                onClick={() => navigate('/profile')}
                className="flex items-center gap-2 px-3 py-1.5 rounded-xl hover:bg-earth-50 transition-colors"
              >
                <div className="w-6 h-6 rounded-full bg-forest-600 flex items-center justify-center text-white text-xs font-bold">
                  {currentUser.fullName?.[0] ?? currentUser.FullName?.[0] ?? 'U'}
                </div>
                <span className="hidden sm:block text-sm text-bark font-medium max-w-[100px] truncate">
                  {currentUser.fullName ?? currentUser.FullName}
                </span>
              </button>
              <button
                onClick={logout}
                className="text-xs text-earth-400 hover:text-red-500 px-2 py-1 rounded-lg transition-colors"
              >
                Çıx
              </button>
            </div>
          ) : (
            <button
              onClick={() => navigate('/auth')}
              className="flex items-center gap-1.5 px-3 py-2 bg-forest-600 text-white rounded-xl text-sm font-medium hover:bg-forest-700 transition-colors"
            >
              <User size={14} /> Giriş
            </button>
          )}
        </div>
      </div>
    </header>
  );
}

// Mobile bottom nav
function BottomNav() {
  const { currentUser, cartCount } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const isActive = (path) => location.pathname === path;

  const items = [
    { path: '/',          icon: Home,         label: 'Ana səhifə' },
    { path: '/favorites', icon: Heart,         label: 'Sevimlilər' },
    { path: currentUser ? '/cart' : '/auth', icon: ShoppingCart, label: 'Səbət', badge: cartCount },
    { path: '/orders',    icon: Package,       label: 'Sifarişlər' },
    { path: currentUser ? '/profile' : '/auth', icon: User, label: 'Profil' },
  ];

  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-white border-t border-earth-100 flex">
      {items.map(({ path, icon: Icon, label, badge }) => (
        <button
          key={path + label}
          onClick={() => navigate(path)}
          className={clsx(
            'flex-1 flex flex-col items-center justify-center py-2 gap-0.5 text-[10px] font-medium transition-colors relative',
            isActive(path) ? 'text-forest-700' : 'text-earth-400'
          )}
        >
          <div className="relative">
            <Icon size={20} />
            {badge > 0 && (
              <span className="absolute -top-1 -right-1 w-4 h-4 bg-forest-600 text-white text-[9px] font-bold rounded-full flex items-center justify-center">
                {badge > 9 ? '9+' : badge}
              </span>
            )}
          </div>
          {label}
        </button>
      ))}
    </nav>
  );
}

export default function Layout() {
  return (
    <div className="min-h-screen bg-cream flex flex-col">
      <Navbar />
      <main className="flex-1 pb-16 md:pb-0">
        <Outlet />
      </main>
      <BottomNav />
    </div>
  );
}
