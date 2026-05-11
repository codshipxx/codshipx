import { useEffect, useState, useCallback } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { Plus, Eye, Edit2, Trash2, Printer, ChevronLeft, ChevronRight } from 'lucide-react'
import DashboardLayout from '@/components/layout/DashboardLayout'
import api from '@/utils/api'
import toast from 'react-hot-toast'

const STATUS_COLORS = {
  pending:         { bg: '#fef3c7', color: '#92400e', label: 'PENDING' },
  confirmed:       { bg: '#e0f2fe', color: '#0369a1', label: 'CONFIRMED' },
  dispatched:      { bg: '#dbeafe', color: '#1e40af', label: 'DISPATCHED' },
  in_transit:      { bg: '#ede9fe', color: '#4c1d95', label: 'IN TRANSIT' },
  out_for_delivery:{ bg: '#ffedd5', color: '#9a3412', label: 'OUT FOR DELIVERY' },
  delivered:       { bg: '#d1fae5', color: '#065f46', label: 'DELIVERED' },
  failed:          { bg: '#fee2e2', color: '#991b1b', label: 'FAILED' },
  returned:        { bg: '#fee2e2', color: '#991b1b', label: 'RETURNED' },
  return_received: { bg: '#ffe4e6', color: '#be123c', label: 'RETURN RECEIVED' },
  exchange:        { bg: '#ede9fe', color: '#4c1d95', label: 'EXCHANGE' },
  rescheduled:     { bg: '#cffafe', color: '#0e7490', label: 'RESCHEDULED' },
  rearranged:      { bg: '#cffafe', color: '#0e7490', label: 'REARRANGED' },
  date_changed:    { bg: '#cffafe', color: '#0e7490', label: 'DATE CHANGED' },
  damaged:         { bg: '#fee2e2', color: '#b91c1c', label: 'DAMAGED' },
  hold:            { bg: '#fef3c7', color: '#92400e', label: 'HOLD' },
  label_print:     { bg: '#dbeafe', color: '#1d4ed8', label: 'LABEL PRINT' },
  cancelled:       { bg: '#f1f5f9', color: '#475569', label: 'CANCELLED' },
  draft:           { bg: '#f8fafc', color: '#64748b', label: 'DRAFT' },
}

function StatusBadge({ status }) {
  const cfg = STATUS_COLORS[status] || { bg: '#f1f5f9', color: '#475569', label: status?.toUpperCase() }
  return (
    <span className="inline-block px-2 py-0.5 rounded text-[10px] font-bold"
      style={{ background: cfg.bg, color: cfg.color }}>
      {cfg.label}
    </span>
  )
}

