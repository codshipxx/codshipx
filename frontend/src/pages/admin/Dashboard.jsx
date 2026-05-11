import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import { Users, Package, ShieldCheck, CreditCard, TrendingUp, AlertTriangle, Zap, ClipboardList, DollarSign, Calendar, ArrowRight, BadgeCheck, Settings } from 'lucide-react'
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis,
  Tooltip, BarChart, Bar, CartesianGrid, Cell
} from 'recharts'
import DashboardLayout from '@/components/layout/DashboardLayout'
import { StatCard, GlassCard } from '@/components/ui/Cards'
import api from '@/utils/api'

const STATUS_BADGE = {
  pending:         { bg: 'rgba(245,158,11,0.15)',  color: '#fbbf24' },
  dispatched:      { bg: 'rgba(59,130,246,0.15)',  color: '#60a5fa' },
  in_transit:      { bg: 'rgba(139,92,246,0.15)',  color: '#c4b5fd' },
  out_for_delivery:{ bg: 'rgba(249,115,22,0.15)',  color: '#fdba74' },
  delivered:       { bg: 'rgba(16,185,129,0.12)',  color: '#34d399' },
  returned:        { bg: 'rgba(244,63,94,0.12)',   color: '#fb7185' },
  cancelled:       { bg: 'rgba(107,114,128,0.15)', color: '#9ca3af' },
}

