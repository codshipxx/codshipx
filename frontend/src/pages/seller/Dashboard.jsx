import { useEffect, useState } from 'react'
import { useSelector } from 'react-redux'
import { Link } from 'react-router-dom'
import {
  Package, CheckCircle, RotateCcw, CreditCard,
  Plus, ArrowRight, AlertCircle, Truck, TrendingUp, TrendingDown, Star, Printer
} from 'lucide-react'
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis,
  Tooltip, PieChart, Pie, Cell, Legend
} from 'recharts'
import DashboardLayout from '@/components/layout/DashboardLayout'
import api from '@/utils/api'
import toast from 'react-hot-toast'

const PIE_COLORS = ['#10b981', '#7c3aed', '#f59e0b', '#f43f5e']

const STAT_CONFIGS = {
  violet:  { from: '#7c3aed', to: '#4f46e5', glow: 'rgba(124,58,237,0.22)' },
  amber:   { from: '#f59e0b', to: '#d97706', glow: 'rgba(245,158,11,0.22)' },
  emerald: { from: '#10b981', to: '#059669', glow: 'rgba(16,185,129,0.22)' },
  rose:    { from: '#f43f5e', to: '#e11d48', glow: 'rgba(244,63,94,0.22)' },
  cyan:    { from: '#06b6d4', to: '#0891b2', glow: 'rgba(6,182,212,0.22)' },
}

