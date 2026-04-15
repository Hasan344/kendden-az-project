import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContextAPI';
import { useToast } from '../components/shared/Toast';
import { StatCard, VendorStatusBadge, Empty } from '../components/shared/UI';
import { CheckCircle, XCircle } from 'lucide-react';
import { adminApi } from '../services/api';
import { clsx } from 'clsx';

// ── AdminCategories komponenti — top-level ────────────────────
function AdminCategories() {
  const [cats, setCats] = useState([]);
  const [form, setForm] = useState({ name: '', icon: '', sortOrder: 0 });

  useEffect(() => {
    adminApi.categories().then(data => setCats(Array.isArray(data) ? data : []));
  }, []);

  const handleAdd = async () => {
    if (!form.name) return;
    await adminApi.createCategory(form);
    const updated = await adminApi.categories();
    setCats(Array.isArray(updated) ? updated : []);
    setForm({ name: '', icon: '', sortOrder: 0 });
  };

  const handleToggle = async (cat) => {
    await adminApi.updateCategory(cat.CategoryId, { isActive: !cat.IsActive });
    setCats(prev => prev.map(c =>
      c.CategoryId === cat.CategoryId ? { ...c, IsActive: !c.IsActive } : c
    ));
  };

  return (
    <div className="animate-fade-in">
      <div className="card p-5 mb-4">
        <h2 className="font-display font-bold text-bark mb-4">Yeni kateqoriya əlavə et</h2>
        <div className="flex gap-2">
          <input
            placeholder="Ad (məs: Meyvələr)"
            value={form.name}
            onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
            className="input-field flex-1"
          />
          <input
            placeholder="İkon 🍎"
            value={form.icon}
            onChange={e => setForm(f => ({ ...f, icon: e.target.value }))}
            className="input-field w-24"
          />
          <input
            type="number"
            placeholder="Sıra"
            value={form.sortOrder}
            onChange={e => setForm(f => ({ ...f, sortOrder: parseInt(e.target.value) || 0 }))}
            className="input-field w-20"
          />
          <button onClick={handleAdd} className="btn-primary whitespace-nowrap">Əlavə et</button>
        </div>
      </div>

      <div className="card overflow-hidden">
        {cats.length === 0
          ? <Empty icon="🗂️" message="Hələ kateqoriya yoxdur" />
          : cats.map(c => (
            <div key={c.CategoryId} className="flex items-center gap-3 px-5 py-3 border-b border-earth-100 last:border-0">
              <span className="text-xl">{c.Icon}</span>
              <span className="font-medium text-bark flex-1">{c.Name}</span>
              <span className={clsx('badge text-xs', c.IsActive ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-700')}>
                {c.IsActive ? 'Aktiv' : 'Deaktiv'}
              </span>
              <button
                onClick={() => handleToggle(c)}
                className="btn-outline text-xs"
              >
                {c.IsActive ? 'Deaktiv et' : 'Aktiv et'}
              </button>
            </div>
          ))
        }
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
const TABS = ['Genel Baxış', 'Satıcılar', 'Məhsullar', 'Ödənişlər', 'İstifadəçilər', 'Kateqoriyalar'];

export default function AdminDashboard() {
  const { currentUser } = useApp();
  const navigate = useNavigate();
  const toast = useToast();
  const [tab, setTab] = useState('Genel Baxış');

  const [stats, setStats] = useState(null);
  const [vendors, setVendors] = useState([]);
  const [products, setProducts] = useState([]);
  const [payouts, setPayouts] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    try {
      const [statsData, vendorsData, payoutsData] = await Promise.all([
        adminApi.stats(),
        adminApi.vendors(),
        adminApi.payouts(),
      ]);
      setStats(statsData);
      setVendors(Array.isArray(vendorsData) ? vendorsData : []);
      setPayouts(Array.isArray(payoutsData) ? payoutsData : []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const loadUsers = async () => {
    try {
      const data = await adminApi.users();
      setUsers(Array.isArray(data) ? data : []);
    } catch {}
  };

  const loadProducts = async () => {
    try {
      const { productsApi } = await import('../services/api');
      const data = await productsApi.list({ limit: 50 });
      setProducts(data.products || []);
    } catch {}
  };

  useEffect(() => {
    if (!currentUser) return;
    const role = currentUser.role ?? currentUser.Role;
    if (role !== 3) { navigate('/'); return; }
    loadData();
  }, [currentUser]);

  useEffect(() => {
    if (tab === 'İstifadəçilər' && !users.length) loadUsers();
    if (tab === 'Məhsullar' && !products.length) loadProducts();
  }, [tab]);

  if (!currentUser || (currentUser.role ?? currentUser.Role) !== 3) {
    navigate('/'); return null;
  }

  const handleApproveVendor = async (vendorId) => {
    try {
      await adminApi.approveVendor(vendorId);
      setVendors(prev => prev.map(v =>
        (v.VendorId ?? v.vendorId) === vendorId ? { ...v, Status: 1, status: 1 } : v
      ));
      toast.success('Satıcı təsdiqləndi');
    } catch (err) { toast.error(err.message); }
  };

  const handleBlockVendor = async (vendorId) => {
    try {
      await adminApi.blockVendor(vendorId);
      setVendors(prev => prev.map(v =>
        (v.VendorId ?? v.vendorId) === vendorId ? { ...v, Status: 2, status: 2 } : v
      ));
      toast.success('Satıcı bloklandı');
    } catch (err) { toast.error(err.message); }
  };

  const handleProductStatus = async (productId, status) => {
    try {
      await adminApi.setProductStatus(productId, status);
      setProducts(prev => prev.map(p =>
        (p.ProductId ?? p.productId) === productId ? { ...p, Status: status, status } : p
      ));
      toast.success(status === 1 ? 'Məhsul aktivləşdirildi' : 'Məhsul bloklandı');
    } catch (err) { toast.error(err.message); }
  };

  const handleProcessPayout = async (payoutId) => {
    try {
      await adminApi.processPayout(payoutId, 'paid');
      setPayouts(prev => prev.map(p =>
        (p.PayoutId ?? p.payoutId) === payoutId ? { ...p, Status: 'paid', status: 'paid' } : p
      ));
      toast.success('Ödəniş tamamlandı');
    } catch (err) { toast.error(err.message); }
  };

  const handleUpdateUser = async (userId, body) => {
    try {
      await adminApi.updateUser(userId, body);
      setUsers(prev => prev.map(u =>
        (u.UserId ?? u.userId) === userId ? { ...u, ...body } : u
      ));
      toast.success('İstifadəçi yeniləndi');
    } catch (err) { toast.error(err.message); }
  };

  const pendingVendors = vendors.filter(v => (v.Status ?? v.status) === 0).length;
  const pendingPayouts = payouts.filter(p => (p.Status ?? p.status) === 'pending').length;

  if (loading) return (
    <div className="max-w-6xl mx-auto px-4 py-10">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        {[...Array(4)].map((_, i) => <div key={i} className="card p-5 h-24 animate-pulse bg-earth-50" />)}
      </div>
    </div>
  );

  return (
    <div className="max-w-6xl mx-auto px-4 py-6">
      <div className="mb-6">
        <h1 className="font-display text-2xl font-bold text-bark">Admin Paneli</h1>
        <p className="text-earth-500 text-sm">Kənddən.az idarəetmə mərkəzi</p>
      </div>

      <div className="flex gap-1 mb-6 bg-earth-100/60 p-1 rounded-2xl w-fit overflow-x-auto">
        {TABS.map(t => (
          <button key={t} onClick={() => setTab(t)}
            className={clsx('px-5 py-2 rounded-xl text-sm font-medium transition-all whitespace-nowrap',
              tab === t ? 'bg-white text-bark shadow-sm' : 'text-earth-500 hover:text-earth-700')}>
            {t}
            {t === 'Satıcılar' && pendingVendors > 0 && (
              <span className="ml-1.5 w-4 h-4 bg-red-500 text-white text-[10px] rounded-full inline-flex items-center justify-center font-bold">{pendingVendors}</span>
            )}
            {t === 'Ödənişlər' && pendingPayouts > 0 && (
              <span className="ml-1.5 w-4 h-4 bg-amber-500 text-white text-[10px] rounded-full inline-flex items-center justify-center font-bold">{pendingPayouts}</span>
            )}
          </button>
        ))}
      </div>

      {tab === 'Genel Baxış' && stats && (
        <div className="animate-fade-in space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <StatCard label="Ümumi istifadəçi" value={stats.TotalUsers ?? 0} icon="👥" color="blue" />
            <StatCard label="Aktiv satıcı" value={stats.ActiveVendors ?? 0} icon="🏪" color="forest" />
            <StatCard label="Ümumi sifariş" value={stats.TotalOrders ?? 0} icon="📦" color="earth" />
            <StatCard label="Komissiya gəliri" value={`${Number(stats.TotalCommission ?? 0).toFixed(0)} ₼`} icon="💰" color="amber" />
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <StatCard label="Gözləyən satıcı" value={stats.PendingVendors ?? 0} icon="⏳" color="amber" />
            <StatCard label="Aktiv məhsul" value={stats.ActiveProducts ?? 0} icon="🌿" color="earth" />
            <StatCard label="Ümumi dövriyyə" value={`${Number(stats.TotalGMV ?? 0).toFixed(0)} ₼`} icon="💹" color="forest" />
            <StatCard label="Gözləyən ödəniş" value={stats.PendingPayouts ?? 0} icon="💸" color={stats.PendingPayouts > 0 ? 'amber' : 'earth'} />
          </div>
        </div>
      )}

      {tab === 'Satıcılar' && (
        <div className="animate-fade-in space-y-3">
          {vendors.length === 0
            ? <Empty icon="🏪" message="Satıcı yoxdur" />
            : vendors.map(v => {
                const vid = v.VendorId ?? v.vendorId;
                const vStatus = v.Status ?? v.status ?? 0;
                return (
                  <div key={vid} className={clsx('card p-5', vStatus === 0 && 'border-amber-200 bg-amber-50/30')}>
                    <div className="flex items-start justify-between">
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <h3 className="font-display font-bold text-bark">{v.StoreName ?? v.storeName}</h3>
                          <VendorStatusBadge status={vStatus} />
                        </div>
                        <p className="text-sm text-earth-500">{v.Region ?? v.region} • VÖEN: {v.VOEN ?? v.voen ?? 'Yoxdur'}</p>
                        <p className="text-xs text-earth-400">{v.OwnerEmail ?? v.ownerEmail ?? v.Email ?? ''}</p>
                      </div>
                      <div className="flex gap-2 flex-shrink-0">
                        {vStatus !== 1 && (
                          <button onClick={() => handleApproveVendor(vid)}
                            className="flex items-center gap-1 px-3 py-1.5 bg-green-100 text-green-700 rounded-lg text-xs font-medium hover:bg-green-200 transition-colors">
                            <CheckCircle size={12} /> Təsdiqlə
                          </button>
                        )}
                        {vStatus !== 2 && (
                          <button onClick={() => handleBlockVendor(vid)}
                            className="flex items-center gap-1 px-3 py-1.5 bg-red-100 text-red-700 rounded-lg text-xs font-medium hover:bg-red-200 transition-colors">
                            <XCircle size={12} /> Blokla
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-3 mt-4 pt-4 border-t border-earth-100">
                      {[
                        ['Məhsul', v.ProductCount ?? v.productCount ?? 0],
                        ['Sifariş', v.OrderCount ?? v.orderCount ?? 0],
                        ['Komissiya', `${v.CommissionRate ?? v.commissionRate ?? 10}%`],
                      ].map(([l, val]) => (
                        <div key={l} className="text-center">
                          <p className="text-lg font-bold text-bark">{val}</p>
                          <p className="text-xs text-earth-400">{l}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })
          }
        </div>
      )}

      {tab === 'Məhsullar' && (
        <div className="animate-fade-in space-y-2">
          {products.length === 0
            ? <Empty icon="🌿" message="Məhsul tapılmadı" />
            : products.map(p => {
                const pid = p.ProductId ?? p.productId;
                const pStatus = p.Status ?? p.status ?? 1;
                return (
                  <div key={pid} className="card p-4 flex items-center gap-4">
                    <div className="w-10 h-10 rounded-lg overflow-hidden bg-earth-50 flex-shrink-0 flex items-center justify-center text-xl">
                      {p.PrimaryImage ?? p.primaryImage
                        ? <img src={p.PrimaryImage ?? p.primaryImage} alt="" className="w-full h-full object-cover" />
                        : '🌿'}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-bark text-sm truncate">{p.Name ?? p.name}</p>
                      <p className="text-xs text-earth-400">{p.StoreName ?? p.storeName} • {Number(p.Price ?? p.price ?? 0).toFixed(2)} ₼/{p.Unit ?? p.unit}</p>
                    </div>
                    <span className={clsx('badge text-xs flex-shrink-0',
                      pStatus === 1 ? 'bg-green-100 text-green-800' :
                      pStatus === 3 ? 'bg-red-100 text-red-800' : 'bg-gray-100 text-gray-700')}>
                      {pStatus === 1 ? 'Aktiv' : pStatus === 3 ? 'Bloklanıb' : 'Qaralama'}
                    </span>
                    <div className="flex gap-1">
                      {pStatus !== 1 && (
                        <button onClick={() => handleProductStatus(pid, 1)}
                          className="w-7 h-7 rounded-lg bg-green-100 flex items-center justify-center hover:bg-green-200 text-green-700 transition-colors">
                          <CheckCircle size={13} />
                        </button>
                      )}
                      {pStatus !== 3 && (
                        <button onClick={() => handleProductStatus(pid, 3)}
                          className="w-7 h-7 rounded-lg bg-red-100 flex items-center justify-center hover:bg-red-200 text-red-600 transition-colors">
                          <XCircle size={13} />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
          }
        </div>
      )}

      {tab === 'Ödənişlər' && (
        <div className="animate-fade-in space-y-3">
          {payouts.length === 0
            ? <Empty icon="💸" message="Gözləyən ödəniş tələbi yoxdur" />
            : payouts.map(p => {
                const pid = p.PayoutId ?? p.payoutId;
                const pStatus = p.Status ?? p.status ?? 'pending';
                return (
                  <div key={pid} className={clsx('card p-5', pStatus === 'pending' && 'border-amber-200')}>
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-display font-bold text-bark">{Number(p.Amount ?? p.amount ?? 0).toFixed(2)} ₼</p>
                        <p className="text-sm text-earth-500">{p.StoreName ?? p.storeName}</p>
                        <p className="text-xs text-earth-400">{p.RequestedAt ?? p.requestedAt ? new Date(p.RequestedAt ?? p.requestedAt).toLocaleDateString('az-AZ') : ''}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={clsx('badge', pStatus === 'paid' ? 'bg-green-100 text-green-800' : 'bg-amber-100 text-amber-800')}>
                          {pStatus === 'paid' ? 'Ödənildi' : 'Gözləyir'}
                        </span>
                        {pStatus === 'pending' && (
                          <button onClick={() => handleProcessPayout(pid)}
                            className="flex items-center gap-1 px-3 py-1.5 bg-green-100 text-green-700 rounded-lg text-xs font-medium hover:bg-green-200 transition-colors">
                            <CheckCircle size={12} /> Ödə
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
          }
        </div>
      )}

      {tab === 'İstifadəçilər' && (
        <div className="animate-fade-in">
          <div className="card overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-earth-50 border-b border-earth-100">
                  <th className="text-left py-3 px-4 text-xs font-medium text-earth-500">İstifadəçi</th>
                  <th className="text-left py-3 px-4 text-xs font-medium text-earth-500 hidden md:table-cell">Telefon</th>
                  <th className="text-left py-3 px-4 text-xs font-medium text-earth-500">Rol</th>
                  <th className="text-left py-3 px-4 text-xs font-medium text-earth-500">Status</th>
                  <th className="text-right py-3 px-4 text-xs font-medium text-earth-500">Əməliyyat</th>
                </tr>
              </thead>
              <tbody>
                {users.map(u => {
                  const uid = u.UserId ?? u.userId;
                  const uRole = u.Role ?? u.role ?? 1;
                  const isActive = u.IsActive ?? u.isActive ?? true;
                  const fullName = u.FullName ?? u.fullName ?? '';
                  const email = u.Email ?? u.email ?? '';
                  return (
                    <tr key={uid} className="border-b border-earth-50 last:border-0 hover:bg-earth-50/50 transition-colors">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <div className="w-7 h-7 rounded-lg bg-forest-100 flex items-center justify-center text-forest-700 font-bold text-xs flex-shrink-0">
                            {fullName[0] ?? '?'}
                          </div>
                          <div>
                            <p className="font-medium text-bark">{fullName}</p>
                            <p className="text-xs text-earth-400">{email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-earth-500 hidden md:table-cell">{u.PhoneNumber ?? u.phoneNumber ?? '—'}</td>
                      <td className="py-3 px-4">
                        <select value={uRole}
                          onChange={e => handleUpdateUser(uid, { role: parseInt(e.target.value) })}
                          className="text-xs border border-earth-200 rounded-lg px-2 py-1 bg-white focus:outline-none focus:ring-1 focus:ring-forest-400">
                          <option value={1}>🛒 Alıcı</option>
                          <option value={2}>🏪 Satıcı</option>
                          <option value={3}>👑 Admin</option>
                        </select>
                      </td>
                      <td className="py-3 px-4">
                        <span className={clsx('badge text-xs', isActive ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800')}>
                          {isActive ? 'Aktiv' : 'Blok'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button onClick={() => handleUpdateUser(uid, { isActive: !isActive })}
                          className={clsx('flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ml-auto',
                            isActive
                              ? 'bg-red-50 text-red-600 hover:bg-red-100'
                              : 'bg-green-50 text-green-600 hover:bg-green-100')}>
                          {isActive ? <><XCircle size={11} /> Blokla</> : <><CheckCircle size={11} /> Aktivləşdir</>}
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {users.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-earth-400 text-sm">Yüklənir...</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'Kateqoriyalar' && <AdminCategories />}
    </div>
  );
}