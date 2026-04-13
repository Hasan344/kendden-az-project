import { createContext, useContext, useState, useCallback } from 'react';
import { CheckCircle, XCircle, AlertCircle, Info, X } from 'lucide-react';
import { clsx } from 'clsx';

const ToastContext = createContext(null);

let toastId = 0;

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const addToast = useCallback((message, type = 'info', duration = 3500) => {
    const id = ++toastId;
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), duration);
    return id;
  }, []);

  const removeToast = useCallback((id) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  const toast = {
    success: (msg, dur) => addToast(msg, 'success', dur),
    error:   (msg, dur) => addToast(msg, 'error', dur),
    warning: (msg, dur) => addToast(msg, 'warning', dur),
    info:    (msg, dur) => addToast(msg, 'info', dur),
  };

  const icons = {
    success: <CheckCircle size={16} className="text-green-600 flex-shrink-0" />,
    error:   <XCircle    size={16} className="text-red-500 flex-shrink-0" />,
    warning: <AlertCircle size={16} className="text-amber-500 flex-shrink-0" />,
    info:    <Info       size={16} className="text-blue-500 flex-shrink-0" />,
  };

  const styles = {
    success: 'border-green-200 bg-green-50',
    error:   'border-red-200 bg-red-50',
    warning: 'border-amber-200 bg-amber-50',
    info:    'border-blue-200 bg-blue-50',
  };

  const textStyles = {
    success: 'text-green-800',
    error:   'text-red-800',
    warning: 'text-amber-800',
    info:    'text-blue-800',
  };

  return (
    <ToastContext.Provider value={toast}>
      {children}
      {/* Toast container - bottom right */}
      <div className="fixed bottom-5 right-5 z-[9999] flex flex-col gap-2 pointer-events-none">
        {toasts.map(t => (
          <div key={t.id}
            className={clsx(
              'pointer-events-auto flex items-center gap-3 px-4 py-3 rounded-2xl border shadow-lg',
              'animate-slide-up max-w-sm min-w-[240px]',
              styles[t.type]
            )}>
            {icons[t.type]}
            <span className={clsx('text-sm font-medium flex-1', textStyles[t.type])}>{t.message}</span>
            <button onClick={() => removeToast(t.id)}
              className="text-current opacity-50 hover:opacity-100 transition-opacity">
              <X size={14} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx;
};