export default function OrdersManage() {
  const navigate = useNavigate()
  const location = useLocation()
  const [orders, setOrders] = useState([])
  const [pagination, setPagination] = useState(null)
  const [loading, setLoading] = useState(false)
  const [page, setPage] = useState(1)
  const [perPage, setPerPage] = useState(10)
  const [filters, setFilters] = useState({
    date: '', waybill: '', order_number: '', customer_name: '',
    address: '', phone1: '', cod: '', status: '',
  })

  const loadOrders = useCallback(async () => {
    setLoading(true)
    try {
      const query = (new URLSearchParams(location.search).get('q') || '').trim()
      const params = { page, per_page: perPage }

      // Keep legacy pending-only view when there is no global search,
      // but allow top-bar query search to run across all statuses.
      if (!query && !filters.status) {
        params.status = ['pending']
      } else if (filters.status) {
        params.status = [filters.status]
      }

      if (query) params.q = query

      const fieldSearch = [filters.customer_name, filters.waybill, filters.order_number]
        .map((v) => String(v || '').trim())
        .filter(Boolean)
        .join(' ')

      if (fieldSearch) {
        params.search = fieldSearch
      }

      const res = await api.get('/seller/orders', { params })
      setOrders(res.data.data || [])
      setPagination(res.data)
    } catch { toast.error('Failed to load orders') }
    finally { setLoading(false) }
  }, [page, perPage, filters, location.search])

  useEffect(() => { loadOrders() }, [loadOrders])

  const handleDelete = async (id) => {
    if (!window.confirm('Cancel this order?')) return
    try {
      await api.patch(`/seller/orders/${id}/cancel`)
      toast.success('Order cancelled')
      loadOrders()
    } catch (e) { toast.error(e.response?.data?.message || 'Failed') }
  }

  const handlePrintInvoice = async (order) => {
    try {
      const res = await api.get(`/seller/orders/${order.id}/invoice`, { responseType: 'blob' })
      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }))
      const a = document.createElement('a')
      a.href = url; a.download = `invoice-${order.order_number}.pdf`; a.click()
    } catch { toast.error('Failed to generate invoice') }
  }

  const handlePrintWaybill = async (order) => {
    try {
      const res = await api.get(`/seller/orders/${order.id}/waybill`, { responseType: 'blob' })
      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }))
      const a = document.createElement('a')
      a.href = url
      a.download = `waybill-${order.order_number}.pdf`
      a.click()
      window.URL.revokeObjectURL(url)
      loadOrders()
    } catch (e) {
      toast.error(e.response?.data?.message || 'Failed to generate waybill')
    }
  }

  const resolveWaybill = (order) => order.waybill_number || order.courier_waybill_id || order.waybill?.waybill_number || order.waybill?.barcode || ''

  const filteredOrders = orders.filter(o => {
    if (filters.date && !o.created_at?.startsWith(filters.date)) return false
    if (filters.waybill && !String(resolveWaybill(o)).toLowerCase().includes(filters.waybill.toLowerCase())) return false
    if (filters.order_number && !String(o.order_number || '').toLowerCase().includes(filters.order_number.toLowerCase())) return false
    if (filters.customer_name && !String(o.customer_name || '').toLowerCase().includes(filters.customer_name.toLowerCase())) return false
    if (filters.address && !String(o.customer_address || '').toLowerCase().includes(filters.address.toLowerCase())) return false
    if (filters.phone1 && !String(o.customer_phone || '').includes(filters.phone1)) return false
    if (filters.cod && !String(o.cod_amount || '').includes(filters.cod)) return false
    if (filters.status && !(o.status || '').includes(filters.status)) return false
    return true
  })

  const setF = (k, v) => setFilters(p => ({ ...p, [k]: v }))

  const inp = 'w-full border border-gray-300 rounded px-1.5 py-1 text-xs text-gray-700 focus:outline-none focus:border-blue-400'

  return (
    <DashboardLayout>
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-4">
        <h1 className="text-lg font-bold text-gray-800">Add / Edit Orders</h1>
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full sm:w-auto">
          <select
            value={perPage}
            onChange={e => { setPerPage(Number(e.target.value)); setPage(1) }}
            className="border border-gray-300 rounded px-2 py-2 text-xs text-gray-700"
          >
            {[10, 25, 50, 100].map(n => <option key={n} value={n}>{n}</option>)}
          </select>
          <button
            onClick={() => navigate('/seller/orders/new')}
            className="flex items-center gap-1.5 px-4 py-2 rounded text-white text-sm font-semibold"
            style={{ background: '#3b5bdb' }}
          >
            <Plus size={15} /> CREATE NEW ORDER
          </button>
        </div>
      </div>

      {/* Table card */}
      <div className="bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden">
        <div className="md:hidden divide-y divide-gray-200">
          {loading ? (
            <div className="text-center py-8 text-gray-400">Loading...</div>
          ) : filteredOrders.length === 0 ? (
            <div className="text-center py-8 text-gray-400">No orders found</div>
          ) : filteredOrders.map((order) => (
            <div key={order.id} className="p-4 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-gray-800">{order.order_number}</p>
                  <p className="text-xs text-gray-500">{order.created_at ? new Date(order.created_at).toLocaleDateString('en-GB') : '—'}</p>
                </div>
                <StatusBadge status={order.order_status_extended || order.status} />
              </div>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div><p className="text-gray-500">Customer</p><p className="text-gray-800 font-medium">{order.customer_name}</p></div>
                <div><p className="text-gray-500">Phone</p><p className="text-gray-800 font-medium">{order.customer_phone}</p></div>
                <div><p className="text-gray-500">Waybill</p><p className="text-gray-800 font-medium">{resolveWaybill(order) || '—'}</p></div>
                <div><p className="text-gray-500">COD</p><p className="text-gray-800 font-semibold">{Number(order.cod_amount).toFixed(2)}</p></div>
              </div>
              <div>
                <p className="text-gray-500 text-xs">Address</p>
                <p className="text-gray-700 text-sm">{order.customer_address}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button onClick={() => navigate(`/seller/orders/${order.id}/view`)} className="px-3 py-1.5 rounded text-xs font-semibold text-blue-700 bg-blue-50">View</button>
                <button onClick={() => navigate(`/seller/orders/${order.id}/edit`)} className="px-3 py-1.5 rounded text-xs font-semibold text-green-700 bg-green-50">Edit</button>
                <button onClick={() => handlePrintWaybill(order)} className="px-3 py-1.5 rounded text-xs font-semibold text-violet-700 bg-violet-50">Waybill</button>
                <button onClick={() => handleDelete(order.id)} className="px-3 py-1.5 rounded text-xs font-semibold text-red-700 bg-red-50">Cancel</button>
              </div>
            </div>
          ))}
        </div>

        <div className="hidden md:block overflow-x-auto">
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200">
                {['Date', 'Waybill ID', 'Order Number', 'Customer Name', 'Order Address', 'Phone 1', 'Phone 2', 'Description', 'COD Amount', 'Delivery Charge', 'Actual Delivery Charge', 'Items', 'Current Status', 'Actions'].map(h => (
                  <th key={h} className="px-2 py-2 text-left text-[10px] font-bold text-gray-500 uppercase whitespace-nowrap">
                    {h}
                  </th>
                ))}
              </tr>
              {/* Filter row */}
              <tr className="bg-white border-b border-gray-100">
                <td className="px-1 py-1"><input type="date" value={filters.date} onChange={e => setF('date', e.target.value)} className={inp} /></td>
                <td className="px-1 py-1"><input placeholder="Waybill" value={filters.waybill} onChange={e => setF('waybill', e.target.value)} className={inp} /></td>
                <td className="px-1 py-1"><input placeholder="Order #" value={filters.order_number} onChange={e => setF('order_number', e.target.value)} className={inp} /></td>
                <td className="px-1 py-1"><input placeholder="Name" value={filters.customer_name} onChange={e => setF('customer_name', e.target.value)} className={inp} /></td>
                <td className="px-1 py-1"><input placeholder="Address" value={filters.address} onChange={e => setF('address', e.target.value)} className={inp} /></td>
                <td className="px-1 py-1"><input placeholder="Phone 1" value={filters.phone1} onChange={e => setF('phone1', e.target.value)} className={inp} /></td>
                <td className="px-1 py-1"></td>
                <td className="px-1 py-1"></td>
                <td className="px-1 py-1"><input placeholder="COD" value={filters.cod} onChange={e => setF('cod', e.target.value)} className={inp} /></td>
                <td className="px-1 py-1"></td>
                <td className="px-1 py-1"></td>
                <td className="px-1 py-1"></td>
                <td className="px-1 py-1">
                  <select value={filters.status} onChange={e => setF('status', e.target.value)} className={inp}>
                    <option value="">All</option>
                    {['pending','confirmed','dispatched','in_transit','out_for_delivery','delivered','failed','returned','cancelled'].map(s => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </td>
                <td className="px-1 py-1"></td>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={14} className="text-center py-8 text-gray-400">Loading...</td></tr>
              ) : filteredOrders.length === 0 ? (
                <tr><td colSpan={14} className="text-center py-8 text-gray-400">No orders found</td></tr>
              ) : filteredOrders.map(order => (
                <tr key={order.id} className="border-b border-gray-100 hover:bg-gray-50">
                  <td className="px-2 py-2 whitespace-nowrap text-gray-600">
                    {order.created_at ? new Date(order.created_at).toLocaleDateString('en-GB') : '—'}
                  </td>
                  <td className="px-2 py-2 font-mono text-blue-700 whitespace-nowrap">
                    {resolveWaybill(order) || '—'}
                  </td>
                  <td className="px-2 py-2 font-mono text-gray-700">{order.order_number}</td>
                  <td className="px-2 py-2 text-gray-800 whitespace-nowrap">{order.customer_name}</td>
                  <td className="px-2 py-2 text-gray-600 max-w-[160px] truncate">{order.customer_address}</td>
                  <td className="px-2 py-2 text-gray-600 whitespace-nowrap">{order.customer_phone}</td>
                  <td className="px-2 py-2 text-gray-500 whitespace-nowrap">
                    {order.customer_alt_phone || order.customer_phone_2 || <span className="text-red-400 italic">not set</span>}
                  </td>
                  <td className="px-2 py-2 text-gray-600 max-w-[120px] truncate">{order.product_description || order.product_name}</td>
                  <td className="px-2 py-2 font-semibold text-gray-800">{Number(order.cod_amount).toFixed(2)}</td>
                  <td className="px-2 py-2 text-gray-600">{Number(order.delivery_charge || 0).toFixed(2)}</td>
                  <td className="px-2 py-2 text-gray-500">
                    {order.actual_delivery_charge
                      ? Number(order.actual_delivery_charge).toFixed(2)
                      : <span className="text-red-400 italic">not set</span>}
                  </td>
                  <td className="px-2 py-2 text-center">
                    <div className="flex w-5 h-5 rounded-full bg-blue-600 text-white text-[10px] font-bold items-center justify-center mx-auto">
                      {order.items?.length || 0}
                    </div>
                  </td>
                  <td className="px-2 py-2"><StatusBadge status={order.order_status_extended || order.status} /></td>
                  <td className="px-2 py-2">
                    <div className="flex items-center gap-1">
                      <button onClick={() => navigate(`/seller/orders/${order.id}/view`)}
                        title="View" className="p-1 rounded text-blue-600 hover:bg-blue-50">
                        <Eye size={13} />
                      </button>
                      <button onClick={() => navigate(`/seller/orders/${order.id}/edit`)}
                        title="Edit" className="p-1 rounded text-green-600 hover:bg-green-50">
                        <Edit2 size={13} />
                      </button>
                      <button onClick={() => handlePrintWaybill(order)}
                        title="Print Waybill" className="p-1 rounded text-violet-600 hover:bg-violet-50">
                        <Printer size={13} />
                      </button>
                      <button onClick={() => handleDelete(order.id)}
                        title="Cancel" className="p-1 rounded text-red-500 hover:bg-red-50">
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {pagination && pagination.last_page > 1 && (
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between px-4 py-3 border-t border-gray-100">
            <span className="text-xs text-gray-500">
              Showing {((page - 1) * perPage) + 1}–{Math.min(page * perPage, pagination.total)} of {pagination.total}
            </span>
            <div className="flex items-center gap-1">
              <button onClick={() => setPage(1)} disabled={page === 1}
                className="px-2 py-1 text-xs border rounded disabled:opacity-40 hover:bg-gray-50">«</button>
              <button onClick={() => setPage(p => p - 1)} disabled={page === 1}
                className="p-1 text-gray-500 hover:bg-gray-100 rounded disabled:opacity-40">
                <ChevronLeft size={14} />
              </button>
              <span className="px-3 py-1 bg-blue-600 text-white text-xs rounded">{page}</span>
              <button onClick={() => setPage(p => p + 1)} disabled={page === pagination.last_page}
                className="p-1 text-gray-500 hover:bg-gray-100 rounded disabled:opacity-40">
                <ChevronRight size={14} />
              </button>
              <button onClick={() => setPage(pagination.last_page)} disabled={page === pagination.last_page}
                className="px-2 py-1 text-xs border rounded disabled:opacity-40 hover:bg-gray-50">»</button>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  )
}
