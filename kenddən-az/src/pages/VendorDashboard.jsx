import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useApp } from '../context/AppContextAPI';
import { useToast } from '../components/shared/Toast';
import { StatusBadge, StatCard, Modal, Empty } from '../components/shared/UI';
import {
  Package, Plus, Edit2, Trash2, TrendingUp, ChevronRight, Check, Upload, Star, X,
  ShoppingBag, User, Phone, MapPin, FileText, Clock, XCircle, CheckCircle2, ChefHat, Truck,
} from 'lucide-react';
import { vendorsApi, productsApi, fileUrl } from '../services/api';
import { clsx } from 'clsx';

const TABS = ['Mağaza', 'Məhsullar', 'Sifarişlər', 'Maliyyə'];
const UNITS = ['kq', 'ədəd', 'l', 'paket', 'dəstə', 'q', 'litr'];
const MAX_IMAGES = 8;

// Sifariş statusları (VendorOrder.Status)
const STATUS_LABELS = ['Yeni', 'Qəbul edildi', 'Hazırlanır', 'Kuryerdə', 'Tamamlandı', 'Ləğv edildi'];
const STATUS_BADGE_CLASS = {
  0: 'bg-amber-100 text-amber-800',
  1: 'bg-blue-100 text-blue-800',
  2: 'bg-indigo-100 text-indigo-800',
  3: 'bg-purple-100 text-purple-800',
  4: 'bg-green-100 text-green-800',
  5: 'bg-red-100 text-red-700',
};
const NEXT_STATUS = { 0: 1, 1: 2, 2: 3, 3: 4 };
const NEXT_ACTION_LABEL = {
  0: 'Qəbul et',
  1: 'Hazırlamağa başla',
  2: 'Kuryerə təhvil verildi',
  3: 'Çatdırıldı (tamamla)',
};
const STATUS_ICONS = { 0: Clock, 1: CheckCircle2, 2: ChefHat, 3: Truck, 4: CheckCircle2, 5: XCircle };

