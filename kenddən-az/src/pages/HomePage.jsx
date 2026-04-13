import { useState, useMemo, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, SlidersHorizontal, ShoppingCart, Star } from 'lucide-react';
import { useApp } from '../context/AppContextAPI';
import { useToast } from '../components/shared/Toast';
import { FavoriteButton } from './FavoritesPage';
import { ProductGridSkeleton } from '../components/shared/Skeletons';
import { clsx } from 'clsx';

function ProductCard({ product }) {
  const { addToCart, currentUser } = useApp();
  const navigate = useNavigate();
  const toast    = useToast();
  const [added, setAdded] = useState(false);

  const vendorName = product.StoreName || product.storeName || '';
  const image      = product.PrimaryImage || product.images?.[0] || null;
  const rating     = product.AverageRating ?? product.averageRating;
  const reviews    = product.TotalReviews  ?? product.totalReviews ?? 0;
  const price      = product.Price         ?? product.price;
  const unit       = product.Unit          ?? product.unit;
  const stock      = product.StockQuantity ?? product.stockQuantity;
  const minQty     = product.MinOrderQty   ?? product.minOrderQty ?? 1;
  const pid        = product.ProductId     ?? product.productId;

  const handleAdd = (e) => {
    e.stopPropagation();
    if (!currentUser) { navigate('/auth'); return; }
    addToCart(pid, minQty);
    setAdded(true);
    toast.success('Səbətə əlavə edildi');
    setTimeout(() => setAdded(false), 1500);
  };

  return (
    <div onClick={() => navigate(`/product/${pid}`)}
      className="card overflow-hidden cursor-pointer group hover:shadow-md transition-all duration-200 hover:-translate-y-0.5">
      <div className="aspect-square overflow-hidden bg-earth-50 relative">
        {image
          ? <img src={image} alt={product.Name || product.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
          : <div className="w-full h-full flex items-center justify-center text-5xl">🌿</div>
        }
        {stock < 10 && stock > 0 && (
          <span className="absolute top-2 left-2 badge bg-red-100 text-red-700 text-[10px]">Son {stock} {unit}</span>
        )}
        <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity">
          <FavoriteButton productId={pid} />
        </div>
      </div>
      <div className="p-3">
        <p className="text-[11px] text-earth-400 mb-0.5 truncate">{vendorName}</p>
        <h3 className="font-medium text-bark text-sm leading-tight line-clamp-2 mb-2">{product.Name || product.name}</h3>
        <div className="flex items-center gap-1 mb-2">
          <Star size={11} className="text-amber-400 fill-amber-400" />
          <span className="text-[11px] text-earth-500">
            {rating ? Number(rating).toFixed(1) : '—'} ({reviews})
          </span>
        </div>
        <div className="flex items-end justify-between">
          <div>
            <span className="font-display font-bold text-bark text-lg">{Number(price).toFixed(2)} ₼</span>
            <span className="text-[11px] text-earth-400">/{unit}</span>
          </div>
          <button onClick={handleAdd}
            className={clsx('w-8 h-8 rounded-lg flex items-center justify-center transition-all duration-200',
              added ? 'bg-forest-600 scale-95' : 'bg-earth-100 hover:bg-forest-600 hover:text-white')}>
            <ShoppingCart size={14} className={added ? 'text-white' : 'text-earth-700'} />
          </button>
        </div>
      </div>
    </div>
  );
}

export default function HomePage() {
  const { products, categories, fetchProducts } = useApp();
  const [loading,   setLoading]   = useState(true);
  const [search,    setSearch]    = useState('');
  const [selectedCat, setSelectedCat] = useState(null);
  const [sortBy,    setSortBy]    = useState('newest');
  const [showFilter,setShowFilter]= useState(false);
  const [priceMax,  setPriceMax]  = useState('');
  const [region,    setRegion]    = useState('');
  const [searchTimer, setSearchTimer] = useState(null);

  // İlk yükləmə + filter dəyişəndə API çağır
  useEffect(() => {
    const params = {};
    if (selectedCat) params.categoryId = selectedCat;
    if (sortBy)      params.sortBy = sortBy;
    if (priceMax)    params.maxPrice = priceMax;
    if (region)      params.region = region;

    setLoading(true);
    fetchProducts(params).finally(() => setLoading(false));
  }, [selectedCat, sortBy, priceMax, region]);

  // Axtarış — debounce 400ms
  useEffect(() => {
    if (searchTimer) clearTimeout(searchTimer);
    const t = setTimeout(() => {
      setLoading(true);
      const params = {};
      if (selectedCat) params.categoryId = selectedCat;
      if (sortBy)      params.sortBy = sortBy;
      if (search)      params.search = search;
      if (priceMax)    params.maxPrice = priceMax;
      if (region)      params.region = region;
      fetchProducts(params).finally(() => setLoading(false));
    }, 400);
    setSearchTimer(t);
    return () => clearTimeout(t);
  }, [search]);

  const regions = [...new Set(
    products.map(p => p.VendorRegion || p.vendorRegion).filter(Boolean)
  )];

  return (
    <div className="max-w-7xl mx-auto px-4 py-6">
      {/* Hero */}
      <div className="relative overflow-hidden rounded-3xl bg-forest-800 mb-8 px-8 py-10">
        <div className="relative z-10">
          <p className="text-forest-300 text-sm font-medium mb-2">Birbaşa fermerdən</p>
          <h1 className="font-display text-3xl md:text-4xl text-cream font-bold mb-4 max-w-md leading-tight">
            Azərbaycanın ən təzə kənd məhsulları
          </h1>
          <div className="flex items-center gap-3 bg-cream/10 rounded-2xl px-4 py-3 max-w-md backdrop-blur">
            <Search size={18} className="text-forest-200 flex-shrink-0" />
            <input
              value={search} onChange={e => setSearch(e.target.value)}
              placeholder="Məhsul axtar... (alma, bal, pendir...)"
              className="flex-1 bg-transparent text-cream placeholder-forest-300 outline-none text-sm"
            />
          </div>
        </div>
        <div className="absolute right-0 top-0 w-64 h-full opacity-10 text-[140px] flex items-center justify-end pr-8 select-none pointer-events-none">🌾</div>
      </div>

      {/* Categories */}
      <div className="flex items-center gap-2 mb-6 overflow-x-auto pb-2">
        <button onClick={() => setSelectedCat(null)}
          className={clsx('flex-shrink-0 px-4 py-2 rounded-xl text-sm font-medium transition-all',
            !selectedCat ? 'bg-forest-600 text-white' : 'bg-white border border-earth-200 text-earth-700 hover:border-earth-300')}>
          Hamısı
        </button>
        {categories.map(cat => (
          <button key={cat.CategoryId ?? cat.categoryId}
            onClick={() => setSelectedCat(c => c === (cat.CategoryId ?? cat.categoryId) ? null : (cat.CategoryId ?? cat.categoryId))}
            className={clsx('flex-shrink-0 flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-medium transition-all',
              selectedCat === (cat.CategoryId ?? cat.categoryId)
                ? 'bg-forest-600 text-white'
                : 'bg-white border border-earth-200 text-earth-700 hover:border-earth-300')}>
            <span>{cat.Icon ?? cat.icon ?? '🌿'}</span>
            {cat.Name ?? cat.name}
          </button>
        ))}
      </div>

      {/* Toolbar */}
      <div className="flex items-center justify-between mb-5 gap-3">
        <p className="text-sm text-earth-500">{loading ? 'Yüklənir...' : `${products.length} məhsul`}</p>
        <div className="flex items-center gap-2">
          <button onClick={() => setShowFilter(v => !v)}
            className={clsx('flex items-center gap-1.5 btn-outline text-xs',
              showFilter && 'border-forest-400 text-forest-700 bg-forest-50')}>
            <SlidersHorizontal size={14} /> Filter
          </button>
          <select value={sortBy} onChange={e => setSortBy(e.target.value)}
            className="input-field !py-2 !w-auto text-xs">
            <option value="newest">Ən yeni</option>
            <option value="price_asc">Qiymət ↑</option>
            <option value="price_desc">Qiymət ↓</option>
            <option value="rating">Reytinq</option>
          </select>
        </div>
      </div>

      {/* Filter panel */}
      {showFilter && (
        <div className="card p-4 mb-5 grid grid-cols-2 md:grid-cols-4 gap-4 animate-slide-up">
          <div>
            <label className="text-xs text-earth-500 mb-1 block">Maks. qiymət (₼)</label>
            <input type="number" value={priceMax} onChange={e => setPriceMax(e.target.value)}
              placeholder="Limitsiz" className="input-field text-xs" />
          </div>
          <div>
            <label className="text-xs text-earth-500 mb-1 block">Bölgə</label>
            <select value={region} onChange={e => setRegion(e.target.value)} className="input-field text-xs">
              <option value="">Hamısı</option>
              {regions.map(r => <option key={r} value={r}>{r}</option>)}
            </select>
          </div>
          <div className="col-span-2 flex items-end">
            <button onClick={() => { setPriceMax(''); setRegion(''); }} className="btn-secondary text-xs">
              Filtri sıfırla
            </button>
          </div>
        </div>
      )}

      {/* Products */}
      {loading
        ? <ProductGridSkeleton count={10} />
        : products.length === 0
          ? <div className="text-center py-20 text-earth-400">
              <div className="text-5xl mb-3">🔍</div>
              <p className="font-medium">Heç bir məhsul tapılmadı</p>
              <p className="text-sm mt-1">Axtarışı dəyişdirin və ya filtri sıfırlayın</p>
            </div>
          : <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
              {products.map((p, i) => (
                <div key={p.ProductId ?? p.productId}
                  style={{ animationDelay: `${i * 25}ms` }}
                  className="animate-fade-in">
                  <ProductCard product={p} />
                </div>
              ))}
            </div>
      }
    </div>
  );
}
