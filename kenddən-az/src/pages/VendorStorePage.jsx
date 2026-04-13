import { useParams, useNavigate } from 'react-router-dom';
import { MapPin, Star, Package, ShoppingCart } from 'lucide-react';
import { useState } from 'react';
import { useApp } from '../context/AppContext';
import { useToast } from '../components/shared/Toast';
import { Stars, Empty } from '../components/shared/UI';
import { FavoriteButton } from './FavoritesPage';
import { clsx } from 'clsx';

export default function VendorStorePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { vendors, products, categories, reviews, addToCart, currentUser } = useApp();
  const toast = useToast();

  const vendor = vendors.find(v => v.vendorId === id);
  if (!vendor || vendor.status !== 1) return (
    <div className="max-w-2xl mx-auto px-4 py-20 text-center">
      <Empty icon="🏪" message="Mağaza tapılmadı" sub="Bu mağaza mövcud deyil və ya aktiv deyil" />
    </div>
  );

  const vendorProducts = products.filter(p => p.vendorId === id && p.status === 1);
  const vendorReviews  = reviews.filter(r => vendorProducts.some(p => p.productId === r.productId) && r.isApproved);
  const avgRating      = vendorReviews.length
    ? (vendorReviews.reduce((s, r) => s + r.rating, 0) / vendorReviews.length).toFixed(1)
    : null;

  const [selectedCat, setSelectedCat] = useState(null);
  const usedCatIds = [...new Set(vendorProducts.map(p => p.categoryId))];
  const usedCats   = categories.filter(c => usedCatIds.includes(c.categoryId));

  const filtered = selectedCat
    ? vendorProducts.filter(p => p.categoryId === selectedCat)
    : vendorProducts;

  const handleAdd = (e, prod) => {
    e.stopPropagation();
    if (!currentUser) { navigate('/auth'); return; }
    addToCart(prod.productId, prod.minOrderQty || 1);
    toast.success('Səbətə əlavə edildi');
  };

  const initials = vendor.storeName.slice(0, 2).toUpperCase();

  return (
    <div className="max-w-5xl mx-auto px-4 py-6">
      {/* Store header */}
      <div className="card p-6 mb-6">
        <div className="flex items-start gap-5">
          <div className="w-20 h-20 rounded-2xl bg-forest-600 flex items-center justify-center text-white font-display font-bold text-2xl flex-shrink-0">
            {initials}
          </div>
          <div className="flex-1">
            <div className="flex items-start justify-between">
              <div>
                <h1 className="font-display text-2xl font-bold text-bark">{vendor.storeName}</h1>
                <div className="flex items-center gap-1.5 mt-1">
                  <MapPin size={13} className="text-earth-400" />
                  <span className="text-earth-500 text-sm">{vendor.region}</span>
                  {avgRating && (
                    <>
                      <span className="text-earth-300">•</span>
                      <Star size={13} className="text-amber-400 fill-amber-400" />
                      <span className="text-earth-600 text-sm font-medium">{avgRating}</span>
                      <span className="text-earth-400 text-xs">({vendorReviews.length} rəy)</span>
                    </>
                  )}
                </div>
              </div>
              <span className="badge bg-forest-100 text-forest-800 text-xs">🟢 Aktiv</span>
            </div>

            {vendor.description && (
              <p className="text-earth-600 text-sm mt-3 leading-relaxed">{vendor.description}</p>
            )}

            <div className="grid grid-cols-3 gap-4 mt-4 pt-4 border-t border-earth-100">
              {[
                ['📦', vendorProducts.length, 'Məhsul'],
                ['⭐', avgRating || '—', 'Ortalama reytinq'],
                ['💰', `${vendor.totalSales.toFixed(0)} ₼`, 'Ümumi satış'],
              ].map(([icon, val, label]) => (
                <div key={label} className="text-center">
                  <p className="text-lg">{icon}</p>
                  <p className="font-display font-bold text-bark">{val}</p>
                  <p className="text-[11px] text-earth-400">{label}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Category filter */}
      {usedCats.length > 1 && (
        <div className="flex gap-2 mb-5 overflow-x-auto pb-1">
          <button onClick={() => setSelectedCat(null)}
            className={clsx('flex-shrink-0 px-4 py-1.5 rounded-xl text-sm font-medium transition-all',
              !selectedCat ? 'bg-forest-600 text-white' : 'bg-white border border-earth-200 text-earth-700 hover:border-earth-300')}>
            Hamısı ({vendorProducts.length})
          </button>
          {usedCats.map(cat => (
            <button key={cat.categoryId} onClick={() => setSelectedCat(
                cat.categoryId === selectedCat ? null : cat.categoryId)}
              className={clsx('flex-shrink-0 flex items-center gap-1.5 px-4 py-1.5 rounded-xl text-sm font-medium transition-all',
                selectedCat === cat.categoryId ? 'bg-forest-600 text-white' : 'bg-white border border-earth-200 text-earth-700 hover:border-earth-300')}>
              {cat.icon} {cat.name}
            </button>
          ))}
        </div>
      )}

      {/* Products */}
      {filtered.length === 0 ? (
        <Empty icon="🌿" message="Bu kateqoriyada məhsul yoxdur" />
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
          {filtered.map(product => (
            <div key={product.productId}
              onClick={() => navigate(`/product/${product.productId}`)}
              className="card overflow-hidden cursor-pointer group hover:shadow-md transition-all duration-200 hover:-translate-y-0.5">
              <div className="aspect-square overflow-hidden bg-earth-50 relative">
                {product.images?.[0]
                  ? <img src={product.images[0]} alt={product.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                  : <div className="w-full h-full flex items-center justify-center text-4xl">🌿</div>
                }
                <div className="absolute top-2 right-2">
                  <FavoriteButton productId={product.productId} />
                </div>
              </div>
              <div className="p-3">
                <h3 className="font-medium text-bark text-sm leading-tight line-clamp-2 mb-1">{product.name}</h3>
                <div className="flex items-center gap-1 mb-2">
                  <Star size={11} className="text-amber-400 fill-amber-400" />
                  <span className="text-[11px] text-earth-500">
                    {product.averageRating?.toFixed(1) || '—'} ({product.totalReviews})
                  </span>
                </div>
                <div className="flex items-end justify-between">
                  <div>
                    <span className="font-display font-bold text-bark">{product.price} ₼</span>
                    <span className="text-[11px] text-earth-400">/{product.unit}</span>
                  </div>
                  <button onClick={(e) => handleAdd(e, product)}
                    className="w-8 h-8 rounded-lg bg-earth-100 hover:bg-forest-600 hover:text-white text-earth-700 flex items-center justify-center transition-all duration-200">
                    <ShoppingCart size={14} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
