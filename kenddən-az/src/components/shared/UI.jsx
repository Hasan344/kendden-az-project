import { clsx } from 'clsx';
import { Star, X, ChevronLeft } from 'lucide-react';

export function Badge({ children, className }) {
  return <span className={clsx('badge', className)}>{children}</span>;
}

export function StatusBadge({ status }) {
  const map = {
    0: 'bg-blue-100 text-blue-800',
    1: 'bg-yellow-100 text-yellow-800',
    2: 'bg-orange-100 text-orange-800',
    3: 'bg-purple-100 text-purple-800',
    4: 'bg-green-100 text-green-800',
    5: 'bg-red-100 text-red-800',
  };
  const labels = ['Yeni','Qəbul edildi','Hazırlanır','Kuryerdə','Tamamlandı','Ləğv edildi'];
  return <span className={clsx('badge', map[status] || 'bg-gray-100 text-gray-700')}>{labels[status] || 'Naməlum'}</span>;
}

export function VendorStatusBadge({ status }) {
  const cfg = {
    0: ['bg-yellow-100 text-yellow-800', 'Gözləyir'],
    1: ['bg-green-100 text-green-800',   'Aktiv'],
    2: ['bg-red-100 text-red-800',       'Bloklanıb'],
  };
  const [cls, label] = cfg[status] || ['bg-gray-100 text-gray-700', 'Naməlum'];
  return <span className={clsx('badge', cls)}>{label}</span>;
}

export function Stars({ rating, size = 14 }) {
  return (
    <span className="flex items-center gap-0.5">
      {[1,2,3,4,5].map(i => (
        <Star key={i} size={size}
          className={i <= Math.round(rating) ? 'text-amber-400 fill-amber-400' : 'text-earth-200'} />
      ))}
    </span>
  );
}

export function Modal({ open, onClose, title, children, size = 'md' }) {
  if (!open) return null;
  const sizes = { sm: 'max-w-sm', md: 'max-w-lg', lg: 'max-w-2xl', xl: 'max-w-4xl' };
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div className="absolute inset-0 bg-bark/40 backdrop-blur-sm" />
      <div
        className={clsx('relative bg-cream rounded-2xl shadow-xl w-full animate-slide-up', sizes[size])}
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-earth-100">
          <h2 className="text-lg font-display font-semibold text-bark">{title}</h2>
          <button onClick={onClose} className="text-earth-400 hover:text-bark transition-colors">
            <X size={20} />
          </button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}

export function Empty({ icon, message, sub }) {
  return (
    <div className="text-center py-16 text-earth-400">
      <div className="text-5xl mb-3">{icon}</div>
      <p className="font-medium text-earth-600">{message}</p>
      {sub && <p className="text-sm mt-1">{sub}</p>}
    </div>
  );
}

export function Spinner() {
  return (
    <div className="flex items-center justify-center py-20">
      <div className="w-8 h-8 border-2 border-earth-200 border-t-forest-500 rounded-full animate-spin" />
    </div>
  );
}

export function BackButton({ onClick, label = 'Geri' }) {
  return (
    <button onClick={onClick} className="flex items-center gap-1 text-earth-500 hover:text-bark text-sm mb-4 transition-colors">
      <ChevronLeft size={16} /> {label}
    </button>
  );
}

export function FormField({ label, error, children }) {
  return (
    <div>
      {label && <label className="block text-xs font-medium text-earth-600 mb-1">{label}</label>}
      {children}
      {error && <p className="text-red-500 text-xs mt-1">{error}</p>}
    </div>
  );
}

export function StatCard({ label, value, sub, icon, color = 'forest' }) {
  const colors = {
    forest: 'bg-forest-50 text-forest-700',
    earth:  'bg-earth-50 text-earth-700',
    amber:  'bg-amber-50 text-amber-700',
    blue:   'bg-blue-50 text-blue-700',
  };
  return (
    <div className="card p-5">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs text-earth-500 mb-1">{label}</p>
          <p className="text-2xl font-display font-bold text-bark">{value}</p>
          {sub && <p className="text-xs text-earth-400 mt-0.5">{sub}</p>}
        </div>
        {icon && <span className={clsx('text-2xl w-10 h-10 rounded-xl flex items-center justify-center', colors[color])}>{icon}</span>}
      </div>
    </div>
  );
}
