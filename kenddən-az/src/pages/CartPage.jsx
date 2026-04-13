import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Trash2, Plus, Minus, ShoppingBag, MapPin, ChevronRight } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Modal, Empty } from '../components/shared/UI';
import { PAYMENT_METHODS, REGIONS } from '../data/mockData';

export default function CartPage() {
  const { getCart, products, vendors, updateCartQty, removeFromCart, currentUser, placeOrder, getMyAddresses, addAddress } = useApp();
  const navigate = useNavigate();

  const cart = getCart();
  const [step, setStep] = useState('cart'); // cart | checkout | success
  const [lastOrder, setLastOrder] = useState(null);
  const [payMethod, setPayMethod] = useState('card');
  const [note, setNote] = useState('');
  const [showAddrModal, setShowAddrModal] = useState(false);
  const [selectedAddr, setSelectedAddr] = useState(null);
  const [addrForm, setAddrForm] = useState({ title: 'Ev', region: 'Bakı', city: '', addressLine: '' });
  const [loading, setLoading] = useState(false);

  const addresses = getMyAddresses();

  const enriched = cart.map(item => {
    const prod = products.find(p => p.productId === item.productId);
    const vend = vendors.find(v => v.vendorId === prod?.vendorId);
    return { ...item, product: prod, vendor: vend };
  }).filter(i => i.product);

  const total = enriched.reduce((s, i) => s + i.product.price * i.quantity, 0);
  const shipping = [...new Set(enriched.map(i => i.product.shippingFee))].reduce((a,b) => a+b, 0);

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

  if (cart.length === 0) return (
    <div className="max-w-xl mx-auto px-4 py-20 text-center">
      <Empty icon="🛒" message="Səbətiniz boşdur" sub="Məhsulları kəşf edin və əlavə edin" />
      <button onClick={() => navigate('/')} className="btn-primary mt-4">Mağazaya get</button>
    </div>
  );

  const handleAddAddress = (e) => {
    e.preventDefault();
    const addr = addAddress(addrForm);
    setSelectedAddr(addr.addressId);
    setShowAddrModal(false);
  };

  const handleOrder = async () => {
    if (!selectedAddr && addresses.length > 0) {
      setSelectedAddr(addresses[0].addressId);
    }
    const addr = addresses.find(a => a.addressId === selectedAddr) || addresses[0];
    if (!addr && addresses.length === 0) {
      setShowAddrModal(true); return;
    }
    setLoading(true);
    await new Promise(r => setTimeout(r, 600));
    const res = placeOrder({
      addressId: addr?.addressId,
      deliverySnapshot: addr ? JSON.stringify(addr) : null,
      paymentMethod: payMethod,
      note,
    });
    setLoading(false);
    if (res.ok) { setLastOrder(res.orderNumber); setStep('success'); }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 py-6">
      <h1 className="font-display text-2xl font-bold text-bark mb-6">Səbət</h1>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Cart items */}
        <div className="lg:col-span-2 space-y-3">
          {enriched.map(({ cartItemId, product, quantity, vendor }) => (
            <div key={product.productId} className="card p-4 flex gap-4 items-center animate-fade-in">
              <div className="w-16 h-16 rounded-xl overflow-hidden bg-earth-50 flex-shrink-0">
                {product.images?.[0]
                  ? <img src={product.images[0]} alt={product.name} className="w-full h-full object-cover" />
                  : <div className="w-full h-full flex items-center justify-center text-2xl">🌿</div>
                }
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[11px] text-earth-400">{vendor?.storeName}</p>
                <p className="font-medium text-bark text-sm truncate">{product.name}</p>
                <p className="text-earth-500 text-xs">{product.price} ₼/{product.unit}</p>
              </div>
              <div className="flex items-center gap-2">
                <button onClick={() => updateCartQty(product.productId, +(quantity - (product.minOrderQty||1)).toFixed(3))}
                  className="w-7 h-7 rounded-lg bg-earth-100 flex items-center justify-center hover:bg-earth-200 transition-colors">
                  <Minus size={12} />
                </button>
                <span className="text-sm font-medium w-10 text-center">{quantity}</span>
                <button onClick={() => updateCartQty(product.productId, +(quantity + (product.minOrderQty||1)).toFixed(3))}
                  className="w-7 h-7 rounded-lg bg-earth-100 flex items-center justify-center hover:bg-earth-200 transition-colors">
                  <Plus size={12} />
                </button>
              </div>
              <div className="text-right min-w-[60px]">
                <p className="font-bold text-bark text-sm">{(product.price * quantity).toFixed(2)} ₼</p>
              </div>
              <button onClick={() => removeFromCart(product.productId)}
                className="text-earth-300 hover:text-red-500 transition-colors ml-1">
                <Trash2 size={16} />
              </button>
            </div>
          ))}

          {/* Checkout form */}
          {step === 'checkout' && (
            <div className="card p-5 animate-slide-up space-y-4">
              <h3 className="font-display font-bold text-bark">Çatdırılma ünvanı</h3>

              {addresses.length > 0 ? (
                <div className="space-y-2">
                  {addresses.map(addr => (
                    <label key={addr.addressId} className={`flex items-center gap-3 p-3 rounded-xl border-2 cursor-pointer transition-colors ${
                      (selectedAddr || addresses[0]?.addressId) === addr.addressId ? 'border-forest-400 bg-forest-50' : 'border-earth-100 hover:border-earth-200'
                    }`}>
                      <input type="radio" name="addr" value={addr.addressId} checked={(selectedAddr || addresses[0]?.addressId) === addr.addressId}
                        onChange={() => setSelectedAddr(addr.addressId)} className="accent-forest-600" />
                      <div>
                        <p className="text-sm font-medium text-bark">{addr.title} — {addr.region}, {addr.city}</p>
                        <p className="text-xs text-earth-500">{addr.addressLine}</p>
                      </div>
                    </label>
                  ))}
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
                    <label key={m.id} className={`flex items-center gap-2 p-3 rounded-xl border-2 cursor-pointer transition-colors ${
                      payMethod === m.id ? 'border-forest-400 bg-forest-50' : 'border-earth-100 hover:border-earth-200'
                    }`}>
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

        {/* Summary */}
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
                  {shipping === 0 ? 'Pulsuz' : `${shipping} ₼`}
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
              <input value={addrForm.title} onChange={e => setAddrForm(f => ({...f, title: e.target.value}))}
                className="input-field" placeholder="Ev / İş" required />
            </div>
            <div>
              <label className="text-xs text-earth-500 mb-1 block">Rayon/Şəhər</label>
              <select value={addrForm.region} onChange={e => setAddrForm(f => ({...f, region: e.target.value}))}
                className="input-field">
                {REGIONS.map(r => <option key={r} value={r}>{r}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className="text-xs text-earth-500 mb-1 block">Qəsəbə/Küçə</label>
            <input value={addrForm.city} onChange={e => setAddrForm(f => ({...f, city: e.target.value}))}
              className="input-field" placeholder="Sabunçu, Binəqədi..." required />
          </div>
          <div>
            <label className="text-xs text-earth-500 mb-1 block">Ünvan</label>
            <input value={addrForm.addressLine} onChange={e => setAddrForm(f => ({...f, addressLine: e.target.value}))}
              className="input-field" placeholder="Küçə 5, mənzil 12" required />
          </div>
          <button type="submit" className="btn-primary w-full">Ünvanı əlavə et</button>
        </form>
      </Modal>
    </div>
  );
}
