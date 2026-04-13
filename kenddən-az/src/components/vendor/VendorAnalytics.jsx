import { useMemo } from 'react';
import { AlertTriangle, TrendingUp, Package } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { StatCard } from '../shared/UI';
import { clsx } from 'clsx';

const MONTHS = ['Yan','Fev','Mar','Apr','May','İyn','İyl','Avq','Sen','Okt','Noy','Dek'];
const LOW_STOCK_THRESHOLD = 10;

function MiniBarChart({ data, color = '#2d6e2d' }) {
  const max = Math.max(...data.map(d => d.value), 1);
  return (
    <div className="flex items-end gap-1 h-24">
      {data.map((d, i) => (
        <div key={i} className="flex-1 flex flex-col items-center gap-1 group">
          <div
            className="w-full rounded-t-sm transition-all duration-500"
            style={{
              height: `${Math.max((d.value / max) * 80, d.value > 0 ? 4 : 0)}px`,
              backgroundColor: i === data.length - 1 ? color : color + '66',
            }}
            title={`${d.label}: ${d.value.toFixed(2)} ₼`}
          />
          <span className="text-[9px] text-earth-400">{d.label}</span>
        </div>
      ))}
    </div>
  );
}

function DonutChart({ segments }) {
  const total = segments.reduce((s, seg) => s + seg.value, 0);
  if (total === 0) return (
    <div className="w-20 h-20 rounded-full border-4 border-earth-100 flex items-center justify-center">
      <span className="text-xs text-earth-400">0</span>
    </div>
  );

  let cumulative = 0;
  const paths = segments.map(seg => {
    const pct   = seg.value / total;
    const start = cumulative;
    cumulative += pct;
    const startAngle = start * 2 * Math.PI - Math.PI / 2;
    const endAngle   = cumulative * 2 * Math.PI - Math.PI / 2;
    const r = 36, cx = 44, cy = 44;
    const x1 = cx + r * Math.cos(startAngle);
    const y1 = cy + r * Math.sin(startAngle);
    const x2 = cx + r * Math.cos(endAngle);
    const y2 = cy + r * Math.sin(endAngle);
    const large = pct > 0.5 ? 1 : 0;
    return { ...seg, d: `M${cx},${cy} L${x1},${y1} A${r},${r} 0 ${large},1 ${x2},${y2} Z` };
  });

  return (
    <svg width="88" height="88" viewBox="0 0 88 88">
      {paths.map((seg, i) => (
        <path key={i} d={seg.d} fill={seg.color} opacity="0.85" />
      ))}
      <circle cx="44" cy="44" r="22" fill="white" />
      <text x="44" y="49" textAnchor="middle" fontSize="11" fontWeight="600" fill="#3d2c1e">
        {total.toFixed(0)}₼
      </text>
    </svg>
  );
}

