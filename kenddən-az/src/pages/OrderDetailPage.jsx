import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Package, MapPin, CreditCard, ChevronLeft, XCircle, Printer } from 'lucide-react';
import { useApp } from '../context/AppContextAPI';
import { useToast } from '../components/shared/Toast';
import { StatusBadge, Empty } from '../components/shared/UI';
import { ordersApi } from '../services/api';
import { clsx } from 'clsx';

const STEPS = ['Yeni','Qəbul edildi','Hazırlanır','Kuryerdə','Tamamlandı'];

function OrderProgress({ status }) {
  if (status === 5) return (
    <div className="flex items-center gap-2 py-3 px-4 bg-red-50 rounded-xl border border-red-200">
      <XCircle size={16} className="text-red-500" />
      <span className="text-sm text-red-700 font-medium">Sifariş ləğv edildi</span>
    </div>
  );
  return (
    <div className="flex items-center gap-1">
      {STEPS.map((step, i) => (
        <div key={i} className="flex items-center flex-1 last:flex-none">
          <div className="flex flex-col items-center gap-1">
            <div className={clsx('w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-all',
              i < status ? 'bg-forest-600 text-white' :
              i === status ? 'bg-forest-200 text-forest-800 ring-2 ring-forest-400' :
              'bg-earth-100 text-earth-400')}>
              {i < status ? '✓' : i + 1}
            </div>
            <span className={clsx('text-[10px] text-center leading-tight whitespace-nowrap',
              i === status ? 'text-forest-700 font-medium' : 'text-earth-400')}>
              {step}
            </span>
          </div>
          {i < STEPS.length - 1 && (
            <div className={clsx('flex-1 h-0.5 mx-1 mb-4 rounded',
              i < status ? 'bg-forest-500' : 'bg-earth-200')} />
          )}
        </div>
      ))}
    </div>
  );
}

