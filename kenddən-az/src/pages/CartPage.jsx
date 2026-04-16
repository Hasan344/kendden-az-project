import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Trash2, Plus, Minus, ShoppingBag, MapPin, ChevronRight } from 'lucide-react';
import { useApp } from '../context/AppContextAPI';
import { useToast } from '../components/shared/Toast';
import { Modal, Empty } from '../components/shared/UI';
import { productsApi, fileUrl } from '../services/api';
import { clsx } from 'clsx';

const PAYMENT_METHODS = [
  { id: 'cash_on_delivery', label: 'Qapıda ödə', icon: '💵' },
  { id: 'card', label: 'Kartla', icon: '💳' },
];

const REGIONS = ['Bakı', 'Gəncə', 'Sumqayıt', 'Lənkəran', 'Şirvan', 'Mingəçevir', 'Naxçıvan', 'Şəki', 'Quba', 'Qəbələ', 'İsmayıllı', 'Şamaxı', 'Ağdaş', 'Digər'];

export default function CartPage() {
  const { getCart, updateCartQty, removeFromCart, currentUser,
          placeOrder, fetchMyAddresses, getMyAddresses, addAddress } = useApp();
  const navigate = useNavigate();
  const toast = useToast();

  const [step, setStep] = useState('cart');
  const [lastOrder, setLastOrder] = useState(null);
  const [payMethod, setPayMethod] = useState('cash_on_delivery');
  const [note, setNote] = useState('');
  const [showAddrModal, setShowAddrModal] = useState(false);
  const [selectedAddr, setSelectedAddr] = useState(null);
  const [loading, setLoading] = useState(false);
  const [enriched, setEnriched] = useState([]);
  const [loadingProducts, setLoadingProducts] = useState(false);

  const [addrForm, setAddrForm] = useState({ title: 'Ev', region: 'Bakı', city: '', addressLine: '', postalCode: '' });

  const cart = getCart();
  const addresses = getMyAddresses();

  useEffect(() => {
    if (currentUser) fetchMyAddresses();
  }, [currentUser]);

  useEffect(() => {
    if (!cart.length) { setEnriched([]); return; }
    setLoadingProducts(true);
    Promise.all(
      cart.map(item =>
        productsApi.get(item.productId)
          .then(data => ({ ...item, product: data.product || data }))
          .catch(() => null)
      )
    )
      .then(results => setEnriched(results.filter(Boolean)))
      .finally(() => setLoadingProducts(false));
  }, [cart.length]);

  if (!currentUser) return (
    <div className="max-w-xl mx-auto px-4 py-20 text-center">
      <div className="text-5xl mb-4">🛒</div>
      <h2 className="font-display text-xl font-bold text-bark mb-2">Giriş edin</h2>
      <p className="text-earth-500 text-sm mb-5">Səbəti görmək üçün hesabınıza daxil olun</p>
      <button onClick={() => navigate('/auth')} className="btn-primary">Giriş</button>
    </div>
  );

  if (step === 'success' && lastOrder) return (
    <div className="max-w-md mx-auto px-4 py-20 text-center animate-slide-up">
      <div className="text-6xl mb-5">🎉</div>
      <h2 className="font-display text-2xl font-bold text-bark mb-2">Sifarişiniz qəbul edildi!</h2>
      <p className="text-earth-500 text-sm mb-2">Sifariş nömrəsi:</p>
      <p className="font-mono text-lg font-bold text-forest-700 bg-forest-50 px-4 py-2 rounded-xl inline-block mb-6">{lastOrder}</p>
      <p className="text-earth-500 text-sm mb-8">Satıcı sifarişi qəbul etdikdən sonra bildiriş alacaqsınız.</p>
      <div className="flex gap-3 justify-center">
        <button onClick={() => navigate('/orders')} className="btn-primary">Sifarişlərə bax</button>
        <button onClick={() => navigate('/')} className="btn-secondary">Alış-verişə davam et</button>
      </div>
    </div>
  );

  if (!cart.length) return (
    <div className="max-w-xl mx-auto px-4 py-20 text-center">
      <Empty icon="🛒" message="Səbətiniz boşdur" sub="Məhsulları kəşf edin və əlavə edin" />
      <button onClick={() => navigate('/')} className="btn-primary mt-4">Mağazaya get</button>
    </div>
  );

  const total = enriched.reduce((s, i) => {
    const price = Number(i.product?.Price ?? i.product?.price ?? 0);
    return s + price * i.quantity;
  }, 0);

  const shipping = [...new Set(enriched.map(i => Number(i.product?.ShippingFee ?? i.product?.shippingFee ?? 0)))]
    .reduce((a, b) => a + b, 0);

  const handleAddAddress = async (e) => {
    e.preventDefault();
    const res = await addAddress(addrForm);
    if (res.ok) {
      setSelectedAddr(res.addressId);
      toast.success('Ünvan əlavə edildi');
      setShowAddrModal(false);
    } else {
      toast.error(res.error || 'Xəta baş verdi');
    }
  };

  const handleOrder = async () => {
    const addr = addresses.find(a => a.AddressId === selectedAddr || a.addressId === selectedAddr)
      || addresses[0];
    if (!addr) { setShowAddrModal(true); return; }

    setLoading(true);
    const res = await placeOrder({
      addressId: addr.AddressId ?? addr.addressId,
      deliverySnapshot: JSON.stringify(addr),
      paymentMethod: payMethod,
      note,
    });
    setLoading(false);
    if (res.ok) { setLastOrder(res.orderNumber); setStep('success'); }
    else toast.error(res.error || 'Sifariş zamanı xəta baş verdi');
  };

  return (
    <div className="max-w-5xl mx-auto px-4 py-6">
      <h1 className="font-display text-2xl font-bold text-bark mb-6">Səbət</h1>

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-3">
          {loadingProducts ? (
            [...Array(cart.length)].map((_, i) => (
              <div key={i} className="card p-4 h-20 animate-pulse bg-earth-50" />
            ))
          ) : enriched.map(({ productId, product, quantity }) => {
            const name = product?.Name ?? product?.name ?? '';
            const price = Number(product?.Price ?? product?.price ?? 0);
            const unit = product?.Unit ?? product?.unit ?? '';
            const image = product?.PrimaryImage ?? product?.images?.[0];
            const storeName = product?.StoreName ?? product?.storeName ?? '';
            const minQty = Number(product?.MinOrderQty ?? product?.minOrderQty ?? 1);

            return (
              <div key={productId} className="card p-4 flex gap-4 items-center animate-fade-in">
                <div className="w-16 h-16 rounded-xl overflow-hidden bg-earth-50 flex-shrink-0">
                  {image
                    ? <img src={fileUrl(image)} alt={name} className="w-full h-full object-cover" />
                    : <div className="w-full h-full flex items-center justify-center text-2xl">🌿</div>
                  }
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[11px] text-earth-400">{storeName}</p>
                  <p className="font-medium text-bark text-sm truncate">{name}</p>
                  <p className="text-earth-500 text-xs">{price.toFixed(2)} ₼/{unit}</p>
                </div>
                <div className="flex items-center gap-2">
                  <button onClick={() => updateCartQty(productId, +(quantity - minQty).toFixed(3))}
                    className="w-7 h-7 rounded-lg bg-earth-100 flex items-center justify-center hover:bg-earth-200 transition-colors">
                    <Minus size={12} />
                  </button>
                  <span className="text-sm font-medium w-10 text-center">{quantity}</span>
                  <button onClick={() => updateCartQty(productId, +(quantity + minQty).toFixed(3))}
                    className="w-7 h-7 rounded-lg bg-earth-100 flex items-center justify-center hover:bg-earth-200 transition-colors">
                    <Plus size={12} />
                  </button>
                </div>
                <div className="text-right min-w-[60px]">
                  <p className="font-bold text-bark text-sm">{(price * quantity).toFixed(2)} ₼</p>
                </div>
                <button onClick={() => removeFromCart(productId)}
                  className="text-earth-300 hover:text-red-500 transition-colors ml-1">
                  <Trash2 size={16} />
                </button>
              </div>
            );
          })}

          {step === 'checkout' && (
            <div className="card p-5 animate-slide-up space-y-4">
              <h3 className="font-display font-bold text-bark">Çatdırılma ünvanı</h3>

              {addresses.length > 0 ? (
                <div className="space-y-2">
                  {addresses.map(addr => {
                    const aId = addr.AddressId ?? addr.addressId;
                    const active = (selectedAddr ?? (addresses[0]?.AddressId ?? addresses[0]?.addressId)) === aId;
                    return (
                      <label key={aId} className={clsx('flex items-center gap-3 p-3 rounded-xl border-2 cursor-pointer transition-colors',
                        active ? 'border-forest-400 bg-forest-50' : 'border-earth-100 hover:border-earth-200')}>
                        <input type="radio" name="addr" value={aId} checked={active}
                          onChange={() => setSelectedAddr(aId)} className="accent-forest-600" />
                        <div>
                          <p className="text-sm font-medium text-bark">
                            {addr.Title ?? addr.title} — {addr.Region ?? addr.region}, {addr.City ?? addr.city}
                          </p>
                          <p className="text-xs text-earth-500">{addr.AddressLine ?? addr.addressLine}</p>
                        </div>
                      </label>
                    );
                  })}
                </div>
              ) : (
                <p className="text-sm text-earth-500">Hələ ünvan əlavə etməmisiniz</p>
              )}

              <button onClick={() => setShowAddrModal(true)} className="btn-outline text-xs flex items-center gap-1">
                <MapPin size={12} /> Yeni ünvan əlavə et
              </button>

              <div>
                <label className="text-xs font-medium text-earth-600 mb-1 block">Ödəniş üsulu</label>
                <div className="grid grid-cols-2 gap-2">
                  {PAYMENT_METHODS.map(m => (
                    <label key={m.id} className={clsx('flex items-center gap-2 p-3 rounded-xl border-2 cursor-pointer transition-colors',
                      payMethod === m.id ? 'border-forest-400 bg-forest-50' : 'border-earth-100 hover:border-earth-200')}>
                      <input type="radio" name="pay" value={m.id} checked={payMethod === m.id}
                        onChange={() => setPayMethod(m.id)} className="accent-forest-600" />
                      <span>{m.icon}</span>
                      <span className="text-sm text-bark">{m.label}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-xs font-medium text-earth-600 mb-1 block">Qeyd (istəyə bağlı)</label>
                <textarea value={note} onChange={e => setNote(e.target.value)} rows={2}
                  placeholder="Xüsusi istək varsa yazın..."
                  className="input-field resize-none text-sm" />
              </div>
            </div>
          )}
        </div>

        <div>
          <div className="card p-5 sticky top-24">
            <h3 className="font-display font-bold text-bark mb-4">Xülasə</h3>
            <div className="space-y-2 mb-4">
              <div className="flex justify-between text-sm">
                <span className="text-earth-500">Məhsullar ({cart.length})</span>
                <span className="text-bark">{total.toFixed(2)} ₼</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-earth-500">Çatdırılma</span>
                <span className={shipping === 0 ? 'text-forest-600 font-medium' : 'text-bark'}>
                  {shipping === 0 ? 'Pulsuz' : `${shipping.toFixed(2)} ₼`}
                </span>
              </div>
              <div className="flex justify-between font-bold text-bark border-t border-earth-100 pt-2">
                <span>Cəmi</span>
                <span className="font-display text-xl">{(total + shipping).toFixed(2)} ₼</span>
              </div>
            </div>

            {step === 'cart'
              ? <button onClick={() => setStep('checkout')} className="btn-primary w-full flex items-center justify-center gap-2 py-3">
                  Sifarişi ver <ChevronRight size={16} />
                </button>
              : <button onClick={handleOrder} disabled={loading}
                  className="btn-primary w-full flex items-center justify-center gap-2 py-3">
                  {loading
                    ? <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                    : <ShoppingBag size={16} />}
                  {loading ? 'Göndərilir...' : 'Təsdiqlə və sifariş ver'}
                </button>
            }
            {step === 'checkout' && (
              <button onClick={() => setStep('cart')} className="w-full text-center text-xs text-earth-400 hover:text-bark mt-3 transition-colors">
                Geri
              </button>
            )}
          </div>
        </div>
      </div>

      <Modal open={showAddrModal} onClose={() => setShowAddrModal(false)} title="Yeni ünvan">
        <form onSubmit={handleAddAddress} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-earth-500 mb-1 block">Ad</label>
              <input value={addrForm.title} onChange={e => setAddrForm(f => ({ ...f, title: e.target.value }))}
                className="input-field" placeholder="Ev / İş" required />
            </div>
            <div>
              <label className="text-xs text-earth-500 mb-1 block">Bölgə</label>
              <select value={addrForm.region} onChange={e => setAddrForm(f => ({ ...f, region: e.target.value }))}
                className="input-field">
                {REGIONS.map(r => <option key={r} value={r}>{r}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className="text-xs text-earth-500 mb-1 block">Qəsəbə/Küçə</label>
            <input value={addrForm.city} onChange={e => setAddrForm(f => ({ ...f, city: e.target.value }))}
              className="input-field" placeholder="Sabunçu, Binəqədi..." required />
          </div>
          <div>
            <label className="text-xs text-earth-500 mb-1 block">Ünvan</label>
            <input value={addrForm.addressLine} onChange={e => setAddrForm(f => ({ ...f, addressLine: e.target.value }))}
              className="input-field" placeholder="Küçə 5, mənzil 12" required />
          </div>
          <button type="submit" className="btn-primary w-full">Ünvanı əlavə et</button>
        </form>
      </Modal>
    </div>
  );
}