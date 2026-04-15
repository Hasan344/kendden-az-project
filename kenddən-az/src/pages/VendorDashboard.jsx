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
      // ─── DÜZƏLIŞ ────────────────────────────────────────────────────────
      // Köhnə kod: vendorsApi.me() → eyni endpoint → { vendorOrders, payouts }
      //            vendor field-i yox idi → setVendor(undefined) → "tapılmadı"
      //
      // Yeni: GET /api/vendors/me/dashboard artıq { vendor, vendorOrders, payouts }
      //       qaytarır — hamısını bir yerə yığdıq
      // ────────────────────────────────────────────────────────────────────
      const dashData = await vendorsApi.myOrders(); // GET /api/vendors/me/dashboard

      const v = dashData.vendor ?? null;
      setVendor(v);
      setVendorOrders(dashData.vendorOrders ?? dashData.orders ?? []);
      setPayouts(dashData.payouts ?? []);

      if (v) {
        const vendorId = v.VendorId ?? v.vendorId;
        const prods = await productsApi.list({ vendorId });
        setMyProducts(prods.products || []);
      }
    } catch (err) {
      console.error('loadDashboard error:', err);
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
      <button onClick={() => navigate('/become-vendor')} className="btn-primary mt-4">Satıcı ol</button>
    </div>
  );

  const storeName      = vendor.StoreName      ?? vendor.storeName      ?? '';
  const region         = vendor.Region         ?? vendor.region         ?? '';
  const status         = vendor.Status         ?? vendor.status         ?? 0;
  const commissionRate = vendor.CommissionRate  ?? vendor.commissionRate ?? 10;

  const completedOrders = vendorOrders.filter(vo => (vo.Status ?? vo.status) === 4);
  const revenue    = completedOrders.reduce((s, vo) => s + Number(vo.SubTotal   ?? vo.subTotal   ?? 0), 0);
  const netRevenue = completedOrders.reduce((s, vo) => s + Number(vo.NetPayable ?? vo.netPayable ?? 0), 0);
  const pendingCount = vendorOrders.filter(vo => (vo.Status ?? vo.status) === 0).length;

  const openAddProduct = () => { setEditingProduct(null); setPForm(emptyForm); setProductModal(true); };
  const openEditProduct = (prod) => {
    setEditingProduct(prod);
    setPForm({
      name:          prod.Name          ?? prod.name          ?? '',
      description:   prod.Description   ?? prod.description   ?? '',
      price:         prod.Price         ?? prod.price         ?? '',
      unit:          prod.Unit          ?? prod.unit          ?? 'kq',
      stockQuantity: prod.StockQuantity ?? prod.stockQuantity ?? '',
      minOrderQty:   prod.MinOrderQty   ?? prod.minOrderQty   ?? '1',
      shippingFee:   prod.ShippingFee   ?? prod.shippingFee   ?? '0',
      categoryId:    prod.CategoryId    ?? prod.categoryId    ?? '',
    });
    setProductModal(true);
  };

  const handleProductSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const body = {
        name:          pForm.name,
        description:   pForm.description,
        price:         parseFloat(pForm.price),
        unit:          pForm.unit,
        stockQuantity: parseFloat(pForm.stockQuantity),
        minOrderQty:   parseFloat(pForm.minOrderQty),
        shippingFee:   parseFloat(pForm.shippingFee || 0),
        categoryId:    parseInt(pForm.categoryId),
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
          <p className="text-earth-500 text-sm">
            {region} •{' '}
            {status === 1
              ? <span className="text-forest-600 font-medium">Aktiv</span>
              : status === 0
              ? <span className="text-amber-600 font-medium">Təsdiq gözlənilir</span>
              : <span className="text-red-500 font-medium">Bloklanmış</span>}
            {' '}• Komissiya: {commissionRate}%
          </p>
        </div>
      </div>

      {status === 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 mb-6 text-sm text-amber-800">
          ⏳ Mağazanız admin tərəfindən hələ təsdiqlənməyib. Təsdiqləndikdən sonra aktiv olacaq.
        </div>
      )}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <StatCard label="Ümumi gəlir"   value={`${revenue.toFixed(2)} ₼`}    icon={<TrendingUp size={18}/>} />
        <StatCard label="Xalis gəlir"   value={`${netRevenue.toFixed(2)} ₼`} icon={<TrendingUp size={18}/>} />
        <StatCard label="Gözləyən sif." value={pendingCount}                  icon={<Package size={18}/>}   />
        <StatCard label="Məhsul sayı"   value={myProducts.length}             icon={<Package size={18}/>}   />
      </div>

      <div className="flex gap-1 mb-6 bg-earth-100/60 p-1 rounded-2xl w-fit overflow-x-auto">
        {TABS.map(t => (
          <button key={t} onClick={() => setTab(t)}
            className={clsx('px-5 py-2 rounded-xl text-sm font-medium transition-all whitespace-nowrap',
              tab === t ? 'bg-white text-bark shadow-sm' : 'text-earth-500 hover:text-bark')}>
            {t}
          </button>
        ))}
      </div>

      {tab === 'Mağaza' && (
        <div className="card p-6 space-y-3">
          <h2 className="font-semibold text-bark mb-1">Mağaza məlumatları</h2>
          {[
            ['Mağaza adı', storeName],
            ['Bölgə', region],
            ['VÖEN', vendor.VOEN ?? vendor.voen ?? '—'],
            ['IBAN', vendor.BankIBAN ?? vendor.bankIBAN ?? '—'],
            ['Komissiya', `${commissionRate}%`],
          ].map(([label, val]) => (
            <div key={label} className="flex justify-between text-sm py-2 border-b border-earth-50 last:border-0">
              <span className="text-earth-500">{label}</span>
              <span className="text-bark font-medium">{val}</span>
            </div>
          ))}
        </div>
      )}

      {tab === 'Məhsullar' && (
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <h2 className="font-semibold text-bark">Məhsullarım ({myProducts.length})</h2>
            <button onClick={openAddProduct} className="btn-primary flex items-center gap-1.5 text-sm px-4 py-2">
              <Plus size={16}/> Məhsul əlavə et
            </button>
          </div>
          {myProducts.length === 0
            ? <Empty icon="📦" message="Hələ məhsul yoxdur" sub="İlk məhsulunuzu əlavə edin" />
            : (
              <div className="card overflow-hidden">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-earth-50 border-b border-earth-100">
                      <th className="text-left py-3 px-4 text-xs font-medium text-earth-500">Məhsul</th>
                      <th className="text-left py-3 px-4 text-xs font-medium text-earth-500 hidden md:table-cell">Qiymət</th>
                      <th className="text-left py-3 px-4 text-xs font-medium text-earth-500 hidden md:table-cell">Stok</th>
                      <th className="text-right py-3 px-4 text-xs font-medium text-earth-500">Əməliyyat</th>
                    </tr>
                  </thead>
                  <tbody>
                    {myProducts.map(prod => {
                      const pid   = prod.ProductId      ?? prod.productId      ?? '';
                      const name  = prod.Name           ?? prod.name           ?? '';
                      const price = prod.Price          ?? prod.price          ?? 0;
                      const unit  = prod.Unit           ?? prod.unit           ?? '';
                      const stock = prod.StockQuantity  ?? prod.stockQuantity  ?? 0;
                      return (
                        <tr key={pid} className="border-b border-earth-50 last:border-0 hover:bg-earth-50/50">
                          <td className="py-3 px-4 font-medium text-bark">{name}</td>
                          <td className="py-3 px-4 text-earth-600 hidden md:table-cell">{Number(price).toFixed(2)} ₼/{unit}</td>
                          <td className="py-3 px-4 text-earth-600 hidden md:table-cell">{stock}</td>
                          <td className="py-3 px-4 text-right">
                            <div className="flex items-center justify-end gap-2">
                              <button onClick={() => openEditProduct(prod)}
                                className="p-1.5 rounded-lg hover:bg-earth-100 text-earth-500 hover:text-bark transition-colors">
                                <Edit2 size={14}/>
                              </button>
                              <button onClick={() => handleDeleteProduct(pid)}
                                className="p-1.5 rounded-lg hover:bg-red-50 text-earth-400 hover:text-red-500 transition-colors">
                                <Trash2 size={14}/>
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
        </div>
      )}

      {tab === 'Sifarişlər' && (
        <div className="space-y-3">
          <h2 className="font-semibold text-bark">Sifarişlər ({vendorOrders.length})</h2>
          {vendorOrders.length === 0
            ? <Empty icon="📋" message="Hələ sifariş yoxdur" />
            : vendorOrders.map(vo => {
              const voId = vo.VendorOrderId ?? vo.vendorOrderId;
              const s    = vo.Status ?? vo.status ?? 0;
              const next = nextStatusLabel(s);
              return (
                <div key={voId} className="card p-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-medium text-bark">Sifariş #{(voId || '').slice(0,8)}</span>
                    <StatusBadge status={s} />
                  </div>
                  <div className="text-xs text-earth-500 mb-3">
                    {(vo.items || []).map(i => `${i.ProductName} x${i.Quantity}`).join(', ')}
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-bark">{Number(vo.SubTotal ?? vo.subTotal ?? 0).toFixed(2)} ₼</span>
                    {next && (
                      <button onClick={() => setStatusModal(vo)}
                        className="text-xs btn-primary px-3 py-1.5 flex items-center gap-1">
                        {next} <ChevronRight size={12}/>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
        </div>
      )}

      {tab === 'Maliyyə' && (
        <div className="space-y-4">
          <div className="card p-5">
            <h3 className="font-semibold text-bark mb-3">Ödəniş tələbi</h3>
            <div className="flex gap-3">
              <input type="number" min="1" step="0.01" value={payoutAmount}
                onChange={e => setPayoutAmount(e.target.value)}
                placeholder="Məbləğ (₼)" className="input-field flex-1" />
              <button onClick={handlePayout} className="btn-primary px-5">Tələb et</button>
            </div>
          </div>
          <div className="space-y-2">
            <h3 className="font-semibold text-bark">Ödəniş tarixi</h3>
            {payouts.length === 0
              ? <Empty icon="💰" message="Hələ ödəniş yoxdur" />
              : payouts.map(p => {
                const pid     = p.PayoutId ?? p.payoutId;
                const pStatus = p.Status   ?? p.status ?? 'pending';
                return (
                  <div key={pid} className="card p-4 flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-bark">{Number(p.Amount ?? p.amount ?? 0).toFixed(2)} ₼</p>
                      <p className="text-xs text-earth-400">{new Date(p.RequestedAt ?? p.requestedAt).toLocaleDateString('az')}</p>
                    </div>
                    <span className={clsx('badge text-xs',
                      pStatus === 'paid' ? 'bg-green-100 text-green-800' : 'bg-amber-100 text-amber-800')}>
                      {pStatus === 'paid' ? 'Ödənilib' : 'Gözləyir'}
                    </span>
                  </div>
                );
              })}
          </div>
        </div>
      )}

      {/* Məhsul modal */}
      <Modal open={productModal} onClose={() => setProductModal(false)}
        title={editingProduct ? 'Məhsulu düzəlt' : 'Yeni məhsul'}>
        <form onSubmit={handleProductSubmit} className="space-y-3">
          <div>
            <label className="text-xs text-earth-500 mb-1 block">Ad *</label>
            <input value={pForm.name} onChange={pSet('name')} className="input-field" required />
          </div>
          <div>
            <label className="text-xs text-earth-500 mb-1 block">Açıqlama</label>
            <textarea value={pForm.description} onChange={pSet('description')} className="input-field resize-none" rows={2} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-earth-500 mb-1 block">Qiymət (₼) *</label>
              <input type="number" step="0.01" min="0" value={pForm.price} onChange={pSet('price')} className="input-field" required />
            </div>
            <div>
              <label className="text-xs text-earth-500 mb-1 block">Vahid</label>
              <select value={pForm.unit} onChange={pSet('unit')} className="input-field">
                {UNITS.map(u => <option key={u} value={u}>{u}</option>)}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-earth-500 mb-1 block">Stok</label>
              <input type="number" min="0" value={pForm.stockQuantity} onChange={pSet('stockQuantity')} className="input-field" />
            </div>
            <div>
              <label className="text-xs text-earth-500 mb-1 block">Min. sifariş</label>
              <input type="number" min="0.1" step="0.1" value={pForm.minOrderQty} onChange={pSet('minOrderQty')} className="input-field" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-earth-500 mb-1 block">Çatdırılma (₼)</label>
              <input type="number" min="0" step="0.01" value={pForm.shippingFee} onChange={pSet('shippingFee')} className="input-field" />
            </div>
            <div>
              <label className="text-xs text-earth-500 mb-1 block">Kateqoriya *</label>
              <select value={pForm.categoryId} onChange={pSet('categoryId')} className="input-field" required>
                <option value="">Seçin...</option>
                {categories.map(c => (
                  <option key={c.CategoryId ?? c.categoryId} value={c.CategoryId ?? c.categoryId}>
                    {c.Icon} {c.Name ?? c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex gap-3 pt-2">
            <button type="button" onClick={() => setProductModal(false)} className="btn-secondary flex-1">Ləğv et</button>
            <button type="submit" disabled={submitting} className="btn-primary flex-1">
              {submitting ? 'Saxlanılır...' : editingProduct ? 'Yenilə' : 'Əlavə et'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Status modal */}
      <Modal open={!!statusModal} onClose={() => setStatusModal(null)} title="Sifarişi yenilə">
        {statusModal && (
          <div className="space-y-3">
            <p className="text-sm text-earth-600">
              Status: <strong>{nextStatusLabel(statusModal.Status ?? statusModal.status ?? 0)}</strong>
            </p>
            <div>
              <label className="text-xs text-earth-500 mb-1 block">İzləmə kodu (opsional)</label>
              <input value={trackingInput} onChange={e => setTrackingInput(e.target.value)}
                className="input-field" placeholder="TR123456789" />
            </div>
            <div className="flex gap-3">
              <button onClick={() => setStatusModal(null)} className="btn-secondary flex-1">Ləğv et</button>
              <button onClick={() => handleStatusUpdate(statusModal)} className="btn-primary flex-1 flex items-center justify-center gap-1">
                <Check size={15}/> Təsdiqlə
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}