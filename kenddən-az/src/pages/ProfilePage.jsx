import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { User, MapPin, Lock, Trash2, Plus, Check, Edit2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useToast } from '../components/shared/Toast';
import { Modal } from '../components/shared/UI';
import { REGIONS } from '../data/mockData';
import { clsx } from 'clsx';

const TABS = ['Profil', 'Ünvanlar', 'Şifrə'];

export default function ProfilePage() {
  const { currentUser, users, setUsers, getMyAddresses, addAddress, userAddresses, setUserAddresses } = useApp();
  const navigate = useNavigate();
  const toast = useToast();

  const [tab, setTab]           = useState('Profil');
  const [saving, setSaving]     = useState(false);
  const [addrModal, setAddrModal] = useState(false);
  const [editAddr, setEditAddr] = useState(null);

  // Profile form
  const [pForm, setPForm] = useState({
    fullName:    currentUser?.fullName    || '',
    email:       currentUser?.email       || '',
    phoneNumber: currentUser?.phoneNumber || '',
  });

  // Password form
  const [pwForm, setPwForm] = useState({ current: '', next: '', confirm: '' });

  // Address form
  const emptyAddr = { title: 'Ev', region: 'Bakı', city: '', addressLine: '', postalCode: '' };
  const [aForm, setAForm] = useState(emptyAddr);

  if (!currentUser) { navigate('/auth'); return null; }

  const addresses = getMyAddresses();

  const handleProfileSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    await new Promise(r => setTimeout(r, 400));
    setUsers(prev => prev.map(u =>
      u.userId === currentUser.userId ? { ...u, ...pForm } : u
    ));
    setSaving(false);
    toast.success('Profil yeniləndi');
  };

  const handlePasswordSave = async (e) => {
    e.preventDefault();
    if (pwForm.next !== pwForm.confirm) { toast.error('Şifrələr uyğun gəlmir'); return; }
    if (pwForm.next.length < 6) { toast.error('Şifrə ən az 6 simvol olmalıdır'); return; }
    setSaving(true);
    await new Promise(r => setTimeout(r, 400));
    setSaving(false);
    setPwForm({ current: '', next: '', confirm: '' });
    toast.success('Şifrə dəyişdirildi');
  };

  const openAddAddr = () => { setAForm(emptyAddr); setEditAddr(null); setAddrModal(true); };
  const openEditAddr = (addr) => {
    setAForm({ title: addr.title, region: addr.region, city: addr.city, addressLine: addr.addressLine, postalCode: addr.postalCode || '' });
    setEditAddr(addr);
    setAddrModal(true);
  };

  const handleAddrSave = (e) => {
    e.preventDefault();
    if (editAddr) {
      setUserAddresses(prev => prev.map(a => a.addressId === editAddr.addressId ? { ...a, ...aForm } : a));
      toast.success('Ünvan yeniləndi');
    } else {
      addAddress(aForm);
      toast.success('Ünvan əlavə edildi');
    }
    setAddrModal(false);
  };

  const deleteAddr = (addressId) => {
    setUserAddresses(prev => prev.filter(a => a.addressId !== addressId));
    toast.info('Ünvan silindi');
  };

  const setDefault = (addressId) => {
    setUserAddresses(prev => prev.map(a => ({
      ...a,
      isDefault: a.addressId === addressId && a.userId === currentUser.userId,
    })));
    toast.success('Əsas ünvan seçildi');
  };

  const initials = currentUser.fullName.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();

  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      {/* Header */}
      <div className="card p-6 mb-6 flex items-center gap-5">
        <div className="w-16 h-16 rounded-2xl bg-forest-600 flex items-center justify-center text-white font-display font-bold text-xl flex-shrink-0">
          {initials}
        </div>
        <div className="flex-1">
          <h1 className="font-display text-xl font-bold text-bark">{currentUser.fullName}</h1>
          <p className="text-earth-500 text-sm">{currentUser.email}</p>
          <span className={clsx('badge mt-1 text-xs',
            currentUser.role === 3 ? 'bg-purple-100 text-purple-800' :
            currentUser.role === 2 ? 'bg-amber-100 text-amber-800' :
            'bg-forest-100 text-forest-800')}>
            {currentUser.role === 3 ? '👑 Admin' : currentUser.role === 2 ? '🏪 Satıcı' : '🛒 Alıcı'}
          </span>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 mb-6 bg-earth-100/60 p-1 rounded-2xl w-fit">
        {TABS.map(t => (
          <button key={t} onClick={() => setTab(t)}
            className={clsx('flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-medium transition-all',
              tab === t ? 'bg-white text-bark shadow-sm' : 'text-earth-500 hover:text-earth-700')}>
            {t === 'Profil'   && <User size={14} />}
            {t === 'Ünvanlar' && <MapPin size={14} />}
            {t === 'Şifrə'    && <Lock size={14} />}
            {t}
          </button>
        ))}
      </div>

      {/* ── PROFİL ── */}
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
            <input type="email" value={pForm.email} onChange={e => setPForm(f => ({...f, email: e.target.value}))}
              className="input-field" required />
          </div>
          <div>
            <label className="text-xs font-medium text-earth-600 mb-1 block">Telefon nömrəsi</label>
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

      {/* ── ÜNVANLAR ── */}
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
            addresses.map(addr => (
              <div key={addr.addressId}
                className={clsx('card p-4 flex items-start gap-4',
                  addr.isDefault && 'border-forest-200 bg-forest-50/30')}>
                <div className="w-9 h-9 rounded-xl bg-earth-100 flex items-center justify-center flex-shrink-0">
                  <MapPin size={16} className="text-earth-500" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-0.5">
                    <p className="font-medium text-bark text-sm">{addr.title}</p>
                    {addr.isDefault && (
                      <span className="badge bg-forest-100 text-forest-700 text-[10px]">Əsas</span>
                    )}
                  </div>
                  <p className="text-sm text-earth-600">{addr.region}, {addr.city}</p>
                  <p className="text-xs text-earth-400">{addr.addressLine}</p>
                </div>
                <div className="flex items-center gap-1 flex-shrink-0">
                  {!addr.isDefault && (
                    <button onClick={() => setDefault(addr.addressId)}
                      className="text-xs text-forest-600 hover:text-forest-800 px-2 py-1 rounded-lg hover:bg-forest-50 transition-colors">
                      Əsas et
                    </button>
                  )}
                  <button onClick={() => openEditAddr(addr)}
                    className="w-7 h-7 rounded-lg bg-earth-100 flex items-center justify-center hover:bg-earth-200 transition-colors">
                    <Edit2 size={12} />
                  </button>
                  <button onClick={() => deleteAddr(addr.addressId)}
                    className="w-7 h-7 rounded-lg bg-red-50 flex items-center justify-center hover:bg-red-100 text-red-500 transition-colors">
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* ── ŞİFRƏ ── */}
      {tab === 'Şifrə' && (
        <form onSubmit={handlePasswordSave} className="card p-6 space-y-4 animate-fade-in">
          <h2 className="font-display font-bold text-bark">Şifrəni dəyiş</h2>
          {[
            ['current', 'Cari şifrə'],
            ['next',    'Yeni şifrə'],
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

      {/* Address Modal */}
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
            <label className="text-xs text-earth-500 mb-1 block">Qəsəbə / Küçə</label>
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
