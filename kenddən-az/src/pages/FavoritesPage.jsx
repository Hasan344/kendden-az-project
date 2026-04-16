import { useNavigate } from 'react-router-dom';
import { Heart, ShoppingCart, Star } from 'lucide-react';
import { useState } from 'react';
import { useApp } from '../context/AppContextAPI';
import { useToast } from '../components/shared/Toast';
import { Empty } from '../components/shared/UI';
import { clsx } from 'clsx';

export default function FavoritesPage() {
  const { currentUser, favorites, toggleFavorite, products, addToCart } = useApp();
  const navigate = useNavigate();
  const toast = useToast();

  if (!currentUser) { navigate('/auth'); return null; }

  // ✅ DÜZƏLDİLDİ: PascalCase dəstəyi əlavə edildi
  const uid = currentUser.userId ?? currentUser.UserId;
  const myFavIds  = favorites[uid] || [];
  const favProds  = products.filter(p => {
    const pid = p.ProductId ?? p.productId;
    const status = p.Status ?? p.status;
    return myFavIds.includes(pid) && status === 1;
  });

  const handleRemove = (productId) => {
    toggleFavorite(productId);
    toast.info('Seçilmişlərdən çıxarıldı');
  };

  const handleAddCart = (e, productId, minQty) => {
    e.stopPropagation();
    addToCart(productId, minQty || 1);
    toast.success('Səbətə əlavə edildi');
  };

  return (
    <div className="max-w-5xl mx-auto px-4 py-8">
      <div className="flex items-center gap-3 mb-6">
        <div className="w-10 h-10 rounded-xl bg-red-100 flex items-center justify-center">
          <Heart size={18} className="text-red-500 fill-red-500" />
        </div>
        <div>
          <h1 className="font-display text-2xl font-bold text-bark">Seçilmişlər</h1>
          <p className="text-earth-500 text-sm">{favProds.length} məhsul</p>
        </div>
      </div>

      {favProds.length === 0 ? (
        <div className="text-center py-20">
          <Heart size={48} className="mx-auto mb-3 text-earth-200" />
          <p className="font-display text-lg font-bold text-bark mb-1">Seçilmiş məhsul yoxdur</p>
          <p className="text-earth-400 text-sm mb-5">Bəyəndiyiniz məhsulları ürək işarəsi ilə əlavə edin</p>
          <button onClick={() => navigate('/')} className="btn-primary">Mağazaya bax</button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {favProds.map(product => {
            // ✅ DÜZƏLDİLDİ: PascalCase field-lər
            const pid = product.ProductId ?? product.productId;
            const name = product.Name ?? product.name;
            const price = Number(product.Price ?? product.price ?? 0);
            const unit = product.Unit ?? product.unit ?? '';
            const image = product.PrimaryImage ?? product.images?.[0];
            const vendorName = product.StoreName ?? product.storeName ?? '';
            const rating = product.AverageRating ?? product.averageRating;
            const reviews = product.TotalReviews ?? product.totalReviews ?? 0;
            const minQty = product.MinOrderQty ?? product.minOrderQty ?? 1;

            return (
              <div key={pid}
                onClick={() => navigate(`/product/${pid}`)}
                className="card overflow-hidden cursor-pointer group hover:shadow-md transition-all duration-200 hover:-translate-y-0.5 animate-fade-in">
                <div className="aspect-square overflow-hidden bg-earth-50 relative">
                  {image
                    ? <img src={image} alt={name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                    : <div className="w-full h-full flex items-center justify-center text-4xl">🌿</div>
                  }
                  <button
                    onClick={(e) => { e.stopPropagation(); handleRemove(pid); }}
                    className="absolute top-2 right-2 w-8 h-8 bg-white/90 rounded-full flex items-center justify-center shadow-sm hover:scale-110 transition-transform">
                    <Heart size={15} className="text-red-500 fill-red-500" />
                  </button>
                </div>
                <div className="p-3">
                  <p className="text-[11px] text-earth-400 truncate">{vendorName}</p>
                  <h3 className="font-medium text-bark text-sm leading-tight line-clamp-2 mb-2">{name}</h3>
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
                    <button
                      onClick={(e) => handleAddCart(e, pid, minQty)}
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

// Heart button component - reusable across product cards and product page
export function FavoriteButton({ productId, className = '' }) {
  const { currentUser, favorites, toggleFavorite } = useApp();
  const navigate = useNavigate();
  const toast = useToast();

  const isFav = currentUser
    ? ((favorites[currentUser.userId ?? currentUser.UserId] || []).includes(productId))
    : false;

  const handleClick = (e) => {
    e.stopPropagation();
    if (!currentUser) { navigate('/auth'); return; }
    toggleFavorite(productId);
    toast.success(isFav ? 'Seçilmişlərdən çıxarıldı' : 'Seçilmişlərə əlavə edildi');
  };

  return (
    <button onClick={handleClick}
      className={clsx(
        'w-8 h-8 rounded-full flex items-center justify-center transition-all duration-200',
        isFav
          ? 'bg-white/90 shadow-sm'
          : 'bg-white/70 hover:bg-white/90',
        className
      )}>
      <Heart size={15} className={isFav ? 'text-red-500 fill-red-500' : 'text-earth-400'} />
    </button>
  );
}