export default function AdminDashboard() {
  const navigate = useNavigate()
  const [stats, setStats]         = useState(null)
  const [recentOrders, setRecentOrders] = useState([])
  const [pendingSmsRequests, setPendingSmsRequests] = useState(0)
  const [loading, setLoading]     = useState(true)

  useEffect(() => {
    Promise.all([
      api.get('/admin/dashboard'),
      api.get('/admin/orders?per_page=8&sort=desc').catch(() => ({ data: { data: [] } })),
      api.get('/admin/sms-gateway/requests?status=pending').catch(() => ({ data: { total: 0 } })),
    ]).then(([dashRes, ordersRes, smsReqRes]) => {
      setStats(dashRes.data)
      setRecentOrders(ordersRes.data?.data || ordersRes.data || [])
      setPendingSmsRequests(Number(smsReqRes?.data?.total || 0))
    }).catch(() => {}).finally(() => setLoading(false))
  }, [])

  const weekData   = stats?.weekly_orders || []
  const topSellers = stats?.top_sellers   || []

  return (
    <DashboardLayout isAdmin>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-white font-display">
          Admin <span className="gradient-text">Dashboard</span>
        </h1>
        <p className="text-slate-400 text-sm mt-0.5">Platform overview & analytics</p>
      </div>

      {/* KYC Alert */}
      {stats?.kyc_pending > 0 && (
        <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}
          className="flex items-center justify-between p-4 rounded-xl mb-5"
          style={{ background: 'rgba(245,158,11,0.12)', border: '1px solid rgba(245,158,11,0.3)' }}>
          <div className="flex items-center gap-3">
            <AlertTriangle size={18} style={{ color: '#fbbf24' }} />
            <div>
              <p className="text-sm font-semibold" style={{ color: '#fbbf24' }}>
                {stats.kyc_pending} KYC Verification{stats.kyc_pending > 1 ? 's' : ''} Pending
              </p>
              <p className="text-xs" style={{ color: '#92400e' }}>Sellers waiting for identity verification approval</p>
            </div>
          </div>
          <button onClick={() => navigate('/admin/kyc')}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold text-white"
            style={{ background: 'linear-gradient(135deg,#f59e0b,#d97706)' }}>
            Review Now <ArrowRight size={14} />
          </button>
        </motion.div>
      )}

      {pendingSmsRequests > 0 && (
        <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}
          className="flex items-center justify-between p-4 rounded-xl mb-5"
          style={{ background: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,68,0.3)' }}>
          <div className="flex items-center gap-3">
            <AlertTriangle size={18} style={{ color: '#f87171' }} />
            <div>
              <p className="text-sm font-semibold" style={{ color: '#f87171' }}>
                {pendingSmsRequests} SMS Gateway Request{pendingSmsRequests > 1 ? 's' : ''} Pending
              </p>
              <p className="text-xs" style={{ color: '#fecaca' }}>Sellers are waiting for admin SMS configuration and approval</p>
            </div>
          </div>
          <button onClick={() => navigate('/admin/sms-gateway-requests')}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold text-white"
            style={{ background: 'linear-gradient(135deg,#ef4444,#dc2626)' }}>
            Open Requests <ArrowRight size={14} />
          </button>
        </motion.div>
      )}

      {/* Stat cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
        <StatCard title="Total Sellers"  value={stats?.total_sellers  ?? '—'} icon={Users}       color="purple"  delay={0} />
        <StatCard title="Total Orders"   value={stats?.total_orders   ?? '—'} icon={Package}     color="cyan"    delay={0.1} />
        <StatCard title="KYC Pending"    value={stats?.kyc_pending    ?? '—'} icon={ShieldCheck} color="amber"   delay={0.2} />
        <StatCard title="Credits Issued" value={stats?.credits_issued ?? '—'} icon={CreditCard}  color="emerald" delay={0.3} />
      </div>

      {/* Today's Activity */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        {[
          { label: "Orders Today",      value: stats?.orders_today      ?? '—', icon: Calendar,    color: '#7c3aed' },
          { label: "Orders This Month", value: stats?.orders_this_month ?? '—', icon: TrendingUp,  color: '#06b6d4' },
          { label: "Active Sellers",    value: stats?.active_sellers    ?? '—', icon: BadgeCheck,  color: '#10b981' },
          { label: "Avg Credit Bal.",   value: stats?.avg_credit_balance ?? '—', icon: DollarSign, color: '#f59e0b' },
        ].map(({ label, value, icon: Icon, color }, i) => (
          <motion.div key={label} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}
            className="rounded-xl p-4 flex items-center gap-3"
            style={{ background: 'var(--color-card)', border: '1px solid var(--color-border)' }}>
            <div className="w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0"
              style={{ background: color + '22' }}>
              <Icon size={18} style={{ color }} />
            </div>
            <div>
              <p className="text-xl font-bold" style={{ color: 'var(--text-primary)' }}>{value}</p>
              <p className="text-xs text-slate-400">{label}</p>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Quick Actions */}
      <GlassCard className="p-5 mb-6" delay={0.05}>
        <div className="flex items-center gap-2 mb-4">
          <Zap size={16} style={{ color: '#c4b5fd' }} />
          <h3 className="text-white font-semibold">Quick Actions</h3>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: 'Review KYC',     desc: 'Verify pending sellers',   icon: ShieldCheck, to: '/admin/kyc',     gradient: 'linear-gradient(135deg,#f59e0b,#d97706)', badge: stats?.kyc_pending || null },
            { label: 'SMS Requests',   desc: 'Configure seller gateways', icon: Settings,    to: '/admin/sms-gateway-requests', gradient: 'linear-gradient(135deg,#ef4444,#dc2626)', badge: pendingSmsRequests || null },
            { label: 'Manage Credits', desc: 'Assign seller credits',    icon: CreditCard,  to: '/admin/credits', gradient: 'linear-gradient(135deg,#10b981,#059669)' },
            { label: 'All Orders',     desc: 'View platform orders',     icon: Package,     to: '/admin/orders',  gradient: 'linear-gradient(135deg,#7c3aed,#4f46e5)' },
            { label: 'Reports',        desc: 'Platform analytics',       icon: TrendingUp,  to: '/admin/reports', gradient: 'linear-gradient(135deg,#06b6d4,#0891b2)' },
          ].map(({ label, desc, icon: Icon, to, gradient, badge }) => (
            <button key={label} onClick={() => navigate(to)}
              className="relative flex flex-col items-start p-4 rounded-xl text-left transition-all hover:scale-[1.02]"
              style={{ background: 'var(--color-card)', border: '1px solid var(--color-border)' }}>
              {badge > 0 && (
                <span className="absolute top-2 right-2 w-5 h-5 rounded-full text-[10px] font-bold flex items-center justify-center text-white"
                  style={{ background: '#f43f5e' }}>{badge}</span>
              )}
              <div className="w-9 h-9 rounded-lg flex items-center justify-center mb-2" style={{ background: gradient }}>
                <Icon size={16} className="text-white" />
              </div>
              <p className="text-sm font-semibold text-white">{label}</p>
              <p className="text-xs text-slate-400 mt-0.5">{desc}</p>
            </button>
          ))}
        </div>
      </GlassCard>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
        <GlassCard className="lg:col-span-2 p-5" delay={0.1}>
          <h3 className="text-white font-semibold mb-1">Weekly Orders (Platform)</h3>
          <p className="text-slate-400 text-xs mb-4">All sellers combined</p>
          <ResponsiveContainer width="100%" height={220}>
            <AreaChart data={weekData}>
              <defs>
                <linearGradient id="adminAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%"  stopColor="#7c3aed" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#7c3aed" stopOpacity={0} />
                </linearGradient>
              </defs>
              <XAxis dataKey="day" tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={{ background: '#1a1a2e', border: '1px solid rgba(124,58,237,0.3)', borderRadius: 8, fontSize: 12 }} />
              <Area type="monotone" dataKey="orders" stroke="#7c3aed" strokeWidth={2} fill="url(#adminAreaGrad)" name="Orders" />
            </AreaChart>
          </ResponsiveContainer>
        </GlassCard>

        <GlassCard className="p-5" delay={0.2}>
          <h3 className="text-white font-semibold mb-1">Seller Statuses</h3>
          <p className="text-slate-400 text-xs mb-4">Active, pending, suspended</p>
          {stats ? (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={[
                { name: 'Active',    count: stats.active_sellers    || 0, fill: '#10b981' },
                { name: 'Pending',   count: stats.pending_sellers   || 0, fill: '#f59e0b' },
                { name: 'Suspended', count: stats.suspended_sellers || 0, fill: '#f43f5e' },
              ]}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.03)" />
                <XAxis dataKey="name" tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ background: '#1a1a2e', border: '1px solid rgba(124,58,237,0.3)', borderRadius: 8, fontSize: 12 }} />
                <Bar dataKey="count" radius={[6,6,0,0]}>
                  {[
                    { fill: '#10b981' }, { fill: '#f59e0b' }, { fill: '#f43f5e' }
                  ].map((entry, i) => <Cell key={i} fill={entry.fill} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-40 flex items-center justify-center text-slate-500 text-sm">Loading…</div>
          )}
        </GlassCard>
      </div>

      {/* Top sellers */}
      <GlassCard className="p-5 mb-6" delay={0.25}>
        <h3 className="text-white font-semibold mb-4 flex items-center gap-2">
          <TrendingUp size={18} className="text-violet-400" /> Top Sellers This Month
        </h3>
        {topSellers.length === 0 ? (
          <p className="text-slate-400 text-sm py-4 text-center">No data yet</p>
        ) : (
          <div className="space-y-2">
            {topSellers.map((s, i) => (
              <motion.div
                key={s.id}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.05 }}
                className="flex items-center gap-3 p-3 rounded-xl"
                style={{ background: 'var(--color-surface)' }}
              >
                <span className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold text-white"
                      style={{ background: i < 3 ? 'linear-gradient(135deg, #7c3aed, #06b6d4)' : 'rgba(107,114,128,0.18)' }}>
                  {i + 1}
                </span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-white">{s.name}</p>
                  <p className="text-xs text-slate-400">{s.business_name}</p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-bold text-white">{s.orders_count} orders</p>
                  <p className="text-xs text-emerald-400">{s.delivery_rate}% delivery</p>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </GlassCard>

      {/* Recent Orders */}
      <GlassCard className="p-5" delay={0.3}>
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-white font-semibold flex items-center gap-2">
            <ClipboardList size={18} className="text-violet-400" /> Recent Orders
          </h3>
          <button onClick={() => navigate('/admin/orders')}
            className="flex items-center gap-1 text-xs font-medium px-3 py-1.5 rounded-lg"
            style={{ background: 'rgba(152,204,64,0.12)', color: 'var(--color-primary)', border: '1px solid rgba(152,204,64,0.28)' }}>
            View All <ArrowRight size={12} />
          </button>
        </div>
        {recentOrders.length === 0 ? (
          <p className="text-slate-400 text-sm py-4 text-center">No orders yet</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr style={{ borderBottom: '1px solid var(--color-border)' }}>
                  {['Order #', 'Seller', 'Customer', 'COD', 'Status', 'Date'].map(h => (
                    <th key={h} className="pb-2 text-left font-semibold" style={{ color: '#64748b' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {recentOrders.map((o, i) => {
                  const st = STATUS_BADGE[o.status] || { bg: 'rgba(100,116,139,0.15)', color: '#94a3b8' }
                  return (
                    <motion.tr key={o.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.04 }}
                      className="border-b" style={{ borderColor: 'var(--color-border)' }}>
                      <td className="py-2.5 pr-3 font-mono font-semibold" style={{ color: 'var(--color-primary)' }}>{o.order_number}</td>
                      <td className="py-2.5 pr-3" style={{ color: 'var(--text-primary)' }}>{o.seller?.business_name || o.seller?.name || '—'}</td>
                      <td className="py-2.5 pr-3" style={{ color: 'var(--text-muted)' }}>{o.customer_name}</td>
                      <td className="py-2.5 pr-3 font-semibold" style={{ color: '#34d399' }}>
                        {Number(o.cod_amount || 0).toLocaleString()}
                      </td>
                      <td className="py-2.5 pr-3">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase"
                          style={{ background: st.bg, color: st.color }}>
                          {o.status?.replace(/_/g, ' ')}
                        </span>
                      </td>
                      <td className="py-2.5" style={{ color: '#64748b' }}>
                        {o.created_at ? new Date(o.created_at).toLocaleDateString() : '—'}
                      </td>
                    </motion.tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </GlassCard>
    </DashboardLayout>
  )
}
