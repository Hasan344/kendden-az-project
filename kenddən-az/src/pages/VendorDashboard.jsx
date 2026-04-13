import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContextAPI';
import { useToast } from '../components/shared/Toast';
import { StatusBadge, StatCard, Modal, Empty } from '../components/shared/UI';
import { Package, Plus, Edit2, Trash2, TrendingUp, ChevronRight, Check } from 'lucide-react';
import { vendorsApi, productsApi } from '../services/api';
import { clsx } from 'clsx';

const TABS = ['Mağaza', 'Məhsullar', 'Sifarişlər', 'Maliyyə'];
const UNITS = ['kq', 'ədəd', 'l', 'paket', 'dəstə', 'q', 'litr'];

export default function VendorDashboard() {
  const { currentUser } = useApp();
  const navigate = useNavigate();
  const toast = useToast();
  const [tab, setTab] = useState('Mağaza');

  const [vendor, setVendor] = useState(null);
  const [myProducts, setMyProducts] = useState([]);
  const [vendorOrders, setVendorOrders] = useState([]);
  const [payouts, setPayouts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);

  const [productModal, setProductModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [statusModal, setStatusModal] = useState(null);
  const [trackingInput, setTrackingInput] = useState('');
  const [payoutAmount, setPayoutAmount] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const emptyForm = { name: '', description: '', price: '', unit: 'kq', stockQuantity: '', minOrderQty: '1', shippingFee: '0', categoryId: '' };
  const [pForm, setPForm] = useState(emptyForm);
  const pSet = k => e => setPForm(f => ({...f, [k]: e.target.value}));

  const loadDashboard = useCallback(async () => {
    try {
      const [vendorData, dashData] = await Promise.all([
        vendorsApi.me(),
        vendorsApi.myOrders(),
      ]);
      setVendor(vendorData.vendor);
      setVendorOrders(dashData.orders || []);

      const prods = await productsApi.list({ vendorId: vendorData.vendor?.VendorId ?? vendorData.vendor?.vendorId });
      setMyProducts(prods.products || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!currentUser) return;
    loadDashboard();

    productsApi.categories()
      .then(d => setCategories(d.categories || []))
      .catch(() => {});
  }, [currentUser]);

  if (!currentUser) { navigate('/auth'); return null; }

  if (loading) return (
    <div className="max-w-6xl mx-auto px-4 py-10">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        {[...Array(4)].map((_, i) => <div key={i} className="card p-5 h-24 animate-pulse bg-earth-50" />)}
      </div>
    </div>
  );

  if (!vendor) return (
    <div className="max-w-2xl mx-auto px-4 py-20 text-center">
      <Empty icon="🏪" message="Satıcı profili tapılmadı" sub="Zəhmət olmasa əvvəlcə satıcı olaraq qeydiyyatdan keçin" />
      <button onClick={() => navigate('/')} className="btn-primary mt-4">Ana səhifəyə qayıt</button>
    </div>
  );

  const storeName = vendor.StoreName ?? vendor.storeName ?? '';
  const region = vendor.Region ?? vendor.region ?? '';
  const status = vendor.Status ?? vendor.status ?? 0;
  const commissionRate = vendor.CommissionRate ?? vendor.commissionRate ?? 10;

  const completedOrders = vendorOrders.filter(vo => (vo.Status ?? vo.status) === 4);
  const revenue = completedOrders.reduce((s, vo) => s + Number(vo.SubTotal ?? vo.subTotal ?? 0), 0);
  const netRevenue = completedOrders.reduce((s, vo) => s + Number(vo.NetPayable ?? vo.netPayable ?? 0), 0);
  const pendingCount = vendorOrders.filter(vo => (vo.Status ?? vo.status) === 0).length;

  const openAddProduct = () => { setEditingProduct(null); setPForm(emptyForm); setProductModal(true); };
  const openEditProduct = (prod) => {
    setEditingProduct(prod);
    setPForm({
      name: prod.Name ?? prod.name ?? '',
      description: prod.Description ?? prod.description ?? '',
      price: prod.Price ?? prod.price ?? '',
      unit: prod.Unit ?? prod.unit ?? 'kq',
      stockQuantity: prod.StockQuantity ?? prod.stockQuantity ?? '',
      minOrderQty: prod.MinOrderQty ?? prod.minOrderQty ?? '1',
      shippingFee: prod.ShippingFee ?? prod.shippingFee ?? '0',
      categoryId: prod.CategoryId ?? prod.categoryId ?? '',
    });
    setProductModal(true);
  };

  const handleProductSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const body = {
        name: pForm.name,
        description: pForm.description,
        price: parseFloat(pForm.price),
        unit: pForm.unit,
        stockQuantity: parseFloat(pForm.stockQuantity),
        minOrderQty: parseFloat(pForm.minOrderQty),
        shippingFee: parseFloat(pForm.shippingFee || 0),
        categoryId: parseInt(pForm.categoryId),
      };
      if (editingProduct) {
        const pid = editingProduct.ProductId ?? editingProduct.productId;
        await productsApi.update(pid, body);
        toast.success('Məhsul yeniləndi');
      } else {
        await productsApi.create(body);
        toast.success('Məhsul əlavə edildi');
      }
      await loadDashboard();
      setProductModal(false);
    } catch (err) {
      toast.error(err.message || 'Xəta baş verdi');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteProduct = async (productId) => {
    if (!confirm('Bu məhsulu silmək istəyirsiniz?')) return;
    try {
      await productsApi.remove(productId);
      setMyProducts(prev => prev.filter(p => (p.ProductId ?? p.productId) !== productId));
      toast.info('Məhsul silindi');
    } catch (err) {
      toast.error(err.message || 'Xəta baş verdi');
    }
  };

  const handleStatusUpdate = async (vo) => {
    const voId = vo.VendorOrderId ?? vo.vendorOrderId;
    const newStatus = (vo.Status ?? vo.status ?? 0) + 1;
    if (newStatus > 4) return;
    try {
      await vendorsApi.updateStatus(voId, { status: newStatus, trackingCode: trackingInput || undefined });
      toast.success('Status yeniləndi');
      await loadDashboard();
      setStatusModal(null);
      setTrackingInput('');
    } catch (err) {
      toast.error(err.message || 'Xəta baş verdi');
    }
  };

  const handlePayout = async () => {
    if (!payoutAmount || parseFloat(payoutAmount) <= 0) return;
    try {
      await vendorsApi.requestPayout({ amount: parseFloat(payoutAmount) });
      toast.success('Ödəniş tələbi göndərildi');
      setPayoutAmount('');
    } catch (err) {
      toast.error(err.message || 'Xəta baş verdi');
    }
  };

  const nextStatusLabel = (s) => ['Qəbul et', 'Hazırlığa başla', 'Kuryerə ver', 'Tamamla'][s] || null;

  return (
    <div className="max-w-6xl mx-auto px-4 py-6">
      <div className="flex items-start justify-between mb-6">
        <div>
          <h1 className="font-display text-2xl font-bold text-bark">{storeName}</h1>
          <p className="text-earth-500 text-sm">{region} • {status === 1 ? '🟢 Aktiv' : '🟡 Gözləyir'}</p>
        </div>
      </div>

      <div className="flex gap-1 mb-6 bg-earth-100/60 p-1 rounded-2xl w-fit overflow-x-auto">
        {TABS.map(t => (
          <button key={t} onClick={() => setTab(t)}
            className={clsx('px-5 py-2 rounded-xl text-sm font-medium transition-all whitespace-nowrap',
              tab === t ? 'bg-white text-bark shadow-sm' : 'text-earth-500 hover:text-earth-700')}>
            {t}
            {t === 'Sifarişlər' && pendingCount > 0 && (
              <span className="ml-1.5 w-4 h-4 bg-red-500 text-white text-[10px] rounded-full inline-flex items-center justify-center font-bold">{pendingCount}</span>
            )}
          </button>
        ))}
      </div>

      {tab === 'Mağaza' && (
        <div className="animate-fade-in">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
            <StatCard label="Ümumi gəlir" value={`${revenue.toFixed(0)} ₼`} icon="💰" color="amber" />
            <StatCard label="Xalis gəlir" value={`${netRevenue.toFixed(0)} ₼`} sub={`${commissionRate}% komissiya`} icon="📈" color="forest" />
            <StatCard label="Məhsul sayı" value={myProducts.length} icon="🌿" color="earth" />
            <StatCard label="Gözləyən sifariş" value={pendingCount} icon="📦" color={pendingCount > 0 ? 'amber' : 'earth'} />
          </div>

          <div className="card p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display font-bold text-bark">Son sifarişlər</h3>
              <button onClick={() => setTab('Sifarişlər')} className="text-forest-600 text-sm flex items-center gap-1 hover:underline">
                Hamısı <ChevronRight size={14} />
              </button>
            </div>
            {vendorOrders.length === 0
              ? <Empty icon="📦" message="Hələ sifariş yoxdur" />
              : vendorOrders.slice(0, 5).map(vo => {
                  const voId = vo.VendorOrderId ?? vo.vendorOrderId ?? '';
                  const voStatus = vo.Status ?? vo.status ?? 0;
                  const subTotal = Number(vo.SubTotal ?? vo.subTotal ?? 0);
                  const updatedAt = vo.UpdatedAt ?? vo.updatedAt;
                  return (
                    <div key={voId} className="flex items-center justify-between py-2.5 border-b border-earth-50 last:border-0">
                      <div>
                        <p className="text-sm font-medium text-bark font-mono">{voId.slice(0, 8).toUpperCase()}</p>
                        <p className="text-xs text-earth-400">{updatedAt ? new Date(updatedAt).toLocaleDateString('az-AZ') : ''}</p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-sm font-bold text-bark">{subTotal.toFixed(2)} ₼</span>
                        <StatusBadge status={voStatus} />
                      </div>
                    </div>
                  );
                })
            }
          </div>
        </div>
      )}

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
                  const pid = prod.ProductId ?? prod.productId;
                  const pStatus = prod.Status ?? prod.status ?? 1;
                  return (
                    <div key={pid} className="card p-4 flex items-center gap-4">
                      <div className="w-12 h-12 rounded-xl overflow-hidden bg-earth-50 flex-shrink-0 flex items-center justify-center text-2xl">
                        {prod.PrimaryImage ?? prod.primaryImage
                          ? <img src={prod.PrimaryImage ?? prod.primaryImage} alt="" className="w-full h-full object-cover" />
                          : '🌿'}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-bark text-sm truncate">{prod.Name ?? prod.name}</p>
                        <p className="text-xs text-earth-400">{prod.CategoryName ?? prod.categoryName} • Stok: {prod.StockQuantity ?? prod.stockQuantity} {prod.Unit ?? prod.unit}</p>
                      </div>
                      <div className="text-right">
                        <p className="font-bold text-bark">{Number(prod.Price ?? prod.price ?? 0).toFixed(2)} ₼/{prod.Unit ?? prod.unit}</p>
                        <span className={clsx('badge text-xs',
                          pStatus === 1 ? 'bg-green-100 text-green-800' :
                          pStatus === 3 ? 'bg-red-100 text-red-800' : 'bg-gray-100 text-gray-700')}>
                          {pStatus === 1 ? 'Aktiv' : pStatus === 3 ? 'Bloklanıb' : 'Gözləyir'}
                        </span>
                      </div>
                      <div className="flex gap-1">
                        <button onClick={() => openEditProduct(prod)}
                          className="w-8 h-8 rounded-lg bg-earth-100 flex items-center justify-center hover:bg-earth-200 transition-colors">
                          <Edit2 size={13} />
                        </button>
                        <button onClick={() => handleDeleteProduct(pid)}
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

      {tab === 'Sifarişlər' && (
        <div className="animate-fade-in space-y-3">
          {vendorOrders.length === 0
            ? <Empty icon="📦" message="Hələ sifariş yoxdur" />
            : vendorOrders.map(vo => {
                const voId = vo.VendorOrderId ?? vo.vendorOrderId ?? '';
                const voStatus = vo.Status ?? vo.status ?? 0;
                const subTotal = Number(vo.SubTotal ?? vo.subTotal ?? 0);
                const updatedAt = vo.UpdatedAt ?? vo.updatedAt;
                const items = vo.items || vo.Items || [];
                const next = nextStatusLabel(voStatus);

                return (
                  <div key={voId} className="card p-5">
                    <div className="flex items-center justify-between mb-3">
                      <div>
                        <p className="font-mono text-sm font-bold text-forest-700">{voId.slice(0, 8).toUpperCase()}</p>
                        <p className="text-xs text-earth-400">{updatedAt ? new Date(updatedAt).toLocaleDateString('az-AZ') : ''}</p>
                      </div>
                      <StatusBadge status={voStatus} />
                    </div>
                    {items.length > 0 && (
                      <div className="space-y-1 mb-3">
                        {items.map((item, idx) => (
                          <div key={idx} className="flex justify-between text-sm">
                            <span className="text-earth-600">{item.ProductName ?? item.productName} × {item.Quantity ?? item.quantity} {item.Unit ?? item.unit}</span>
                            <span className="text-bark font-medium">{Number(item.LineTotal ?? item.lineTotal ?? 0).toFixed(2)} ₼</span>
                          </div>
                        ))}
                      </div>
                    )}
                    <div className="flex items-center justify-between border-t border-earth-50 pt-3">
                      <div className="text-sm">
                        <span className="text-earth-500">Cəmi: </span>
                        <span className="font-bold text-bark">{subTotal.toFixed(2)} ₼</span>
                      </div>
                      {next && voStatus < 4 && (
                        <button onClick={() => { setStatusModal(vo); setTrackingInput(vo.TrackingCode ?? vo.trackingCode ?? ''); }}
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

      {tab === 'Maliyyə' && (
        <div className="animate-fade-in space-y-5">
          <div className="grid grid-cols-2 gap-4">
            <StatCard label="Ümumi satış" value={`${revenue.toFixed(2)} ₼`} icon="💰" color="amber" />
            <StatCard label="Xalis gəlir" value={`${netRevenue.toFixed(2)} ₼`} sub={`Komissiya: ${(revenue - netRevenue).toFixed(2)} ₼`} icon="🏦" color="forest" />
          </div>
          <div className="card p-5">
            <h3 className="font-display font-bold text-bark mb-4">Ödəniş tələbi</h3>
            <div className="flex gap-3">
              <input type="number" value={payoutAmount} onChange={e => setPayoutAmount(e.target.value)}
                placeholder={`Maks: ${netRevenue.toFixed(2)} ₼`} className="input-field flex-1" />
              <button onClick={handlePayout} className="btn-primary">Tələb et</button>
            </div>
          </div>
        </div>
      )}

      <Modal open={productModal} onClose={() => setProductModal(false)}
        title={editingProduct ? 'Məhsulu redaktə et' : 'Yeni məhsul'} size="md">
        <form onSubmit={handleProductSubmit} className="space-y-3">
          <div>
            <label className="text-xs text-earth-500 mb-1 block">Ad *</label>
            <input value={pForm.name} onChange={pSet('name')} className="input-field" placeholder="Məhsulun adı" required />
          </div>
          <div>
            <label className="text-xs text-earth-500 mb-1 block">Kateqoriya *</label>
            <select value={pForm.categoryId} onChange={pSet('categoryId')} className="input-field" required>
              <option value="">Seçin...</option>
              {categories.map(c => (
                <option key={c.CategoryId ?? c.categoryId} value={c.CategoryId ?? c.categoryId}>
                  {c.Icon ?? c.icon ?? ''} {c.Name ?? c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs text-earth-500 mb-1 block">Təsvir</label>
            <textarea value={pForm.description} onChange={pSet('description')} className="input-field resize-none" rows={2} placeholder="Məhsul haqqında..." />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-earth-500 mb-1 block">Qiymət (₼) *</label>
              <input type="number" step="0.01" value={pForm.price} onChange={pSet('price')} className="input-field" required />
            </div>
            <div>
              <label className="text-xs text-earth-500 mb-1 block">Vahid</label>
              <select value={pForm.unit} onChange={pSet('unit')} className="input-field">
                {UNITS.map(u => <option key={u} value={u}>{u}</option>)}
              </select>
            </div>
            <div>
              <label className="text-xs text-earth-500 mb-1 block">Stok *</label>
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
          <button type="submit" disabled={submitting} className="btn-primary w-full flex items-center justify-center gap-2">
            {submitting && <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />}
            {editingProduct ? 'Yadda saxla' : 'Əlavə et'}
          </button>
        </form>
      </Modal>

      <Modal open={!!statusModal} onClose={() => setStatusModal(null)} title="Sifariş statusunu yenilə" size="sm">
        {statusModal && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-sm text-earth-600">Cari status:</span>
              <StatusBadge status={statusModal.Status ?? statusModal.status ?? 0} />
            </div>
            {(statusModal.Status ?? statusModal.status ?? 0) === 2 && (
              <div>
                <label className="text-xs text-earth-500 mb-1 block">İzləmə kodu</label>
                <input value={trackingInput} onChange={e => setTrackingInput(e.target.value)}
                  className="input-field" placeholder="Kargo izləmə kodu" />
              </div>
            )}
            <button onClick={() => handleStatusUpdate(statusModal)} className="btn-primary w-full">
              {nextStatusLabel(statusModal.Status ?? statusModal.status ?? 0)}
            </button>
          </div>
        )}
      </Modal>
    </div>
  );
}