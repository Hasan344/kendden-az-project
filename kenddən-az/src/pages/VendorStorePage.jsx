import { useParams, useNavigate } from 'react-router-dom';
import { MapPin, Star, ShoppingCart } from 'lucide-react';
import { useState, useEffect } from 'react';
import { useApp } from '../context/AppContextAPI';
import { useToast } from '../components/shared/Toast';
import { Stars, Empty } from '../components/shared/UI';
import { FavoriteButton } from './FavoritesPage';
import { vendorsApi, fileUrl } from '../services/api';
import { clsx } from 'clsx';

export default function VendorStorePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { addToCart, currentUser } = useApp();
  const toast = useToast();

  const [vendor, setVendor] = useState(null);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedCat, setSelectedCat] = useState(null);

  useEffect(() => {
    setLoading(true);
    vendorsApi.get(id)
      .then(data => {
        setVendor(data);
        setProducts(data.products || []);
      })
      .catch(() => setVendor(null))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return (
    <div className="max-w-5xl mx-auto px-4 py-10 space-y-4">
      <div className="card p-6 h-40 animate-pulse bg-earth-50" />
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
        {[...Array(8)].map((_, i) => (
          <div key={i} className="card aspect-square animate-pulse bg-earth-50" />
        ))}
      </div>
    </div>
  );

  if (!vendor) return (
    <div className="max-w-2xl mx-auto px-4 py-20 text-center">
      <Empty icon="🏪" message="Mağaza tapılmadı" sub="Bu mağaza mövcud deyil və ya aktiv deyil" />
    </div>
  );

  const catMap = {};
  products.forEach(p => {
    const cid = p.CategoryId ?? p.categoryId;
    if (cid && !catMap[cid]) {
      catMap[cid] = { id: cid, name: p.CategoryName ?? p.categoryName, icon: p.CategoryIcon ?? p.categoryIcon ?? '🌿' };
    }
  });
  const usedCats = Object.values(catMap);

  const filtered = selectedCat
    ? products.filter(p => (p.CategoryId ?? p.categoryId) === selectedCat)
    : products;

  const handleAdd = (e, prod) => {
    e.stopPropagation();
    if (!currentUser) { navigate('/auth'); return; }
    const pid = prod.ProductId ?? prod.productId;
    const minQty = prod.MinOrderQty ?? prod.minOrderQty ?? 1;
    addToCart(pid, minQty);
    toast.success('Səbətə əlavə edildi');
  };

  const storeName    = vendor.StoreName   ?? vendor.storeName   ?? '';
  const region       = vendor.Region      ?? vendor.region      ?? '';
  const description  = vendor.Description ?? vendor.description ?? '';
  const avgRating    = vendor.AvgRating   ?? vendor.avgRating;
  const totalSales   = Number(vendor.TotalSales  ?? vendor.totalSales  ?? 0);
  const productCount = vendor.ProductCount ?? vendor.productCount ?? products.length;
  const logoUrl      = vendor.LogoUrl ?? vendor.logoUrl;

  return (
    <div className="max-w-5xl mx-auto px-4 py-6">
      {/* Mağaza başlığı */}
      <div className="card p-6 mb-6">
        <div className="flex items-start gap-4">
          <div className="w-16 h-16 rounded-2xl bg-forest-100 flex items-center justify-center text-forest-700 font-display font-bold text-2xl flex-shrink-0 overflow-hidden">
            {logoUrl
              ? <img src={fileUrl(logoUrl)} alt={storeName} className="w-full h-full object-cover" />
              : (storeName.charAt(0) || 'S')}
          </div>
          <div className="flex-1 min-w-0">
            <h1 className="font-display text-2xl font-bold text-bark mb-1">{storeName}</h1>
            <div className="flex items-center gap-3 text-sm text-earth-500 mb-2 flex-wrap">
              <span className="flex items-center gap-1">
                <MapPin size={13} /> {region}
              </span>
              {avgRating && (
                <span className="flex items-center gap-1">
                  <Star size={13} className="text-amber-400 fill-amber-400" />
                  {Number(avgRating).toFixed(1)}
                </span>
              )}
              <span>{productCount} məhsul</span>
            </div>
            {description && (
              <p className="text-sm text-earth-600 leading-relaxed">{description}</p>
            )}
          </div>
        </div>
      </div>

      {/* Kateqoriya filtri */}
      {usedCats.length > 0 && (
        <div className="flex gap-2 overflow-x-auto pb-3 mb-5 scrollbar-hide">
          <button onClick={() => setSelectedCat(null)}
            className={clsx('flex-shrink-0 flex items-center gap-1.5 px-4 py-1.5 rounded-xl text-sm font-medium transition-all',
              !selectedCat ? 'bg-forest-600 text-white' : 'bg-white border border-earth-200 text-earth-700 hover:border-earth-300')}>
            Hamısı ({products.length})
          </button>
          {usedCats.map(cat => (
            <button key={cat.id} onClick={() => setSelectedCat(cat.id === selectedCat ? null : cat.id)}
              className={clsx('flex-shrink-0 flex items-center gap-1.5 px-4 py-1.5 rounded-xl text-sm font-medium transition-all',
                selectedCat === cat.id ? 'bg-forest-600 text-white' : 'bg-white border border-earth-200 text-earth-700 hover:border-earth-300')}>
              {cat.icon} {cat.name}
            </button>
          ))}
        </div>
      )}

      {filtered.length === 0 ? (
        <Empty icon="🌿" message="Bu kateqoriyada məhsul yoxdur" />
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
          {filtered.map(product => {
            const pid = product.ProductId ?? product.productId;
            const name = product.Name ?? product.name;
            const price = Number(product.Price ?? product.price ?? 0);
            const unit = product.Unit ?? product.unit ?? '';
            const image = product.PrimaryImage ?? product.images?.[0];
            const rating = product.AverageRating ?? product.averageRating;
            const reviews = product.TotalReviews ?? product.totalReviews ?? 0;

            return (
              <div key={pid}
                onClick={() => navigate(`/product/${pid}`)}
                className="card overflow-hidden cursor-pointer group hover:shadow-md transition-all duration-200 hover:-translate-y-0.5">
                <div className="aspect-square overflow-hidden bg-earth-50 relative">
                  {image
                    ? <img src={fileUrl(image)} alt={name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                    : <div className="w-full h-full flex items-center justify-center text-4xl">🌿</div>
                  }
                  <div className="absolute top-2 right-2">
                    <FavoriteButton productId={pid} />
                  </div>
                </div>
                <div className="p-3">
                  <h3 className="font-medium text-bark text-sm leading-tight line-clamp-2 mb-1">{name}</h3>
                  <div className="flex items-center gap-1 mb-2">
                    <Star size={11} className="text-amber-400 fill-amber-400" />
                    <span className="text-[11px] text-earth-500">
                      {rating ? Number(rating).toFixed(1) : '—'} ({reviews})
                    </span>
                  </div>
                  <div className="flex items-end justify-between">
                    <div>
                      <span className="font-display font-bold text-bark text-lg">{price.toFixed(2)} ₼</span>
                      <span className="text-[11px] text-earth-400">/{unit}</span>
                    </div>
                    <button onClick={(e) => handleAdd(e, product)}
                      className="w-8 h-8 rounded-lg bg-forest-100 hover:bg-forest-600 hover:text-white text-forest-700 flex items-center justify-center transition-all duration-200">
                      <ShoppingCart size={14} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}