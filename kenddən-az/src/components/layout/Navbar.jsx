import { Link, useNavigate, useLocation } from 'react-router-dom';
import { ShoppingCart, Bell, User, LogOut, ChevronDown, Heart } from 'lucide-react';
import { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { clsx } from 'clsx';

export default function Navbar() {
  const { currentUser, logout, cartCount, getMyNotifications } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);

  const unreadNotifs = getMyNotifications().filter(n => !n.isRead).length;
  const { favorites } = useApp();
  const favCount = currentUser ? (favorites[currentUser.userId] || []).length : 0;

  const handleLogout = () => { logout(); navigate('/'); setUserMenuOpen(false); };

  const roleLinks = currentUser?.role === 3
    ? [{ to: '/admin', label: 'Admin Panel' }]
    : currentUser?.role === 2
    ? [{ to: '/vendor', label: 'Satıcı Paneli' }, { to: '/', label: 'Mağaza' }]
    : [];

  return (
    <nav className="sticky top-0 z-40 bg-cream/95 backdrop-blur-md border-b border-earth-100 shadow-sm">
      <div className="max-w-7xl mx-auto px-4 h-16 flex items-center gap-4">
        {/* Logo */}
        <Link to="/" className="flex-shrink-0">
          <span className="font-display font-bold text-xl text-bark">Kənddən<span className="text-forest-600">.az</span></span>
        </Link>

        {/* Desktop nav */}
        <div className="hidden md:flex items-center gap-1 ml-4">
          <Link to="/" className={clsx('text-sm px-3 py-1.5 rounded-lg transition-colors',
            location.pathname === '/' ? 'text-forest-700 bg-forest-50' : 'text-earth-600 hover:text-bark')}>
            Mağaza
          </Link>
          {roleLinks.map(l => (
            <Link key={l.to} to={l.to} className={clsx('text-sm px-3 py-1.5 rounded-lg transition-colors',
              location.pathname.startsWith(l.to) ? 'text-forest-700 bg-forest-50' : 'text-earth-600 hover:text-bark')}>
              {l.label}
            </Link>
          ))}
        </div>

        <div className="flex-1" />

        {/* Actions */}
        <div className="flex items-center gap-2">
          {currentUser && (
            <button onClick={() => navigate('/notifications')}
              className="relative w-9 h-9 rounded-xl flex items-center justify-center hover:bg-earth-100 transition-colors">
              <Bell size={18} className="text-earth-600" />
              {unreadNotifs > 0 && (
                <span className="absolute top-1 right-1 w-4 h-4 bg-red-500 text-white text-[10px] rounded-full flex items-center justify-center font-bold">
                  {unreadNotifs}
                </span>
              )}
            </button>
          )}

          {currentUser && (
            <button onClick={() => navigate('/favorites')}
              className="relative w-9 h-9 rounded-xl flex items-center justify-center hover:bg-earth-100 transition-colors">
              <Heart size={18} className="text-earth-600" />
              {favCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-red-400 text-white text-[10px] rounded-full flex items-center justify-center font-bold">
                  {favCount > 9 ? '9+' : favCount}
                </span>
              )}
            </button>
          )}

          <button onClick={() => navigate('/cart')}
            className="relative w-9 h-9 rounded-xl flex items-center justify-center hover:bg-earth-100 transition-colors">
            <ShoppingCart size={18} className="text-earth-600" />
            {cartCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-forest-600 text-white text-[10px] rounded-full flex items-center justify-center font-bold">
                {cartCount > 9 ? '9+' : cartCount}
              </span>
            )}
          </button>

          {currentUser ? (
            <div className="relative">
              <button onClick={() => setUserMenuOpen(v => !v)}
                className="flex items-center gap-2 px-3 py-1.5 rounded-xl hover:bg-earth-100 transition-colors">
                <div className="w-7 h-7 rounded-lg bg-forest-600 flex items-center justify-center text-white text-xs font-bold">
                  {currentUser.fullName[0]}
                </div>
                <span className="hidden sm:block text-sm text-bark font-medium max-w-[100px] truncate">
                  {currentUser.fullName.split(' ')[0]}
                </span>
                <ChevronDown size={14} className="text-earth-400" />
              </button>
              {userMenuOpen && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setUserMenuOpen(false)} />
                  <div className="absolute right-0 top-full mt-1 w-52 bg-white rounded-2xl shadow-lg border border-earth-100 z-20 py-1 animate-fade-in">
                    <div className="px-4 py-3 border-b border-earth-50">
                      <p className="text-sm font-medium text-bark">{currentUser.fullName}</p>
                      <p className="text-xs text-earth-400">{currentUser.email}</p>
                    </div>
                    <button onClick={() => { navigate('/profile'); setUserMenuOpen(false); }}
                      className="w-full text-left px-4 py-2.5 text-sm text-earth-700 hover:bg-earth-50 transition-colors flex items-center gap-2">
                      <User size={13} /> Profilim
                    </button>
                    <button onClick={() => { navigate('/favorites'); setUserMenuOpen(false); }}
                      className="w-full text-left px-4 py-2.5 text-sm text-earth-700 hover:bg-earth-50 transition-colors flex items-center gap-2">
                      <Heart size={13} /> Seçilmişlər
                    </button>
                    <button onClick={() => { navigate('/orders'); setUserMenuOpen(false); }}
                      className="w-full text-left px-4 py-2.5 text-sm text-earth-700 hover:bg-earth-50 transition-colors">
                      📦 Sifarişlərim
                    </button>
                    {currentUser.role === 1 && (
                      <button onClick={() => { navigate('/become-vendor'); setUserMenuOpen(false); }}
                        className="w-full text-left px-4 py-2.5 text-sm text-earth-700 hover:bg-earth-50 transition-colors">
                        Satıcı ol
                      </button>
                    )}
                    <button onClick={handleLogout}
                      className="w-full text-left px-4 py-2.5 text-sm text-red-500 hover:bg-red-50 flex items-center gap-2 transition-colors">
                      <LogOut size={14} /> Çıxış
                    </button>
                  </div>
                </>
              )}
            </div>
          ) : (
            <button onClick={() => navigate('/auth')} className="btn-primary">Giriş</button>
          )}
        </div>
      </div>
    </nav>
  );
}
