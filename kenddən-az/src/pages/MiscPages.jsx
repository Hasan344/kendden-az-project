import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContextAPI';
import { useToast } from '../components/shared/Toast';
import { Bell, Check } from 'lucide-react';
import { clsx } from 'clsx';

const REGIONS = ['Bakı', 'Gəncə', 'Sumqayıt', 'Lənkəran', 'Şirvan', 'Mingəçevir', 'Naxçıvan', 'Şəki', 'Quba', 'Qəbələ', 'İsmayıllı', 'Şamaxı', 'Ağdaş', 'Digər'];

export function BecomeVendorPage() {
  const { currentUser, registerVendor } = useApp();
  const navigate = useNavigate();
  const toast = useToast();
  const [form, setForm] = useState({ storeName: '', description: '', voen: '', region: 'Bakı', bankIBAN: '' });
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  const set = k => e => setForm(f => ({...f, [k]: e.target.value}));

  if (!currentUser) { navigate('/auth'); return null; }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    const res = await registerVendor(form);
    setLoading(false);
    if (res.ok) {
      setDone(true);
    } else {
      toast.error(res.error || 'Xəta baş verdi');
    }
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
      <button onClick={() => navigate('/vendor-dashboard')} className="btn-primary">Satıcı panelinə keç</button>
    </div>
  );

  return (
    <div className="max-w-2xl mx-auto px-4 py-10">
      <div className="mb-8">
        <h1 className="font-display text-3xl font-bold text-bark mb-2">Satıcı olun</h1>
        <p className="text-earth-500">Kənddən.az platformasında mağazanızı açın, məhsullarınızı milyonlara çatdırın.</p>
      </div>

      <div className="grid grid-cols-3 gap-4 mb-8">
        {[['🛒', 'Mağaza açın', 'Pulsuz qeydiyyat'], ['📦', 'Məhsul əlavə edin', 'Şəkil, qiymət, stok'], ['💰', 'Qazanın', 'Birbaşa ödəniş']].map(([icon, t, s]) => (
          <div key={t} className="card p-4 text-center">
            <div className="text-2xl mb-2">{icon}</div>
            <p className="text-sm font-medium text-bark">{t}</p>
            <p className="text-xs text-earth-400">{s}</p>
          </div>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="card p-6 space-y-4">
        <h2 className="font-display font-bold text-bark text-lg">Mağaza məlumatları</h2>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs text-earth-500 mb-1 block">Mağaza adı *</label>
            <input value={form.storeName} onChange={set('storeName')} className="input-field" placeholder="Nigar Ferması" required />
          </div>
          <div>
            <label className="text-xs text-earth-500 mb-1 block">Bölgə *</label>
            <select value={form.region} onChange={set('region')} className="input-field">
              {REGIONS.map(r => <option key={r} value={r}>{r}</option>)}
            </select>
          </div>
        </div>
        <div>
          <label className="text-xs text-earth-500 mb-1 block">Mağaza haqqında</label>
          <textarea value={form.description} onChange={set('description')} className="input-field resize-none" rows={3}
            placeholder="Ferməniz, məhsullarınız haqqında..." />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs text-earth-500 mb-1 block">VÖEN</label>
            <input value={form.voen} onChange={set('voen')} className="input-field" placeholder="1234567890" />
          </div>
          <div>
            <label className="text-xs text-earth-500 mb-1 block">IBAN</label>
            <input value={form.bankIBAN} onChange={set('bankIBAN')} className="input-field" placeholder="AZ21AIIB..." />
          </div>
        </div>
        <div className="bg-forest-50 border border-forest-100 rounded-xl p-3 text-xs text-forest-700">
          Platforma komissiyası: <strong>10%</strong> hər satışdan tutulur. Qalan hissə sizin hesabınıza köçürülür.
        </div>
        <button type="submit" disabled={loading} className="btn-primary w-full flex items-center justify-center gap-2 py-3">
          {loading && <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />}
          {loading ? 'Göndərilir...' : 'Müraciəti göndər'}
        </button>
      </form>
    </div>
  );
}

export function NotificationsPage() {
  const { getMyNotifications, markNotifRead, fetchNotifications, currentUser } = useApp();
  const navigate = useNavigate();

  if (!currentUser) { navigate('/auth'); return null; }

  const notifs = getMyNotifications();

  return (
    <div className="max-w-2xl mx-auto px-4 py-6">
      <h1 className="font-display text-2xl font-bold text-bark mb-6">Bildirişlər</h1>
      {notifs.length === 0
        ? <div className="text-center py-20 text-earth-400">
            <Bell size={40} className="mx-auto mb-3 opacity-30" />
            <p className="font-medium">Bildiriş yoxdur</p>
          </div>
        : <div className="space-y-2">
            {notifs.map(n => {
              const nId = n.NotificationId ?? n.notificationId;
              const isRead = n.IsRead ?? n.isRead;
              const title = n.Title ?? n.title ?? '';
              const body = n.Body ?? n.body ?? '';
              const createdAt = n.CreatedAt ?? n.createdAt;
              return (
                <div key={nId}
                  onClick={() => markNotifRead(nId)}
                  className={clsx('card p-4 cursor-pointer hover:shadow-md transition-all', !isRead && 'border-forest-200 bg-forest-50/30')}>
                  <div className="flex items-start gap-3">
                    <div className={clsx('w-2 h-2 rounded-full mt-2 flex-shrink-0', isRead ? 'bg-earth-200' : 'bg-forest-500')} />
                    <div className="flex-1">
                      <p className="text-sm font-medium text-bark">{title}</p>
                      <p className="text-xs text-earth-500 mt-0.5">{body}</p>
                      <p className="text-[10px] text-earth-300 mt-1">
                        {createdAt ? new Date(createdAt).toLocaleString('az-AZ') : ''}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
      }
    </div>
  );
}