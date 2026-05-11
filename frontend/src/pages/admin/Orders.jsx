import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { Search, Package, X, Eye, ChevronLeft, ChevronRight } from 'lucide-react'
import toast from 'react-hot-toast'
import DashboardLayout from '@/components/layout/DashboardLayout'
import { GlassCard } from '@/components/ui/Cards'
import StatusBadge from '@/components/ui/StatusBadge'
import api from '@/utils/api'

const STATUSES = ['all', 'pending', 'dispatched', 'in_transit', 'delivered', 'returned', 'cancelled', 'fake_reported']

export default function AdminOrders() {
  const location = useLocation()
  const [orders, setOrders]     = useState([])
  const [loading, setLoading]   = useState(true)
  const [search, setSearch]     = useState('')
  const [status, setStatus]     = useState('all')
  const [page, setPage]         = useState(1)
  const [pagination, setPagination] = useState(null)
  const [selected, setSelected] = useState(null)
  const [selectedLoading, setSelectedLoading] = useState(false)
  const [sellerFilter, setSellerFilter] = useState('all')
  const [courierFilter, setCourierFilter] = useState('all')

  useEffect(() => {
    const q = new URLSearchParams(location.search).get('q') || ''
    setSearch(q)
    setPage(1)
  }, [location.search])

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

  const openOrder = async (order) => {
    setSelectedLoading(true)
    try {
      const [orderRes, webhookRes] = await Promise.all([
        api.get(`/admin/orders/${order.id}`),
        api.get(`/admin/orders/${order.id}/webhook-events`).catch(() => ({ data: [] })),
      ])
      setSelected({ ...orderRes.data, webhookEvents: webhookRes.data || [] })
    } catch {
      toast.error('Failed to load order details')
    } finally {
      setSelectedLoading(false)
    }
  }

  const sellerOptions = Array.from(new Set((orders || []).map((o) => o.seller?.name).filter(Boolean))).sort((a, b) => a.localeCompare(b))
  const courierOptions = Array.from(new Set((orders || []).map((o) => o.deliver_name || o.courier_name).filter(Boolean))).sort((a, b) => a.localeCompare(b))
  const filteredOrders = (orders || []).filter((o) => {
    if (sellerFilter !== 'all' && (o.seller?.name || '') !== sellerFilter) return false
    if (courierFilter !== 'all' && (o.deliver_name || o.courier_name || '') !== courierFilter) return false
    return true
  })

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
          <div className="flex gap-2 flex-wrap">
            <select
              value={sellerFilter}
              onChange={(e) => setSellerFilter(e.target.value)}
              className="input-dark px-3 py-2 text-xs rounded-lg min-w-[150px]"
            >
              <option value="all">Seller (all)</option>
              {sellerOptions.map((name) => <option key={name} value={name}>{name}</option>)}
            </select>
            <select
              value={courierFilter}
              onChange={(e) => setCourierFilter(e.target.value)}
              className="input-dark px-3 py-2 text-xs rounded-lg min-w-[150px]"
            >
              <option value="all">Deliver (all)</option>
              {courierOptions.map((name) => <option key={name} value={name}>{name}</option>)}
            </select>
          </div>
        </div>
      </GlassCard>

      <GlassCard className="overflow-hidden" delay={0.1}>
        {loading ? (
          <div className="p-6 space-y-3">{[...Array(6)].map((_, i) => <div key={i} className="shimmer h-14 rounded-xl" />)}</div>
        ) : filteredOrders.length === 0 ? (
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
                {filteredOrders.map((o, i) => (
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
                      <motion.button whileHover={{ scale: 1.1 }} onClick={() => openOrder(o)}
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
                  ['Waybill', selected.waybill_number || selected.courier_waybill_id || '—'],
                  ['Courier', selected.courier_name || selected.deliver_name || '—'],
                ].map(([l, v]) => (
                  <div key={l}>
                    <p className="text-slate-500 text-xs uppercase tracking-wide">{l}</p>
                    <p className="text-white font-medium mt-0.5">{v}</p>
                  </div>
                ))}
              </div>
              <div className="mb-5">
                <div className="mb-2 rounded-lg border border-white/10 px-3 py-2" style={{ background: (selected.webhookEvents || []).length > 0 ? 'rgba(16,185,129,0.12)' : 'rgba(245,158,11,0.12)' }}>
                  <p className="text-xs font-semibold" style={{ color: (selected.webhookEvents || []).length > 0 ? '#34d399' : '#fbbf24' }}>
                    {(selected.webhookEvents || []).length > 0
                      ? `Webhook active · Last callback ${new Date((selected.webhookEvents || [])[0].created_at || (selected.webhookEvents || [])[0].received_at).toLocaleString()}`
                      : 'No callback received yet'}
                  </p>
                </div>
                <p className="text-xs text-slate-400 mb-2 font-medium">Courier Webhook Events:</p>
                <div className="space-y-2 max-h-52 overflow-y-auto rounded-xl border border-white/10 bg-white/[0.03] p-3">
                  {(selected.webhookEvents || []).map((event) => (
                    <div key={event.id} className="rounded-lg border border-white/10 bg-black/10 p-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-[11px] uppercase tracking-wide text-violet-300 font-semibold">{(event.decision || 'received').replace(/_/g, ' ')}</p>
                          <p className="text-[11px] text-slate-500">{new Date(event.created_at || event.received_at).toLocaleString()}</p>
                        </div>
                        <span className="text-[11px] text-slate-500">{event.waybill_number || '—'}</span>
                      </div>
                      <p className="text-xs text-slate-300 mt-1">Raw: {event.raw_status || '—'}</p>
                      <p className="text-xs text-slate-400">Mapped: {event.mapped_status || '—'}{event.mapped_extended_status ? ` / ${event.mapped_extended_status}` : ''}</p>
                      {event.note && <p className="text-[11px] text-slate-500 mt-1 break-words">{event.note}</p>}
                    </div>
                  ))}
                  {!selectedLoading && (!selected.webhookEvents || selected.webhookEvents.length === 0) && (
                    <p className="text-xs text-slate-500">No webhook callbacks stored for this order yet.</p>
                  )}
                  {selectedLoading && <p className="text-xs text-slate-500">Loading webhook events...</p>}
                </div>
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
