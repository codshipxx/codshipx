import { useEffect, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { Link } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { Search, Plus, Filter, ChevronLeft, ChevronRight, Package, Eye, X, Download } from 'lucide-react'
import DashboardLayout from '@/components/layout/DashboardLayout'
import StatusBadge from '@/components/ui/StatusBadge'
import { GlassCard } from '@/components/ui/Cards'
import { fetchOrders } from '@/store/slices/orderSlice'
import api from '@/utils/api'

const STATUS_FILTERS = ['all', 'pending', 'confirmed', 'dispatched', 'in_transit', 'out_for_delivery', 'delivered', 'failed', 'returned', 'cancelled']

const getActivityDate = (order) => {
  if (order.status === 'delivered' && order.delivered_at) return new Date(order.delivered_at)
  if (order.status === 'returned' && order.returned_at) return new Date(order.returned_at)
  if (['dispatched','in_transit','out_for_delivery','processing'].includes(order.status) && order.dispatched_at) return new Date(order.dispatched_at)
  return new Date(order.created_at)
}

export default function Orders() {
  const dispatch    = useDispatch()
  const { list: orders, loading, pagination } = useSelector((s) => s.orders)
  const [search, setSearch]   = useState('')
  const [status, setStatus]   = useState('all')
  const [page, setPage]       = useState(1)
  const [selected, setSelected] = useState(null)

  const downloadWaybill = async (orderId, orderNumber) => {
    try {
      const res = await api.get(`/seller/orders/${orderId}/waybill`, { responseType: 'blob' })
      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }))
      const a = document.createElement('a'); a.href = url; a.download = `waybill-${orderNumber}.pdf`; a.click()
      window.URL.revokeObjectURL(url)
    } catch { alert('Waybill not yet generated for this order.') }
  }

  useEffect(() => {
    dispatch(fetchOrders({ search, status: status === 'all' ? '' : status, page }))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, status, page])

  return (
    <DashboardLayout>
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-white font-display">My Orders</h1>
          <p className="text-slate-400 text-sm mt-0.5">
            {pagination?.total ?? 0} total orders
          </p>
        </div>
        <Link to="/seller/orders/new">
          <motion.button
            whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}
            className="btn-gradient px-4 py-2.5 rounded-xl flex items-center gap-2 text-sm font-semibold relative z-10"
          >
            <Plus size={16} /> New Order
          </motion.button>
        </Link>
      </div>

      {/* Filters */}
      <GlassCard className="p-4 mb-5" delay={0.05}>
        <div className="flex flex-col sm:flex-row gap-3">
          {/* Search */}
          <div className="relative flex-1">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
            <input
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1) }}
              placeholder="Search by name, phone, order #..."
              className="input-dark w-full pl-9 pr-4 py-2.5 text-sm"
            />
          </div>
          {/* Status filter */}
          <div className="flex gap-2 flex-wrap">
            {STATUS_FILTERS.map((s) => (
              <button
                key={s}
                onClick={() => { setStatus(s); setPage(1) }}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all capitalize
                  ${status === s
                    ? 'bg-violet-600 text-white'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-white/5'}`}
                style={status === s ? {} : { background: 'rgba(255,255,255,0.03)' }}
              >
                {s === 'all' ? 'All' : s.replace('_', ' ')}
              </button>
            ))}
          </div>
        </div>
      </GlassCard>

      {/* Table */}
      <GlassCard className="overflow-hidden" delay={0.1}>
        {/* Loading skeleton overlay — shown while fetching, but table stays mounted to avoid tab flicker */}
        {loading && (
          <div className="p-8 space-y-3">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="shimmer h-14 rounded-xl" />
            ))}
          </div>
        )}
        {!loading && orders.length === 0 ? (
          <div className="text-center py-16">
            <Package size={48} className="mx-auto text-slate-600 mb-3" />
            <p className="text-slate-400">No orders found</p>
            <Link to="/seller/orders/new">
              <button className="btn-gradient mt-3 px-5 py-2 rounded-lg text-sm font-semibold relative z-10">
                Create Order
              </button>
            </Link>
          </div>
        ) : !loading ? (
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th className="text-left">Order #</th>
                  <th className="text-left">Customer</th>
                  <th className="text-left hidden md:table-cell">Product</th>
                  <th className="text-right">COD Amount</th>
                  <th className="text-center">Status</th>
                  <th className="text-left hidden lg:table-cell">Date</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {orders.map((order) => (
                  <tr key={order.id}>
                      <td>
                        <span className="text-violet-400 font-mono text-xs font-semibold">{order.order_number}</span>
                      </td>
                      <td>
                        <p className="text-sm text-white font-medium">{order.customer_name}</p>
                        <p className="text-xs text-slate-400">{order.customer_phone}</p>
                      </td>
                      <td className="hidden md:table-cell">
                        <p className="text-sm text-slate-300 truncate max-w-xs">{order.product_name}</p>
                      </td>
                      <td className="text-right">
                        <span className="text-sm font-bold text-white">Rs. {Number(order.cod_amount).toLocaleString()}</span>
                      </td>
                      <td className="text-center"><StatusBadge status={order.status} /></td>
                      <td className="hidden lg:table-cell">
                        <span className="text-xs text-slate-400">
                          {getActivityDate(order).toLocaleDateString('en-LK', { day: 'numeric', month: 'short' })}
                        </span>
                      </td>
                      <td>
                        <button
                          onClick={() => setSelected(order)}
                          className="text-slate-400 hover:text-violet-400 transition-colors"
                        >
                          <Eye size={15} />
                        </button>
                      </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}

        {/* Pagination */}
        {pagination && pagination.last_page > 1 && (
          <div className="flex items-center justify-between px-5 py-3 border-t border-white/5">
            <span className="text-xs text-slate-400">
              Page {pagination.current_page} of {pagination.last_page}
            </span>
            <div className="flex gap-2">
              <button onClick={() => setPage(p => p - 1)} disabled={page === 1}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white disabled:opacity-30 hover:bg-white/5 transition-all">
                <ChevronLeft size={15} />
              </button>
              <button onClick={() => setPage(p => p + 1)} disabled={page === pagination.last_page}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white disabled:opacity-30 hover:bg-white/5 transition-all">
                <ChevronRight size={15} />
              </button>
            </div>
          </div>
        )}
      </GlassCard>

      {/* Order detail modal */}
      <AnimatePresence>
        {selected && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4"
            onClick={(e) => e.target === e.currentTarget && setSelected(null)}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }}
              className="glass-card p-6 w-full max-w-lg max-h-[80vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-bold text-white">{selected.order_number}</h3>
                <button onClick={() => setSelected(null)} className="text-slate-400 hover:text-white">
                  <X size={20} />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-3 text-sm">
                {[
                  ['Customer', selected.customer_name],
                  ['Phone', selected.customer_phone],
                  ['Address', selected.customer_address],
                  ['City', `${selected.customer_city}, ${selected.customer_district}`],
                  ['Product', selected.product_name],
                  ['Qty', selected.quantity],
                  ['COD Amount', `Rs. ${Number(selected.cod_amount).toLocaleString()}`],
                  ['Status', <StatusBadge key="s" status={selected.status} />],
                  ['Waybill ID', selected.courier_waybill_id || '—'],
                  ['Created', new Date(selected.created_at).toLocaleDateString('en-LK')],
                  ...(selected.dispatched_at ? [['Dispatched', new Date(selected.dispatched_at).toLocaleDateString('en-LK')]] : []),
                  ...(selected.delivered_at ? [['Delivered', new Date(selected.delivered_at).toLocaleDateString('en-LK')]] : []),
                  ...(selected.returned_at ? [['Returned', new Date(selected.returned_at).toLocaleDateString('en-LK')]] : []),
                ].map(([label, val]) => (
                  <div key={label}>
                    <p className="text-slate-500 text-xs uppercase tracking-wide">{label}</p>
                    <p className="text-white font-medium mt-0.5">{val}</p>
                  </div>
                ))}
              </div>
              {selected.special_instructions && (
                <div className="mt-3 p-3 rounded-lg bg-amber-500/10 border border-amber-500/20">
                  <p className="text-amber-300 text-xs"><strong>Note:</strong> {selected.special_instructions}</p>
                </div>
              )}
              {selected.waybill && (
                <button
                  onClick={() => downloadWaybill(selected.id, selected.order_number)}
                  className="mt-4 w-full btn-gradient py-2.5 rounded-xl flex items-center justify-center gap-2 text-sm font-semibold"
                >
                  <Download size={16} /> Download Waybill PDF
                </button>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </DashboardLayout>
  )
}
