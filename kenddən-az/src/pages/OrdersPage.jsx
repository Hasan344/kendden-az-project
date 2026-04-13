import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContextAPI';
import { StatusBadge, Empty } from '../components/shared/UI';
import { OrderCardSkeleton } from '../components/shared/Skeletons';
import { Package, ChevronRight } from 'lucide-react';
import { useState } from 'react';

export default function OrdersPage() {
  const { getMyOrders, fetchMyOrders, currentUser } = useApp();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!currentUser) return;
    fetchMyOrders().finally(() => setLoading(false));
  }, [currentUser]);

  if (!currentUser) { navigate('/auth'); return null; }

  const myOrders = getMyOrders();

  return (
    <div className="max-w-3xl mx-auto px-4 py-6">
      <h1 className="font-display text-2xl font-bold text-bark mb-6">Sifarişlərim</h1>

      {loading ? (
        <div className="space-y-4">
          {[1,2,3].map(i => <OrderCardSkeleton key={i} />)}
        </div>
      ) : myOrders.length === 0 ? (
        <div className="text-center">
          <Empty icon="📦" message="Hələ sifariş verməmisiniz" sub="İlk sifarişinizi verin" />
          <button onClick={() => navigate('/')} className="btn-primary mt-4">Mağazaya get</button>
        </div>
      ) : (
        <div className="space-y-4">
          {myOrders.map(order => {
            const orderId     = order.OrderId     ?? order.orderId;
            const orderNumber = order.OrderNumber ?? order.orderNumber;
            const total       = Number(order.TotalAmount    ?? order.totalAmount);
            const shipping    = Number(order.ShippingAmount ?? order.shippingAmount ?? 0);
            const createdAt   = order.CreatedAt   ?? order.createdAt;
            const vendorCount = order.VendorCount ?? order.vendorCount ?? 1;

            return (
              <div key={orderId}
                onClick={() => navigate(`/orders/${orderId}`)}
                className="card p-5 cursor-pointer hover:shadow-md transition-all animate-fade-in">
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <p className="font-mono text-sm font-bold text-forest-700">{orderNumber}</p>
                    <p className="text-xs text-earth-400 mt-0.5">
                      {new Date(createdAt).toLocaleDateString('az-AZ', {
                        day: '2-digit', month: 'long', year: 'numeric'
                      })}
                    </p>
                  </div>
                  <div className="flex items-start gap-2">
                    <div className="text-right">
                      <p className="font-display font-bold text-bark">{total.toFixed(2)} ₼</p>
                      {shipping > 0 && (
                        <p className="text-xs text-earth-400">+ {shipping.toFixed(2)} ₼ çatdırılma</p>
                      )}
                    </div>
                    <ChevronRight size={16} className="text-earth-400 mt-1" />
                  </div>
                </div>

                <div className="flex items-center gap-2 text-earth-500 text-xs">
                  <Package size={13} />
                  <span>{vendorCount} satıcıdan sifariş</span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
