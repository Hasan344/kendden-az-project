import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { User, MapPin, Lock, Trash2, Plus, Check, Edit2 } from 'lucide-react';
import { useApp } from '../context/AppContextAPI';
import { useToast } from '../components/shared/Toast';
import { Modal } from '../components/shared/UI';
import { authApi, addressesApi } from '../services/api';
import { clsx } from 'clsx';

const TABS = ['Profil', 'Ünvanlar', 'Şifrə'];
const REGIONS = ['Bakı', 'Gəncə', 'Sumqayıt', 'Lənkəran', 'Şirvan', 'Mingəçevir', 'Naxçıvan', 'Şəki', 'Quba', 'Qəbələ', 'İsmayıllı', 'Şamaxı', 'Ağdaş', 'Digər'];

export default function ProfilePage() {
  const { currentUser, getMyAddresses, fetchMyAddresses, addAddress, setUserAddresses, logout } = useApp();
  const navigate = useNavigate();
  const toast = useToast();

  const [tab, setTab] = useState('Profil');
  const [saving, setSaving] = useState(false);
  const [addrModal, setAddrModal] = useState(false);
  const [editAddr, setEditAddr] = useState(null);

  const [pForm, setPForm] = useState({
    fullName: currentUser?.fullName ?? currentUser?.FullName ?? '',
    email: currentUser?.email ?? currentUser?.Email ?? '',
    phoneNumber: currentUser?.phoneNumber ?? currentUser?.PhoneNumber ?? '',
  });

  const [pwForm, setPwForm] = useState({ current: '', next: '', confirm: '' });

  const emptyAddr = { title: 'Ev', region: 'Bakı', city: '', addressLine: '', postalCode: '' };
  const [aForm, setAForm] = useState(emptyAddr);

  useEffect(() => {
    if (currentUser) fetchMyAddresses();
  }, [currentUser]);

  if (!currentUser) { navigate('/auth'); return null; }

  const addresses = getMyAddresses();

  const handleProfileSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await authApi.updateProfile({ fullName: pForm.fullName, phoneNumber: pForm.phoneNumber });
      toast.success('Profil yeniləndi');
    } catch (err) {
      toast.error(err.message || 'Xəta baş verdi');
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordSave = async (e) => {
    e.preventDefault();
    if (pwForm.next !== pwForm.confirm) { toast.error('Şifrələr uyğun gəlmir'); return; }
    if (pwForm.next.length < 6) { toast.error('Şifrə ən az 6 simvol olmalıdır'); return; }
    setSaving(true);
    try {
      await authApi.changePassword({ currentPassword: pwForm.current, newPassword: pwForm.next });
      toast.success('Şifrə dəyişdirildi');
      setPwForm({ current: '', next: '', confirm: '' });
    } catch (err) {
      toast.error(err.message || 'Cari şifrə yanlışdır');
    } finally {
      setSaving(false);
    }
  };

  const openAddAddr = () => { setAForm(emptyAddr); setEditAddr(null); setAddrModal(true); };
  const openEditAddr = (addr) => {
    setAForm({
      title: addr.Title ?? addr.title ?? '',
      region: addr.Region ?? addr.region ?? 'Bakı',
      city: addr.City ?? addr.city ?? '',
      addressLine: addr.AddressLine ?? addr.addressLine ?? '',
      postalCode: addr.PostalCode ?? addr.postalCode ?? '',
    });
    setEditAddr(addr);
    setAddrModal(true);
  };

  const handleAddrSave = async (e) => {
    e.preventDefault();
    try {
      if (editAddr) {
        const id = editAddr.AddressId ?? editAddr.addressId;
        await addressesApi.update(id, aForm);
        toast.success('Ünvan yeniləndi');
      } else {
        await addAddress(aForm);
        toast.success('Ünvan əlavə edildi');
      }
      await fetchMyAddresses();
      setAddrModal(false);
    } catch (err) {
      toast.error(err.message || 'Xəta baş verdi');
    }
  };

  const deleteAddr = async (addressId) => {
    try {
      await addressesApi.remove(addressId);
      await fetchMyAddresses();
      toast.info('Ünvan silindi');
    } catch (err) {
      toast.error(err.message || 'Xəta baş verdi');
    }
  };

  const fullName = currentUser.fullName ?? currentUser.FullName ?? '';
  const email = currentUser.email ?? currentUser.Email ?? '';
  const role = currentUser.role ?? currentUser.Role ?? 1;
  const initials = fullName.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();

  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      <div className="card p-6 mb-6 flex items-center gap-5">
        <div className="w-16 h-16 rounded-2xl bg-forest-600 flex items-center justify-center text-white font-display font-bold text-xl flex-shrink-0">
          {initials}
        </div>
        <div className="flex-1">
          <h1 className="font-display text-xl font-bold text-bark">{fullName}</h1>
          <p className="text-earth-500 text-sm">{email}</p>
          <span className={clsx('badge mt-1 text-xs',
            role === 3 ? 'bg-purple-100 text-purple-800' :
            role === 2 ? 'bg-amber-100 text-amber-800' :
            'bg-forest-100 text-forest-800')}>
            {role === 3 ? '👑 Admin' : role === 2 ? '🏪 Satıcı' : '🛒 Alıcı'}
          </span>
        </div>
      </div>

      <div className="flex gap-1 mb-6 bg-earth-100/60 p-1 rounded-2xl w-fit">
        {TABS.map(t => (
          <button key={t} onClick={() => setTab(t)}
            className={clsx('flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-medium transition-all',
              tab === t ? 'bg-white text-bark shadow-sm' : 'text-earth-500 hover:text-earth-700')}>
            {t === 'Profil' && <User size={14} />}
            {t === 'Ünvanlar' && <MapPin size={14} />}
            {t === 'Şifrə' && <Lock size={14} />}
            {t}
          </button>
        ))}
      </div>

      {tab === 'Profil' && (
        <form onSubmit={handleProfileSave} className="card p-6 space-y-4 animate-fade-in">
          <h2 className="font-display font-bold text-bark">Şəxsi məlumatlar</h2>
          <div>
            <label className="text-xs font-medium text-earth-600 mb-1 block">Ad Soyad</label>
            <input value={pForm.fullName} onChange={e => setPForm(f => ({...f, fullName: e.target.value}))}
              className="input-field" required />
          </div>
          <div>
            <label className="text-xs font-medium text-earth-600 mb-1 block">E-mail</label>
            <input type="email" value={pForm.email} disabled
              className="input-field opacity-60 cursor-not-allowed" />
            <p className="text-[11px] text-earth-400 mt-1">E-mail dəyişdirilə bilməz</p>
          </div>
          <div>
            <label className="text-xs font-medium text-earth-600 mb-1 block">Telefon</label>
            <input value={pForm.phoneNumber} onChange={e => setPForm(f => ({...f, phoneNumber: e.target.value}))}
              className="input-field" placeholder="+994 50 000 00 00" />
          </div>
          <button type="submit" disabled={saving}
            className="btn-primary flex items-center gap-2">
            {saving
              ? <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
              : <Check size={15} />}
            {saving ? 'Saxlanılır...' : 'Yadda saxla'}
          </button>
        </form>
      )}

      {tab === 'Ünvanlar' && (
        <div className="animate-fade-in space-y-3">
          <div className="flex justify-end">
            <button onClick={openAddAddr} className="btn-primary flex items-center gap-2">
              <Plus size={15} /> Yeni ünvan
            </button>
          </div>

          {addresses.length === 0 ? (
            <div className="card p-10 text-center text-earth-400">
              <MapPin size={32} className="mx-auto mb-2 opacity-40" />
              <p className="font-medium">Hələ ünvan əlavə etməmisiniz</p>
            </div>
          ) : (
            addresses.map(addr => {
              const aId = addr.AddressId ?? addr.addressId;
              const isDefault = addr.IsDefault ?? addr.isDefault;
              return (
                <div key={aId}
                  className={clsx('card p-4 flex items-start gap-4',
                    isDefault && 'border-forest-200 bg-forest-50/30')}>
                  <div className="w-9 h-9 rounded-xl bg-earth-100 flex items-center justify-center flex-shrink-0">
                    <MapPin size={16} className="text-earth-500" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-0.5">
                      <p className="font-medium text-bark text-sm">{addr.Title ?? addr.title}</p>
                      {isDefault && (
                        <span className="badge bg-forest-100 text-forest-700 text-[10px]">Əsas</span>
                      )}
                    </div>
                    <p className="text-sm text-earth-600">{addr.Region ?? addr.region}, {addr.City ?? addr.city}</p>
                    <p className="text-xs text-earth-400">{addr.AddressLine ?? addr.addressLine}</p>
                  </div>
                  <div className="flex items-center gap-1 flex-shrink-0">
                    <button onClick={() => openEditAddr(addr)}
                      className="w-7 h-7 rounded-lg bg-earth-100 flex items-center justify-center hover:bg-earth-200 transition-colors">
                      <Edit2 size={12} />
                    </button>
                    <button onClick={() => deleteAddr(aId)}
                      className="w-7 h-7 rounded-lg bg-red-50 flex items-center justify-center hover:bg-red-100 text-red-500 transition-colors">
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {tab === 'Şifrə' && (
        <form onSubmit={handlePasswordSave} className="card p-6 space-y-4 animate-fade-in">
          <h2 className="font-display font-bold text-bark">Şifrəni dəyiş</h2>
          {[
            ['current', 'Cari şifrə'],
            ['next', 'Yeni şifrə'],
            ['confirm', 'Yeni şifrəni təkrar'],
          ].map(([k, label]) => (
            <div key={k}>
              <label className="text-xs font-medium text-earth-600 mb-1 block">{label}</label>
              <input type="password" value={pwForm[k]}
                onChange={e => setPwForm(f => ({...f, [k]: e.target.value}))}
                className="input-field" required minLength={k === 'current' ? 1 : 6} />
            </div>
          ))}
          <button type="submit" disabled={saving} className="btn-primary flex items-center gap-2">
            {saving
              ? <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
              : <Lock size={15} />}
            {saving ? 'Dəyişdirilir...' : 'Şifrəni dəyiş'}
          </button>
        </form>
      )}

      <Modal open={addrModal} onClose={() => setAddrModal(false)}
        title={editAddr ? 'Ünvanı redaktə et' : 'Yeni ünvan'} size="sm">
        <form onSubmit={handleAddrSave} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-earth-500 mb-1 block">Ad</label>
              <input value={aForm.title} onChange={e => setAForm(f => ({...f, title: e.target.value}))}
                className="input-field" placeholder="Ev / İş" required />
            </div>
            <div>
              <label className="text-xs text-earth-500 mb-1 block">Bölgə</label>
              <select value={aForm.region} onChange={e => setAForm(f => ({...f, region: e.target.value}))}
                className="input-field">
                {REGIONS.map(r => <option key={r} value={r}>{r}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className="text-xs text-earth-500 mb-1 block">Qəsəbə/Küçə</label>
            <input value={aForm.city} onChange={e => setAForm(f => ({...f, city: e.target.value}))}
              className="input-field" placeholder="Binəqədi, Zabrat..." required />
          </div>
          <div>
            <label className="text-xs text-earth-500 mb-1 block">Ünvan</label>
            <input value={aForm.addressLine} onChange={e => setAForm(f => ({...f, addressLine: e.target.value}))}
              className="input-field" placeholder="Küçə 5, mənzil 12" required />
          </div>
          <div>
            <label className="text-xs text-earth-500 mb-1 block">Poçt indeksi</label>
            <input value={aForm.postalCode} onChange={e => setAForm(f => ({...f, postalCode: e.target.value}))}
              className="input-field" placeholder="AZ1000" />
          </div>
          <button type="submit" className="btn-primary w-full">
            {editAddr ? 'Yenilə' : 'Əlavə et'}
          </button>
        </form>
      </Modal>
    </div>
  );
}