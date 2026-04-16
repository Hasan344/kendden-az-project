import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContextAPI';
import { useToast } from '../components/shared/Toast';
import { Bell, Check, ShoppingBag, Package, XCircle, CheckCircle2, Truck, ChefHat } from 'lucide-react';
import { clsx } from 'clsx';

const REGIONS = ['Bakı', 'Gəncə', 'Sumqayıt', 'Lənkəran', 'Şirvan', 'Mingəçevir', 'Naxçıvan', 'Şəki', 'Quba', 'Qəbələ', 'İsmayıllı', 'Şamaxı', 'Ağdaş', 'Digər'];

// ═══════════════════════════════════════════════════════════════
//  BecomeVendorPage (dəyişməyib)
// ═══════════════════════════════════════════════════════════════
export function BecomeVendorPage() {
  const { currentUser, registerVendor } = useApp();
  const navigate = useNavigate();
  const toast = useToast();
  const [form, setForm] = useState({ storeName: '', description: '', voen: '', region: 'Bakı', bankIBAN: '' });
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }));

  if (!currentUser) { navigate('/auth'); return null; }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    const res = await registerVendor(form);
    setLoading(false);
    if (res.ok) setDone(true);
    else toast.error(res.error || 'Xəta baş verdi');
  };

  if (done) return (
    <div className="max-w-md mx-auto px-4 py-20 text-center animate-slide-up">
      <div className="w-16 h-16 bg-forest-100 rounded-full flex items-center justify-center mx-auto mb-4">
        <Check size={28} className="text-forest-600" />
      </div>
      <h2 className="font-display text-2xl font-bold text-bark mb-2">Müraciətiniz qəbul edildi!</h2>
      <p className="text-earth-500 text-sm mb-6 leading-relaxed">
        Sənədləriniz yoxlanılır. Admin tərəfindən təsdiq edildikdən sonra mağazanız aktiv olacaq.
      </p>
      <div className="flex gap-3 justify-center">
        <button onClick={() => navigate('/vendor-dashboard')} className="btn-primary">Mağazama get</button>
        <button onClick={() => navigate('/')} className="btn-secondary">Ana səhifə</button>
      </div>
    </div>
  );

  return (
    <div className="max-w-xl mx-auto px-4 py-6">
      <h1 className="font-display text-2xl font-bold text-bark mb-2">Satıcı ol</h1>
      <p className="text-earth-500 text-sm mb-6">Kənddən.az-da mağaza açın və məhsullarınızı birbaşa alıcılara çatdırın.</p>

      <form onSubmit={handleSubmit} className="card p-5 space-y-3">
        <div>
          <label className="text-xs text-earth-500 mb-1 block">Mağaza adı *</label>
          <input value={form.storeName} onChange={set('storeName')} className="input-field" required />
        </div>
        <div>
          <label className="text-xs text-earth-500 mb-1 block">Açıqlama</label>
          <textarea value={form.description} onChange={set('description')} rows={3}
            className="input-field resize-none" placeholder="Təbii, kənd məhsulları..." />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs text-earth-500 mb-1 block">VOEN</label>
            <input value={form.voen} onChange={set('voen')} className="input-field" placeholder="1234567890" />
          </div>
          <div>
            <label className="text-xs text-earth-500 mb-1 block">Bölgə *</label>
            <select value={form.region} onChange={set('region')} className="input-field" required>
              {REGIONS.map(r => <option key={r} value={r}>{r}</option>)}
            </select>
          </div>
        </div>
        <div>
          <label className="text-xs text-earth-500 mb-1 block">Bank IBAN</label>
          <input value={form.bankIBAN} onChange={set('bankIBAN')} className="input-field" placeholder="AZ12 ABCD ..." />
        </div>
        <div className="bg-amber-50 border border-amber-200 text-amber-800 rounded-xl p-3 text-xs">
          Satış məbləğinin 10%-i komissiya olaraq platforma tərəfindən tutulur.
          Qalan hissə sizin hesabınıza köçürülür.
        </div>
        <button type="submit" disabled={loading} className="btn-primary w-full flex items-center justify-center gap-2 py-3">
          {loading && <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />}
          {loading ? 'Göndərilir...' : 'Müraciəti göndər'}
        </button>
      </form>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
//  NotificationsPage — ƏSASLI ŞƏKİLDƏ YENİLƏNDİ
//  • Kliklədikdə markRead + EntityType-a görə navigate
//    - VendorOrder → /vendor-dashboard?voId=... (orada modal açılır)
//    - Order       → /orders/<OrderId>
//  • Bildiriş tipinə görə ikona
//  • "Hamısını oxu" düyməsi
// ═══════════════════════════════════════════════════════════════
const TYPE_ICONS = {
  new_order:         { icon: ShoppingBag,  color: 'text-forest-600 bg-forest-50' },
  order_cancelled:   { icon: XCircle,      color: 'text-red-500 bg-red-50' },
  order_status_1:    { icon: CheckCircle2, color: 'text-blue-500 bg-blue-50' },
  order_status_2:    { icon: ChefHat,      color: 'text-amber-500 bg-amber-50' },
  order_status_3:    { icon: Truck,        color: 'text-indigo-500 bg-indigo-50' },
  order_status_4:    { icon: CheckCircle2, color: 'text-forest-600 bg-forest-50' },
  order_status_5:    { icon: XCircle,      color: 'text-red-500 bg-red-50' },
  default:           { icon: Bell,         color: 'text-earth-500 bg-earth-50' },
};

export function NotificationsPage() {
  const {
    getMyNotifications, markNotifRead, markAllNotifsRead,
    fetchNotifications, currentUser,
  } = useApp();
  const navigate = useNavigate();

  useEffect(() => {
    if (currentUser) fetchNotifications();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser]);

  if (!currentUser) { navigate('/auth'); return null; }

  const notifs = getMyNotifications();
  const unreadCount = notifs.filter(n => !n.IsRead).length;

  const handleClick = async (n) => {
    const nId = n.NotificationId;
    const entityType = n.EntityType;
    const entityId   = n.EntityId;

    // Əvvəl read işarələ (fire-and-forget)
    if (!n.IsRead) markNotifRead(nId);

    // Sonra uyğun səhifəyə keç
    if (entityType === 'VendorOrder' && entityId) {
      // Satıcı → dashboard-da həmin sifariş modal olaraq açılacaq
      navigate(`/vendor-dashboard?voId=${entityId}`);
    } else if (entityType === 'Order' && entityId) {
      // Alıcı → sifariş detal səhifəsi
      navigate(`/orders/${entityId}`);
    }
    // Digər hallarda heç yerə keçmirik
  };

  return (
    <div className="max-w-2xl mx-auto px-4 py-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="font-display text-2xl font-bold text-bark">Bildirişlər</h1>
          {unreadCount > 0 && (
            <p className="text-sm text-earth-500">{unreadCount} oxunmamış bildiriş</p>
          )}
        </div>
        {unreadCount > 0 && (
          <button
            onClick={markAllNotifsRead}
            className="text-sm text-forest-600 hover:text-forest-700 font-medium flex items-center gap-1"
          >
            <Check size={14} /> Hamısını oxu
          </button>
        )}
      </div>

      {notifs.length === 0 ? (
        <div className="text-center py-20 text-earth-400">
          <Bell size={40} className="mx-auto mb-3 opacity-30" />
          <p className="font-medium">Bildiriş yoxdur</p>
          <p className="text-xs mt-1">Sifariş və yeniliklər burada görünəcək</p>
        </div>
      ) : (
        <div className="space-y-2">
          {notifs.map(n => {
            const nId       = n.NotificationId;
            const isRead    = n.IsRead;
            const title     = n.Title ?? '';
            const body      = n.Body ?? '';
            const createdAt = n.CreatedAt;
            const type      = n.Type ?? 'default';
            const { icon: Icon, color } = TYPE_ICONS[type] || TYPE_ICONS.default;
            const clickable = (n.EntityType === 'VendorOrder' || n.EntityType === 'Order') && n.EntityId;

            return (
              <div
                key={nId}
                onClick={() => handleClick(n)}
                className={clsx(
                  'card p-4 transition-all',
                  clickable && 'cursor-pointer hover:shadow-md',
                  !isRead && 'border-forest-200 bg-forest-50/30',
                )}
              >
                <div className="flex items-start gap-3">
                  <div className={clsx('w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0', color)}>
                    <Icon size={16} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start gap-2">
                      <p className={clsx('text-sm font-medium flex-1', isRead ? 'text-earth-700' : 'text-bark')}>
                        {title}
                      </p>
                      {!isRead && (
                        <span className="w-2 h-2 rounded-full bg-forest-500 mt-1.5 flex-shrink-0" />
                      )}
                    </div>
                    <p className="text-xs text-earth-500 mt-0.5 leading-relaxed">{body}</p>
                    <p className="text-[10px] text-earth-300 mt-1">
                      {createdAt ? new Date(createdAt).toLocaleString('az-AZ') : ''}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}