import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import { ShoppingCart, Heart, User, Home, Package, Store, Shield, Bell, LogOut } from 'lucide-react';
import { useApp } from '../../context/AppContextAPI';
import { clsx } from 'clsx';

function Navbar() {
  const { currentUser, cartCount, unreadNotifCount, logout } = useApp();
  const navigate  = useNavigate();
  const location  = useLocation();
  const isActive  = (path) => location.pathname === path;

  const handleLogout = () => { logout(); navigate('/'); };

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
          {/* Bildirişlər — YALNIZ giriş edənlərə görünür */}
          {currentUser && (
            <button
              onClick={() => navigate('/notifications')}
              title="Bildirişlər"
              className={clsx(
                'relative w-9 h-9 rounded-xl flex items-center justify-center transition-colors',
                isActive('/notifications') ? 'bg-forest-50 text-forest-700' : 'hover:bg-earth-100 text-earth-600'
              )}
            >
              <Bell size={18} />
              {unreadNotifCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 bg-red-500 text-white text-[10px] rounded-full flex items-center justify-center font-bold ring-2 ring-white">
                  {unreadNotifCount > 9 ? '9+' : unreadNotifCount}
                </span>
              )}
            </button>
          )}

          {/* Səbət */}
          <button
            onClick={() => navigate(currentUser ? '/cart' : '/auth')}
            title="Səbət"
            className={clsx(
              'relative w-9 h-9 rounded-xl flex items-center justify-center transition-colors',
              isActive('/cart') ? 'bg-forest-50 text-forest-700' : 'hover:bg-earth-100 text-earth-600'
            )}
          >
            <ShoppingCart size={18} />
            {cartCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 bg-forest-600 text-white text-[10px] rounded-full flex items-center justify-center font-bold ring-2 ring-white">
                {cartCount > 9 ? '9+' : cartCount}
              </span>
            )}
          </button>

          {/* Profil / Giriş */}
          {currentUser ? (
            <>
              <button
                onClick={() => navigate('/profile')}
                title="Profil"
                className="w-9 h-9 rounded-xl flex items-center justify-center hover:bg-earth-100 text-earth-600 transition-colors"
              >
                <User size={18} />
              </button>
              <button
                onClick={handleLogout}
                title="Çıxış"
                className="hidden md:flex w-9 h-9 rounded-xl items-center justify-center hover:bg-red-50 hover:text-red-500 text-earth-600 transition-colors"
              >
                <LogOut size={17} />
              </button>
            </>
          ) : (
            <button
              onClick={() => navigate('/auth')}
              className="btn-primary text-sm px-4 py-1.5"
            >
              Giriş
            </button>
          )}
        </div>
      </div>
    </header>
  );
}

function BottomNav() {
  const { currentUser, cartCount, unreadNotifCount } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const isActive = (path) => location.pathname === path || location.pathname.startsWith(path + '/');

  const items = [
    { path: '/',                                    icon: Home,         label: 'Ev' },
    { path: currentUser ? '/notifications' : '/auth', icon: Bell,        label: 'Bildiriş', badge: unreadNotifCount },
    { path: currentUser ? '/cart' : '/auth',        icon: ShoppingCart, label: 'Səbət',    badge: cartCount },
    { path: '/orders',                              icon: Package,      label: 'Sifarişlər' },
    { path: currentUser ? '/profile' : '/auth',     icon: User,         label: 'Profil' },
  ];

  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-white border-t border-earth-100 flex">
      {items.map(({ path, icon: Icon, label, badge }) => (
        <button
          key={label}
          onClick={() => navigate(path)}
          className={clsx(
            'flex-1 flex flex-col items-center justify-center py-2 gap-0.5 text-[10px] font-medium transition-colors relative',
            isActive(path) ? 'text-forest-700' : 'text-earth-400'
          )}
        >
          <div className="relative">
            <Icon size={20} />
            {badge > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 bg-red-500 text-white text-[9px] font-bold rounded-full flex items-center justify-center">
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