import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ShoppingCart, Store, Star, ChevronLeft, Plus, Minus, MapPin } from 'lucide-react';
import { useApp } from '../context/AppContextAPI';
import { useToast } from '../components/shared/Toast';
import { Stars, Empty } from '../components/shared/UI';
import { FavoriteButton } from './FavoritesPage';
import { productsApi, fileUrl } from '../services/api';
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

  // ── Şəkillər: ProductImages cədvəlindən + fallback köhnə sxem ──
  const rawImages = images.length > 0
    ? images.map(i => i.ImageUrl ?? i.imageUrl)
    : (product.images || []);
  const allImages = rawImages.map(fileUrl); // host ilə tam URL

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
            <div className="flex gap-2 flex-wrap">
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
                {storeName?.charAt(0) ?? 'S'}
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-medium text-bark text-sm truncate">{storeName}</p>
                <p className="text-xs text-earth-400 flex items-center gap-1">
                  <MapPin size={11} /> {vendorRegion}
                </p>
              </div>
              <Store size={16} className="text-earth-400" />
            </div>
          </div>

          <div className="mb-5">
            <p className="font-display text-3xl font-bold text-bark">
              {price.toFixed(2)} ₼ <span className="text-sm text-earth-500 font-normal">/ {unit}</span>
            </p>
            {stock > 0
              ? <p className="text-xs text-earth-500 mt-1">Stokda: {stock} {unit}</p>
              : <p className="text-xs text-red-500 mt-1">Stokda yoxdur</p>}
          </div>

          {description && (
            <p className="text-sm text-earth-600 leading-relaxed mb-5">{description}</p>
          )}

          {/* Qty + Add */}
          <div className="flex items-center gap-3 mb-3">
            <div className="flex items-center gap-2 bg-earth-50 rounded-xl px-1">
              <button onClick={() => changeQty(-minQty)}
                className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-earth-100 transition-colors">
                <Minus size={14} />
              </button>
              <span className="text-sm font-medium w-12 text-center">{qty}</span>
              <button onClick={() => changeQty(minQty)}
                className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-earth-100 transition-colors">
                <Plus size={14} />
              </button>
            </div>
            <button onClick={handleAdd} disabled={stock === 0}
              className={clsx('flex-1 btn-primary flex items-center justify-center gap-2 py-3',
                added && 'bg-forest-700')}>
              <ShoppingCart size={16} />
              {added ? 'Əlavə edildi ✓' : 'Səbətə əlavə et'}
            </button>
          </div>
        </div>
      </div>

      {/* Reviews */}
      <div className="mb-10">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display text-xl font-bold text-bark">Rəylər ({totalReviews})</h2>
          {currentUser && (
            <button onClick={() => setShowForm(s => !s)} className="btn-outline text-sm">
              {showForm ? 'Ləğv et' : 'Rəy yaz'}
            </button>
          )}
        </div>

        {showForm && (
          <form onSubmit={handleReview} className="card p-4 mb-4 space-y-3">
            <div>
              <label className="text-xs text-earth-500 mb-1 block">Reytinq</label>
              <div className="flex gap-1">
                {[1,2,3,4,5].map(n => (
                  <button key={n} type="button" onClick={() => setRForm(f => ({...f, rating: n}))}>
                    <Star size={22} className={n <= rForm.rating ? 'fill-amber-400 text-amber-400' : 'text-earth-200'} />
                  </button>
                ))}
              </div>
            </div>
            <textarea value={rForm.comment} onChange={e => setRForm(f => ({...f, comment: e.target.value}))}
              className="input-field resize-none" rows={3} placeholder="Təcrübənizi paylaşın..." />
            <button type="submit" disabled={submitting} className="btn-primary">
              {submitting ? 'Göndərilir...' : 'Göndər'}
            </button>
          </form>
        )}

        {reviews.length === 0
          ? <Empty icon="⭐" message="Hələ rəy yoxdur" />
          : reviews.map(r => (
            <div key={r.ReviewId ?? r.reviewId} className="card p-4 mb-2">
              <div className="flex items-center justify-between mb-2">
                <p className="font-medium text-bark text-sm">{r.UserName ?? r.ReviewerName ?? 'İstifadəçi'}</p>
                <Stars rating={r.Rating} />
              </div>
              <p className="text-sm text-earth-600">{r.Comment}</p>
              <p className="text-xs text-earth-400 mt-1">{new Date(r.CreatedAt).toLocaleDateString('az')}</p>
            </div>
          ))}
      </div>
    </div>
  );
}