import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ShoppingCart, Store, Star, ChevronLeft, Plus, Minus, MapPin } from 'lucide-react';
import { useApp } from '../context/AppContextAPI';
import { useToast } from '../components/shared/Toast';
import { Stars, Empty } from '../components/shared/UI';
import { FavoriteButton } from './FavoritesPage';
import { productsApi } from '../services/api';
import { clsx } from 'clsx';

export default function ProductPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { addToCart, currentUser } = useApp();
  const toast = useToast();

  const [product,  setProduct]  = useState(null);
  const [images,   setImages]   = useState([]);
  const [reviews,  setReviews]  = useState([]);
  const [loading,  setLoading]  = useState(true);
  const [imgIdx,   setImgIdx]   = useState(0);
  const [qty,      setQty]      = useState(1);
  const [added,    setAdded]    = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [rForm,    setRForm]    = useState({ rating: 5, comment: '' });
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setLoading(true);
    productsApi.get(id)
      .then(data => {
        setProduct(data.product);
        setImages(data.images || []);
        setReviews(data.reviews || []);
        setQty(data.product.MinOrderQty || data.product.minOrderQty || 1);
      })
      .catch(() => setProduct(null))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return (
    <div className="max-w-5xl mx-auto px-4 py-10">
      <div className="grid md:grid-cols-2 gap-8">
        <div className="aspect-square bg-earth-100 rounded-2xl animate-pulse" />
        <div className="space-y-4">
          <div className="h-8 bg-earth-100 rounded-xl animate-pulse w-3/4" />
          <div className="h-4 bg-earth-100 rounded animate-pulse w-1/2" />
          <div className="h-20 bg-earth-100 rounded-xl animate-pulse" />
          <div className="h-12 bg-earth-100 rounded-xl animate-pulse w-1/3" />
        </div>
      </div>
    </div>
  );

  if (!product) return (
    <div className="max-w-2xl mx-auto px-4 py-20">
      <Empty icon="🔍" message="Məhsul tapılmadı" />
    </div>
  );

  // Normalize field names (API returns PascalCase)
  const name         = product.Name         ?? product.name;
  const description  = product.Description  ?? product.description;
  const price        = Number(product.Price ?? product.price);
  const unit         = product.Unit         ?? product.unit;
  const stock        = Number(product.StockQuantity ?? product.stockQuantity);
  const minQty       = Number(product.MinOrderQty   ?? product.minOrderQty ?? 1);
  const shippingFee  = Number(product.ShippingFee   ?? product.shippingFee ?? 0);
  const avgRating    = product.AverageRating ?? product.averageRating;
  const totalReviews = product.TotalReviews  ?? product.totalReviews ?? 0;
  const vendorId     = product.VendorId      ?? product.vendorId;
  const storeName    = product.StoreName     ?? product.storeName;
  const vendorRegion = product.VendorRegion  ?? product.vendorRegion;
  const catName      = product.CategoryName  ?? product.categoryName;
  const catIcon      = product.CategoryIcon  ?? product.categoryIcon ?? '🌿';
  const pid          = product.ProductId     ?? product.productId;

  const allImages = images.length > 0
    ? images.map(i => i.ImageUrl ?? i.imageUrl)
    : (product.images || []);

  const changeQty = delta => setQty(q => Math.max(minQty, +(q + delta).toFixed(3)));

  const handleAdd = () => {
    if (!currentUser) { navigate('/auth'); return; }
    addToCart(pid, qty);
    setAdded(true);
    toast.success(`Səbətə əlavə edildi — ${(price * qty).toFixed(2)} ₼`);
    setTimeout(() => setAdded(false), 2000);
  };

  const handleReview = async (e) => {
    e.preventDefault();
    if (!currentUser) { navigate('/auth'); return; }
    setSubmitting(true);
    try {
      await productsApi.addReview(pid, rForm);
      toast.success('Rəyiniz əlavə edildi');
      setReviews(prev => [{
        ReviewId: Date.now(), Rating: rForm.rating,
        Comment: rForm.comment, UserName: currentUser.fullName ?? currentUser.FullName,
        CreatedAt: new Date().toISOString(),
      }, ...prev]);
      setShowForm(false);
      setRForm({ rating: 5, comment: '' });
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 py-6">
      <button onClick={() => navigate(-1)}
        className="flex items-center gap-1 text-earth-500 hover:text-bark text-sm mb-5 transition-colors">
        <ChevronLeft size={16} /> Geri
      </button>

      <div className="grid md:grid-cols-2 gap-8 mb-10">
        {/* Images */}
        <div>
          <div className="aspect-square rounded-2xl overflow-hidden bg-earth-50 mb-3">
            {allImages[imgIdx]
              ? <img src={allImages[imgIdx]} alt={name} className="w-full h-full object-cover" />
              : <div className="w-full h-full flex items-center justify-center text-7xl">🌿</div>
            }
          </div>
          {allImages.length > 1 && (
            <div className="flex gap-2">
              {allImages.map((img, i) => (
                <button key={i} onClick={() => setImgIdx(i)}
                  className={`w-16 h-16 rounded-xl overflow-hidden border-2 transition-colors ${i === imgIdx ? 'border-forest-500' : 'border-transparent'}`}>
                  <img src={img} alt="" className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Info */}
        <div>
          <div className="flex items-center gap-2 mb-2">
            <span className="badge bg-forest-100 text-forest-800">{catIcon} {catName}</span>
            {shippingFee === 0 && <span className="badge bg-blue-100 text-blue-800">Pulsuz çatdırılma</span>}
          </div>

          <div className="flex items-start justify-between gap-3 mb-3">
            <h1 className="font-display text-2xl font-bold text-bark flex-1">{name}</h1>
            <FavoriteButton productId={pid} className="flex-shrink-0 mt-1 shadow-sm border border-earth-200" />
          </div>

          <div className="flex items-center gap-3 mb-4">
            <Stars rating={avgRating || 0} />
            <span className="text-sm text-earth-500">
              {avgRating ? Number(avgRating).toFixed(1) : '—'} ({totalReviews} rəy)
            </span>
          </div>

          {/* Vendor card */}
          <div className="card p-4 mb-5 cursor-pointer hover:shadow-md transition-shadow"
            onClick={() => navigate(`/vendor/${vendorId}`)}>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-forest-100 flex items-center justify-center text-forest-700 font-bold text-sm">
                {storeName?.[0]}
              </div>
              <div>
                <div className="flex items-center gap-1">
                  <Store size={12} className="text-earth-400" />
                  <span className="text-sm font-medium text-bark">{storeName}</span>
                </div>
                <div className="flex items-center gap-1 text-xs text-earth-400">
                  <MapPin size={10} />
                  <span>{vendorRegion}</span>
                </div>
              </div>
            </div>
          </div>

          <p className="text-earth-600 text-sm leading-relaxed mb-6">{description}</p>

          <div className="mb-6">
            <div className="flex items-baseline gap-1">
              <span className="font-display text-4xl font-bold text-bark">{price.toFixed(2)} ₼</span>
              <span className="text-earth-400 text-sm">/{unit}</span>
            </div>
            {shippingFee > 0 && (
              <p className="text-xs text-earth-400 mt-0.5">+ {shippingFee.toFixed(2)} ₼ çatdırılma</p>
            )}
          </div>

          {/* Qty + Add */}
          <div className="flex items-center gap-3 mb-5">
            <div className="flex items-center gap-2 bg-earth-100 rounded-xl px-2">
              <button onClick={() => changeQty(-minQty)}
                className="w-8 h-9 flex items-center justify-center hover:text-forest-700 transition-colors">
                <Minus size={14} />
              </button>
              <span className="w-16 text-center text-sm font-medium">{qty} {unit}</span>
              <button onClick={() => changeQty(minQty)}
                className="w-8 h-9 flex items-center justify-center hover:text-forest-700 transition-colors">
                <Plus size={14} />
              </button>
            </div>
            <button onClick={handleAdd}
              className={clsx('flex-1 flex items-center justify-center gap-2 py-3 rounded-xl font-medium text-sm transition-all duration-200',
                added ? 'bg-forest-700 text-white' : 'bg-forest-600 text-white hover:bg-forest-700 active:scale-95')}>
              <ShoppingCart size={16} />
              {added ? 'Səbətə əlavə edildi ✓' : `Səbətə əlavə et — ${(price * qty).toFixed(2)} ₼`}
            </button>
          </div>

          <div className="grid grid-cols-3 gap-3">
            {[
              ['📦', 'Stok', `${stock} ${unit}`],
              ['🚚', 'Çatdırılma', shippingFee === 0 ? 'Pulsuz' : `${shippingFee.toFixed(2)} ₼`],
              ['📏', 'Min. sifariş', `${minQty} ${unit}`],
            ].map(([icon, label, val]) => (
              <div key={label} className="card p-3 text-center">
                <div className="text-lg mb-0.5">{icon}</div>
                <div className="text-[10px] text-earth-400">{label}</div>
                <div className="text-xs font-medium text-bark">{val}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Reviews */}
      <div className="card p-6">
        <div className="flex items-center justify-between mb-5">
          <h2 className="font-display text-lg font-bold text-bark">Rəylər ({reviews.length})</h2>
          {currentUser && !showForm && (
            <button onClick={() => setShowForm(true)} className="btn-outline text-xs">Rəy yaz</button>
          )}
        </div>

        {showForm && (
          <form onSubmit={handleReview} className="mb-6 p-4 bg-forest-50 rounded-xl border border-forest-100 animate-slide-up">
            <div className="flex gap-2 mb-3">
              {[1,2,3,4,5].map(s => (
                <button key={s} type="button" onClick={() => setRForm(f => ({...f, rating: s}))}>
                  <Star size={24} className={s <= rForm.rating ? 'text-amber-400 fill-amber-400' : 'text-earth-300'} />
                </button>
              ))}
            </div>
            <textarea value={rForm.comment} onChange={e => setRForm(f => ({...f, comment: e.target.value}))}
              placeholder="Rəyinizi yazın..." className="input-field mb-3 resize-none" rows={3} />
            <div className="flex gap-2">
              <button type="submit" disabled={submitting} className="btn-primary text-xs flex items-center gap-1">
                {submitting && <span className="w-3 h-3 border border-white/40 border-t-white rounded-full animate-spin" />}
                Göndər
              </button>
              <button type="button" onClick={() => setShowForm(false)} className="btn-secondary text-xs">Ləğv et</button>
            </div>
          </form>
        )}

        {reviews.length === 0
          ? <p className="text-earth-400 text-sm">Hələ rəy yoxdur. İlk rəyi siz yazın!</p>
          : <div className="space-y-4">
              {reviews.map(r => (
                <div key={r.ReviewId ?? r.reviewId} className="border-b border-earth-50 pb-4 last:border-0">
                  <div className="flex items-center justify-between mb-1">
                    <div className="flex items-center gap-2">
                      <Stars rating={r.Rating ?? r.rating} size={12} />
                      <span className="text-xs font-medium text-bark">{r.UserName ?? r.userName}</span>
                    </div>
                    <span className="text-[11px] text-earth-400">
                      {new Date(r.CreatedAt ?? r.createdAt).toLocaleDateString('az-AZ')}
                    </span>
                  </div>
                  <p className="text-sm text-earth-700">{r.Comment ?? r.comment}</p>
                </div>
              ))}
            </div>
        }
      </div>
    </div>
  );
}