export default function VendorAnalytics({ vendor }) {
  const { vendorOrders, products } = useApp();

  const myProducts = products.filter(p => p.vendorId === vendor.vendorId);
  const myOrders   = vendorOrders.filter(vo => vo.vendorId === vendor.vendorId);

  // Low stock products
  const lowStockProds = myProducts.filter(p => p.stockQuantity <= LOW_STOCK_THRESHOLD && p.status === 1);

  // Monthly revenue for last 6 months
  const monthlyData = useMemo(() => {
    const now   = new Date();
    const months = Array.from({ length: 6 }, (_, i) => {
      const d = new Date(now.getFullYear(), now.getMonth() - (5 - i), 1);
      return { year: d.getFullYear(), month: d.getMonth(), label: MONTHS[d.getMonth()], value: 0 };
    });
    myOrders.filter(vo => vo.status === 4).forEach(vo => {
      const d = new Date(vo.updatedAt);
      const slot = months.find(m => m.year === d.getFullYear() && m.month === d.getMonth());
      if (slot) slot.value += vo.subTotal;
    });
    return months;
  }, [myOrders]);

  // Order status breakdown for donut
  const statusCounts = useMemo(() => {
    const counts = { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    myOrders.forEach(vo => counts[vo.status]++);
    return [
      { label: 'Yeni',        value: counts[0], color: '#3b82f6' },
      { label: 'Hazırlanır',  value: counts[1] + counts[2], color: '#f59e0b' },
      { label: 'Kuryerdə',    value: counts[3], color: '#8b5cf6' },
      { label: 'Tamamlandı',  value: counts[4], color: '#22c55e' },
      { label: 'Ləğv',        value: counts[5], color: '#ef4444' },
    ].filter(s => s.value > 0);
  }, [myOrders]);

  // Top selling products
  const { orderItems } = useApp();
  const topProducts = useMemo(() => {
    const tally = {};
    orderItems.forEach(item => {
      const prod = myProducts.find(p => p.productId === item.productId);
      if (!prod) return;
      if (!tally[item.productId]) tally[item.productId] = { name: prod.name, unit: prod.unit, qty: 0, revenue: 0 };
      tally[item.productId].qty     += item.quantity;
      tally[item.productId].revenue += item.lineTotal;
    });
    return Object.values(tally).sort((a, b) => b.revenue - a.revenue).slice(0, 5);
  }, [orderItems, myProducts]);

  const totalRevenue    = myOrders.filter(vo => vo.status === 4).reduce((s, vo) => s + vo.subTotal, 0);
  const completedOrders = myOrders.filter(vo => vo.status === 4).length;
  const avgOrderValue   = completedOrders > 0 ? totalRevenue / completedOrders : 0;
  const conversionRate  = myOrders.length > 0 ? (completedOrders / myOrders.length * 100) : 0;

  return (
    <div className="space-y-5 animate-fade-in">
      {/* KPI cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatCard label="Ümumi gəlir"      value={`${totalRevenue.toFixed(2)} ₼`}   icon="💰" color="amber" />
        <StatCard label="Tamamlanan sifariş" value={completedOrders}                 icon="✅" color="forest" />
        <StatCard label="Ortalama sifariş"  value={`${avgOrderValue.toFixed(2)} ₼`} icon="📊" color="blue" />
        <StatCard label="Uğur faizi"        value={`${conversionRate.toFixed(0)}%`}  icon="🎯" color="earth" />
      </div>

      <div className="grid md:grid-cols-2 gap-5">
        {/* Revenue chart */}
        <div className="card p-5">
          <div className="flex items-center gap-2 mb-4">
            <TrendingUp size={16} className="text-forest-600" />
            <h3 className="font-display font-bold text-bark">Son 6 ay gəliri</h3>
          </div>
          {totalRevenue === 0 ? (
            <div className="h-24 flex items-center justify-center text-earth-400 text-sm">
              Hələ tamamlanan sifariş yoxdur
            </div>
          ) : (
            <MiniBarChart data={monthlyData} />
          )}
          <div className="flex justify-between mt-2">
            <span className="text-xs text-earth-400">
              Bu ay: <span className="font-medium text-bark">{monthlyData[monthlyData.length - 1]?.value.toFixed(2)} ₼</span>
            </span>
            <span className="text-xs text-earth-400">
              Cəmi: <span className="font-medium text-bark">{totalRevenue.toFixed(2)} ₼</span>
            </span>
          </div>
        </div>

        {/* Order status donut */}
        <div className="card p-5">
          <div className="flex items-center gap-2 mb-4">
            <Package size={16} className="text-earth-500" />
            <h3 className="font-display font-bold text-bark">Sifariş statusları</h3>
          </div>
          {myOrders.length === 0 ? (
            <div className="h-24 flex items-center justify-center text-earth-400 text-sm">Hələ sifariş yoxdur</div>
          ) : (
            <div className="flex items-center gap-5">
              <DonutChart segments={statusCounts} />
              <div className="space-y-1.5">
                {statusCounts.map(s => (
                  <div key={s.label} className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-sm flex-shrink-0" style={{ backgroundColor: s.color }} />
                    <span className="text-xs text-earth-600">{s.label}</span>
                    <span className="text-xs font-bold text-bark ml-auto pl-3">{s.value}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Top products */}
      {topProducts.length > 0 && (
        <div className="card p-5">
          <h3 className="font-display font-bold text-bark mb-4">Ən çox satılan məhsullar</h3>
          <div className="space-y-3">
            {topProducts.map((prod, i) => {
              const maxRev = topProducts[0].revenue;
              const pct    = maxRev > 0 ? (prod.revenue / maxRev) * 100 : 0;
              return (
                <div key={i} className="flex items-center gap-3">
                  <span className="w-5 text-xs text-earth-400 font-medium text-right">{i + 1}.</span>
                  <div className="flex-1 min-w-0">
                    <div className="flex justify-between mb-1">
                      <span className="text-sm font-medium text-bark truncate">{prod.name}</span>
                      <span className="text-sm font-bold text-forest-700 flex-shrink-0 ml-2">{prod.revenue.toFixed(2)} ₼</span>
                    </div>
                    <div className="h-1.5 bg-earth-100 rounded-full overflow-hidden">
                      <div className="h-full bg-forest-500 rounded-full transition-all duration-700"
                        style={{ width: `${pct}%` }} />
                    </div>
                    <span className="text-[10px] text-earth-400">{prod.qty.toFixed(1)} {prod.unit} satıldı</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Low stock alert */}
      {lowStockProds.length > 0 && (
        <div className="card p-5 border-amber-200 bg-amber-50/40">
          <div className="flex items-center gap-2 mb-3">
            <AlertTriangle size={16} className="text-amber-600" />
            <h3 className="font-display font-bold text-bark">Stok xəbərdarlığı</h3>
            <span className="badge bg-amber-100 text-amber-800 text-xs">{lowStockProds.length} məhsul</span>
          </div>
          <div className="space-y-2">
            {lowStockProds.map(prod => (
              <div key={prod.productId} className="flex items-center justify-between py-2 border-b border-amber-100 last:border-0">
                <div className="flex items-center gap-2">
                  <div className={clsx('w-2 h-2 rounded-full',
                    prod.stockQuantity === 0 ? 'bg-red-500' : prod.stockQuantity <= 5 ? 'bg-orange-500' : 'bg-amber-400')} />
                  <span className="text-sm font-medium text-bark">{prod.name}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className={clsx('text-sm font-bold',
                    prod.stockQuantity === 0 ? 'text-red-600' : prod.stockQuantity <= 5 ? 'text-orange-600' : 'text-amber-600')}>
                    {prod.stockQuantity} {prod.unit}
                  </span>
                  {prod.stockQuantity === 0 && (
                    <span className="badge bg-red-100 text-red-700 text-[10px]">Bitmişdir</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
