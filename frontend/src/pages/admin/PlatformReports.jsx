import { useEffect, useState } from 'react'
import { BarChart2, Download, Search, TrendingUp, DollarSign, Package, Users } from 'lucide-react'
import toast from 'react-hot-toast'
import DashboardLayout from '@/components/layout/DashboardLayout'
import { GlassCard, StatCard } from '@/components/ui/Cards'
import api from '@/utils/api'

const TABS = [
  { key: 'revenue',  label: 'Revenue Overview' },
  { key: 'orders',   label: 'Platform Orders' },
  { key: 'sellers',  label: 'Seller Performance' },
  { key: 'cod',      label: 'COD Summary' },
  { key: 'credits',  label: 'Credit Transactions' },
]

/* ── Revenue Overview ─────────────────────────────────────────────── */
function RevenueTab() {
  const [data, setData] = useState(null)
  const [from, setFrom] = useState(() => {
    const d = new Date(); d.setMonth(d.getMonth() - 1); return d.toISOString().slice(0,10)
  })
  const [to, setTo] = useState(new Date().toISOString().slice(0,10))
  const [loading, setLoading] = useState(false)

  const load = () => {
    setLoading(true)
    api.get('/admin/reports/revenue', { params: { from, to } })
      .then(r => setData(r.data))
      .catch(() => toast.error('Failed to load revenue data'))
      .finally(() => setLoading(false))
  }

  useEffect(() => { load() }, [])

  return (
    <div className="space-y-5">
      <GlassCard className="p-4">
        <div className="flex flex-wrap gap-3 items-end">
          <div className="flex flex-col gap-1">
            <label className="text-xs text-slate-400">From</label>
            <input type="date" value={from} onChange={e => setFrom(e.target.value)} className="input-dark text-sm px-3 py-2" />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs text-slate-400">To</label>
            <input type="date" value={to} onChange={e => setTo(e.target.value)} className="input-dark text-sm px-3 py-2" />
          </div>
          <button onClick={load} className="btn-primary px-4 py-2 text-sm flex items-center gap-2">
            <Search size={14} /> Search
          </button>
        </div>
      </GlassCard>

      {data && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard title="Total Orders"    value={data.total_orders}     icon={Package}     color="purple" delay={0} />
            <StatCard title="Delivered"       value={data.delivered_orders}  icon={TrendingUp}  color="green"  delay={0.05} />
            <StatCard title="Total COD (LKR)" value={`${(data.total_cod||0).toLocaleString()}`} icon={DollarSign} color="blue" delay={0.1} />
            <StatCard title="Delivery Rate"   value={`${data.delivery_rate}%`} icon={BarChart2}  color="yellow" delay={0.15} />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <GlassCard className="p-4 md:col-span-1">
              <h3 className="text-sm font-semibold text-slate-300 mb-3">COD Breakdown</h3>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between"><span className="text-slate-400">Total COD</span><span className="text-white font-medium">LKR {(data.total_cod||0).toLocaleString()}</span></div>
                <div className="flex justify-between"><span className="text-slate-400">Paid COD</span><span className="text-green-400 font-medium">LKR {(data.paid_cod||0).toLocaleString()}</span></div>
                <div className="flex justify-between"><span className="text-slate-400">Pending COD</span><span className="text-yellow-400 font-medium">LKR {(data.pending_cod||0).toLocaleString()}</span></div>
                <div className="flex justify-between"><span className="text-slate-400">Credits Issued</span><span className="text-violet-400 font-medium">{(data.credits_issued||0).toLocaleString()}</span></div>
              </div>
            </GlassCard>
            <GlassCard className="p-4 md:col-span-2">
              <h3 className="text-sm font-semibold text-slate-300 mb-3">Daily Orders</h3>
              <div className="overflow-x-auto max-h-64 overflow-y-auto">
                <table className="w-full text-xs">
                  <thead><tr className="text-slate-500 border-b border-white/5"><th className="text-left py-1">Date</th><th className="text-right py-1">Orders</th><th className="text-right py-1">COD (LKR)</th></tr></thead>
                  <tbody>
                    {(data.daily||[]).map(d => (
                      <tr key={d.date} className="border-b border-white/5 text-slate-300">
                        <td className="py-1">{d.date}</td>
                        <td className="text-right">{d.orders}</td>
                        <td className="text-right">{(d.cod||0).toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </GlassCard>
          </div>
        </>
      )}
      {loading && <p className="text-slate-400 text-sm text-center py-8">Loading...</p>}
    </div>
  )
}

/* ── Platform Orders ─────────────────────────────────────────────── */
function OrdersTab() {
  const [rows, setRows]     = useState([])
  const [loading, setLoading] = useState(false)
  const [search, setSearch]  = useState('')
  const [status, setStatus]  = useState('')
  const [from, setFrom]      = useState('')
  const [to, setTo]          = useState('')
  const [page, setPage]      = useState(1)
  const [meta, setMeta]      = useState(null)

  const load = (p = 1) => {
    setLoading(true)
    api.get('/admin/reports/orders', { params: { search, status, from, to, page: p, per_page: 25 } })
      .then(r => { setRows(r.data.data || []); setMeta(r.data) })
      .catch(() => toast.error('Failed to load'))
      .finally(() => setLoading(false))
  }

  const download = () => {
    api.get('/admin/reports/orders/export', { params: { search, status, from, to }, responseType: 'blob' })
      .then(r => {
        const url = URL.createObjectURL(new Blob([r.data]))
        const a = document.createElement('a'); a.href = url; a.download = 'platform_orders.csv'; a.click()
      })
      .catch(() => toast.error('Export failed'))
  }

  useEffect(() => { load(1); setPage(1) }, [search, status, from, to])

  const STATUSES = ['pending','dispatched','in_transit','delivered','returned','cancelled','fake_reported']

  return (
    <div className="space-y-4">
      <GlassCard className="p-4">
        <div className="flex flex-wrap gap-3 items-end">
          <div className="relative flex-1 min-w-[180px]">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search order, customer..." className="input-dark pl-8 pr-3 py-2 text-sm w-full" />
          </div>
          <select value={status} onChange={e => setStatus(e.target.value)} className="input-dark text-sm px-3 py-2">
            <option value="">All Statuses</option>
            {STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
          </select>
          <input type="date" value={from} onChange={e => setFrom(e.target.value)} className="input-dark text-sm px-3 py-2" />
          <input type="date" value={to} onChange={e => setTo(e.target.value)} className="input-dark text-sm px-3 py-2" />
          <button onClick={download} className="btn-secondary px-3 py-2 text-sm flex items-center gap-2">
            <Download size={14} /> Export CSV
          </button>
        </div>
      </GlassCard>

      <GlassCard className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-white/10">
              <tr className="text-slate-400 text-xs">
                <th className="text-left p-3">Order#</th>
                <th className="text-left p-3 hidden md:table-cell">Seller</th>
                <th className="text-left p-3">Customer</th>
                <th className="text-left p-3 hidden sm:table-cell">Courier</th>
                <th className="text-right p-3">COD</th>
                <th className="text-left p-3">Status</th>
                <th className="text-left p-3 hidden lg:table-cell">Date</th>
              </tr>
            </thead>
            <tbody>
              {loading && <tr><td colSpan={7} className="text-center py-8 text-slate-400">Loading...</td></tr>}
              {!loading && rows.length === 0 && <tr><td colSpan={7} className="text-center py-8 text-slate-500">No orders found</td></tr>}
              {rows.map(o => (
                <tr key={o.id} className="border-b border-white/5 hover:bg-white/5 text-slate-300">
                  <td className="p-3 font-mono text-xs">{o.order_number}</td>
                  <td className="p-3 hidden md:table-cell">{o.seller?.business_name || o.seller?.name || '—'}</td>
                  <td className="p-3">
                    <div>{o.customer_name}</div>
                    <div className="text-xs text-slate-500">{o.customer_phone}</div>
                  </td>
                  <td className="p-3 hidden sm:table-cell text-xs">{o.deliver_name || '—'}</td>
                  <td className="p-3 text-right">{o.cod_amount ? `LKR ${Number(o.cod_amount).toLocaleString()}` : '—'}</td>
                  <td className="p-3"><span className={`px-2 py-0.5 rounded text-xs font-medium status-${o.status}`}>{o.status?.replace(/_/g,' ')}</span></td>
                  <td className="p-3 hidden lg:table-cell text-xs text-slate-500">{o.created_at?.slice(0,10)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {meta && meta.last_page > 1 && (
          <div className="flex items-center justify-between p-3 border-t border-white/10">
            <span className="text-xs text-slate-400">Page {meta.current_page} of {meta.last_page} ({meta.total} total)</span>
            <div className="flex gap-2">
              <button disabled={page <= 1} onClick={() => { const p = page - 1; setPage(p); load(p) }} className="px-3 py-1 rounded text-xs bg-white/5 text-slate-300 disabled:opacity-30">Prev</button>
              <button disabled={page >= meta.last_page} onClick={() => { const p = page + 1; setPage(p); load(p) }} className="px-3 py-1 rounded text-xs bg-white/5 text-slate-300 disabled:opacity-30">Next</button>
            </div>
          </div>
        )}
      </GlassCard>
    </div>
  )
}

/* ── Seller Performance ──────────────────────────────────────────── */
function SellersTab() {
  const [rows, setRows]       = useState([])
  const [loading, setLoading] = useState(false)
  const [search, setSearch]   = useState('')
  const [status, setStatus]   = useState('')

  const load = () => {
    setLoading(true)
    api.get('/admin/reports/sellers', { params: { search, status } })
      .then(r => setRows(r.data.data || []))
      .catch(() => toast.error('Failed to load'))
      .finally(() => setLoading(false))
  }

  const download = () => {
    api.get('/admin/reports/sellers/export', { params: { search, status }, responseType: 'blob' })
      .then(r => {
        const url = URL.createObjectURL(new Blob([r.data]))
        const a = document.createElement('a'); a.href = url; a.download = 'seller_performance.csv'; a.click()
      })
      .catch(() => toast.error('Export failed'))
  }

  useEffect(() => { load() }, [search, status])

  return (
    <div className="space-y-4">
      <GlassCard className="p-4">
        <div className="flex flex-wrap gap-3">
          <div className="relative flex-1 min-w-[180px]">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search seller..." className="input-dark pl-8 pr-3 py-2 text-sm w-full" />
          </div>
          <select value={status} onChange={e => setStatus(e.target.value)} className="input-dark text-sm px-3 py-2">
            <option value="">All Statuses</option>
            {['active','pending','suspended','banned'].map(s => <option key={s} value={s}>{s}</option>)}
          </select>
          <button onClick={download} className="btn-secondary px-3 py-2 text-sm flex items-center gap-2"><Download size={14}/> CSV</button>
        </div>
      </GlassCard>

      <GlassCard className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-white/10">
              <tr className="text-slate-400 text-xs">
                <th className="text-left p-3">Seller</th>
                <th className="text-right p-3">Orders</th>
                <th className="text-right p-3 hidden sm:table-cell">Delivered</th>
                <th className="text-right p-3 hidden sm:table-cell">Returned</th>
                <th className="text-right p-3 hidden md:table-cell">Del Rate%</th>
                <th className="text-right p-3 hidden md:table-cell">Credits</th>
                <th className="text-left p-3">Status</th>
              </tr>
            </thead>
            <tbody>
              {loading && <tr><td colSpan={7} className="text-center py-8 text-slate-400">Loading...</td></tr>}
              {!loading && rows.length === 0 && <tr><td colSpan={7} className="text-center py-8 text-slate-500">No data</td></tr>}
              {rows.map(s => (
                <tr key={s.id} className="border-b border-white/5 hover:bg-white/5 text-slate-300">
                  <td className="p-3">
                    <div className="font-medium">{s.business_name || s.name}</div>
                    <div className="text-xs text-slate-500">{s.mobile}</div>
                  </td>
                  <td className="p-3 text-right">{s.orders_count || 0}</td>
                  <td className="p-3 text-right text-green-400 hidden sm:table-cell">{s.delivered_count || 0}</td>
                  <td className="p-3 text-right text-red-400 hidden sm:table-cell">{s.returned_count || 0}</td>
                  <td className="p-3 text-right hidden md:table-cell">{s.score?.delivery_rate ?? '—'}%</td>
                  <td className="p-3 text-right hidden md:table-cell">{s.credit?.balance ?? 0}</td>
                  <td className="p-3"><span className={`px-2 py-0.5 rounded text-xs font-medium status-${s.status}`}>{s.status}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </GlassCard>
    </div>
  )
}

/* ── COD Summary ─────────────────────────────────────────────────── */
function CodTab() {
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(false)
  const [from, setFrom] = useState('')
  const [to, setTo]   = useState('')

  const load = () => {
    setLoading(true)
    api.get('/admin/reports/cod-summary', { params: { from, to } })
      .then(r => setRows(r.data || []))
      .catch(() => toast.error('Failed'))
      .finally(() => setLoading(false))
  }

  useEffect(() => { load() }, [])

  const totals = rows.reduce((a, r) => ({
    orders: a.orders + (r.order_count || 0),
    total: a.total + (Number(r.total_cod) || 0),
    paid: a.paid + (Number(r.paid_cod) || 0),
    pending: a.pending + (Number(r.pending_cod) || 0),
  }), { orders: 0, total: 0, paid: 0, pending: 0 })

  return (
    <div className="space-y-4">
      <GlassCard className="p-4">
        <div className="flex flex-wrap gap-3 items-end">
          <div className="flex flex-col gap-1"><label className="text-xs text-slate-400">From</label><input type="date" value={from} onChange={e => setFrom(e.target.value)} className="input-dark text-sm px-3 py-2" /></div>
          <div className="flex flex-col gap-1"><label className="text-xs text-slate-400">To</label><input type="date" value={to} onChange={e => setTo(e.target.value)} className="input-dark text-sm px-3 py-2" /></div>
          <button onClick={load} className="btn-primary px-4 py-2 text-sm flex items-center gap-2"><Search size={14}/> Search</button>
        </div>
      </GlassCard>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <GlassCard className="p-4 text-center"><p className="text-xs text-slate-400 mb-1">Couriers</p><p className="text-2xl font-bold text-white">{rows.length}</p></GlassCard>
        <GlassCard className="p-4 text-center"><p className="text-xs text-slate-400 mb-1">Total Orders</p><p className="text-2xl font-bold text-white">{totals.orders}</p></GlassCard>
        <GlassCard className="p-4 text-center"><p className="text-xs text-slate-400 mb-1">Paid COD</p><p className="text-xl font-bold text-green-400">LKR {totals.paid.toLocaleString()}</p></GlassCard>
        <GlassCard className="p-4 text-center"><p className="text-xs text-slate-400 mb-1">Pending COD</p><p className="text-xl font-bold text-yellow-400">LKR {totals.pending.toLocaleString()}</p></GlassCard>
      </div>

      <GlassCard className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-white/10">
              <tr className="text-slate-400 text-xs">
                <th className="text-left p-3">Courier</th>
                <th className="text-right p-3">Orders</th>
                <th className="text-right p-3">Total COD</th>
                <th className="text-right p-3 hidden sm:table-cell">Paid</th>
                <th className="text-right p-3 hidden sm:table-cell">Pending</th>
              </tr>
            </thead>
            <tbody>
              {loading && <tr><td colSpan={5} className="text-center py-8 text-slate-400">Loading...</td></tr>}
              {rows.map((r, i) => (
                <tr key={i} className="border-b border-white/5 hover:bg-white/5 text-slate-300">
                  <td className="p-3 font-medium">{r.deliver_name || 'Unknown'}</td>
                  <td className="p-3 text-right">{r.order_count}</td>
                  <td className="p-3 text-right">LKR {Number(r.total_cod||0).toLocaleString()}</td>
                  <td className="p-3 text-right text-green-400 hidden sm:table-cell">LKR {Number(r.paid_cod||0).toLocaleString()}</td>
                  <td className="p-3 text-right text-yellow-400 hidden sm:table-cell">LKR {Number(r.pending_cod||0).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </GlassCard>
    </div>
  )
}

/* ── Credit Transactions ─────────────────────────────────────────── */
function CreditsTab() {
  const [rows, setRows]    = useState([])
  const [loading, setLoading] = useState(false)
  const [from, setFrom]   = useState('')
  const [to, setTo]       = useState('')
  const [type, setType]   = useState('')
  const [page, setPage]   = useState(1)
  const [meta, setMeta]   = useState(null)

  const load = (p = 1) => {
    setLoading(true)
    api.get('/admin/reports/credits', { params: { from, to, type, page: p, per_page: 25 } })
      .then(r => { setRows(r.data.data || []); setMeta(r.data) })
      .catch(() => toast.error('Failed'))
      .finally(() => setLoading(false))
  }

  useEffect(() => { load(1); setPage(1) }, [from, to, type])

  return (
    <div className="space-y-4">
      <GlassCard className="p-4">
        <div className="flex flex-wrap gap-3 items-end">
          <div className="flex flex-col gap-1"><label className="text-xs text-slate-400">From</label><input type="date" value={from} onChange={e => setFrom(e.target.value)} className="input-dark text-sm px-3 py-2" /></div>
          <div className="flex flex-col gap-1"><label className="text-xs text-slate-400">To</label><input type="date" value={to} onChange={e => setTo(e.target.value)} className="input-dark text-sm px-3 py-2" /></div>
          <select value={type} onChange={e => setType(e.target.value)} className="input-dark text-sm px-3 py-2">
            <option value="">All Types</option>
            <option value="free_assign">Admin Assign</option>
            <option value="order_deduct">Order Deduct</option>
            <option value="refund">Refund</option>
          </select>
          <button onClick={() => load(1)} className="btn-primary px-4 py-2 text-sm flex items-center gap-2"><Search size={14}/> Search</button>
        </div>
      </GlassCard>

      <GlassCard className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-white/10">
              <tr className="text-slate-400 text-xs">
                <th className="text-left p-3">Seller</th>
                <th className="text-left p-3 hidden sm:table-cell">Type</th>
                <th className="text-right p-3">Amount</th>
                <th className="text-left p-3 hidden md:table-cell">Description</th>
                <th className="text-left p-3">Date</th>
              </tr>
            </thead>
            <tbody>
              {loading && <tr><td colSpan={5} className="text-center py-8 text-slate-400">Loading...</td></tr>}
              {!loading && rows.length === 0 && <tr><td colSpan={5} className="text-center py-8 text-slate-500">No transactions</td></tr>}
              {rows.map(r => (
                <tr key={r.id} className="border-b border-white/5 hover:bg-white/5 text-slate-300">
                  <td className="p-3">{r.user?.business_name || r.user?.name || '—'}</td>
                  <td className="p-3 hidden sm:table-cell">
                    <span className={`px-2 py-0.5 rounded text-xs font-medium ${r.type === 'free_assign' ? 'bg-green-500/20 text-green-400' : r.type === 'order_deduct' ? 'bg-red-500/20 text-red-400' : 'bg-blue-500/20 text-blue-400'}`}>
                      {r.type?.replace(/_/g,' ')}
                    </span>
                  </td>
                  <td className={`p-3 text-right font-medium ${r.amount >= 0 ? 'text-green-400' : 'text-red-400'}`}>{r.amount >= 0 ? '+' : ''}{r.amount}</td>
                  <td className="p-3 hidden md:table-cell text-xs text-slate-400">{r.description || '—'}</td>
                  <td className="p-3 text-xs text-slate-500">{r.created_at?.slice(0,10)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {meta && meta.last_page > 1 && (
          <div className="flex items-center justify-between p-3 border-t border-white/10">
            <span className="text-xs text-slate-400">Page {meta.current_page} of {meta.last_page}</span>
            <div className="flex gap-2">
              <button disabled={page <= 1} onClick={() => { const p = page - 1; setPage(p); load(p) }} className="px-3 py-1 rounded text-xs bg-white/5 text-slate-300 disabled:opacity-30">Prev</button>
              <button disabled={page >= meta.last_page} onClick={() => { const p = page + 1; setPage(p); load(p) }} className="px-3 py-1 rounded text-xs bg-white/5 text-slate-300 disabled:opacity-30">Next</button>
            </div>
          </div>
        )}
      </GlassCard>
    </div>
  )
}

/* ── Main Component ──────────────────────────────────────────────── */
export default function AdminReports() {
  const [activeTab, setActiveTab] = useState('revenue')

  return (
    <DashboardLayout isAdmin>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-white font-display flex items-center gap-2">
          <BarChart2 size={22} className="text-violet-400" /> Platform Reports
        </h1>
        <p className="text-slate-400 text-sm mt-0.5">Platform-wide analytics and data exports</p>
      </div>

      {/* Tabs */}
      <div className="overflow-x-auto mb-6">
        <div className="flex gap-1 min-w-max bg-white/5 rounded-xl p-1 w-fit">
          {TABS.map(t => (
            <button key={t.key} onClick={() => setActiveTab(t.key)}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-all whitespace-nowrap
                ${activeTab === t.key ? 'bg-violet-600 text-white shadow' : 'text-slate-400 hover:text-slate-200 hover:bg-white/5'}`}>
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {activeTab === 'revenue' && <RevenueTab />}
      {activeTab === 'orders'  && <OrdersTab />}
      {activeTab === 'sellers' && <SellersTab />}
      {activeTab === 'cod'     && <CodTab />}
      {activeTab === 'credits' && <CreditsTab />}
    </DashboardLayout>
  )
}
