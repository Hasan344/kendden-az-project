import { useState, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { StatCard } from '../shared/UI';
import { UserX, UserCheck, Shield, TrendingUp } from 'lucide-react';
import { clsx } from 'clsx';

const MONTHS = ['Yan','Fev','Mar','Apr','May','İyn','İyl','Avq','Sen','Okt','Noy','Dek'];

function MiniBarChart({ data, color }) {
  const max = Math.max(...data.map(d => d.value), 1);
  return (
    <div className="flex items-end gap-1.5 h-28 px-1">
      {data.map((d, i) => (
        <div key={i} className="flex-1 flex flex-col items-center gap-1">
          <div className="w-full rounded-t transition-all duration-500"
            style={{
              height: `${Math.max((d.value / max) * 88, d.value > 0 ? 4 : 0)}px`,
              backgroundColor: i === data.length - 1 ? color : color + '55',
            }} />
          <span className="text-[9px] text-earth-400">{d.label}</span>
        </div>
      ))}
    </div>
  );
}

export function AdminAnalytics() {
  const { orders, vendorOrders, users, vendors, products, payments } = useApp();

  const monthlyOrders = useMemo(() => {
    const now    = new Date();
    const months = Array.from({ length: 6 }, (_, i) => {
      const d = new Date(now.getFullYear(), now.getMonth() - (5 - i), 1);
      return { year: d.getFullYear(), month: d.getMonth(), label: MONTHS[d.getMonth()], value: 0 };
    });
    orders.forEach(o => {
      const d = new Date(o.createdAt);
      const slot = months.find(m => m.year === d.getFullYear() && m.month === d.getMonth());
      if (slot) slot.value++;
    });
    return months;
  }, [orders]);

  const monthlyRevenue = useMemo(() => {
    const now    = new Date();
    const months = Array.from({ length: 6 }, (_, i) => {
      const d = new Date(now.getFullYear(), now.getMonth() - (5 - i), 1);
      return { year: d.getFullYear(), month: d.getMonth(), label: MONTHS[d.getMonth()], value: 0 };
    });
    vendorOrders.filter(vo => vo.status === 4).forEach(vo => {
      const d = new Date(vo.updatedAt);
      const slot = months.find(m => m.year === d.getFullYear() && m.month === d.getMonth());
      if (slot) slot.value += vo.commissionAmount;
    });
    return months;
  }, [vendorOrders]);

  const totalCommission  = vendorOrders.filter(vo => vo.status === 4).reduce((s, vo) => s + vo.commissionAmount, 0);
  const totalGMV         = vendorOrders.filter(vo => vo.status === 4).reduce((s, vo) => s + vo.subTotal, 0);
  const activeVendors    = vendors.filter(v => v.status === 1).length;
  const activeProducts   = products.filter(p => p.status === 1).length;
  const cancelRate       = vendorOrders.length > 0
    ? (vendorOrders.filter(vo => vo.status === 5).length / vendorOrders.length * 100) : 0;

  const topVendors = useMemo(() => {
    return vendors.map(v => {
      const vos = vendorOrders.filter(vo => vo.vendorId === v.vendorId && vo.status === 4);
      return { ...v, completedOrders: vos.length, revenue: vos.reduce((s, vo) => s + vo.subTotal, 0) };
    }).sort((a, b) => b.revenue - a.revenue).slice(0, 5);
  }, [vendors, vendorOrders]);

  const usersByRole = {
    buyers:  users.filter(u => u.role === 1).length,
    sellers: users.filter(u => u.role === 2).length,
    admins:  users.filter(u => u.role === 3).length,
  };

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatCard label="Platform dövriyyəsi" value={`${totalGMV.toFixed(0)} ₼`}     icon="💹" color="amber" />
        <StatCard label="Komissiya gəliri"     value={`${totalCommission.toFixed(0)} ₼`} icon="💰" color="forest" />
        <StatCard label="Ləğv faizi"           value={`${cancelRate.toFixed(1)}%`}    icon="❌" color="earth" />
        <StatCard label="Aktiv məhsul"         value={activeProducts}                 icon="🌿" color="blue" />
      </div>

      <div className="grid md:grid-cols-2 gap-5">
        <div className="card p-5">
          <div className="flex items-center gap-2 mb-4">
            <TrendingUp size={15} className="text-forest-600" />
            <h3 className="font-display font-bold text-bark text-sm">Aylıq sifarişlər</h3>
          </div>
          <MiniBarChart data={monthlyOrders} color="#2d6e2d" />
        </div>
        <div className="card p-5">
          <div className="flex items-center gap-2 mb-4">
            <TrendingUp size={15} className="text-amber-600" />
            <h3 className="font-display font-bold text-bark text-sm">Aylıq komissiya (₼)</h3>
          </div>
          <MiniBarChart data={monthlyRevenue} color="#b45309" />
        </div>
      </div>

      {/* User breakdown */}
      <div className="card p-5">
        <h3 className="font-display font-bold text-bark mb-4">İstifadəçi bölgüsü</h3>
        <div className="grid grid-cols-3 gap-4">
          {[
            ['🛒', 'Alıcılar', usersByRole.buyers, 'bg-blue-100 text-blue-700'],
            ['🏪', 'Satıcılar', usersByRole.sellers, 'bg-forest-100 text-forest-700'],
            ['👑', 'Adminlər', usersByRole.admins, 'bg-purple-100 text-purple-700'],
          ].map(([icon, label, count, cls]) => (
            <div key={label} className={clsx('rounded-xl p-3 text-center', cls)}>
              <div className="text-xl">{icon}</div>
              <p className="text-2xl font-display font-bold mt-1">{count}</p>
              <p className="text-xs opacity-80">{label}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Top vendors */}
      <div className="card p-5">
        <h3 className="font-display font-bold text-bark mb-4">Ən yaxşı satıcılar</h3>
        <div className="space-y-2">
          {topVendors.map((v, i) => {
            const maxRev = topVendors[0]?.revenue || 1;
            return (
              <div key={v.vendorId} className="flex items-center gap-3">
                <span className="w-5 text-xs text-earth-400 font-medium text-right">{i + 1}.</span>
                <div className="flex-1">
                  <div className="flex justify-between mb-1">
                    <span className="text-sm font-medium text-bark">{v.storeName}</span>
                    <span className="text-sm font-bold text-forest-700">{v.revenue.toFixed(2)} ₼</span>
                  </div>
                  <div className="h-1.5 bg-earth-100 rounded-full overflow-hidden">
                    <div className="h-full bg-forest-500 rounded-full transition-all duration-700"
                      style={{ width: `${(v.revenue / maxRev) * 100}%` }} />
                  </div>
                  <span className="text-[10px] text-earth-400">{v.completedOrders} tamamlanan sifariş</span>
                </div>
              </div>
            );
          })}
          {topVendors.length === 0 && (
            <p className="text-earth-400 text-sm text-center py-4">Hələ satış yoxdur</p>
          )}
        </div>
      </div>
    </div>
  );
}

export function AdminUserManagement() {
  const { users, setUsers, vendors } = useApp();
  const [search, setSearch]         = useState('');
  const [roleFilter, setRoleFilter] = useState('all');

  const filtered = users.filter(u => {
    const matchSearch = u.fullName.toLowerCase().includes(search.toLowerCase()) ||
                        (u.email || '').toLowerCase().includes(search.toLowerCase());
    const matchRole   = roleFilter === 'all' || u.role === Number(roleFilter);
    return matchSearch && matchRole;
  });

  const toggleActive = (userId) => {
    setUsers(prev => prev.map(u =>
      u.userId === userId ? { ...u, isActive: !u.isActive } : u
    ));
  };

  const changeRole = (userId, role) => {
    setUsers(prev => prev.map(u => u.userId === userId ? { ...u, role: Number(role) } : u));
  };

  const roleLabels = { 1: '🛒 Alıcı', 2: '🏪 Satıcı', 3: '👑 Admin' };

  return (
    <div className="space-y-4 animate-fade-in">
      <div className="flex gap-3">
        <input value={search} onChange={e => setSearch(e.target.value)}
          placeholder="Ad və ya e-mail axtar..." className="input-field flex-1" />
        <select value={roleFilter} onChange={e => setRoleFilter(e.target.value)} className="input-field !w-auto">
          <option value="all">Bütün rollar</option>
          <option value="1">Alıcılar</option>
          <option value="2">Satıcılar</option>
          <option value="3">Adminlər</option>
        </select>
      </div>

      <div className="card overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-earth-50 border-b border-earth-100">
              <th className="text-left py-3 px-4 text-xs font-medium text-earth-500">İstifadəçi</th>
              <th className="text-left py-3 px-4 text-xs font-medium text-earth-500 hidden md:table-cell">Telefon</th>
              <th className="text-left py-3 px-4 text-xs font-medium text-earth-500">Rol</th>
              <th className="text-left py-3 px-4 text-xs font-medium text-earth-500">Status</th>
              <th className="text-right py-3 px-4 text-xs font-medium text-earth-500">Əməliyyat</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map(u => {
              const vendor = vendors.find(v => v.userId === u.userId);
              return (
                <tr key={u.userId} className="border-b border-earth-50 last:border-0 hover:bg-earth-50/50 transition-colors">
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-lg bg-forest-100 flex items-center justify-center text-forest-700 font-bold text-xs flex-shrink-0">
                        {u.fullName[0]}
                      </div>
                      <div>
                        <p className="font-medium text-bark">{u.fullName}</p>
                        <p className="text-xs text-earth-400">{u.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-4 text-earth-500 hidden md:table-cell">{u.phoneNumber || '—'}</td>
                  <td className="py-3 px-4">
                    <select
                      value={u.role}
                      onChange={e => changeRole(u.userId, e.target.value)}
                      className="text-xs border border-earth-200 rounded-lg px-2 py-1 bg-white focus:outline-none focus:ring-1 focus:ring-forest-400">
                      <option value={1}>🛒 Alıcı</option>
                      <option value={2}>🏪 Satıcı</option>
                      <option value={3}>👑 Admin</option>
                    </select>
                  </td>
                  <td className="py-3 px-4">
                    <span className={clsx('badge text-xs',
                      u.isActive ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800')}>
                      {u.isActive ? 'Aktiv' : 'Blok'}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right">
                    <button onClick={() => toggleActive(u.userId)}
                      className={clsx('flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ml-auto',
                        u.isActive
                          ? 'bg-red-50 text-red-600 hover:bg-red-100'
                          : 'bg-green-50 text-green-600 hover:bg-green-100')}>
                      {u.isActive
                        ? <><UserX size={11} /> Blokla</>
                        : <><UserCheck size={11} /> Aktivləşdir</>}
                    </button>
                  </td>
                </tr>
              );
            })}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={5} className="py-10 text-center text-earth-400 text-sm">İstifadəçi tapılmadı</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-earth-400">{filtered.length} / {users.length} istifadəçi göstərilir</p>
    </div>
  );
}
