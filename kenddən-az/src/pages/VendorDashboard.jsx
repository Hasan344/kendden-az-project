import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { StatusBadge, StatCard, Modal, Empty } from '../components/shared/UI';
import { Package, Plus, Edit2, Trash2, TrendingUp, DollarSign, ShoppingBag, ChevronRight, Bell, Check } from 'lucide-react';
import { CATEGORIES, REGIONS } from '../data/mockData';
import VendorAnalytics from '../components/vendor/VendorAnalytics';
import { clsx } from 'clsx';

const TABS = ['Mağaza','Məhsullar','Sifarişlər','Maliyyə','Analitika'];

export default function VendorDashboard() {
  const { currentUser, getMyVendor, getVendorOrders, getOrderItemsFor,
          updateVendorOrderStatus, products, addProduct, updateProduct,
          deleteProduct, requestPayout, getVendorPayoutsFor, getMyNotifications, markNotifRead } = useApp();
  const navigate = useNavigate();
  const [tab, setTab] = useState('Mağaza');
  const [productModal, setProductModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [statusModal, setStatusModal] = useState(null);
  const [trackingInput, setTrackingInput] = useState('');
  const [payoutAmount, setPayoutAmount] = useState('');

  const vendor = getMyVendor();
  if (!currentUser || !vendor) {
    navigate(currentUser ? '/become-vendor' : '/auth');
    return null;
  }

  const myProducts  = products.filter(p => p.vendorId === vendor.vendorId);
  const myVOrders   = getVendorOrders(vendor.vendorId).sort((a,b) => new Date(b.updatedAt) - new Date(a.updatedAt));
  const myPayouts   = getVendorPayoutsFor(vendor.vendorId);
  const notifs      = getMyNotifications();
  const unread      = notifs.filter(n => !n.isRead).length;

  const revenue     = myVOrders.filter(vo => vo.status === 4).reduce((s, vo) => s + vo.subTotal, 0);
  const netRevenue  = myVOrders.filter(vo => vo.status === 4).reduce((s, vo) => s + vo.netPayable, 0);
  const pendingOrders = myVOrders.filter(vo => vo.status === 0).length;

  // Product form
  const emptyForm = { name: '', description: '', price: '', unit: 'kq', stockQuantity: '', minOrderQty: '1', shippingFee: '0', categoryId: 1 };
  const [pForm, setPForm] = useState(emptyForm);
  const pSet = k => e => setPForm(f => ({...f, [k]: e.target.value}));

  const openAddProduct = () => {
    setEditingProduct(null);
    setPForm(emptyForm);
    setProductModal(true);
  };

  const openEditProduct = (prod) => {
    setEditingProduct(prod);
    setPForm({ name: prod.name, description: prod.description || '', price: prod.price, unit: prod.unit,
      stockQuantity: prod.stockQuantity, minOrderQty: prod.minOrderQty, shippingFee: prod.shippingFee, categoryId: prod.categoryId });
    setProductModal(true);
  };

  const handleProductSubmit = (e) => {
    e.preventDefault();
    const data = { ...pForm, price: +pForm.price, stockQuantity: +pForm.stockQuantity,
      minOrderQty: +pForm.minOrderQty, shippingFee: +pForm.shippingFee, categoryId: +pForm.categoryId, images: [] };
    if (editingProduct) updateProduct(editingProduct.productId, data);
    else addProduct(data);
    setProductModal(false);
  };

  const handleStatusUpdate = (vo) => {
    const newStatus = vo.status + 1;
    if (newStatus > 4) return;
    updateVendorOrderStatus(vo.vendorOrderId, newStatus, trackingInput || vo.trackingCode);
    setStatusModal(null);
    setTrackingInput('');
  };

  const nextStatusLabel = (s) => ['Qəbul et','Hazırlığa başla','Kuryerə ver','Tamamla'][s] || null;

  return (
    <div className="max-w-6xl mx-auto px-4 py-6">
      {/* Header */}
      <div className="flex items-start justify-between mb-6">
        <div>
          <h1 className="font-display text-2xl font-bold text-bark">{vendor.storeName}</h1>
          <p className="text-earth-500 text-sm">{vendor.region} • {vendor.status === 1 ? '🟢 Aktiv' : '🟡 Gözləyir'}</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <div className="w-9 h-9 rounded-xl bg-earth-100 flex items-center justify-center cursor-pointer hover:bg-earth-200 transition-colors">
              <Bell size={16} className="text-earth-600" />
            </div>
            {unread > 0 && <span className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-red-500 text-white text-[10px] rounded-full flex items-center justify-center font-bold">{unread}</span>}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 mb-6 bg-earth-100/60 p-1 rounded-2xl w-fit">
        {TABS.map(t => (
          <button key={t} onClick={() => setTab(t)}
            className={clsx('px-5 py-2 rounded-xl text-sm font-medium transition-all',
              tab === t ? 'bg-white text-bark shadow-sm' : 'text-earth-500 hover:text-earth-700')}>
            {t}
            {t === 'Sifarişlər' && pendingOrders > 0 && (
              <span className="ml-1.5 w-4 h-4 bg-red-500 text-white text-[10px] rounded-full inline-flex items-center justify-center font-bold">{pendingOrders}</span>
            )}
          </button>
        ))}
      </div>

      {/* ── MAĞAZA ── */}
      {tab === 'Mağaza' && (
        <div className="animate-fade-in">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
            <StatCard label="Ümumi gəlir" value={`${revenue.toFixed(0)} ₼`} icon="💰" color="amber" />
            <StatCard label="Xalis gəlir" value={`${netRevenue.toFixed(0)} ₼`} sub={`${vendor.commissionRate}% komissiya`} icon="📈" color="forest" />
            <StatCard label="Aktiv məhsul" value={myProducts.filter(p=>p.status===1).length} icon="🌿" color="earth" />
            <StatCard label="Gözləyən sifariş" value={pendingOrders} icon="📦" color={pendingOrders > 0 ? 'amber' : 'earth'} />
          </div>

          {/* Recent orders preview */}
          <div className="card p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display font-bold text-bark">Son sifarişlər</h3>
              <button onClick={() => setTab('Sifarişlər')} className="text-forest-600 text-sm flex items-center gap-1 hover:underline">
                Hamısı <ChevronRight size={14} />
              </button>
            </div>
            {myVOrders.slice(0, 5).length === 0
              ? <Empty icon="📦" message="Hələ sifariş yoxdur" />
              : myVOrders.slice(0, 5).map(vo => (
                <div key={vo.vendorOrderId} className="flex items-center justify-between py-2.5 border-b border-earth-50 last:border-0">
                  <div>
                    <p className="text-sm font-medium text-bark">{vo.vendorOrderId.slice(0,8).toUpperCase()}</p>
                    <p className="text-xs text-earth-400">{new Date(vo.updatedAt).toLocaleDateString('az-AZ')}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-bold text-bark">{vo.subTotal.toFixed(2)} ₼</span>
                    <StatusBadge status={vo.status} />
                  </div>
                </div>
              ))
            }
          </div>
        </div>
      )}

      {/* ── MƏHSULLAR ── */}
      {tab === 'Məhsullar' && (
        <div className="animate-fade-in">
          <div className="flex justify-end mb-4">
            <button onClick={openAddProduct} className="btn-primary flex items-center gap-2">
              <Plus size={16} /> Yeni məhsul
            </button>
          </div>
          {myProducts.length === 0
            ? <Empty icon="🌱" message="Hələ məhsul yoxdur" sub="İlk məhsulunuzu əlavə edin" />
            : <div className="space-y-2">
                {myProducts.map(prod => {
                  const cat = CATEGORIES.find(c => c.categoryId === prod.categoryId);
                  return (
                    <div key={prod.productId} className="card p-4 flex items-center gap-4">
                      <div className="w-12 h-12 rounded-xl overflow-hidden bg-earth-50 flex-shrink-0">
                        {prod.images?.[0]
                          ? <img src={prod.images[0]} alt="" className="w-full h-full object-cover" />
                          : <div className="w-full h-full flex items-center justify-center">{cat?.icon || '🌿'}</div>
                        }
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-bark text-sm truncate">{prod.name}</p>
                        <p className="text-xs text-earth-400">{cat?.name} • Stok: {prod.stockQuantity} {prod.unit}</p>
                      </div>
                      <div className="text-right">
                        <p className="font-bold text-bark">{prod.price} ₼/{prod.unit}</p>
                        <span className={clsx('badge text-xs', prod.status === 1 ? 'bg-green-100 text-green-800' : prod.status === 3 ? 'bg-red-100 text-red-800' : 'bg-gray-100 text-gray-700')}>
                          {prod.status === 1 ? 'Aktiv' : prod.status === 3 ? 'Bloklanıb' : 'Qaralama'}
                        </span>
                      </div>
                      <div className="flex gap-1">
                        <button onClick={() => openEditProduct(prod)}
                          className="w-8 h-8 rounded-lg bg-earth-100 flex items-center justify-center hover:bg-earth-200 transition-colors">
                          <Edit2 size={13} />
                        </button>
                        <button onClick={() => deleteProduct(prod.productId)}
                          className="w-8 h-8 rounded-lg bg-red-50 flex items-center justify-center hover:bg-red-100 text-red-500 transition-colors">
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
          }
        </div>
      )}

      {/* ── SİFARİŞLƏR ── */}
      {tab === 'Sifarişlər' && (
        <div className="animate-fade-in space-y-3">
          {myVOrders.length === 0
            ? <Empty icon="📦" message="Hələ sifariş yoxdur" />
            : myVOrders.map(vo => {
                const items = getOrderItemsFor(vo.vendorOrderId);
                const next  = nextStatusLabel(vo.status);
                return (
                  <div key={vo.vendorOrderId} className="card p-5">
                    <div className="flex items-center justify-between mb-3">
                      <div>
                        <p className="font-mono text-sm font-bold text-forest-700">{vo.vendorOrderId.slice(0,8).toUpperCase()}</p>
                        <p className="text-xs text-earth-400">{new Date(vo.updatedAt).toLocaleDateString('az-AZ')}</p>
                      </div>
                      <StatusBadge status={vo.status} />
                    </div>
                    <div className="space-y-1 mb-3">
                      {items.map(i => (
                        <div key={i.orderItemId} className="flex justify-between text-sm">
                          <span className="text-earth-600">{i.productName} × {i.quantity} {i.unit}</span>
                          <span className="text-bark font-medium">{i.lineTotal.toFixed(2)} ₼</span>
                        </div>
                      ))}
                    </div>
                    <div className="flex items-center justify-between border-t border-earth-50 pt-3">
                      <div className="text-sm">
                        <span className="text-earth-500">Cəmi: </span>
                        <span className="font-bold text-bark">{vo.subTotal.toFixed(2)} ₼</span>
                      </div>
                      {next && vo.status < 4 && (
                        <button onClick={() => { setStatusModal(vo); setTrackingInput(vo.trackingCode || ''); }}
                          className="btn-primary text-xs flex items-center gap-1">
                          <Check size={12} /> {next}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
          }
        </div>
      )}

      {/* ── MALİYYƏ ── */}
      {tab === 'Maliyyə' && (
        <div className="animate-fade-in space-y-5">
          <div className="grid grid-cols-2 gap-4">
            <StatCard label="Ümumi satış" value={`${revenue.toFixed(2)} ₼`} icon="💰" color="amber" />
            <StatCard label="Xalis gəlir" value={`${netRevenue.toFixed(2)} ₼`} sub={`Komissiya: ${(revenue-netRevenue).toFixed(2)} ₼`} icon="🏦" color="forest" />
          </div>

          <div className="card p-5">
            <h3 className="font-display font-bold text-bark mb-4">Ödəniş tələbi</h3>
            <div className="flex gap-3">
              <input type="number" value={payoutAmount} onChange={e => setPayoutAmount(e.target.value)}
                placeholder={`Maks: ${netRevenue.toFixed(2)} ₼`}
                className="input-field flex-1" />
              <button onClick={() => { if (payoutAmount && +payoutAmount <= netRevenue) { requestPayout(+payoutAmount); setPayoutAmount(''); } }}
                className="btn-primary">Tələb et</button>
            </div>
          </div>

          <div className="card p-5">
            <h3 className="font-display font-bold text-bark mb-4">Ödəniş tarixi</h3>
            {myPayouts.length === 0
              ? <p className="text-earth-400 text-sm">Hələ ödəniş tələbi yoxdur</p>
              : <div className="space-y-2">
                  {myPayouts.map(p => (
                    <div key={p.payoutId} className="flex justify-between items-center py-2 border-b border-earth-50 last:border-0">
                      <div>
                        <p className="text-sm font-medium text-bark">{p.amount.toFixed(2)} ₼</p>
                        <p className="text-xs text-earth-400">{new Date(p.requestedAt).toLocaleDateString('az-AZ')}</p>
                      </div>
                      <span className={clsx('badge', p.status === 'paid' ? 'bg-green-100 text-green-800' : 'bg-yellow-100 text-yellow-800')}>
                        {p.status === 'paid' ? 'Ödənildi' : 'Gözləyir'}
                      </span>
                    </div>
                  ))}
                </div>
            }
          </div>
        </div>
      )}


      {/* ── ANALİTİKA ── */}
      {tab === 'Analitika' && (
        <VendorAnalytics vendor={vendor} />
      )}

      {/* Product Modal */}
      <Modal open={productModal} onClose={() => setProductModal(false)} title={editingProduct ? 'Məhsulu redaktə et' : 'Yeni məhsul'} size="md">
        <form onSubmit={handleProductSubmit} className="space-y-3">
          <div>
            <label className="text-xs text-earth-500 mb-1 block">Ad</label>
            <input value={pForm.name} onChange={pSet('name')} className="input-field" placeholder="Məhsulun adı" required />
          </div>
          <div>
            <label className="text-xs text-earth-500 mb-1 block">Kateqoriya</label>
            <select value={pForm.categoryId} onChange={pSet('categoryId')} className="input-field">
              {CATEGORIES.map(c => <option key={c.categoryId} value={c.categoryId}>{c.icon} {c.name}</option>)}
            </select>
          </div>
          <div>
            <label className="text-xs text-earth-500 mb-1 block">Təsvir</label>
            <textarea value={pForm.description} onChange={pSet('description')} className="input-field resize-none" rows={2} placeholder="Məhsul haqqında..." />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-earth-500 mb-1 block">Qiymət (₼)</label>
              <input type="number" step="0.01" value={pForm.price} onChange={pSet('price')} className="input-field" required />
            </div>
            <div>
              <label className="text-xs text-earth-500 mb-1 block">Vahid</label>
              <select value={pForm.unit} onChange={pSet('unit')} className="input-field">
                {['kq','ədəd','l','paket','dəstə'].map(u => <option key={u} value={u}>{u}</option>)}
              </select>
            </div>
            <div>
              <label className="text-xs text-earth-500 mb-1 block">Stok miqdarı</label>
              <input type="number" step="0.001" value={pForm.stockQuantity} onChange={pSet('stockQuantity')} className="input-field" required />
            </div>
            <div>
              <label className="text-xs text-earth-500 mb-1 block">Min. sifariş</label>
              <input type="number" step="0.001" value={pForm.minOrderQty} onChange={pSet('minOrderQty')} className="input-field" />
            </div>
          </div>
          <div>
            <label className="text-xs text-earth-500 mb-1 block">Çatdırılma haqqı (₼, 0=pulsuz)</label>
            <input type="number" step="0.01" value={pForm.shippingFee} onChange={pSet('shippingFee')} className="input-field" />
          </div>
          <button type="submit" className="btn-primary w-full">{editingProduct ? 'Yadda saxla' : 'Əlavə et'}</button>
        </form>
      </Modal>

      {/* Status Modal */}
      <Modal open={!!statusModal} onClose={() => setStatusModal(null)} title="Sifariş statusunu yenilə" size="sm">
        {statusModal && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-sm text-earth-600">Cari status:</span>
              <StatusBadge status={statusModal.status} />
            </div>
            {statusModal.status === 2 && (
              <div>
                <label className="text-xs text-earth-500 mb-1 block">İzləmə kodu</label>
                <input value={trackingInput} onChange={e => setTrackingInput(e.target.value)}
                  className="input-field" placeholder="Kargo izləmə kodu" />
              </div>
            )}
            <button onClick={() => handleStatusUpdate(statusModal)} className="btn-primary w-full">
              {nextStatusLabel(statusModal.status)}
            </button>
          </div>
        )}
      </Modal>
    </div>
  );
}
