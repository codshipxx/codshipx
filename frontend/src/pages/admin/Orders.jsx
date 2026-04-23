import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Search, Package, X, Eye, ChevronLeft, ChevronRight } from 'lucide-react'
import toast from 'react-hot-toast'
import DashboardLayout from '@/components/layout/DashboardLayout'
import { GlassCard } from '@/components/ui/Cards'
import StatusBadge from '@/components/ui/StatusBadge'
import api from '@/utils/api'

const STATUSES = ['all', 'pending', 'dispatched', 'in_transit', 'delivered', 'returned', 'cancelled', 'fake_reported']

export default function AdminOrders() {
  const [orders, setOrders]     = useState([])
  const [loading, setLoading]   = useState(true)
  const [search, setSearch]     = useState('')
  const [status, setStatus]     = useState('all')
  const [page, setPage]         = useState(1)
  const [pagination, setPagination] = useState(null)
  const [selected, setSelected] = useState(null)

  useEffect(() => {
    setLoading(true)
    api.get('/admin/orders', { params: { search, status: status === 'all' ? '' : status, page } })
      .then((r) => { setOrders(r.data.data || []); setPagination(r.data) })
      .catch(() => toast.error('Failed to load orders'))
      .finally(() => setLoading(false))
  }, [search, status, page])

  const updateStatus = async (id, newStatus) => {
    try {
      await api.patch(`/admin/orders/${id}/status`, { status: newStatus })
      toast.success('Order status updated')
      setSelected(null)
      setOrders((o) => o.map((ord) => ord.id === id ? { ...ord, status: newStatus } : ord))
    } catch { toast.error('Failed to update status') }
  }

  const reportFake = async (id) => {
    try {
      await api.post(`/admin/orders/${id}/fake`)
      toast.success('Order reported as fake. Seller score updated.')
      setSelected(null)
      setOrders((o) => o.map((ord) => ord.id === id ? { ...ord, status: 'fake_reported' } : ord))
    } catch { toast.error('Failed to report') }
  }

  const downloadWaybill = async (id) => {
    try {
      const response = await api.get(`/admin/orders/${id}/waybill`, { responseType: 'blob' })
      const url = window.URL.createObjectURL(new Blob([response.data], { type: 'application/pdf' }))
      const link = document.createElement('a')
      link.href = url
      link.download = `waybill-${id}.pdf`
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.URL.revokeObjectURL(url)
      toast.success('Waybill download started')
    } catch {
      toast.error('Failed to download waybill')
    }
  }

  return (
    <DashboardLayout isAdmin>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-white font-display">All Orders</h1>
        <p className="text-slate-400 text-sm mt-0.5">{pagination?.total ?? 0} total orders across platform</p>
      </div>

      <GlassCard className="p-4 mb-5" delay={0.05}>
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
            <input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1) }}
              placeholder="Search order#, customer, seller..."
              className="input-dark w-full pl-9 pr-4 py-2.5 text-sm" />
          </div>
          <div className="flex gap-2 flex-wrap">
            {STATUSES.map((s) => (
              <button key={s} onClick={() => { setStatus(s); setPage(1) }}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all capitalize
                  ${status === s ? 'bg-violet-600 text-white' : 'text-slate-400 hover:text-slate-200 hover:bg-white/5'}`}
                style={status === s ? {} : { background: 'rgba(255,255,255,0.03)' }}>
                {s.replace('_', ' ')}
              </button>
            ))}
          </div>
        </div>
      </GlassCard>

      <GlassCard className="overflow-hidden" delay={0.1}>
        {loading ? (
          <div className="p-6 space-y-3">{[...Array(6)].map((_, i) => <div key={i} className="shimmer h-14 rounded-xl" />)}</div>
        ) : orders.length === 0 ? (
          <div className="text-center py-16">
            <Package size={48} className="mx-auto text-slate-600 mb-3" />
            <p className="text-slate-400">No orders found</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Order #</th>
                  <th>Customer</th>
                  <th className="hidden md:table-cell">Seller</th>
                  <th className="text-right">COD</th>
                  <th className="text-center">Status</th>
                  <th className="hidden lg:table-cell">Date</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {orders.map((o, i) => (
                  <motion.tr key={o.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.03 }}>
                    <td><span className="text-violet-400 font-mono text-xs font-semibold">{o.order_number}</span></td>
                    <td>
                      <p className="text-sm text-white">{o.customer_name}</p>
                      <p className="text-xs text-slate-400">{o.customer_phone}</p>
                    </td>
                    <td className="hidden md:table-cell">
                      <p className="text-sm text-slate-300">{o.seller?.name || '—'}</p>
                    </td>
                    <td className="text-right">
                      <span className="text-sm font-bold text-white">Rs. {Number(o.cod_amount).toLocaleString()}</span>
                    </td>
                    <td className="text-center"><StatusBadge status={o.status} /></td>
                    <td className="hidden lg:table-cell">
                      <span className="text-xs text-slate-400">
                        {new Date(o.created_at).toLocaleDateString('en-LK', { day: 'numeric', month: 'short' })}
                      </span>
                    </td>
                    <td>
                      <motion.button whileHover={{ scale: 1.1 }} onClick={() => setSelected(o)}
                        className="text-slate-400 hover:text-violet-400 transition-colors">
                        <Eye size={15} />
                      </motion.button>
                    </td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {pagination && pagination.last_page > 1 && (
          <div className="flex items-center justify-between px-5 py-3 border-t border-white/5">
            <span className="text-xs text-slate-400">Page {page} of {pagination.last_page}</span>
            <div className="flex gap-2">
              <button onClick={() => setPage(p => p - 1)} disabled={page === 1}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white disabled:opacity-30 hover:bg-white/5"><ChevronLeft size={15} /></button>
              <button onClick={() => setPage(p => p + 1)} disabled={page === pagination.last_page}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white disabled:opacity-30 hover:bg-white/5"><ChevronRight size={15} /></button>
            </div>
          </div>
        )}
      </GlassCard>

      {/* Detail modal */}
      <AnimatePresence>
        {selected && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4"
            onClick={(e) => e.target === e.currentTarget && setSelected(null)}>
            <motion.div initial={{ scale: 0.9 }} animate={{ scale: 1 }} exit={{ scale: 0.9 }}
              className="glass-card p-4 sm:p-6 w-full max-w-lg max-h-[80vh] overflow-y-auto">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-bold text-white">{selected.order_number}</h3>
                <button onClick={() => setSelected(null)} className="text-slate-400 hover:text-white"><X size={20} /></button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm mb-5">
                {[
                  ['Customer', selected.customer_name],
                  ['Phone', selected.customer_phone],
                  ['Address', selected.customer_address],
                  ['District', selected.customer_district],
                  ['Seller', selected.seller?.name],
                  ['Product', selected.product_name],
                  ['COD', `Rs. ${Number(selected.cod_amount).toLocaleString()}`],
                  ['Status', <StatusBadge key="s" status={selected.status} />],
                ].map(([l, v]) => (
                  <div key={l}>
                    <p className="text-slate-500 text-xs uppercase tracking-wide">{l}</p>
                    <p className="text-white font-medium mt-0.5">{v}</p>
                  </div>
                ))}
              </div>
              <div className="space-y-2">
                <p className="text-xs text-slate-400 mb-2 font-medium">Update Status:</p>
                <div className="flex flex-col sm:flex-row sm:flex-wrap gap-2">
                  <button onClick={() => downloadWaybill(selected.id)}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold transition-all"
                    style={{ background: 'rgba(59,130,246,0.15)', border: '1px solid rgba(59,130,246,0.3)', color: '#93c5fd' }}>
                    Print Waybill
                  </button>
                  {['dispatched', 'in_transit', 'delivered', 'returned', 'cancelled'].map((s) => (
                    <button key={s} onClick={() => updateStatus(selected.id, s)}
                      disabled={selected.status === s}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold transition-all capitalize disabled:opacity-40"
                      style={{ background: 'rgba(124,58,237,0.15)', border: '1px solid rgba(124,58,237,0.3)', color: '#a78bfa' }}>
                      → {s.replace('_', ' ')}
                    </button>
                  ))}
                  <button onClick={() => reportFake(selected.id)}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold"
                    style={{ background: 'rgba(244,63,94,0.15)', border: '1px solid rgba(244,63,94,0.3)', color: '#fb7185' }}>
                    ⚠ Report Fake
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </DashboardLayout>
  )
}
