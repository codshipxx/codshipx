import { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { useLocation, useNavigate } from 'react-router-dom'
import { fetchOrders } from '@/store/slices/orderSlice'
import api from '@/utils/api'
import toast from 'react-hot-toast'
import DashboardLayout from '@/components/layout/DashboardLayout'
import {
  Eye, Download, Printer, Truck, RotateCcw,
  AlertCircle, ChevronLeft, ChevronRight, RefreshCw,
  CheckSquare, Square, MinusSquare, FileDown, X as XIcon,
  Pencil, Trash2,
} from 'lucide-react'

const STATUS_COLORS = {
  pending:          { bg: 'rgba(245,158,11,0.15)',  color: '#fbbf24' },
  processing:       { bg: 'rgba(59,130,246,0.15)',  color: '#93c5fd' },
  new_order:        { bg: 'rgba(6,182,212,0.15)',   color: '#22d3ee' },
  dispatched:       { bg: 'rgba(79,70,229,0.15)',   color: '#a5b4fc' },
  in_transit:       { bg: 'rgba(139,92,246,0.15)',  color: '#c4b5fd' },
  out_for_delivery: { bg: 'rgba(249,115,22,0.15)',  color: '#fdba74' },
  delivered:        { bg: 'rgba(16,185,129,0.12)',  color: '#34d399' },
  returned:         { bg: 'rgba(244,63,94,0.12)',   color: '#fb7185' },
  return_received:  { bg: 'rgba(244,63,94,0.10)',   color: '#fda4af' },
  exchange:         { bg: 'rgba(139,92,246,0.15)',  color: '#c4b5fd' },
  warranty:         { bg: 'rgba(245,158,11,0.12)',  color: '#fcd34d' },
  cancelled:        { bg: 'rgba(107,114,128,0.15)', color: '#9ca3af' },
  fake_reported:    { bg: 'rgba(244,63,94,0.15)',   color: '#fb7185' },
  rescheduled:      { bg: 'rgba(6,182,212,0.13)',   color: '#22d3ee' },
  rearranged:       { bg: 'rgba(6,182,212,0.13)',   color: '#22d3ee' },
  date_changed:     { bg: 'rgba(6,182,212,0.13)',   color: '#22d3ee' },
  damaged:          { bg: 'rgba(239,68,68,0.12)',   color: '#f87171' },
  hold:             { bg: 'rgba(245,158,11,0.13)',  color: '#f59e0b' },
  label_print:      { bg: 'rgba(59,130,246,0.13)',  color: '#60a5fa' },
}

const CHANGE_STATUSES = [
  'Dispatch to Deliver','Collected by Deliver','Dispatch to Destination',
  'Received to Destination','Out of Delivery','Delivered',
  'Failed to Deliver','Reschedule','Different Destination','Return',
]

const FILTERABLE_STATUS_OPTIONS = [
  'pending', 'confirmed', 'processing', 'dispatched', 'in_transit', 'out_for_delivery',
  'delivered', 'returned', 'return_received', 'exchange', 'exchange_received',
  'warranty', 'warranty_received', 'rescheduled', 'date_changed', 'rearranged',
  'damaged', 'hold', 'label_print', 'cancelled',
]

const DEFAULT_COLUMN_WIDTHS = {
  select: 44,
  date: 168,
  waybill: 120,
  orderNo: 110,
  customer: 150,
  address: 190,
  phone1: 120,
  phone2: 120,
  description: 170,
  cod: 110,
  deliveryCharge: 105,
  actualDelivery: 105,
  items: 64,
  deliver: 160,
  dispatchRemarks: 150,
  dispatchedAt: 170,
  payment: 96,
  status: 130,
  actions: 120,
}

function getOrderDisplayDate(order) {
  const status = String(order?.status || '')

  if (status === 'delivered' && order?.delivered_at) return order.delivered_at
  if (status === 'returned' && order?.returned_at) return order.returned_at
  if (['dispatched', 'in_transit', 'out_for_delivery'].includes(status) && order?.dispatched_at) {
    return order.dispatched_at
  }

  return order?.updated_at || order?.created_at || ''
}

function formatOrderDisplayDate(order) {
  const value = getOrderDisplayDate(order)
  if (!value) return '—'

  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return String(value).replace('T', ' ').slice(0, 19)

  return date.toLocaleString('en-LK', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  })
}

function StatusBadge({ status }) {
  const cfg = STATUS_COLORS[status] || { bg: '#f1f5f9', color: '#475569' }
  return (
    <span className="inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase whitespace-nowrap"
      style={{ background: cfg.bg, color: cfg.color }}>
      {String(status || '').replace(/_/g, ' ')}
    </span>
  )
}

const inpSt = { background: 'rgba(139,92,246,0.10)', border: '1px solid rgba(139,92,246,0.25)', color: '#e8e4ff' }