function StatCard({ label, value, sub, icon: Icon, variant = 'violet', trend }) {
  const cfg = STAT_CONFIGS[variant]
  return (
    <div className="stat-card rounded-2xl p-4 overflow-hidden relative" style={{
      background: 'var(--color-card)',
      border: '1px solid var(--color-border)',
      boxShadow: 'var(--shadow-card)',
    }}>
      {/* Gradient top bar */}
      <div className="absolute top-0 left-0 right-0 h-[3px] rounded-t-2xl"
        style={{ background: `linear-gradient(90deg, ${cfg.from}, ${cfg.to})` }} />
      <div className="flex items-start justify-between">
        <div className="min-w-0 flex-1">
          <div className="text-[11px] font-semibold uppercase tracking-wide mb-1" style={{ color: 'var(--text-muted)' }}>{label}</div>
          <div className="text-3xl font-bold leading-none mb-1" style={{ color: 'var(--text-primary)' }}>{value ?? '—'}</div>
          {sub && <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>{sub}</div>}
          {trend !== undefined && (
            <div className={`flex items-center gap-1 mt-1 text-[10px] font-semibold ${trend >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
              {trend >= 0 ? <TrendingUp size={11} /> : <TrendingDown size={11} />}
              {Math.abs(trend)}% vs last week
            </div>
          )}
        </div>
        <div className="w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0 ml-3"
          style={{ background: `linear-gradient(135deg, ${cfg.from}, ${cfg.to})`, boxShadow: `0 4px 12px ${cfg.glow}` }}>
          <Icon size={20} className="text-white" />
        </div>
      </div>
    </div>
  )
}


export default function SellerDashboard() {
  const { user } = useSelector((s) => s.auth)
  const [stats, setStats]   = useState(null)
  const [orders, setOrders] = useState([])
  const sellerApproved = user?.seller_is_approved
  const kycApproved = user?.kyc?.status === 'approved'
  const kycStatus = user?.kyc?.status
  const hasKycSubmission = Boolean(
    user?.kyc && (
      user?.kyc?.id_number ||
      user?.kyc?.id_photo_front_url ||
      user?.kyc?.id_photo_back_url ||
      user?.kyc?.selfie_photo_url ||
      user?.kyc?.business_reg_doc_url
    )
  )
  const lowCreditThreshold = user?.low_credit_threshold ?? stats?.low_credit_threshold ?? 10

  useEffect(() => {
    if (!sellerApproved) {
      setStats(null)
      setOrders([])
      return
    }

    api.get('/seller/orders/stats').then(r => setStats(r.data)).catch(() => {})
    api.get('/seller/orders', { params: { per_page: 5 } }).then(r => setOrders(r.data.data || [])).catch(() => {})
  }, [sellerApproved])

  const pieData = stats ? [
    { name: 'Delivered',  value: stats.delivered  || 0 },
    { name: 'In Transit', value: stats.in_transit  || 0 },
    { name: 'Pending',    value: stats.pending     || 0 },
    { name: 'Returned',   value: stats.returned    || 0 },
  ] : []

  const creditBalance = user?.credit?.balance ?? stats?.credit_balance ?? 0
  const profilePhotoUrl = (() => {
    const value = user?.profile_photo
    if (!value) return ''
    if (/^https?:\/\//i.test(value)) return value
    const apiBase = import.meta.env.VITE_API_URL || '/api'
    try {
      const origin = new URL(apiBase, window.location.origin).origin
      return `${origin}${value.startsWith('/') ? value : `/${value}`}`
    } catch {
      return value.startsWith('/') ? value : `/${value}`
    }
  })()

  const printWaybill = async (orderId, orderNumber) => {
    try {
      const res = await api.get(`/seller/orders/${orderId}/waybill`, { responseType: 'blob' })
      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }))
      const a = document.createElement('a')
      a.href = url
      a.download = `waybill-${orderNumber}.pdf`
      a.click()
      window.URL.revokeObjectURL(url)
    } catch (e) {
      toast.error(e.response?.data?.message || 'Failed to generate waybill')
    }
  }

  return (
    <DashboardLayout>
      {/* Low credit warning */}
      {!sellerApproved && (
        <div className="mb-4 p-5 rounded-2xl" style={{ background: 'linear-gradient(135deg, rgba(251,191,36,0.14), rgba(245,158,11,0.10))', border: '1px solid rgba(245,158,11,0.28)' }}>
          <div className="flex items-start gap-3">
            <AlertCircle size={18} className="text-amber-400 flex-shrink-0 mt-0.5" />
            <div>
              {!kycStatus || !hasKycSubmission ? (
                <>
                  <p className="text-sm font-semibold text-amber-200">You must complete KYC before using the platform</p>
                  <p className="text-sm text-amber-100/80 mt-1">Submit your identity documents to get started. You will be redirected to the KYC page.</p>
                  <Link to="/seller/kyc" className="inline-flex items-center gap-2 mt-3 text-sm font-semibold text-amber-200 underline">
                    Complete KYC Now <ArrowRight size={14} />
                  </Link>
                </>
              ) : kycStatus === 'pending' || kycStatus === 'resubmit' ? (
                <>
                  <p className="text-sm font-semibold text-amber-200">KYC submitted — waiting for admin approval</p>
                  <p className="text-sm text-amber-100/80 mt-1">Your documents are under review. You will get full access once the admin approves your account. This usually takes 24–48 hours.</p>
                </>
              ) : kycStatus === 'rejected' ? (
                <>
                  <p className="text-sm font-semibold text-rose-300">KYC Rejected — please resubmit</p>
                  <p className="text-sm text-rose-200/80 mt-1">{user?.kyc?.rejection_reason || 'Your documents were rejected. Please resubmit with correct documents.'}</p>
                  <Link to="/seller/kyc" className="inline-flex items-center gap-2 mt-3 text-sm font-semibold text-rose-300 underline">
                    Resubmit KYC <ArrowRight size={14} />
                  </Link>
                </>
              ) : (
                <>
                  <p className="text-sm font-semibold text-amber-200">Waiting for admin to activate your account</p>
                  <p className="text-sm text-amber-100/80 mt-1">KYC approved. Admin will assign your courier account and activate full access shortly.</p>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {sellerApproved && creditBalance < lowCreditThreshold && (
        <div className="mb-4 p-4 rounded-2xl flex items-start gap-3"
          style={{ background: 'linear-gradient(135deg, #fef9c3, #fef3c7)', border: '1px solid #fcd34d' }}>
          <AlertCircle size={16} className="text-amber-500 flex-shrink-0 mt-0.5" />
          <p className="text-sm text-amber-800">
            <strong>Low credits!</strong> You have <strong>{creditBalance}</strong> credits left.{' '}
            <Link to="/seller/credits" className="underline font-semibold">Buy more →</Link>
          </p>
        </div>
      )}

      {/* Hero header */}
      <div className="flex items-center justify-between mb-5">
        <div>
          <h1 className="text-2xl font-bold leading-tight" style={{ color: 'var(--text-primary)', fontFamily: 'var(--font-display)' }}>
            Welcome back, {user?.name?.split(' ')[0] || 'Seller'} 👋
          </h1>
          <p className="text-sm mt-0.5" style={{ color: 'var(--text-muted)' }}>
            {user?.business_name || ''} · {new Date().toLocaleDateString('en-LK', { weekday: 'long', day: 'numeric', month: 'long' })}
          </p>
        </div>
        <Link to={sellerApproved ? '/seller/orders/new' : '/seller/kyc'}>
          <button className="btn btn-primary flex items-center gap-2 pulse-glow">
            <Plus size={15} /> {sellerApproved ? 'New Order' : 'Open KYC'}
          </button>
        </Link>
      </div>

      {/* Today stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
        <StatCard label="Today's New"       value={stats?.today_new       ?? 0} sub={`${stats?.month_new ?? 0} this month`}       icon={Plus}        variant="violet"  />
        <StatCard label="Today's Ongoing"   value={stats?.today_ongoing   ?? 0} sub={`${stats?.in_transit ?? 0} total ongoing`}   icon={Truck}       variant="amber"   />
        <StatCard label="Today's Delivered" value={stats?.today_delivered ?? 0} sub={`${stats?.month_delivered ?? 0} this month`} icon={CheckCircle} variant="emerald" />
        <StatCard label="Today's Return"    value={stats?.today_returned  ?? 0} sub={`${stats?.month_returned ?? 0} this month`}  icon={RotateCcw}   variant="rose"    />
      </div>

      {/* All time stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        <StatCard label="Total Orders"   value={stats?.total     ?? 0} icon={Package}     variant="violet"  />
        <StatCard label="Delivered"      value={stats?.delivered ?? 0} icon={CheckCircle} variant="emerald" />
        <StatCard label="Returned"       value={stats?.returned  ?? 0} icon={RotateCcw}   variant="rose"    />
        <StatCard label="Credit Balance" value={creditBalance}          icon={CreditCard}  variant="cyan"    sub="1 credit = 1 order" />
      </div>

      {/* Charts + Recent Orders */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-5">
        {/* Area chart */}
        <div className="lg:col-span-2 rounded-2xl p-4" style={{ background: 'var(--color-card)', border: '1px solid var(--color-border)', boxShadow: 'var(--shadow-card)' }}>
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-lg flex items-center justify-center" style={{ background: 'linear-gradient(135deg,#7c3aed,#4f46e5)' }}>
                <TrendingUp size={12} className="text-white" />
              </div>
              <div>
                <h3 className="font-bold text-sm" style={{ color: 'var(--text-primary)' }}>Weekly Orders</h3>
                <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>Orders vs Deliveries — last 7 days</p>
              </div>
            </div>
          </div>
          <ResponsiveContainer width="100%" height={180}>
            <AreaChart data={stats?.weekly_orders || []}>
              <defs>
                <linearGradient id="ordersGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%"  stopColor="#7c3aed" stopOpacity={0.25} />
                  <stop offset="95%" stopColor="#7c3aed" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="delivGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%"  stopColor="#10b981" stopOpacity={0.22} />
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                </linearGradient>
              </defs>
              <XAxis dataKey="day" tick={{ fill: 'var(--text-muted)', fontSize: 10 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: 'var(--text-muted)', fontSize: 10 }} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={{ background: 'var(--color-card)', border: '1px solid var(--color-border)', borderRadius: 10, fontSize: 11, boxShadow: 'var(--shadow-card)', color: 'var(--text-primary)' }} />
              <Area type="monotone" dataKey="orders"    stroke="#7c3aed" strokeWidth={2.5} fill="url(#ordersGrad)" name="Orders" />
              <Area type="monotone" dataKey="delivered" stroke="#10b981" strokeWidth={2.5} fill="url(#delivGrad)"  name="Delivered" />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        {/* Pie chart */}
        <div className="rounded-2xl p-4" style={{ background: 'var(--color-card)', border: '1px solid var(--color-border)', boxShadow: 'var(--shadow-card)' }}>
          <div className="flex items-center gap-2 mb-1">
            <div className="w-6 h-6 rounded-lg flex items-center justify-center" style={{ background: 'linear-gradient(135deg,#7c3aed,#4f46e5)' }}>
              <Package size={12} className="text-white" />
            </div>
            <h3 className="font-bold text-sm" style={{ color: 'var(--text-primary)' }}>Order Status</h3>
          </div>
          <p className="text-[11px] mb-3" style={{ color: 'var(--text-muted)' }}>Current distribution</p>
          {sellerApproved && pieData.some((d) => d.value > 0) ? (
            <ResponsiveContainer width="100%" height={160}>
              <PieChart>
                <Pie data={pieData} cx="50%" cy="50%" innerRadius={38} outerRadius={62} paddingAngle={4} dataKey="value">
                  {pieData.map((_, i) => <Cell key={i} fill={PIE_COLORS[i]} />)}
                </Pie>
                <Tooltip contentStyle={{ background: 'var(--color-card)', border: '1px solid var(--color-border)', borderRadius: 10, fontSize: 11, boxShadow: 'var(--shadow-card)', color: 'var(--text-primary)' }} />
                <Legend iconType="circle" iconSize={7} wrapperStyle={{ fontSize: 10, color: '#6b7280' }} />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-40 flex flex-col items-center justify-center gap-2" style={{ color: 'var(--text-muted)' }}>
              <Package size={28} />
              <span className="text-sm">{sellerApproved ? 'No orders yet' : 'Orders unlock after approval'}</span>
            </div>
          )}
        </div>
      </div>

      {/* Recent Orders + Profile */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Recent orders table */}
        <div className="lg:col-span-2 rounded-2xl p-4 overflow-hidden" style={{ background: 'var(--color-card)', border: '1px solid var(--color-border)', boxShadow: 'var(--shadow-card)' }}>
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-lg flex items-center justify-center" style={{ background: 'linear-gradient(135deg,#7c3aed,#4f46e5)' }}>
                <Package size={12} className="text-white" />
              </div>
              <h3 className="font-bold text-sm" style={{ color: 'var(--text-primary)' }}>Recent Orders</h3>
            </div>
            <Link to="/seller/orders/manage" className="flex items-center gap-1 text-xs font-semibold" style={{ color: '#7c3aed' }}>
              View all <ArrowRight size={11} />
            </Link>
          </div>
          {sellerApproved && orders.length > 0 ? (
            <table className="w-full text-xs">
              <thead>
                <tr style={{ background: 'linear-gradient(135deg, rgba(139,92,246,0.15), rgba(79,70,229,0.10))' }}>
                  <th className="px-3 py-2 text-left font-semibold text-[10px] uppercase tracking-wide" style={{ color: '#7c3aed' }}>Order #</th>
                  <th className="px-3 py-2 text-left font-semibold text-[10px] uppercase tracking-wide" style={{ color: '#7c3aed' }}>Customer</th>
                  <th className="px-3 py-2 text-right font-semibold text-[10px] uppercase tracking-wide" style={{ color: '#7c3aed' }}>COD</th>
                  <th className="px-3 py-2 text-right font-semibold text-[10px] uppercase tracking-wide" style={{ color: '#7c3aed' }}>Status</th>
                  <th className="px-3 py-2 text-right font-semibold text-[10px] uppercase tracking-wide" style={{ color: '#7c3aed' }}>Waybill</th>
                </tr>
              </thead>
              <tbody>
                {orders.slice(0, 5).map((order, idx) => (
                  <tr key={order.id} style={{ background: idx % 2 === 0 ? 'var(--color-card)' : 'rgba(139,92,246,0.06)', borderBottom: '1px solid rgba(139,92,246,0.10)' }}>
                    <td className="px-3 py-2 font-mono font-bold text-[11px]" style={{ color: '#7c3aed' }}>{order.order_number}</td>
                    <td className="px-3 py-2 max-w-[120px] truncate font-medium" style={{ color: 'var(--text-primary)' }}>{order.customer_name}</td>
                    <td className="px-3 py-2 text-right font-bold" style={{ color: 'var(--text-primary)' }}>Rs. {Number(order.cod_amount).toLocaleString()}</td>
                    <td className="px-3 py-2 text-right">
                      <span className="px-2 py-0.5 rounded-full text-[9px] font-bold uppercase"
                        style={{ background: 'rgba(139,92,246,0.18)', color: '#7c3aed' }}>
                        {order.status?.replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-right">
                      <button onClick={() => printWaybill(order.id, order.order_number)} className="inline-flex items-center gap-1 text-[10px] font-semibold" style={{ color: '#7c3aed' }}>
                        <Printer size={11} /> Print
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <div className="text-center py-10">
              <div className="w-12 h-12 rounded-2xl mx-auto mb-3 flex items-center justify-center" style={{ background: 'rgba(139,92,246,0.15)' }}>
                <Package size={24} style={{ color: '#7c3aed' }} />
              </div>
              <p className="text-sm font-medium" style={{ color: 'var(--text-muted)' }}>{sellerApproved ? 'No orders yet' : 'Recent orders will appear after approval'}</p>
              <Link to={sellerApproved ? '/seller/orders/new' : '/seller/kyc'}>
                <button className="btn btn-primary btn-sm mt-3">
                  <Plus size={12} /> {sellerApproved ? 'Create First Order' : 'Open KYC'}
                </button>
              </Link>
            </div>
          )}
        </div>

        {/* Profile card */}
        <div className="rounded-2xl p-4" style={{ background: 'var(--color-card)', border: '1px solid var(--color-border)', boxShadow: 'var(--shadow-card)' }}>
          <div className="flex items-center gap-2 mb-4">
            <div className="w-6 h-6 rounded-lg flex items-center justify-center" style={{ background: 'linear-gradient(135deg,#7c3aed,#4f46e5)' }}>
              <Star size={12} className="text-white" />
            </div>
            <h3 className="font-bold text-sm" style={{ color: 'var(--text-primary)' }}>Your Profile</h3>
          </div>
          <div className="mb-4 flex justify-center">
            {profilePhotoUrl ? (
              <img
                src={profilePhotoUrl}
                alt="Company logo"
                className="w-16 h-16 rounded-xl object-cover"
                onError={(e) => { e.currentTarget.style.display = 'none' }}
              />
            ) : (
              <div className="w-16 h-16 rounded-xl flex items-center justify-center text-lg font-bold text-white"
                style={{ background: 'linear-gradient(135deg,#7c3aed,#4f46e5)' }}>
                {(user?.business_name || user?.name || 'U').charAt(0).toUpperCase()}
              </div>
            )}
          </div>
          <div className="space-y-3">
            {[
              ['KYC Status', user?.kyc?.status === 'approved'
                ? <span className="px-2 py-0.5 rounded-full text-[10px] font-bold" style={{ background: 'rgba(16,185,129,0.15)', color: '#34d399' }}>✓ Approved</span>
                : <span className="px-2 py-0.5 rounded-full text-[10px] font-bold" style={{ background: 'rgba(245,158,11,0.15)', color: '#fbbf24' }}>Pending</span>],
              ['Seller Access', user?.seller_is_approved
                ? <span className="px-2 py-0.5 rounded-full text-[10px] font-bold" style={{ background: 'rgba(16,185,129,0.15)', color: '#34d399' }}>Courier Ready</span>
                : <span className="px-2 py-0.5 rounded-full text-[10px] font-bold" style={{ background: 'rgba(245,158,11,0.15)', color: '#fbbf24' }}>Waiting Approval</span>],
              ['Badge Level', <span className="text-xs font-semibold capitalize" style={{ color: 'var(--text-secondary)' }}>{user?.badge?.level || 'None'}</span>],
              ['Delivery Rate', <span className="text-xs font-bold text-emerald-600">{user?.score?.delivery_rate ? `${user.score.delivery_rate}%` : 'N/A'}</span>],
              ['Return Rate',   <span className="text-xs font-bold" style={{ color: '#f43f5e' }}>{user?.score?.return_rate ? `${user.score.return_rate}%` : 'N/A'}</span>],
              ['Score',         <span className="text-xs font-bold" style={{ color: '#7c3aed' }}>{user?.score?.score ?? 100} / 100</span>],
            ].map(([label, val]) => (
              <div key={label} className="flex items-center justify-between py-1.5" style={{ borderBottom: '1px solid var(--color-border)' }}>
                <span className="text-xs" style={{ color: 'var(--text-muted)' }}>{label}</span>
                {val}
              </div>
            ))}
          </div>
          <Link to="/seller/kyc">
            <button className="w-full mt-4 py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-all hover:scale-[1.02]"
              style={{ background: 'var(--color-card-hover)', border: '1px solid var(--color-border)', color: 'var(--text-muted)' }}>
              {user?.kyc?.status === 'approved' ? 'View KYC Details' : 'Complete KYC'}
            </button>
          </Link>
        </div>
      </div>
    </DashboardLayout>
  )
}