import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { StatCard, VendorStatusBadge, Empty } from '../components/shared/UI';
import { CheckCircle, XCircle, Eye } from 'lucide-react';
import { AdminAnalytics, AdminUserManagement } from '../components/admin/AdminExtras';
import { clsx } from 'clsx';

const TABS = ['Genel Baxış', 'Satıcılar', 'Məhsullar', 'Ödənişlər', 'Analitika', 'İstifadəçilər'];

export default function AdminDashboard() {
  const { currentUser, users, vendors, products, orders, vendorOrders, vendorPayouts,
          approveVendor, blockVendor, approveProduct, blockProduct, processPayout } = useApp();
  const navigate = useNavigate();
  const [tab, setTab] = useState('Genel Baxış');

  if (!currentUser || currentUser.role !== 3) { navigate('/'); return null; }

  const totalRevenue  = vendorOrders.filter(v=>v.status===4).reduce((s,v)=>s+v.commissionAmount,0);
  const pendingVendors = vendors.filter(v=>v.status===0).length;
  const pendingPayouts = vendorPayouts.filter(p=>p.status==='pending').length;

  return (
    <div className="max-w-6xl mx-auto px-4 py-6">
      <div className="mb-6">
        <h1 className="font-display text-2xl font-bold text-bark">Admin Paneli</h1>
        <p className="text-earth-500 text-sm">Kənddən.az idarəetmə mərkəzi</p>
      </div>

      {/* Tabs */}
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

      {/* ── GENEL ── */}
      {tab === 'Genel Baxış' && (
        <div className="animate-fade-in space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <StatCard label="Ümumi istifadəçi"  value={users.length}    icon="👥" color="blue" />
            <StatCard label="Aktiv satıcı"       value={vendors.filter(v=>v.status===1).length} icon="🏪" color="forest" />
            <StatCard label="Ümumi sifariş"      value={orders.length}  icon="📦" color="earth" />
            <StatCard label="Komissiya gəliri"   value={`${totalRevenue.toFixed(2)} ₼`} icon="💰" color="amber" />
          </div>

          {/* Pending items */}
          {(pendingVendors > 0 || pendingPayouts > 0) && (
            <div className="card p-5 border-l-4 border-amber-400">
              <h3 className="font-display font-bold text-bark mb-3">Gözləyən tədbirlər</h3>
              <div className="space-y-2">
                {pendingVendors > 0 && (
                  <button onClick={() => setTab('Satıcılar')}
                    className="flex items-center justify-between w-full text-sm text-amber-700 hover:text-amber-900 py-1">
                    <span>🏪 {pendingVendors} satıcı təsdiq gözləyir</span>
                    <Eye size={14} />
                  </button>
                )}
                {pendingPayouts > 0 && (
                  <button onClick={() => setTab('Ödənişlər')}
                    className="flex items-center justify-between w-full text-sm text-amber-700 hover:text-amber-900 py-1">
                    <span>💸 {pendingPayouts} ödəniş tələbi gözləyir</span>
                    <Eye size={14} />
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Stats table */}
          <div className="card p-5">
            <h3 className="font-display font-bold text-bark mb-4">Satıcı performansı</h3>
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-earth-400 border-b border-earth-100">
                  <th className="pb-2 font-medium">Mağaza</th>
                  <th className="pb-2 font-medium">Bölgə</th>
                  <th className="pb-2 font-medium">Status</th>
                  <th className="pb-2 font-medium text-right">Satış</th>
                  <th className="pb-2 font-medium text-right">Komissiya</th>
                </tr>
              </thead>
              <tbody>
                {vendors.map(v => {
                  const vOrders = vendorOrders.filter(vo => vo.vendorId === v.vendorId && vo.status === 4);
                  const commission = vOrders.reduce((s, vo) => s + vo.commissionAmount, 0);
                  return (
                    <tr key={v.vendorId} className="border-b border-earth-50 last:border-0">
                      <td className="py-2.5 font-medium text-bark">{v.storeName}</td>
                      <td className="py-2.5 text-earth-500">{v.region}</td>
                      <td className="py-2.5"><VendorStatusBadge status={v.status} /></td>
                      <td className="py-2.5 text-right text-bark">{v.totalSales.toFixed(2)} ₼</td>
                      <td className="py-2.5 text-right text-forest-700 font-medium">{commission.toFixed(2)} ₼</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ── SATICILLAR ── */}
      {tab === 'Satıcılar' && (
        <div className="animate-fade-in space-y-3">
          {vendors.length === 0
            ? <Empty icon="🏪" message="Satıcı yoxdur" />
            : vendors.map(v => {
                const u = users.find(u => u.userId === v.userId);
                return (
                  <div key={v.vendorId} className={clsx('card p-5', v.status === 0 && 'border-amber-200 bg-amber-50/30')}>
                    <div className="flex items-start justify-between">
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <h3 className="font-display font-bold text-bark">{v.storeName}</h3>
                          <VendorStatusBadge status={v.status} />
                        </div>
                        <p className="text-sm text-earth-500">{v.region} • VÖEN: {v.voen || 'Yoxdur'}</p>
                        <p className="text-xs text-earth-400">{u?.email} • {u?.phoneNumber}</p>
                        <p className="text-xs text-earth-400 mt-0.5">{v.description?.slice(0,80)}{v.description?.length > 80 ? '...' : ''}</p>
                      </div>
                      <div className="flex gap-2 flex-shrink-0">
                        {v.status !== 1 && (
                          <button onClick={() => approveVendor(v.vendorId)}
                            className="flex items-center gap-1 px-3 py-1.5 bg-green-100 text-green-700 rounded-lg text-xs font-medium hover:bg-green-200 transition-colors">
                            <CheckCircle size={12} /> Təsdiqlə
                          </button>
                        )}
                        {v.status !== 2 && (
                          <button onClick={() => blockVendor(v.vendorId)}
                            className="flex items-center gap-1 px-3 py-1.5 bg-red-100 text-red-700 rounded-lg text-xs font-medium hover:bg-red-200 transition-colors">
                            <XCircle size={12} /> Blokla
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-3 mt-4 pt-4 border-t border-earth-100">
                      {[
                        ['Məhsul', products.filter(p=>p.vendorId===v.vendorId).length],
                        ['Sifariş', vendorOrders.filter(vo=>vo.vendorId===v.vendorId).length],
                        ['Komissiya', `${v.commissionRate}%`],
                      ].map(([l,val]) => (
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

      {/* ── MƏHSULLAR ── */}
      {tab === 'Məhsullar' && (
        <div className="animate-fade-in space-y-2">
          {products.map(p => {
            const vendor = vendors.find(v => v.vendorId === p.vendorId);
            return (
              <div key={p.productId} className="card p-4 flex items-center gap-4">
                <div className="w-10 h-10 rounded-lg overflow-hidden bg-earth-50 flex-shrink-0">
                  {p.images?.[0]
                    ? <img src={p.images[0]} alt="" className="w-full h-full object-cover" />
                    : <div className="w-full h-full flex items-center justify-center">🌿</div>
                  }
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-bark text-sm truncate">{p.name}</p>
                  <p className="text-xs text-earth-400">{vendor?.storeName} • {p.price} ₼/{p.unit}</p>
                </div>
                <span className={clsx('badge text-xs flex-shrink-0',
                  p.status === 1 ? 'bg-green-100 text-green-800' : p.status === 3 ? 'bg-red-100 text-red-800' : 'bg-gray-100 text-gray-700')}>
                  {p.status === 1 ? 'Aktiv' : p.status === 3 ? 'Bloklanıb' : 'Qaralama'}
                </span>
                <div className="flex gap-1">
                  {p.status !== 1 && (
                    <button onClick={() => approveProduct(p.productId)}
                      className="w-7 h-7 rounded-lg bg-green-100 flex items-center justify-center hover:bg-green-200 text-green-700 transition-colors">
                      <CheckCircle size={13} />
                    </button>
                  )}
                  {p.status !== 3 && (
                    <button onClick={() => blockProduct(p.productId)}
                      className="w-7 h-7 rounded-lg bg-red-100 flex items-center justify-center hover:bg-red-200 text-red-600 transition-colors">
                      <XCircle size={13} />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ── ÖDƏNİŞLƏR ── */}
      {tab === 'Ödənişlər' && (
        <div className="animate-fade-in space-y-3">
          {vendorPayouts.length === 0
            ? <Empty icon="💸" message="Gözləyən ödəniş tələbi yoxdur" />
            : vendorPayouts.map(p => {
                const vendor = vendors.find(v => v.vendorId === p.vendorId);
                return (
                  <div key={p.payoutId} className={clsx('card p-5', p.status === 'pending' && 'border-amber-200')}>
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-display font-bold text-bark">{p.amount.toFixed(2)} ₼</p>
                        <p className="text-sm text-earth-500">{vendor?.storeName}</p>
                        <p className="text-xs text-earth-400">{new Date(p.requestedAt).toLocaleDateString('az-AZ')}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={clsx('badge', p.status === 'paid' ? 'bg-green-100 text-green-800' : 'bg-amber-100 text-amber-800')}>
                          {p.status === 'paid' ? 'Ödənildi' : 'Gözləyir'}
                        </span>
                        {p.status === 'pending' && (
                          <button onClick={() => processPayout(p.payoutId)}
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

      {/* ── ANALİTİKA ── */}
      {tab === 'Analitika' && <AdminAnalytics />}

      {/* ── İSTİFADƏÇİLƏR ── */}
      {tab === 'İstifadəçilər' && <AdminUserManagement />}
    </div>
  );
}