export default function OrderDetailPage() {
  const { orderId } = useParams();
  const navigate    = useNavigate();
  const { currentUser, cancelOrder } = useApp();
  const toast = useToast();

  const [data,    setData]    = useState(null);
  const [loading, setLoading] = useState(true);
  const [cancelling, setCancelling] = useState(false);

  useEffect(() => {
    if (!currentUser) return;
    ordersApi.get(orderId)
      .then(d => setData(d))
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, [orderId, currentUser]);

  if (!currentUser) { navigate('/auth'); return null; }

  if (loading) return (
    <div className="max-w-3xl mx-auto px-4 py-10 space-y-4">
      {[1,2,3].map(i => <div key={i} className="card p-5 h-32 animate-pulse bg-earth-50" />)}
    </div>
  );

  if (!data?.order) return (
    <div className="max-w-2xl mx-auto px-4 py-20">
      <Empty icon="📦" message="Sifariş tapılmadı" />
    </div>
  );

  const { order, vendorOrders = [], items = [], payment } = data;

  const orderNumber = order.OrderNumber ?? order.orderNumber;
  const totalAmount = Number(order.TotalAmount    ?? order.totalAmount);
  const shipping    = Number(order.ShippingAmount ?? order.shippingAmount ?? 0);
  const createdAt   = order.CreatedAt ?? order.createdAt;

  const maxStatus   = Math.max(...vendorOrders.map(vo => vo.Status ?? vo.status ?? 0));
  const canCancel   = vendorOrders.every(vo => (vo.Status ?? vo.status) === 0);

  const methodLabel = { card: '💳 Kartla', cash_on_delivery: '💵 Qapıda', online: '🌐 Online' };

  const handleCancel = async () => {
    if (!canCancel) return;
    setCancelling(true);
    const res = await cancelOrder(orderId);
    if (res.ok) {
      toast.info('Sifariş ləğv edildi');
      // refresh
      ordersApi.get(orderId).then(d => setData(d)).catch(() => {});
    } else {
      toast.error(res.error);
    }
    setCancelling(false);
  };

  const deliveryInfo = (() => {
    try { return order.DeliverySnapshot ? JSON.parse(order.DeliverySnapshot) : null; }
    catch { return null; }
  })();

  return (
    <div className="max-w-3xl mx-auto px-4 py-6">
      <button onClick={() => navigate('/orders')}
        className="flex items-center gap-1 text-earth-500 hover:text-bark text-sm mb-5 transition-colors">
        <ChevronLeft size={16} /> Sifarişlərə qayıt
      </button>

      {/* Header */}
      <div className="card p-5 mb-4">
        <div className="flex items-start justify-between mb-4">
          <div>
            <p className="font-mono text-lg font-bold text-forest-700">{orderNumber}</p>
            <p className="text-xs text-earth-400 mt-0.5">
              {new Date(createdAt).toLocaleString('az-AZ')}
            </p>
          </div>
          <div className="flex gap-2">
            {canCancel && (
              <button onClick={handleCancel} disabled={cancelling}
                className="flex items-center gap-1.5 px-3 py-1.5 text-red-600 bg-red-50 hover:bg-red-100 rounded-xl text-xs font-medium transition-colors">
                <XCircle size={13} />
                {cancelling ? 'Ləğv edilir...' : 'Ləğv et'}
              </button>
            )}
            <button onClick={() => window.print()}
              className="flex items-center gap-1.5 px-3 py-1.5 text-earth-600 bg-earth-100 hover:bg-earth-200 rounded-xl text-xs font-medium transition-colors">
              <Printer size={13} /> Çap et
            </button>
          </div>
        </div>
        <OrderProgress status={maxStatus} />
      </div>

      {/* Vendor sub-orders */}
      {vendorOrders.map(vo => {
        const voId       = vo.VendorOrderId ?? vo.vendorOrderId;
        const storeName  = vo.StoreName ?? vo.storeName;
        const voRegion   = vo.VendorRegion ?? vo.vendorRegion;
        const voStatus   = vo.Status ?? vo.status ?? 0;
        const voSubTotal = Number(vo.SubTotal ?? vo.subTotal ?? 0);
        const voTracking = vo.TrackingCode ?? vo.trackingCode;
        const voItems    = items.filter(i => (i.VendorOrderId ?? i.vendorOrderId) === voId);

        return (
          <div key={voId} className="card p-5 mb-4">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-forest-100 flex items-center justify-center text-forest-700 font-bold text-sm">
                  {storeName?.[0]}
                </div>
                <div>
                  <p className="font-medium text-bark text-sm">{storeName}</p>
                  <p className="text-xs text-earth-400">{voRegion}</p>
                </div>
              </div>
              <StatusBadge status={voStatus} />
            </div>

            <div className="space-y-3 mb-4">
              {voItems.map(item => {
                const iName  = item.ProductName ?? item.productName;
                const iQty   = Number(item.Quantity  ?? item.quantity);
                const iUnit  = item.Unit      ?? item.unit;
                const iPrice = Number(item.UnitPrice ?? item.unitPrice);
                const iTotal = Number(item.LineTotal  ?? item.lineTotal ?? iPrice * iQty);
                return (
                  <div key={item.OrderItemId ?? item.orderItemId} className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-earth-50 flex items-center justify-center text-xl flex-shrink-0">🌿</div>
                    <div className="flex-1">
                      <p className="text-sm font-medium text-bark">{iName}</p>
                      <p className="text-xs text-earth-400">{iQty} {iUnit} × {iPrice.toFixed(2)} ₼</p>
                    </div>
                    <p className="font-bold text-bark text-sm">{iTotal.toFixed(2)} ₼</p>
                  </div>
                );
              })}
            </div>

            <div className="border-t border-earth-100 pt-3 space-y-1.5 text-sm">
              <div className="flex justify-between text-earth-500">
                <span>Məbləğ</span>
                <span>{voSubTotal.toFixed(2)} ₼</span>
              </div>
              {voTracking && (
                <div className="flex justify-between">
                  <span className="text-earth-500">İzləmə kodu</span>
                  <span className="font-mono text-forest-700 font-medium">{voTracking}</span>
                </div>
              )}
            </div>
          </div>
        );
      })}

      {/* Delivery + Payment */}
      <div className="grid md:grid-cols-2 gap-4">
        {deliveryInfo && (
          <div className="card p-4">
            <div className="flex items-center gap-2 mb-3">
              <MapPin size={15} className="text-earth-400" />
              <h3 className="font-medium text-bark text-sm">Çatdırılma ünvanı</h3>
            </div>
            <p className="text-sm text-bark font-medium">{deliveryInfo.Title ?? deliveryInfo.title}</p>
            <p className="text-sm text-earth-600">{deliveryInfo.Region ?? deliveryInfo.region}, {deliveryInfo.City ?? deliveryInfo.city}</p>
            <p className="text-xs text-earth-400">{deliveryInfo.AddressLine ?? deliveryInfo.addressLine}</p>
          </div>
        )}

        <div className="card p-4">
          <div className="flex items-center gap-2 mb-3">
            <CreditCard size={15} className="text-earth-400" />
            <h3 className="font-medium text-bark text-sm">Ödəniş məlumatı</h3>
          </div>
          {payment && (
            <p className="text-sm text-earth-600">{methodLabel[payment.Method ?? payment.method] || 'Digər'}</p>
          )}
          <div className="border-t border-earth-100 mt-3 pt-3 space-y-1 text-sm">
            <div className="flex justify-between text-earth-500">
              <span>Məhsullar</span><span>{totalAmount.toFixed(2)} ₼</span>
            </div>
            <div className="flex justify-between text-earth-500">
              <span>Çatdırılma</span>
              <span>{shipping === 0 ? 'Pulsuz' : `${shipping.toFixed(2)} ₼`}</span>
            </div>
            <div className="flex justify-between font-bold text-bark">
              <span>Cəmi</span>
              <span className="font-display">{(totalAmount + shipping).toFixed(2)} ₼</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