export default function VendorDashboard() {
  const { currentUser, fetchNotifications } = useApp();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const toast = useToast();
  const [tab, setTab] = useState('Mağaza');

  const [vendor, setVendor] = useState(null);
  const [myProducts, setMyProducts] = useState([]);
  const [vendorOrders, setVendorOrders] = useState([]);
  const [payouts, setPayouts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);

  // Məhsul modalı
  const [productModal, setProductModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [payoutAmount, setPayoutAmount] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Sifariş modalı
  const [orderModal, setOrderModal] = useState(null);    // tam vendorOrder obyekti
  const [orderLoading, setOrderLoading] = useState(false);
  const [trackingInput, setTrackingInput] = useState('');
  const [statusUpdating, setStatusUpdating] = useState(false);

  // Şəkil state-ləri
  const [existingImages, setExistingImages] = useState([]);
  const [pendingFiles, setPendingFiles] = useState([]);
  const [imgUploading, setImgUploading] = useState(false);
  const fileInputRef = useRef(null);

  const emptyForm = { name: '', description: '', price: '', unit: 'kq', stockQuantity: '', minOrderQty: '1', shippingFee: '0', categoryId: '' };
  const [pForm, setPForm] = useState(emptyForm);
  const pSet = k => e => setPForm(f => ({ ...f, [k]: e.target.value }));

  // ═══════════════════════════════════════════════════════════
  //  Dashboard yüklə
  // ═══════════════════════════════════════════════════════════
  const loadDashboard = useCallback(async () => {
    try {
      const dashData = await vendorsApi.me();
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
      .then(d => setCategories(d.categories ?? d ?? []))
      .catch(() => {});
  }, [currentUser, loadDashboard]);

  // ═══════════════════════════════════════════════════════════
  //  Bildirişdən gəlmə: ?voId=... → həmin sifarişi modal kimi aç
  // ═══════════════════════════════════════════════════════════
  useEffect(() => {
    const voId = searchParams.get('voId');
    if (!voId || loading) return;

    // URL-i təmizlə (history-də qalmasın)
    setSearchParams({}, { replace: true });
    // Sifariş tabına keç
    setTab('Sifarişlər');
    // Modal-ı aç
    openOrderModal(voId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, loading]);

  useEffect(() => {
    return () => pendingFiles.forEach(p => URL.revokeObjectURL(p.previewUrl));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
  const commissionRate = vendor.CommissionRate ?? vendor.commissionRate ?? 10;

  const completedOrders = vendorOrders.filter(vo => (vo.Status ?? vo.status) === 4);
  const revenue    = completedOrders.reduce((s, vo) => s + Number(vo.SubTotal   ?? vo.subTotal   ?? 0), 0);
  const netRevenue = completedOrders.reduce((s, vo) => s + Number(vo.NetPayable ?? vo.netPayable ?? 0), 0);
  const pendingCount = vendorOrders.filter(vo => (vo.Status ?? vo.status) === 0).length;

  // ═══════════════════════════════════════════════════════════
  //  ŞƏKİL funksiyaları
  // ═══════════════════════════════════════════════════════════
  const clearPendingFiles = () => {
    pendingFiles.forEach(p => URL.revokeObjectURL(p.previewUrl));
    setPendingFiles([]);
  };

  const loadProductImages = async (productId) => {
    try {
      const r = await productsApi.listImages(productId);
      setExistingImages(r.images || []);
    } catch {
      setExistingImages([]);
    }
  };

  const handleFilesSelected = (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    const totalCount = existingImages.length + pendingFiles.length + files.length;
    if (totalCount > MAX_IMAGES) {
      toast.error(`Maksimum ${MAX_IMAGES} şəkil yükləyə bilərsiniz`);
      e.target.value = '';
      return;
    }
    const valid = [];
    for (const f of files) {
      if (!f.type.startsWith('image/')) { toast.error(`"${f.name}" şəkil deyil`); continue; }
      if (f.size > 5 * 1024 * 1024)     { toast.error(`"${f.name}" 5 MB-dan böyükdür`); continue; }
      valid.push({ file: f, previewUrl: URL.createObjectURL(f) });
    }
    setPendingFiles(prev => [...prev, ...valid]);
    e.target.value = '';
  };

  const removePendingFile = (idx) => {
    setPendingFiles(prev => {
      const next = [...prev];
      URL.revokeObjectURL(next[idx].previewUrl);
      next.splice(idx, 1);
      return next;
    });
  };

  const handleDeleteExistingImage = async (imageId) => {
    if (!editingProduct) return;
    const pid = editingProduct.ProductId ?? editingProduct.productId;
    if (!confirm('Bu şəkli silmək istəyirsiniz?')) return;
    try {
      await productsApi.deleteImage(pid, imageId);
      setExistingImages(prev => prev.filter(i => i.ImageId !== imageId));
      toast.info('Şəkil silindi');
    } catch (err) { toast.error(err.message || 'Şəkil silinmədi'); }
  };

  const handleSetPrimary = async (imageId) => {
    if (!editingProduct) return;
    const pid = editingProduct.ProductId ?? editingProduct.productId;
    try {
      await productsApi.setPrimaryImage(pid, imageId);
      setExistingImages(prev =>
        prev.map(i => ({ ...i, IsPrimary: i.ImageId === imageId ? 1 : 0 }))
           .sort((a, b) => (b.IsPrimary - a.IsPrimary) || (a.SortOrder - b.SortOrder))
      );
      toast.success('Əsas şəkil dəyişdi');
    } catch (err) { toast.error(err.message || 'Xəta baş verdi'); }
  };

  const uploadPendingFiles = async (productId) => {
    if (!pendingFiles.length) return;
    const files = pendingFiles.map(p => p.file);
    await productsApi.uploadImages(productId, files);
  };

  // ═══════════════════════════════════════════════════════════
  //  Məhsul modal
  // ═══════════════════════════════════════════════════════════
  const openAddProduct = () => {
    setEditingProduct(null);
    setPForm(emptyForm);
    setExistingImages([]);
    clearPendingFiles();
    setProductModal(true);
  };

  const openEditProduct = async (prod) => {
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
    clearPendingFiles();
    setExistingImages([]);
    setProductModal(true);
    const pid = prod.ProductId ?? prod.productId;
    await loadProductImages(pid);
  };

  const closeProductModal = () => {
    setProductModal(false);
    clearPendingFiles();
    setExistingImages([]);
    setEditingProduct(null);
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
      let productId;
      if (editingProduct) {
        productId = editingProduct.ProductId ?? editingProduct.productId;
        await productsApi.update(productId, body);
      } else {
        const data = await productsApi.create(body);
        productId = data.productId ?? data.ProductId;
      }
      if (pendingFiles.length > 0 && productId) {
        setImgUploading(true);
        try { await uploadPendingFiles(productId); }
        catch (imgErr) { toast.error(`Məhsul saxlandı, amma şəkillər yüklənmədi: ${imgErr.message}`); }
        finally { setImgUploading(false); }
      }
      toast.success(editingProduct ? 'Məhsul yeniləndi' : 'Məhsul əlavə edildi');
      await loadDashboard();
      closeProductModal();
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
    } catch (err) { toast.error(err.message || 'Xəta baş verdi'); }
  };

  // ═══════════════════════════════════════════════════════════
  //  SİFARİŞ MODAL
  // ═══════════════════════════════════════════════════════════
  const openOrderModal = async (voId) => {
    setOrderLoading(true);
    setOrderModal({ _loading: true }); // loader görsət
    try {
      const data = await vendorsApi.getOrder(voId);
      const vo = data.vendorOrder || data;
      setOrderModal(vo);
      setTrackingInput(vo.TrackingCode ?? vo.trackingCode ?? '');
    } catch (err) {
      toast.error(err.message || 'Sifariş məlumatları alınmadı');
      setOrderModal(null);
    } finally {
      setOrderLoading(false);
    }
  };

  const closeOrderModal = () => {
    setOrderModal(null);
    setTrackingInput('');
  };

  const handleAdvanceStatus = async (toCancel = false) => {
    if (!orderModal) return;
    const voId = orderModal.VendorOrderId ?? orderModal.vendorOrderId;
    const current = orderModal.Status ?? orderModal.status ?? 0;
    const next = toCancel ? 5 : NEXT_STATUS[current];
    if (next === undefined) return;

    const confirmMsg = toCancel
      ? 'Bu sifarişi ləğv etmək istədiyinizə əminsiniz?'
      : `Sifariş "${STATUS_LABELS[next]}" vəziyyətinə keçəcək. Davam?`;
    if (!confirm(confirmMsg)) return;

    setStatusUpdating(true);
    try {
      await vendorsApi.updateStatus(voId, {
        status: next,
        trackingCode: trackingInput || undefined,
      });
      toast.success(`Status yeniləndi: ${STATUS_LABELS[next]}`);
      await loadDashboard();
      // Modal-ı yenilə
      await openOrderModal(voId);
      // Alıcıya bildiriş gedir, özümüzü də yenilə
      fetchNotifications?.();
    } catch (err) {
      toast.error(err.message || 'Status yenilənmədi');
    } finally {
      setStatusUpdating(false);
    }
  };

  const handlePayoutRequest = async () => {
    if (!payoutAmount || parseFloat(payoutAmount) <= 0) {
      toast.error('Məbləğ daxil edin');
      return;
    }
    try {
      await vendorsApi.requestPayout({ amount: parseFloat(payoutAmount) });
      toast.success('Ödəniş sorğusu göndərildi');
      setPayoutAmount('');
      await loadDashboard();
    } catch (err) { toast.error(err.message || 'Xəta baş verdi'); }
  };

  const totalImagesInForm = existingImages.length + pendingFiles.length;

  // Modal-da göstərmək üçün ünvan parse
  const parsedAddress = (() => {
    if (!orderModal || orderModal._loading) return null;
    try {
      const snap = orderModal.DeliverySnapshot ?? orderModal.deliverySnapshot;
      return snap ? JSON.parse(snap) : null;
    } catch { return null; }
  })();

  return (
    <div className="max-w-6xl mx-auto px-4 py-6">
      {/* Başlıq */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="font-display text-2xl font-bold text-bark">{storeName}</h1>
          <p className="text-sm text-earth-500">{region} · Komissiya: {commissionRate}%</p>
        </div>
        <StatusBadge status={status === 1 ? 'active' : 'pending'} />
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <StatCard icon={<Package size={18} />} label="Məhsul" value={myProducts.length} />
        <StatCard icon={<TrendingUp size={18} />} label="Sifariş" value={vendorOrders.length} />
        <StatCard icon={<TrendingUp size={18} />} label="Gəlir" value={`${revenue.toFixed(2)} ₼`} />
        <StatCard icon={<TrendingUp size={18} />} label="Net" value={`${netRevenue.toFixed(2)} ₼`} />
      </div>

      {/* Tabs */}
      <div className="flex gap-2 mb-6 border-b border-earth-100 overflow-x-auto">
        {TABS.map(t => (
          <button key={t} onClick={() => setTab(t)}
            className={clsx('px-4 py-2 text-sm font-medium whitespace-nowrap border-b-2 transition-colors -mb-px',
              tab === t ? 'border-forest-600 text-forest-700' : 'border-transparent text-earth-500 hover:text-bark')}>
            {t}
            {t === 'Sifarişlər' && pendingCount > 0 && (
              <span className="ml-1 badge bg-red-100 text-red-700 text-[10px]">{pendingCount}</span>
            )}
          </button>
        ))}
      </div>

      {/* ═══════════ Məhsullar tabı ═══════════ */}
      {tab === 'Məhsullar' && (
        <div>
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-bark">Məhsullar ({myProducts.length})</h2>
            <button onClick={openAddProduct} className="btn-primary flex items-center gap-1.5 text-sm">
              <Plus size={14} /> Əlavə et
            </button>
          </div>
          {myProducts.length === 0 ? (
            <Empty icon="📦" message="Hələ məhsul yoxdur" sub="İlk məhsulunuzu əlavə edin" />
          ) : (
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
                    const pid   = prod.ProductId     ?? prod.productId     ?? '';
                    const name  = prod.Name          ?? prod.name          ?? '';
                    const price = prod.Price         ?? prod.price         ?? 0;
                    const unit  = prod.Unit          ?? prod.unit          ?? '';
                    const stock = prod.StockQuantity ?? prod.stockQuantity ?? 0;
                    const img   = prod.PrimaryImage  ?? prod.images?.[0];
                    return (
                      <tr key={pid} className="border-b border-earth-50 last:border-0 hover:bg-earth-50/50">
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-lg overflow-hidden bg-earth-50 flex-shrink-0">
                              {img
                                ? <img src={fileUrl(img)} alt={name} className="w-full h-full object-cover" />
                                : <div className="w-full h-full flex items-center justify-center text-lg">🌿</div>}
                            </div>
                            <span className="font-medium text-bark">{name}</span>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-earth-600 hidden md:table-cell">{Number(price).toFixed(2)} ₼/{unit}</td>
                        <td className="py-3 px-4 text-earth-600 hidden md:table-cell">{stock}</td>
                        <td className="py-3 px-4 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <button onClick={() => openEditProduct(prod)}
                              className="p-1.5 rounded-lg hover:bg-earth-100 text-earth-500 hover:text-bark transition-colors">
                              <Edit2 size={14} />
                            </button>
                            <button onClick={() => handleDeleteProduct(pid)}
                              className="p-1.5 rounded-lg hover:bg-red-50 text-earth-400 hover:text-red-500 transition-colors">
                              <Trash2 size={14} />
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

      {/* ═══════════ Sifarişlər tabı ═══════════ */}
      {tab === 'Sifarişlər' && (
        <div className="space-y-3">
          <h2 className="font-semibold text-bark">Sifarişlər ({vendorOrders.length})</h2>
          {vendorOrders.length === 0 ? (
            <Empty icon="📦" message="Hələ sifariş yoxdur" />
          ) : vendorOrders.map(vo => {
            const voId       = vo.VendorOrderId ?? vo.vendorOrderId;
            const onum       = vo.OrderNumber   ?? vo.orderNumber   ?? '—';
            const subTot     = Number(vo.SubTotal ?? vo.subTotal ?? 0);
            const s          = vo.Status ?? vo.status ?? 0;
            const customer   = vo.CustomerName ?? vo.customerName ?? '—';
            const createdAt  = vo.OrderCreatedAt ?? vo.orderCreatedAt ?? vo.UpdatedAt ?? vo.updatedAt;
            const Icon       = STATUS_ICONS[s] || Package;
            const itemCount  = (vo.items || []).length;
            const isPending  = s === 0;

            return (
              <div
                key={voId}
                onClick={() => openOrderModal(voId)}
                className={clsx(
                  'card p-4 cursor-pointer hover:shadow-md transition-all',
                  isPending && 'border-amber-200 bg-amber-50/30'
                )}
              >
                <div className="flex items-start gap-3">
                  <div className={clsx('w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0',
                    s === 0 ? 'bg-amber-100 text-amber-700' :
                    s === 4 ? 'bg-green-100 text-green-700' :
                    s === 5 ? 'bg-red-100 text-red-600' :
                    'bg-blue-100 text-blue-700')}>
                    <Icon size={16} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <p className="font-mono text-sm font-medium text-bark truncate">{onum}</p>
                      <span className={clsx('badge text-[10px] flex-shrink-0', STATUS_BADGE_CLASS[s])}>
                        {STATUS_LABELS[s]}
                      </span>
                    </div>
                    <p className="text-xs text-earth-500 truncate">
                      <User size={10} className="inline mr-1" /> {customer}
                      <span className="mx-1.5">·</span>
                      {itemCount} məhsul
                    </p>
                    <div className="flex items-center justify-between mt-2">
                      <p className="text-[11px] text-earth-400">
                        {createdAt ? new Date(createdAt).toLocaleString('az-AZ', { dateStyle: 'short', timeStyle: 'short' }) : ''}
                      </p>
                      <p className="font-bold text-bark text-sm">{subTot.toFixed(2)} ₼</p>
                    </div>
                  </div>
                  <ChevronRight size={16} className="text-earth-300 mt-2 flex-shrink-0" />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ═══════════ Maliyyə tabı ═══════════ */}
      {tab === 'Maliyyə' && (
        <div className="space-y-6">
          <div className="card p-5">
            <h3 className="font-semibold text-bark mb-3">Ödəniş tələb et</h3>
            <div className="flex gap-2">
              <input type="number" min="1" step="0.01" value={payoutAmount}
                onChange={e => setPayoutAmount(e.target.value)}
                className="input-field flex-1" placeholder="Məbləğ (₼)" />
              <button onClick={handlePayoutRequest} className="btn-primary">Göndər</button>
            </div>
          </div>
          <div>
            <h3 className="font-semibold text-bark mb-3">Keçmiş ödənişlər ({payouts.length})</h3>
            {payouts.length === 0 ? <Empty icon="💰" message="Hələ ödəniş yoxdur" />
              : payouts.map(p => {
                const pStatus = p.Status ?? p.status;
                return (
                  <div key={p.PayoutId ?? p.payoutId} className="card p-3 flex items-center gap-3 mb-2">
                    <div className="flex-1">
                      <p className="font-medium text-bark">{Number(p.Amount ?? p.amount ?? 0).toFixed(2)} ₼</p>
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

      {/* ═══════════ Mağaza tabı ═══════════ */}
      {tab === 'Mağaza' && (
        <div className="card p-5">
          <h3 className="font-semibold text-bark mb-3">Mağaza məlumatları</h3>
          <p className="text-sm text-earth-600">Mağaza adı: <strong>{storeName}</strong></p>
          <p className="text-sm text-earth-600">Bölgə: {region}</p>
          <p className="text-sm text-earth-600">Komissiya: {commissionRate}%</p>
          <p className="text-sm text-earth-600">Ümumi satış: {Number(vendor.TotalSales ?? 0).toFixed(2)} ₼</p>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════ */}
      {/*  MƏHSUL MODAL                                           */}
      {/* ═══════════════════════════════════════════════════════ */}
      <Modal open={productModal} onClose={closeProductModal}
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

          {/* Şəkillər */}
          <div className="pt-2 border-t border-earth-100">
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs text-earth-500">Şəkillər ({totalImagesInForm}/{MAX_IMAGES})</label>
              <button type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={totalImagesInForm >= MAX_IMAGES || imgUploading}
                className="text-xs flex items-center gap-1 text-forest-600 hover:text-forest-700 disabled:opacity-40 disabled:cursor-not-allowed">
                <Upload size={13} /> Şəkil seç
              </button>
              <input ref={fileInputRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif"
                multiple hidden onChange={handleFilesSelected} />
            </div>
            {totalImagesInForm === 0 ? (
              <button type="button" onClick={() => fileInputRef.current?.click()}
                className="w-full border-2 border-dashed border-earth-200 rounded-xl py-8 flex flex-col items-center gap-2 hover:border-forest-400 hover:bg-forest-50/30 transition-colors">
                <Upload size={22} className="text-earth-400" />
                <span className="text-xs text-earth-500">Şəkil əlavə et (max {MAX_IMAGES} ədəd, 5 MB)</span>
                <span className="text-[10px] text-earth-400">JPG, PNG, WebP, GIF</span>
              </button>
            ) : (
              <div className="grid grid-cols-4 gap-2">
                {existingImages.map(img => (
                  <div key={img.ImageId}
                    className={clsx('relative aspect-square rounded-xl overflow-hidden border-2 group',
                      img.IsPrimary ? 'border-forest-500' : 'border-earth-100')}>
                    <img src={fileUrl(img.ImageUrl)} alt="" className="w-full h-full object-cover" />
                    {img.IsPrimary ? (
                      <span className="absolute top-1 left-1 bg-forest-600 text-white text-[9px] px-1.5 py-0.5 rounded-full flex items-center gap-0.5">
                        <Star size={8} className="fill-white" /> Əsas
                      </span>
                    ) : (
                      <button type="button" onClick={() => handleSetPrimary(img.ImageId)} title="Əsas şəkil et"
                        className="absolute top-1 left-1 bg-white/90 hover:bg-white text-earth-600 hover:text-forest-600 p-1 rounded-full opacity-0 group-hover:opacity-100 transition-opacity">
                        <Star size={10} />
                      </button>
                    )}
                    <button type="button" onClick={() => handleDeleteExistingImage(img.ImageId)} title="Sil"
                      className="absolute top-1 right-1 bg-white/90 hover:bg-red-500 text-earth-600 hover:text-white p-1 rounded-full opacity-0 group-hover:opacity-100 transition-opacity">
                      <X size={10} />
                    </button>
                  </div>
                ))}
                {pendingFiles.map((p, idx) => (
                  <div key={idx} className="relative aspect-square rounded-xl overflow-hidden border-2 border-dashed border-amber-300 group">
                    <img src={p.previewUrl} alt="" className="w-full h-full object-cover opacity-90" />
                    <span className="absolute top-1 left-1 bg-amber-400 text-white text-[9px] px-1.5 py-0.5 rounded-full">Yeni</span>
                    <button type="button" onClick={() => removePendingFile(idx)}
                      className="absolute top-1 right-1 bg-white/90 hover:bg-red-500 text-earth-600 hover:text-white p-1 rounded-full opacity-0 group-hover:opacity-100 transition-opacity">
                      <X size={10} />
                    </button>
                  </div>
                ))}
                {totalImagesInForm < MAX_IMAGES && (
                  <button type="button" onClick={() => fileInputRef.current?.click()}
                    className="aspect-square rounded-xl border-2 border-dashed border-earth-200 hover:border-forest-400 hover:bg-forest-50/30 flex flex-col items-center justify-center gap-1 transition-colors">
                    <Plus size={18} className="text-earth-400" />
                    <span className="text-[10px] text-earth-400">Əlavə et</span>
                  </button>
                )}
              </div>
            )}
            {imgUploading && (
              <p className="text-xs text-forest-600 mt-2 flex items-center gap-2">
                <span className="w-3 h-3 border-2 border-forest-600/30 border-t-forest-600 rounded-full animate-spin" />
                Şəkillər yüklənir...
              </p>
            )}
          </div>

          <div className="flex gap-3 pt-2">
            <button type="button" onClick={closeProductModal} className="btn-secondary flex-1">Ləğv et</button>
            <button type="submit" disabled={submitting || imgUploading} className="btn-primary flex-1">
              {submitting || imgUploading ? 'Saxlanılır...' : editingProduct ? 'Yenilə' : 'Əlavə et'}
            </button>
          </div>
        </form>
      </Modal>

      {/* ═══════════════════════════════════════════════════════ */}
      {/*  SİFARİŞ MODALI                                         */}
      {/* ═══════════════════════════════════════════════════════ */}
      <Modal open={!!orderModal} onClose={closeOrderModal} title="Sifariş detalları" size="lg">
        {!orderModal ? null : orderLoading || orderModal._loading ? (
          <div className="py-10 text-center">
            <span className="inline-block w-6 h-6 border-3 border-forest-300 border-t-forest-600 rounded-full animate-spin" />
            <p className="text-sm text-earth-500 mt-3">Yüklənir...</p>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Başlıq: sifariş nömrəsi + status */}
            {(() => {
              const s        = orderModal.Status ?? orderModal.status ?? 0;
              const onum     = orderModal.OrderNumber ?? orderModal.orderNumber;
              const Icon     = STATUS_ICONS[s] || Package;
              const customer = orderModal.CustomerName ?? orderModal.customerName;
              const phone    = orderModal.CustomerPhone ?? orderModal.customerPhone;
              const email    = orderModal.CustomerEmail ?? orderModal.customerEmail;
              const sub      = Number(orderModal.SubTotal ?? orderModal.subTotal ?? 0);
              const ship     = Number(orderModal.ShippingFee ?? orderModal.shippingFee ?? 0);
              const note     = orderModal.Note ?? orderModal.note;
              const tracking = orderModal.TrackingCode ?? orderModal.trackingCode;
              const createdAt = orderModal.OrderCreatedAt ?? orderModal.orderCreatedAt;
              const items    = orderModal.items || [];

              return (
                <>
                  <div className="flex items-start justify-between gap-3 pb-3 border-b border-earth-100">
                    <div>
                      <p className="font-mono text-base font-bold text-forest-700">{onum}</p>
                      <p className="text-xs text-earth-400 mt-0.5">
                        {createdAt ? new Date(createdAt).toLocaleString('az-AZ') : ''}
                      </p>
                    </div>
                    <span className={clsx('badge text-xs flex items-center gap-1', STATUS_BADGE_CLASS[s])}>
                      <Icon size={11} /> {STATUS_LABELS[s]}
                    </span>
                  </div>

                  {/* Alıcı məlumatları */}
                  <div className="bg-earth-50 rounded-xl p-3 space-y-1.5">
                    <div className="flex items-center gap-2 text-sm">
                      <User size={13} className="text-earth-400" />
                      <span className="font-medium text-bark">{customer || '—'}</span>
                    </div>
                    {phone && (
                      <div className="flex items-center gap-2 text-sm">
                        <Phone size={13} className="text-earth-400" />
                        <a href={`tel:${phone}`} className="text-forest-600 hover:underline">{phone}</a>
                      </div>
                    )}
                    {email && (
                      <div className="text-xs text-earth-500">{email}</div>
                    )}
                  </div>

                  {/* Ünvan */}
                  {parsedAddress && (
                    <div className="bg-earth-50 rounded-xl p-3">
                      <div className="flex items-start gap-2 text-sm">
                        <MapPin size={13} className="text-earth-400 mt-0.5" />
                        <div>
                          <p className="text-bark">
                            {parsedAddress.Region ?? parsedAddress.region}
                            {(parsedAddress.City ?? parsedAddress.city) && `, ${parsedAddress.City ?? parsedAddress.city}`}
                          </p>
                          <p className="text-xs text-earth-500">
                            {parsedAddress.AddressLine ?? parsedAddress.addressLine}
                            {(parsedAddress.PostalCode ?? parsedAddress.postalCode) && ` · ${parsedAddress.PostalCode ?? parsedAddress.postalCode}`}
                          </p>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Qeyd */}
                  {note && (
                    <div className="bg-amber-50 border border-amber-200 rounded-xl p-3">
                      <div className="flex items-start gap-2 text-sm">
                        <FileText size={13} className="text-amber-600 mt-0.5" />
                        <p className="text-amber-800">{note}</p>
                      </div>
                    </div>
                  )}

                  {/* Məhsullar */}
                  <div>
                    <p className="text-xs font-medium text-earth-500 mb-2">Məhsullar ({items.length})</p>
                    <div className="space-y-1.5">
                      {items.map(it => (
                        <div key={it.OrderItemId ?? it.orderItemId} className="flex items-center justify-between text-sm py-1.5 px-2 rounded-lg hover:bg-earth-50">
                          <div className="flex-1 min-w-0">
                            <p className="text-bark truncate">{it.ProductName ?? it.productName}</p>
                            <p className="text-[11px] text-earth-500">
                              {Number(it.Quantity ?? it.quantity)} {it.Unit ?? it.unit} × {Number(it.UnitPrice ?? it.unitPrice).toFixed(2)} ₼
                            </p>
                          </div>
                          <p className="font-medium text-bark text-sm">
                            {Number(it.LineTotal ?? it.lineTotal ?? (Number(it.UnitPrice ?? 0) * Number(it.Quantity ?? 0))).toFixed(2)} ₼
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Cəmi */}
                  <div className="border-t border-earth-100 pt-3 space-y-1">
                    <div className="flex justify-between text-sm">
                      <span className="text-earth-500">Məhsullar</span>
                      <span className="text-bark">{sub.toFixed(2)} ₼</span>
                    </div>
                    {ship > 0 && (
                      <div className="flex justify-between text-sm">
                        <span className="text-earth-500">Çatdırılma</span>
                        <span className="text-bark">{ship.toFixed(2)} ₼</span>
                      </div>
                    )}
                    <div className="flex justify-between font-bold text-bark pt-1 border-t border-earth-50">
                      <span>Cəmi</span>
                      <span className="font-display text-lg">{(sub + ship).toFixed(2)} ₼</span>
                    </div>
                  </div>

                  {/* İzləmə kodu (status=2 və 3 üçün) */}
                  {(s === 2 || s === 3) && (
                    <div>
                      <label className="text-xs text-earth-500 mb-1 block">İzləmə kodu (opsional)</label>
                      <input
                        type="text"
                        value={trackingInput}
                        onChange={e => setTrackingInput(e.target.value)}
                        className="input-field"
                        placeholder="TR123456789"
                      />
                      {tracking && tracking !== trackingInput && (
                        <p className="text-[11px] text-earth-400 mt-1">Hazırkı: {tracking}</p>
                      )}
                    </div>
                  )}

                  {/* Əməliyyatlar */}
                  <div className="flex gap-2 pt-2 border-t border-earth-100">
                    {s < 4 && s !== 5 && (
                      <button
                        onClick={() => handleAdvanceStatus(true)}
                        disabled={statusUpdating}
                        className="px-4 py-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 text-sm font-medium transition-colors disabled:opacity-50 flex items-center gap-1.5"
                      >
                        <XCircle size={14} /> Ləğv et
                      </button>
                    )}
                    <div className="flex-1" />
                    <button onClick={closeOrderModal} className="btn-secondary text-sm">
                      Bağla
                    </button>
                    {NEXT_STATUS[s] !== undefined && (
                      <button
                        onClick={() => handleAdvanceStatus(false)}
                        disabled={statusUpdating}
                        className="btn-primary text-sm flex items-center gap-1.5"
                      >
                        {statusUpdating
                          ? <span className="w-3.5 h-3.5 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                          : <Check size={14} />}
                        {NEXT_ACTION_LABEL[s]}
                      </button>
                    )}
                  </div>
                </>
              );
            })()}
          </div>
        )}
      </Modal>
    </div>
  );
}