function ChangeStatusModal({ order, onClose, onDone }) {
  const [status, setStatus] = useState('')
  const [note, setNote] = useState('')
  const [loading, setLoading] = useState(false)

  const submit = async () => {
    if (!status) return toast.error('Please select a status')
    setLoading(true)
    try {
      const statusMap = {
        'Dispatch to Deliver': 'dispatched', 'Collected by Deliver': 'in_transit',
        'Dispatch to Destination': 'in_transit', 'Received to Destination': 'in_transit',
        'Out of Delivery': 'out_for_delivery', 'Delivered': 'delivered',
        'Failed to Deliver': 'returned', 'Reschedule': 'in_transit',
        'Different Destination': 'in_transit', 'Return': 'returned',
      }
      await api.patch(`/seller/orders/${order.id}/status`, { status: statusMap[status] || status, note })
      toast.success('Status updated')
      onDone()
    } catch (e) { toast.error(e?.response?.data?.message || 'Failed') }
    finally { setLoading(false) }
  }

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
      <div className="rounded-xl shadow-2xl w-full max-w-sm" style={{ background: '#141840', border: '1px solid rgba(139,92,246,0.25)' }}>
        <div className="p-4 border-b" style={{ borderColor: 'rgba(139,92,246,0.15)' }}>
          <h3 className="font-bold" style={{ color: '#e8e4ff' }}>Change Order Status</h3>
          <p className="text-xs mt-0.5" style={{ color: '#a0a8d0' }}>#{order.order_number} &mdash; Current: <span style={{ color: '#c4b5fd' }}>{order.status?.replace(/_/g,' ')}</span></p>
        </div>
        <div className="p-4 space-y-3">
          <div>
            <label className="block text-xs mb-1" style={{ color: '#a0a8d0' }}>New Status *</label>
            <select value={status} onChange={e => setStatus(e.target.value)}
              className="w-full rounded px-3 py-2 text-sm focus:outline-none" style={inpSt}>
              <option value="">— Select Status —</option>
              {CHANGE_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs mb-1" style={{ color: '#a0a8d0' }}>Note (optional)</label>
            <textarea value={note} onChange={e => setNote(e.target.value)} placeholder="Add a note..." rows={2}
              className="w-full rounded px-3 py-2 text-sm resize-none focus:outline-none" style={inpSt} />
          </div>
          <div className="flex gap-2 pt-1">
            <button onClick={onClose}
              className="flex-1 py-2 rounded text-sm font-semibold"
              style={{ background: 'rgba(30,40,100,0.8)', border: '1px solid rgba(139,92,246,0.2)', color: '#a0a8d0' }}>
              Cancel
            </button>
            <button onClick={submit} disabled={loading || !status}
              className="flex-1 py-2 rounded text-sm font-bold text-white disabled:opacity-50"
              style={{ background: 'linear-gradient(135deg,#7c3aed,#4f46e5)' }}>
              {loading ? 'Saving...' : 'Save Status'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

function ExportTemplateModal({ orders, onClose }) {
  const [selected, setSelected] = useState(new Set(orders.map(o => o.id)))
  const toggleOne = (id) => setSelected(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n })
  const toggleAll = () => selected.size === orders.length ? setSelected(new Set()) : setSelected(new Set(orders.map(o => o.id)))
  const exportCSV = () => {
    const targets = orders.filter(o => selected.has(o.id))
    if (!targets.length) { toast.error('Select at least one order'); return }
    const headers = ['Waybill ID','Order Number','Customer Name','Order Address','District','City','Phone 1','Phone 2','Description','COD Amount','Delivery Charge','Weight','Status']
    const rows = targets.map(o => [
      o.waybill_number || '', o.order_number || '', o.customer_name || '',
      o.customer_address || '', o.customer_district || '', o.customer_city || '',
      o.customer_phone || '', o.customer_phone_2 || o.customer_alt_phone || '',
      o.product_description || o.product_name || '', o.cod_amount || '',
      o.delivery_charge || '', o.weight || '', o.status || '',
    ])
    const csv = [headers, ...rows].map(r => r.map(c => `"${String(c).replace(/"/g,'""')}"`).join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv' })
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob)
    a.download = `order_template_${Date.now()}.csv`; a.click()
    toast.success(`Exported template for ${targets.length} order(s)`)
    onClose()
  }
  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
      <div className="rounded-xl shadow-2xl w-full max-w-2xl max-h-[80vh] flex flex-col" style={{ background: '#141840', border: '1px solid rgba(139,92,246,0.25)' }}>
        <div className="p-4 border-b flex items-center justify-between" style={{ borderColor: 'rgba(139,92,246,0.15)' }}>
          <h3 className="font-bold" style={{ color: '#e8e4ff' }}>Export Template — Select Waybill IDs</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-white"><XIcon size={16} /></button>
        </div>
        <div className="overflow-y-auto flex-1 p-4">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs" style={{ color: '#a0a8d0' }}>{selected.size} of {orders.length} selected</span>
            <button onClick={toggleAll} className="text-xs underline" style={{ color: '#c4b5fd' }}>
              {selected.size === orders.length ? 'Deselect All' : 'Select All'}
            </button>
          </div>
          <div className="space-y-1">
            {orders.map(o => (
              <label key={o.id} className="flex items-center gap-3 p-2 rounded cursor-pointer hover:bg-white/5">
                <input type="checkbox" checked={selected.has(o.id)} onChange={() => toggleOne(o.id)} className="accent-violet-500" />
                <span className="text-xs font-mono" style={{ color: '#7c3aed' }}>{o.waybill_number || '—'}</span>
                <span className="text-xs" style={{ color: '#e8e4ff' }}>{o.order_number}</span>
                <span className="text-xs" style={{ color: '#a0a8d0' }}>{o.customer_name}</span>
              </label>
            ))}
          </div>
        </div>
        <div className="p-4 border-t flex justify-end gap-2" style={{ borderColor: 'rgba(139,92,246,0.15)' }}>
          <button onClick={onClose} className="px-4 py-2 rounded text-sm" style={{ background: 'rgba(255,255,255,0.06)', color: '#a0a8d0' }}>Cancel</button>
          <button onClick={exportCSV} className="flex items-center gap-1.5 px-4 py-2 rounded text-sm font-bold text-white" style={{ background: 'linear-gradient(135deg,#7c3aed,#4f46e5)' }}>
            <FileDown size={14} /> Export ({selected.size})
          </button>
        </div>
      </div>
    </div>
  )
}

export default function OrderListByStatus({
  statusFilter, title = '',
  defaultStatus = '',
  rawBucketFilter = null,
  requireWaybill = false,
  useDispatchHistory = false,
  showScanBar = false, showDispatchedBar = false,
  showReturnBtn = false, showReturnReceived = false,
  showPayment = false, showFardar = false,
  showExportTemplate = false,
  showPrintButtons = true,
  showStatusAction = true,
  showEditDelete = false,
  returnExtended = null,
}) {
  const dispatch   = useDispatch()
  const navigate   = useNavigate()
  const location   = useLocation()
  const { list: ordersRaw, loading, pagination } = useSelector(s => s.orders)
  const orders = Array.isArray(ordersRaw) ? ordersRaw : [];

  const hasRawBucketFilter = Array.isArray(rawBucketFilter)
    ? rawBucketFilter.length > 0
    : Boolean(rawBucketFilter)

  const defaultStatusFilter = hasRawBucketFilter
    ? ''
    : defaultStatus
    ? String(defaultStatus)
    : (Array.isArray(statusFilter) && statusFilter.length === 1 ? String(statusFilter[0]) : '')

  const [page, setPage]     = useState(1)
  const [perPage, setPerPage] = useState(25)
  const [filters, setFilters] = useState({
    date: '', waybill: '', order_number: '', customer_name: '',
    address: '', phone1: '', phone2: '', description: '',
    cod: '', deliver: '', status: defaultStatusFilter, payment: '', global_query: '',
  })
  const [deliverServices, setDeliverServices] = useState([])
  const [statusModal, setStatusModal] = useState(null)
  const [fardar, setFardar] = useState({ not_updated: 0, updated: 0, last_update: '-' })
  const [dispatching, setDispatching] = useState(false)
  const [selectedIds, setSelectedIds] = useState(new Set())
  const [showTemplateModal, setShowTemplateModal] = useState(false)
  const [columnWidths, setColumnWidths] = useState(DEFAULT_COLUMN_WIDTHS)
  const resizeStateRef = useRef(null)

  const loadOrders = useCallback(() => {
    const globalQuery = (new URLSearchParams(location.search).get('q') || '').trim()
    // Pass status as array if statusFilter is array, else as string
    const status = hasRawBucketFilter
      ? undefined
      : (Array.isArray(statusFilter) ? statusFilter : statusFilter ? [statusFilter] : undefined);
    const rawBucket = hasRawBucketFilter
      ? (Array.isArray(rawBucketFilter) ? rawBucketFilter : [rawBucketFilter])
      : undefined
    const dateActivity = filters.date || undefined
    dispatch(fetchOrders({
      status,
      raw_bucket: rawBucket,
      has_waybill: requireWaybill ? 1 : undefined,
      dispatch_history: useDispatchHistory ? 1 : undefined,
      page,
      per_page: perPage,
      q: globalQuery || undefined,
      date_activity: dateActivity,
      date_from: dateActivity,
      date_to: dateActivity,
      prefer_mirror_activity: 1,
    }))
  }, [dispatch, hasRawBucketFilter, rawBucketFilter, requireWaybill, useDispatchHistory, statusFilter, page, perPage, location.search, filters.date])

  useEffect(() => { loadOrders() }, [loadOrders])

  useEffect(() => {
    setFilters((prev) => ({ ...prev, status: defaultStatusFilter }))
  }, [defaultStatusFilter])

  useEffect(() => {
    const query = new URLSearchParams(location.search).get('q') || ''
    const val = query.trim()
    if (!val) {
      setFilters((prev) => ({ ...prev, global_query: '' }))
      return
    }
    setFilters((prev) => ({
      ...prev,
      global_query: val,
    }))
  }, [location.search])

  useEffect(() => {
    // Keep bulk actions strictly page-scoped for server-paginated lists.
    setSelectedIds(new Set())
  }, [page, perPage])

  useEffect(() => {
    api.get('/seller/waybill-ranges/couriers')
      .then((response) => {
        const values = Array.isArray(response.data) ? response.data : []
        setDeliverServices(values.filter(Boolean))
      })
      .catch(() => {})
  }, [])

  useEffect(() => {
    if (showFardar) {
      api.get('/seller/orders/fardar-stats').then(r => setFardar(r.data)).catch(() => {})
    }
  }, [showFardar])

  useEffect(() => {
    const onMouseMove = (event) => {
      const state = resizeStateRef.current
      if (!state) return

      const delta = event.clientX - state.startX
      const nextWidth = Math.max(64, Math.min(480, state.startWidth + delta))
      setColumnWidths((prev) => ({ ...prev, [state.key]: nextWidth }))
    }

    const onMouseUp = () => {
      resizeStateRef.current = null
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
    }

    window.addEventListener('mousemove', onMouseMove)
    window.addEventListener('mouseup', onMouseUp)
    return () => {
      window.removeEventListener('mousemove', onMouseMove)
      window.removeEventListener('mouseup', onMouseUp)
    }
  }, [])

  const startColumnResize = (event, key) => {
    event.preventDefault()
    resizeStateRef.current = {
      key,
      startX: event.clientX,
      startWidth: columnWidths[key] || DEFAULT_COLUMN_WIDTHS[key] || 120,
    }
    document.body.style.cursor = 'col-resize'
    document.body.style.userSelect = 'none'
  }

  const colStyle = (key) => {
    const width = columnWidths[key] || DEFAULT_COLUMN_WIDTHS[key] || 120
    return { width, minWidth: width, borderColor: 'rgba(139,92,246,0.18)' }
  }

  const availableDeliverOptions = useMemo(() => {
    const fromOrders = orders
      .map((o) => o.deliver_name || o.deliver_id || o.courier_name || '')
      .filter(Boolean)
    return Array.from(new Set([...deliverServices, ...fromOrders])).sort((a, b) => a.localeCompare(b))
  }, [orders, deliverServices])

  const availableStatusOptions = useMemo(() => {
    const dynamicStatuses = Array.from(new Set(
      orders
        .flatMap((o) => [o.order_status_extended, o.status])
        .filter(Boolean)
    ))
    const merged = new Set([...FILTERABLE_STATUS_OPTIONS, ...dynamicStatuses])
    return Array.from(merged)
  }, [orders])

  const resolveWaybill = (order) => {
    return (
      order?.waybill_number ||
      order?.courier_waybill_id ||
      order?.waybill?.waybill_number ||
      order?.waybill?.barcode ||
      ''
    )
  }

  const isPrintableWaybill = (order) => {
    const value = String(resolveWaybill(order) || '').trim()
    if (!value) return false
    // Ignore placeholder values like API--------.
    if (/^api-+$/i.test(value)) return false
    return value.replace(/[-_\s]+/g, '').length >= 4
  }

  const exportCSV = async () => {
    if (showDispatchedBar) {
      const targets = selectedIds.size > 0
        ? filtered.filter(o => selectedIds.has(o.id))
        : filtered

      if (!targets.length) {
        toast.error('No orders selected for dispatch note export')
        return
      }

      try {
        const ids = targets.map(o => o.id)
        const res = await api.post('/seller/orders/dispatch-note/bulk', { ids }, { responseType: 'blob' })
        const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }))
        window.open(url, '_blank')
        toast.success(`Opened dispatch note PDF for ${ids.length} order(s)`)
      } catch (e) {
        toast.error(e?.response?.data?.message || 'Failed to export dispatch note PDF')
      }
      return
    }

    if (!orders.length) return
    const headers = ['Date','Waybill ID','Order Number','Customer Name','Address','Phone 1','Phone 2','Description','COD Amount','Delivery Charge','Actual Delivery','Items','Status']
    const rows = orders.map(o => [
      getOrderDisplayDate(o)?.slice(0,10), resolveWaybill(o), o.order_number, o.customer_name,
      o.customer_address, o.customer_phone, o.customer_phone_2 || o.customer_alt_phone, o.product_description,
      o.cod_amount, o.delivery_charge, o.actual_delivery_charge,
      o.items?.length || 0, o.order_status_extended || o.status,
    ])
    const csv = [headers, ...rows].map(r => r.map(c => `"${c ?? ''}"`).join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv' })
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `orders_${Date.now()}.csv`; a.click()
  }

  const filtered = orders.filter(o => {
    const waybill = resolveWaybill(o)
    if (filters.waybill && !String(waybill || '').toLowerCase().includes(filters.waybill.toLowerCase())) return false
    if (filters.order_number && !String(o.order_number || '').toLowerCase().includes(filters.order_number.toLowerCase())) return false
    if (filters.customer_name && !String(o.customer_name || '').toLowerCase().includes(filters.customer_name.toLowerCase())) return false
    if (filters.address && !String(o.customer_address || '').toLowerCase().includes(filters.address.toLowerCase())) return false
    if (filters.phone1 && !String(o.customer_phone || '').includes(filters.phone1)) return false
    if (filters.phone2 && !String(o.customer_phone_2 || o.customer_alt_phone || '').includes(filters.phone2)) return false
    if (filters.description && !String(o.product_description || '').toLowerCase().includes(filters.description.toLowerCase())) return false
    // date filter is handled server-side via date_activity param — skip client-side re-filtering
    if (filters.global_query) {
      const q = filters.global_query.toLowerCase()
      const hit = [
        waybill,
        o.order_number,
        o.customer_name,
        o.customer_phone,
        o.customer_phone_2,
        o.customer_alt_phone,
        o.customer_address,
        o.product_description,
      ].some((value) => String(value || '').toLowerCase().includes(q))
      if (!hit) return false
    }
    if (filters.cod && !String(o.cod_amount || '').includes(filters.cod)) return false
    if (filters.deliver && String(o.deliver_name || o.deliver_id || o.courier_name || '') !== filters.deliver) return false
    if (filters.status) {
      const baseStatus = String(o.status || '')
      const extendedStatus = String(o.order_status_extended || '')
      if (baseStatus !== filters.status && extendedStatus !== filters.status) return false
    }
    if (filters.payment && String(o.payment_status || 'not_paid') !== filters.payment) return false
    if (returnExtended !== null && (o.order_status_extended || null) !== returnExtended) return false
    return true
  })

  useEffect(() => {
    // Keep selection scoped to visible rows only (current page + active filters).
    setSelectedIds(prev => {
      if (!prev.size) return prev
      const visible = new Set(filtered.map(o => o.id))
      const next = new Set([...prev].filter(id => visible.has(id)))
      return next.size === prev.size ? prev : next
    })
  }, [filtered])

  const setFilter = (key, val) => setFilters(prev => ({ ...prev, [key]: val }))

  const allSelected = filtered.length > 0 && filtered.every(o => selectedIds.has(o.id))
  const someSelected = filtered.some(o => selectedIds.has(o.id))

  const toggleSelectAll = () => {
    if (allSelected) {
      setSelectedIds(new Set())
    } else {
      setSelectedIds(new Set(filtered.map(o => o.id)))
    }
  }

  const toggleOne = (id) => {
    setSelectedIds(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const dispatchToDeliver = async () => {
    const targets = selectedIds.size > 0
      ? filtered.filter(o => selectedIds.has(o.id))
      : filtered
    if (!targets.length) return toast.error('No orders to dispatch')
    const label = selectedIds.size > 0 ? `${targets.length} selected order(s)` : `all ${targets.length} filtered order(s)`
    if (!window.confirm(`Dispatch ${label} to deliver?`)) return
    setDispatching(true)
    let success = 0, failed = 0
    const failMessages = []

    const batchSize = 5
    for (let i = 0; i < targets.length; i += batchSize) {
      const batch = targets.slice(i, i + batchSize)
      const results = await Promise.allSettled(
        batch.map((order) => api.patch(`/seller/orders/${order.id}/status`, { status: 'dispatched', note: 'Dispatch to Deliver' }))
      )
      results.forEach((result) => {
        if (result.status === 'fulfilled') success++
        else {
          failed++
          const msg = result.reason?.response?.data?.message || result.reason?.message || 'Dispatch failed'
          if (failMessages.length < 3) failMessages.push(msg)
        }
      })
    }

    setDispatching(false)
    if (failed > 0) {
      toast.error(`Dispatched ${success} order(s), ${failed} failed${failMessages.length ? `: ${failMessages[0]}` : ''}`)
    } else {
      toast.success(`Dispatched ${success} order(s)`)
    }
    setSelectedIds(new Set())
    loadOrders()
  }

  const downloadInvoices = async () => {
    const targets = selectedIds.size > 0
      ? filtered.filter(o => selectedIds.has(o.id))
      : filtered
    if (!targets.length) return toast.error('No orders')
    try {
      const ids = targets.map(o => o.id)
      const res = await api.post('/seller/orders/invoices/bulk', { ids }, { responseType: 'blob' })
      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }))
      window.open(url, '_blank')
      toast.success(`Opened ${ids.length} invoice(s) in one PDF`)
    } catch (e) {
      toast.error(e?.response?.data?.message || 'No invoices generated')
    }
  }

  const downloadWaybills = async () => {
    const targets = selectedIds.size > 0
      ? filtered.filter(o => selectedIds.has(o.id))
      : filtered
    if (!targets.length) return toast.error('No orders to print waybills')

    const eligible = targets.filter(isPrintableWaybill)
    const ineligibleCount = targets.length - eligible.length
    if (!eligible.length) {
      return toast.error('Selected orders do not have valid waybill IDs yet')
    }

    try {
      const ids = eligible.map(o => o.id)
      const res = await api.post('/seller/orders/waybills/bulk', { ids }, { responseType: 'blob' })
      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }))
      window.open(url, '_blank')
      const skippedMsg = ineligibleCount > 0 ? ` (${ineligibleCount} skipped)` : ''
      toast.success(`Opened ${ids.length} waybill(s) in one PDF${skippedMsg}`)
      loadOrders()
    } catch (e) {
      toast.error(e?.response?.data?.message || 'Failed to generate bulk waybills')
    }
  }

  const deleteOrder = async (orderId) => {
    if (!window.confirm('Delete this order?')) return
    try {
      await api.delete(`/seller/orders/${orderId}`)
      toast.success('Order deleted')
      loadOrders()
    } catch (e) {
      toast.error(e?.response?.data?.message || 'Failed to delete order')
    }
  }

  const thCls = 'px-2 py-1.5 text-left whitespace-nowrap border-b border-r'
  const tdCls = 'px-2 py-2 text-xs whitespace-nowrap border-r'
  const finp  = 'w-full rounded px-1.5 py-0.5 text-[10px] focus:outline-none'
  const totalPages = pagination?.last_page || Math.ceil((pagination?.total || filtered.length) / perPage) || 1

  return (
    <DashboardLayout>
      <div className="flex flex-col gap-3">
        {showFardar && (
          <div className="flex flex-wrap items-center gap-4 px-4 py-2 rounded-xl text-sm" style={{ background: 'rgba(245,158,11,0.10)', border: '1px solid rgba(245,158,11,0.25)' }}>
            <AlertCircle size={15} className="text-amber-400" />
            <span className="font-semibold" style={{ color: '#fbbf24' }}>FARDAR API</span>
            <span style={{ color: '#a0a8d0' }}>NOT-Updated: <strong style={{ color: '#fbbf24' }}>{fardar.not_updated}</strong></span>
            <span style={{ color: '#a0a8d0' }}>Updated 24H: <strong style={{ color: '#34d399' }}>{fardar.updated}</strong></span>
            <span style={{ color: '#a0a8d0' }}>Last Update: <strong style={{ color: '#e8e4ff' }}>{fardar.last_update}</strong></span>
          </div>
        )}

        {(showScanBar || showDispatchedBar) && (
          <div className="flex flex-wrap items-center gap-2">
            <button onClick={exportCSV}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-white text-xs font-bold transition-all hover:scale-105"
              style={{ background: 'linear-gradient(135deg,#4f46e5,#7c3aed)', boxShadow: '0 2px 8px rgba(79,70,229,0.30)' }}>
              <Download size={13} /> {showDispatchedBar ? 'EXPORT DISPATCH NOTE' : 'EXPORT ITEMS'}
            </button>
            {showPrintButtons && (
              <>
                <button onClick={downloadInvoices}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-white text-xs font-bold transition-all hover:scale-105"
                  style={{ background: 'linear-gradient(135deg,#1e1b4b,#312e81)', boxShadow: '0 2px 8px rgba(30,27,75,0.25)' }}>
                  <Printer size={13} /> {selectedIds.size > 0 ? `PRINT INVOICE (${selectedIds.size})` : 'PRINT INVOICE'}
                </button>
                <button onClick={downloadWaybills}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-white text-xs font-bold transition-all hover:scale-105"
                  style={{ background: 'linear-gradient(135deg,#1e1b4b,#312e81)', boxShadow: '0 2px 8px rgba(30,27,75,0.25)' }}>
                  <Printer size={13} /> {selectedIds.size > 0 ? `PRINT WAYBILL (${selectedIds.size})` : 'PRINT WAYBILL'}
                </button>
              </>
            )}
            {showScanBar && (
              <button onClick={dispatchToDeliver} disabled={dispatching}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-white text-xs font-bold disabled:opacity-60 transition-all hover:scale-105"
                style={{ background: 'linear-gradient(135deg,#f59e0b,#d97706)', boxShadow: '0 2px 8px rgba(245,158,11,0.30)' }}>
                <Truck size={13} /> {dispatching ? 'DISPATCHING...' : selectedIds.size > 0 ? `DISPATCH (${selectedIds.size})` : 'DISPATCH TO DELIVER'}
              </button>
            )}
            {showExportTemplate && (
              <button onClick={() => setShowTemplateModal(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-white text-xs font-bold transition-all hover:scale-105"
                style={{ background: 'linear-gradient(135deg,#1b2642,#2d3a6e)', boxShadow: '0 2px 8px rgba(27,38,66,0.30)', border: '1px solid rgba(139,92,246,0.30)' }}>
                <FileDown size={13} /> EXPORT TEMPLATE
              </button>
            )}
            {selectedIds.size > 0 && (
              <button onClick={() => setSelectedIds(new Set())}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all hover:scale-105"
                style={{ background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.12)', color: '#a0a8d0' }}>
                ✕ Clear ({selectedIds.size})
              </button>
            )}
          </div>
        )}

        <div className="rounded-xl overflow-hidden" style={{ border: '1px solid rgba(139,92,246,0.18)', background: 'var(--color-card)' }}>
          <div className="flex items-center justify-between px-4 py-2.5 border-b" style={{ borderColor: 'rgba(139,92,246,0.15)' }}>
            <span className="text-sm font-semibold" style={{ color: '#e8e4ff' }}>{title} ({pagination?.total ?? filtered.length})</span>
            <div className="flex items-center gap-2">
              <button onClick={loadOrders} className="p-1.5 rounded" style={{ color: '#a0a8d0' }}>
                <RefreshCw size={14} />
              </button>
              <span className="text-xs" style={{ color: '#a0a8d0' }}>Per page</span>
              <select value={perPage} onChange={e => { setPerPage(Number(e.target.value)); setPage(1) }}
                className="rounded px-2 py-1 text-xs">
                {[25, 50, 100, 200].map(n => <option key={n} value={n}>{n}</option>)}
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse min-w-[1500px]" style={{ tableLayout: 'fixed' }}>
              <colgroup>
                <col style={colStyle('select')} />
                <col style={colStyle('date')} />
                <col style={colStyle('waybill')} />
                <col style={colStyle('orderNo')} />
                <col style={colStyle('customer')} />
                <col style={colStyle('address')} />
                <col style={colStyle('phone1')} />
                <col style={colStyle('phone2')} />
                <col style={colStyle('description')} />
                <col style={colStyle('cod')} />
                <col style={colStyle('deliveryCharge')} />
                <col style={colStyle('actualDelivery')} />
                <col style={colStyle('items')} />
                <col style={colStyle('deliver')} />
                {showDispatchedBar && <col style={colStyle('dispatchRemarks')} />}
                {showDispatchedBar && <col style={colStyle('dispatchedAt')} />}
                {showPayment && <col style={colStyle('payment')} />}
                <col style={colStyle('status')} />
                <col style={colStyle('actions')} />
              </colgroup>
              <thead>
                <tr style={{ background: 'linear-gradient(135deg, rgba(139,92,246,0.18), rgba(79,70,229,0.12))' }}>
                  <th className={thCls + ' text-center relative'} style={colStyle('select')}>
                    <button onClick={toggleSelectAll} className="flex items-center justify-center w-5 h-5 mx-auto">
                      {allSelected
                        ? <CheckSquare size={14} style={{ color: '#98CC40' }} />
                        : someSelected
                          ? <MinusSquare size={14} style={{ color: '#fbbf24' }} />
                          : <Square size={14} style={{ color: '#6870a0' }} />
                      }
                    </button>
                    <div className="table-col-resizer" onMouseDown={(e) => startColumnResize(e, 'select')} />
                  </th>
                  <th className={thCls + ' relative'} style={colStyle('date')}>
                    <input
                      type="date"
                      value={filters.date}
                      onChange={e => setFilter('date', e.target.value)}
                      onClick={(e) => {
                        if (typeof e.target.showPicker === 'function') {
                          try { e.target.showPicker() } catch (_) {}
                        }
                      }}
                      title="Use calendar or type date manually (YYYY-MM-DD)"
                      className={finp}
                    />
                    <div className="table-col-resizer" onMouseDown={(e) => startColumnResize(e, 'date')} />
                  </th>
                  <th className={thCls + ' relative'} style={colStyle('waybill')}><input placeholder="Waybill ID" value={filters.waybill} onChange={e => setFilter('waybill', e.target.value)} className={finp} /><div className="table-col-resizer" onMouseDown={(e) => startColumnResize(e, 'waybill')} /></th>
                  <th className={thCls + ' relative'} style={colStyle('orderNo')}><input placeholder="Order No." value={filters.order_number} onChange={e => setFilter('order_number', e.target.value)} className={finp} /><div className="table-col-resizer" onMouseDown={(e) => startColumnResize(e, 'orderNo')} /></th>
                  <th className={thCls + ' relative'} style={colStyle('customer')}><input placeholder="Customer" value={filters.customer_name} onChange={e => setFilter('customer_name', e.target.value)} className={finp} /><div className="table-col-resizer" onMouseDown={(e) => startColumnResize(e, 'customer')} /></th>
                  <th className={thCls + ' relative'} style={colStyle('address')}><input placeholder="Address" value={filters.address} onChange={e => setFilter('address', e.target.value)} className={finp} /><div className="table-col-resizer" onMouseDown={(e) => startColumnResize(e, 'address')} /></th>
                  <th className={thCls + ' relative'} style={colStyle('phone1')}><input placeholder="Phone 1" value={filters.phone1} onChange={e => setFilter('phone1', e.target.value)} className={finp} /><div className="table-col-resizer" onMouseDown={(e) => startColumnResize(e, 'phone1')} /></th>
                  <th className={thCls + ' relative'} style={colStyle('phone2')}><input placeholder="Phone 2" value={filters.phone2} onChange={e => setFilter('phone2', e.target.value)} className={finp} /><div className="table-col-resizer" onMouseDown={(e) => startColumnResize(e, 'phone2')} /></th>
                  <th className={thCls + ' relative'} style={colStyle('description')}><input placeholder="Description" value={filters.description} onChange={e => setFilter('description', e.target.value)} className={finp} /><div className="table-col-resizer" onMouseDown={(e) => startColumnResize(e, 'description')} /></th>
                  <th className={thCls + ' relative'} style={colStyle('cod')}><input placeholder="COD" value={filters.cod} onChange={e => setFilter('cod', e.target.value)} className={finp} /><div className="table-col-resizer" onMouseDown={(e) => startColumnResize(e, 'cod')} /></th>
                  <th className={thCls + ' text-[10px] font-bold uppercase relative'} style={{ ...colStyle('deliveryCharge'), color:'#7c3aed' }}>Del. Charge<div className="table-col-resizer" onMouseDown={(e) => startColumnResize(e, 'deliveryCharge')} /></th>
                  <th className={thCls + ' text-[10px] font-bold uppercase relative'} style={{ ...colStyle('actualDelivery'), color:'#7c3aed' }}>Act. Del.<div className="table-col-resizer" onMouseDown={(e) => startColumnResize(e, 'actualDelivery')} /></th>
                  <th className={thCls + ' text-[10px] font-bold uppercase relative'} style={{ ...colStyle('items'), color:'#7c3aed' }}>Items<div className="table-col-resizer" onMouseDown={(e) => startColumnResize(e, 'items')} /></th>
                  <th className={thCls + ' relative'} style={colStyle('deliver')}>
                    <select value={filters.deliver} onChange={(e) => setFilter('deliver', e.target.value)} className={finp}>
                      <option value="">Deliver (Select All)</option>
                      {availableDeliverOptions.map((name) => <option key={name} value={name}>{name}</option>)}
                    </select>
                    <div className="table-col-resizer" onMouseDown={(e) => startColumnResize(e, 'deliver')} />
                  </th>
                  {showDispatchedBar && <th className={thCls + ' text-[10px] font-bold uppercase relative'} style={{ ...colStyle('dispatchRemarks'), color:'#7c3aed' }}>Dispatch Remarks<div className="table-col-resizer" onMouseDown={(e) => startColumnResize(e, 'dispatchRemarks')} /></th>}
                  {showDispatchedBar && <th className={thCls + ' text-[10px] font-bold uppercase relative'} style={{ ...colStyle('dispatchedAt'), color:'#7c3aed' }}>Dispatched To Deliver At<div className="table-col-resizer" onMouseDown={(e) => startColumnResize(e, 'dispatchedAt')} /></th>}
                  {showPayment && <th className={thCls + ' relative'} style={colStyle('payment')}>
                    <select value={filters.payment} onChange={(e) => setFilter('payment', e.target.value)} className={finp}>
                      <option value="">Payment (all)</option>
                      <option value="paid">Paid</option>
                      <option value="not_paid">Not Paid</option>
                      <option value="pending">Pending</option>
                    </select>
                    <div className="table-col-resizer" onMouseDown={(e) => startColumnResize(e, 'payment')} />
                  </th>}
                  <th className={thCls + ' relative'} style={colStyle('status')}>
                    <select value={filters.status} onChange={(e) => setFilter('status', e.target.value)} className={finp}>
                      <option value="">Status (all)</option>
                      {availableStatusOptions.map((status) => (
                        <option key={status} value={status}>{status.replace(/_/g, ' ')}</option>
                      ))}
                    </select>
                    <div className="table-col-resizer" onMouseDown={(e) => startColumnResize(e, 'status')} />
                  </th>
                  <th className={thCls + ' text-[10px] font-bold uppercase relative'} style={{ ...colStyle('actions'), color:'#7c3aed' }}>Actions<div className="table-col-resizer" onMouseDown={(e) => startColumnResize(e, 'actions')} /></th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={20} className="py-8 text-center text-sm" style={{ color: '#a0a8d0' }}>Loading...</td></tr>
                ) : filtered.length === 0 ? (
                  <tr><td colSpan={20} className="py-8 text-center text-sm" style={{ color: '#a0a8d0' }}>No orders found</td></tr>
                ) : (
                  filtered.map((order) => (
                    <tr key={order.id}
                      style={{ borderBottom: '1px solid rgba(139,92,246,0.10)', background: selectedIds.has(order.id) ? 'rgba(152,204,64,0.06)' : undefined }}
                      className="transition-colors duration-200 hover:bg-[var(--table-row-hover)]">
                      <td className={tdCls + ' text-center'} style={colStyle('select')}>
                        <button onClick={() => toggleOne(order.id)} className="flex items-center justify-center w-5 h-5 mx-auto">
                          {selectedIds.has(order.id)
                            ? <CheckSquare size={13} style={{ color: '#98CC40' }} />
                            : <Square size={13} style={{ color: '#6870a0' }} />
                          }
                        </button>
                      </td>
                      <td className={tdCls} style={colStyle('date')}>{formatOrderDisplayDate(order)}</td>
                      <td className={tdCls + ' font-mono font-bold'} style={{ ...colStyle('waybill'), color:'#7c3aed' }}>{resolveWaybill(order) || '—'}</td>
                      <td className={tdCls} style={colStyle('orderNo')}>{order.order_number}</td>
                      <td className={tdCls + ' overflow-hidden text-ellipsis'} style={colStyle('customer')}>{order.customer_name}</td>
                      <td className={tdCls + ' overflow-hidden text-ellipsis'} style={colStyle('address')}>{order.customer_address}</td>
                      <td className={tdCls} style={colStyle('phone1')}>{order.customer_phone}</td>
                      <td className={tdCls} style={colStyle('phone2')}>{order.customer_phone_2 || order.customer_alt_phone || '—'}</td>
                      <td className={tdCls + ' overflow-hidden text-ellipsis'} style={colStyle('description')}>{order.product_description || order.product_name || '—'}</td>
                      <td className={tdCls + ' text-right font-semibold'} style={colStyle('cod')}>{Number(order.cod_amount || 0).toFixed(2)}</td>
                      <td className={tdCls + ' text-right'} style={colStyle('deliveryCharge')}>{Number(order.delivery_charge || 0).toFixed(2)}</td>
                      <td className={tdCls + ' text-right'} style={colStyle('actualDelivery')}>{order.actual_delivery_charge ? Number(order.actual_delivery_charge).toFixed(2) : <span className="text-red-400 italic text-[10px]">not set</span>}</td>
                      <td className={tdCls + ' text-center'} style={colStyle('items')}>
                        <span className="w-5 h-5 rounded-full text-white text-[10px] font-bold inline-flex items-center justify-center" style={{background:'linear-gradient(135deg,#7c3aed,#4f46e5)'}}>
                          {order.items?.length || 0}
                        </span>
                      </td>
                      <td className={tdCls + ' overflow-hidden text-ellipsis'} style={colStyle('deliver')}>{order.deliver_name || order.deliver_id || order.courier_name || '—'}</td>
                      {showDispatchedBar && (
                        <td className={tdCls + ' overflow-hidden text-ellipsis'} style={colStyle('dispatchRemarks')}>{order.dispatch_remarks || '—'}</td>
                      )}
                      {showDispatchedBar && (
                        <td className={tdCls} style={colStyle('dispatchedAt')}>
                          {order.dispatched_at
                            ? new Date(order.dispatched_at).toLocaleString('en-LK', {
                              year: 'numeric',
                              month: '2-digit',
                              day: '2-digit',
                              hour: '2-digit',
                              minute: '2-digit',
                              second: '2-digit',
                              hour12: false,
                            })
                            : '—'}
                        </td>
                      )}
                      {showPayment && (
                        <td className={tdCls} style={colStyle('payment')}>
                          <span className="px-2 py-0.5 rounded text-[10px] font-semibold"
                            style={{ background: order.payment_status === 'paid' ? 'rgba(16,185,129,0.15)' : 'rgba(244,63,94,0.12)', color: order.payment_status === 'paid' ? '#34d399' : '#fb7185' }}>
                            {order.payment_status || 'not_paid'}
                          </span>
                        </td>
                      )}
                      <td className={tdCls} style={colStyle('status')}>
                        <div className="flex flex-col gap-0.5 items-start">
                          <StatusBadge status={order.status} />
                          {order.order_status_extended && (
                            <StatusBadge status={order.order_status_extended} />
                          )}
                        </div>
                      </td>
                      <td className={tdCls} style={colStyle('actions')}>
                        <div className="flex items-center gap-1">
                          <button onClick={() => navigate(`/seller/orders/${order.id}/view`)}
                            title="View" className="p-1 rounded" style={{ color: '#a0a8d0' }}>
                            <Eye size={13} />
                          </button>
                          {showEditDelete && (
                            <button onClick={() => navigate(`/seller/orders/${order.id}/edit`)}
                              title="Edit" className="p-1 rounded" style={{ color: '#60a5fa' }}>
                              <Pencil size={13} />
                            </button>
                          )}
                          {showEditDelete && (
                            <button onClick={() => deleteOrder(order.id)}
                              title="Delete" className="p-1 rounded" style={{ color: '#fb7185' }}>
                              <Trash2 size={13} />
                            </button>
                          )}
                          {showStatusAction && (
                            <button onClick={() => setStatusModal(order)}
                              title="Change Status" className="p-1 rounded" style={{ color: '#818cf8' }}>
                              <RefreshCw size={13} />
                            </button>
                          )}
                          {showReturnBtn && (
                            <button
                              onClick={async () => {
                                try {
                                  await api.patch(`/seller/orders/${order.id}/status`, {
                                    status: 'returned',
                                    order_status_extended: 'return_received',
                                    note: 'Return received by seller'
                                  })
                                  toast.success('Marked as Return Received')
                                  loadOrders()
                                } catch { toast.error('Failed') }
                              }}
                              className="px-2 py-0.5 rounded text-[10px] font-bold text-white"
                              style={{ background: 'linear-gradient(135deg,#dc2626,#ef4444)' }}
                            >
                              RETURN RECEIVED
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between px-4 py-3 border-t" style={{ borderColor: 'rgba(139,92,246,0.15)' }}>
              <span className="text-xs" style={{ color: '#a0a8d0' }}>
                Page {page} of {totalPages} ({pagination?.total || filtered.length} total)
              </span>
              <div className="flex items-center gap-1">
                <button onClick={() => setPage(p => p - 1)} disabled={page === 1}
                  className="p-1.5 rounded disabled:opacity-40" style={{ color: '#a0a8d0' }}>
                  <ChevronLeft size={14} />
                </button>
                {[...Array(Math.min(5, totalPages))].map((_, i) => {
                  const pageNum = page <= 3 ? i + 1 : page - 2 + i
                  if (pageNum < 1 || pageNum > totalPages) return null
                  return (
                    <button key={pageNum} onClick={() => setPage(pageNum)}
                      className="w-7 h-7 rounded text-xs font-semibold"
                      style={{ background: page === pageNum ? 'var(--gradient-primary)' : 'rgba(139,92,246,0.08)', color: page === pageNum ? '#fff' : '#a0a8d0' }}>
                      {pageNum}
                    </button>
                  )
                })}
                <button onClick={() => setPage(p => p + 1)} disabled={page === totalPages}
                  className="p-1.5 rounded disabled:opacity-40" style={{ color: '#a0a8d0' }}>
                  <ChevronRight size={14} />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {statusModal && (
        <ChangeStatusModal
          order={statusModal}
          onClose={() => setStatusModal(null)}
          onDone={() => { setStatusModal(null); loadOrders() }}
        />
      )}
      {showTemplateModal && (
        <ExportTemplateModal
          orders={filtered}
          onClose={() => setShowTemplateModal(false)}
        />
      )}
    </DashboardLayout>
  )
}