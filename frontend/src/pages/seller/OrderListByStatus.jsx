import { useState, useEffect, useCallback } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { useNavigate } from 'react-router-dom'
import { fetchOrders } from '@/store/slices/orderSlice'
import api from '@/utils/api'
import toast from 'react-hot-toast'
import DashboardLayout from '@/components/layout/DashboardLayout'
import {
  Eye, Download, Printer, Truck, RotateCcw,
  AlertCircle, ChevronLeft, ChevronRight, RefreshCw,
  CheckSquare, Square, MinusSquare,
} from 'lucide-react'

const STATUS_COLORS = {
  pending:          { bg: 'rgba(245,158,11,0.15)',  color: '#fbbf24' },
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
}

const CHANGE_STATUSES = [
  'Dispatch to Deliver','Collected by Deliver','Dispatch to Destination',
  'Received to Destination','Out of Delivery','Delivered',
  'Failed to Deliver','Reschedule','Different Destination','Return',
]

function StatusBadge({ status }) {
  const cfg = STATUS_COLORS[status] || { bg: '#f1f5f9', color: '#475569' }
  return (
    <span className="inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase whitespace-nowrap"
      style={{ background: cfg.bg, color: cfg.color }}>
      {status?.replace(/_/g, ' ')}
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

export default function OrderListByStatus({
  statusFilter, title = '',
  showScanBar = false, showDispatchedBar = false,
  showReturnBtn = false, showReturnReceived = false,
  showPayment = false, showFardar = false,
}) {
  const dispatch   = useDispatch()
  const navigate   = useNavigate()
  const { list: ordersRaw, loading, pagination } = useSelector(s => s.orders)
  const orders = Array.isArray(ordersRaw) ? ordersRaw : [];

  // Debug: log orders after fetch
  useEffect(() => {
    console.log('Fetched orders:', orders)
  }, [orders])

  const [page, setPage]     = useState(1)
  const [perPage, setPerPage] = useState(10)
  const [filters, setFilters] = useState({
    date: '', waybill: '', order_number: '', customer_name: '',
    address: '', phone1: '', phone2: '', description: '',
    cod: '', deliver: '', status: '',
  })
  const [statusModal, setStatusModal] = useState(null)
  const [fardar, setFardar] = useState({ not_updated: 0, updated: 0, last_update: '-' })
  const [dispatching, setDispatching] = useState(false)
  const [selectedIds, setSelectedIds] = useState(new Set())

  const loadOrders = useCallback(() => {
    // Pass status as array if statusFilter is array, else as string
    const status = Array.isArray(statusFilter) ? statusFilter : statusFilter ? [statusFilter] : undefined;
    dispatch(fetchOrders({ status, page, per_page: perPage }))
  }, [dispatch, statusFilter, page, perPage])

  useEffect(() => { loadOrders() }, [loadOrders])

  useEffect(() => {
    if (showFardar) {
      api.get('/seller/orders/fardar-stats').then(r => setFardar(r.data)).catch(() => {})
    }
  }, [showFardar])

  const exportCSV = () => {
    if (!orders.length) return
    const headers = ['Date','Waybill ID','Order Number','Customer Name','Address','Phone 1','Phone 2','Description','COD Amount','Delivery Charge','Actual Delivery','Items','Status']
    const rows = orders.map(o => [
      o.created_at?.slice(0,10), o.waybill_number, o.order_number, o.customer_name,
      o.customer_address, o.customer_phone, o.customer_alt_phone, o.product_description,
      o.cod_amount, o.delivery_charge, o.actual_delivery_charge,
      o.items?.length || 0, o.status,
    ])
    const csv = [headers, ...rows].map(r => r.map(c => `"${c ?? ''}"`).join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv' })
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `orders_${Date.now()}.csv`; a.click()
  }

  const filtered = orders.filter(o => {
    if (filters.waybill && !String(o.waybill_number || '').toLowerCase().includes(filters.waybill.toLowerCase())) return false
    if (filters.order_number && !String(o.order_number || '').toLowerCase().includes(filters.order_number.toLowerCase())) return false
    if (filters.customer_name && !String(o.customer_name || '').toLowerCase().includes(filters.customer_name.toLowerCase())) return false
    if (filters.address && !String(o.customer_address || '').toLowerCase().includes(filters.address.toLowerCase())) return false
    if (filters.phone1 && !String(o.customer_phone || '').includes(filters.phone1)) return false
    if (filters.phone2 && !String(o.customer_alt_phone || '').includes(filters.phone2)) return false
    if (filters.description && !String(o.product_description || '').toLowerCase().includes(filters.description.toLowerCase())) return false
    if (filters.cod && !String(o.cod_amount || '').includes(filters.cod)) return false
    if (filters.status && !(o.status || '').includes(filters.status)) return false
    return true
  })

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
    for (const order of targets) {
      try {
        await api.patch(`/seller/orders/${order.id}/status`, { status: 'dispatched', note: 'Dispatch to Deliver' })
        success++
      } catch { failed++ }
    }
    setDispatching(false)
    toast.success(`Dispatched ${success} order(s)${failed ? `, ${failed} failed` : ''}`)
    setSelectedIds(new Set())
    loadOrders()
  }

  const downloadInvoices = async () => {
    const targets = selectedIds.size > 0
      ? filtered.filter(o => selectedIds.has(o.id))
      : filtered.slice(0, 5)
    if (!targets.length) return toast.error('No orders')
    let opened = 0
    for (const order of targets) {
      try {
        const res = await api.get(`/seller/orders/${order.id}/invoice`, { responseType: 'blob' })
        const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }))
        window.open(url, '_blank')
        opened++
      } catch { /* skip */ }
    }
    if (opened === 0) toast.error('No invoices generated')
    else toast.success(`Opened ${opened} invoice(s) for printing`)
  }

  const downloadWaybills = async () => {
    const targets = selectedIds.size > 0
      ? filtered.filter(o => selectedIds.has(o.id))
      : filtered.slice(0, 5)
    if (!targets.length) return toast.error('No orders to print waybills')
    let opened = 0
    for (const order of targets) {
      try {
        const res = await api.get(`/seller/orders/${order.id}/waybill`, { responseType: 'blob' })
        const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }))
        window.open(url, '_blank')
        opened++
      } catch (e) {
        toast.error(`Waybill failed: ${order.order_number}`)
      }
    }
    if (opened > 0) toast.success(`Opened ${opened} waybill(s)`)
    loadOrders()
  }

  const thCls = 'px-2 py-1.5 text-left whitespace-nowrap border-b'
  const tdCls = 'px-2 py-2 text-xs whitespace-nowrap'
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
              <Download size={13} /> EXPORT
            </button>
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
            {showScanBar && (
              <button onClick={dispatchToDeliver} disabled={dispatching}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-white text-xs font-bold disabled:opacity-60 transition-all hover:scale-105"
                style={{ background: 'linear-gradient(135deg,#f59e0b,#d97706)', boxShadow: '0 2px 8px rgba(245,158,11,0.30)' }}>
                <Truck size={13} /> {dispatching ? 'DISPATCHING...' : selectedIds.size > 0 ? `DISPATCH (${selectedIds.size})` : 'DISPATCH TO DELIVER'}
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
            <span className="text-sm font-semibold" style={{ color: '#e8e4ff' }}>{title} ({filtered.length})</span>
            <div className="flex items-center gap-2">
              <button onClick={loadOrders} className="p-1.5 rounded" style={{ color: '#a0a8d0' }}>
                <RefreshCw size={14} />
              </button>
              <span className="text-xs" style={{ color: '#a0a8d0' }}>Per page</span>
              <select value={perPage} onChange={e => { setPerPage(Number(e.target.value)); setPage(1) }}
                className="rounded px-2 py-1 text-xs">
                {[10, 25, 50, 100].map(n => <option key={n} value={n}>{n}</option>)}
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse min-w-[1400px]">
              <thead>
                <tr style={{ background: 'linear-gradient(135deg, rgba(139,92,246,0.18), rgba(79,70,229,0.12))' }}>
                  <th className={thCls + ' w-8 text-center'}>
                    <button onClick={toggleSelectAll} className="flex items-center justify-center w-5 h-5 mx-auto">
                      {allSelected
                        ? <CheckSquare size={14} style={{ color: '#98CC40' }} />
                        : someSelected
                          ? <MinusSquare size={14} style={{ color: '#fbbf24' }} />
                          : <Square size={14} style={{ color: '#6870a0' }} />
                      }
                    </button>
                  </th>
                  <th className={thCls}><input placeholder="Date" value={filters.date} onChange={e => setFilter('date', e.target.value)} className={finp} /></th>
                  <th className={thCls}><input placeholder="Waybill ID" value={filters.waybill} onChange={e => setFilter('waybill', e.target.value)} className={finp} /></th>
                  <th className={thCls}><input placeholder="Order No." value={filters.order_number} onChange={e => setFilter('order_number', e.target.value)} className={finp} /></th>
                  <th className={thCls}><input placeholder="Customer" value={filters.customer_name} onChange={e => setFilter('customer_name', e.target.value)} className={finp} /></th>
                  <th className={thCls}><input placeholder="Address" value={filters.address} onChange={e => setFilter('address', e.target.value)} className={finp} /></th>
                  <th className={thCls}><input placeholder="Phone 1" value={filters.phone1} onChange={e => setFilter('phone1', e.target.value)} className={finp} /></th>
                  <th className={thCls}><input placeholder="Phone 2" value={filters.phone2} onChange={e => setFilter('phone2', e.target.value)} className={finp} /></th>
                  <th className={thCls}><input placeholder="Description" value={filters.description} onChange={e => setFilter('description', e.target.value)} className={finp} /></th>
                  <th className={thCls}><input placeholder="COD" value={filters.cod} onChange={e => setFilter('cod', e.target.value)} className={finp} /></th>
                  <th className={thCls + ' text-[10px] font-bold uppercase'} style={{color:'#7c3aed'}}>Del. Charge</th>
                  <th className={thCls + ' text-[10px] font-bold uppercase'} style={{color:'#7c3aed'}}>Act. Del.</th>
                  <th className={thCls + ' text-[10px] font-bold uppercase'} style={{color:'#7c3aed'}}>Items</th>
                  <th className={thCls}><input placeholder="Deliver" value={filters.deliver} onChange={e => setFilter('deliver', e.target.value)} className={finp} /></th>
                  {showPayment && <th className={thCls + ' text-[10px] font-bold uppercase'} style={{color:'#7c3aed'}}>Payment</th>}
                  <th className={thCls}><input placeholder="Status" value={filters.status} onChange={e => setFilter('status', e.target.value)} className={finp} /></th>
                  <th className={thCls + ' text-[10px] font-bold uppercase'} style={{color:'#7c3aed'}}>Actions</th>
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
                      className="transition-colors hover:bg-[#1f2460]">
                      <td className={tdCls + ' text-center w-8'}>
                        <button onClick={() => toggleOne(order.id)} className="flex items-center justify-center w-5 h-5 mx-auto">
                          {selectedIds.has(order.id)
                            ? <CheckSquare size={13} style={{ color: '#98CC40' }} />
                            : <Square size={13} style={{ color: '#6870a0' }} />
                          }
                        </button>
                      </td>
                      <td className={tdCls}>{order.created_at?.slice(0,10)}</td>
                      <td className={tdCls + ' font-mono font-bold'} style={{color:'#7c3aed'}}>{order.waybill_number || '—'}</td>
                      <td className={tdCls}>{order.order_number}</td>
                      <td className={tdCls + ' max-w-[100px] truncate'}>{order.customer_name}</td>
                      <td className={tdCls + ' max-w-[120px] truncate'}>{order.customer_address}</td>
                      <td className={tdCls}>{order.customer_phone}</td>
                      <td className={tdCls}>{order.customer_alt_phone || '—'}</td>
                      <td className={tdCls + ' max-w-[100px] truncate'}>{order.product_description || order.product_name || '—'}</td>
                      <td className={tdCls + ' text-right font-semibold'}>{Number(order.cod_amount || 0).toFixed(2)}</td>
                      <td className={tdCls + ' text-right'}>{Number(order.delivery_charge || 0).toFixed(2)}</td>
                      <td className={tdCls + ' text-right'}>{order.actual_delivery_charge ? Number(order.actual_delivery_charge).toFixed(2) : <span className="text-red-400 italic text-[10px]">not set</span>}</td>
                      <td className={tdCls + ' text-center'}>
                        <span className="w-5 h-5 rounded-full text-white text-[10px] font-bold inline-flex items-center justify-center" style={{background:'linear-gradient(135deg,#7c3aed,#4f46e5)'}}>
                          {order.items?.length || 0}
                        </span>
                      </td>
                      <td className={tdCls}>{order.deliver_name || order.courier_name || '—'}</td>
                      {showPayment && (
                        <td className={tdCls}>
                          <span className="px-2 py-0.5 rounded text-[10px] font-semibold"
                            style={{ background: order.payment_status === 'paid' ? 'rgba(16,185,129,0.15)' : 'rgba(244,63,94,0.12)', color: order.payment_status === 'paid' ? '#34d399' : '#fb7185' }}>
                            {order.payment_status || 'not_paid'}
                          </span>
                        </td>
                      )}
                      <td className={tdCls}><StatusBadge status={order.status} /></td>
                      <td className={tdCls}>
                        <div className="flex items-center gap-1">
                          <button onClick={() => navigate(`/seller/orders/${order.id}/view`)}
                            title="View" className="p-1 rounded" style={{ color: '#a0a8d0' }}>
                            <Eye size={13} />
                          </button>
                          <button onClick={() => setStatusModal(order)}
                            title="Change Status" className="p-1 rounded" style={{ color: '#818cf8' }}>
                            <RefreshCw size={13} />
                          </button>
                          {showReturnBtn && (
                            <button onClick={async () => { try { await api.patch(`/seller/orders/${order.id}/status`, { status: 'returned' }); toast.success('Returned'); loadOrders() } catch { toast.error('Failed') } }}
                              title="Return" className="p-1 rounded" style={{ color: '#fb7185' }}>
                              <RotateCcw size={13} />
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
    </DashboardLayout>
  )
}