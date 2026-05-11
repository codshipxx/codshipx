import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { Printer, ArrowLeft, RefreshCw, Plus } from 'lucide-react'
import DashboardLayout from '@/components/layout/DashboardLayout'
import api from '@/utils/api'
import toast from 'react-hot-toast'

const STATUS_COLORS = {
  new:             { bg: 'rgba(245,158,11,0.15)',  color: '#fbbf24' },
  pending:         { bg: 'rgba(245,158,11,0.15)',  color: '#fbbf24' },
  dispatched:      { bg: 'rgba(79,70,229,0.15)',   color: '#a5b4fc' },
  dispatch_to_deliver: { bg: 'rgba(249,115,22,0.15)', color: '#fdba74' },
  in_transit:      { bg: 'rgba(139,92,246,0.15)',  color: '#c4b5fd' },
  out_for_delivery:{ bg: 'rgba(249,115,22,0.15)',  color: '#fdba74' },
  delivered:       { bg: 'rgba(16,185,129,0.12)',  color: '#34d399' },
  returned:        { bg: 'rgba(244,63,94,0.12)',   color: '#fb7185' },
  return_received: { bg: 'rgba(244,63,94,0.10)',   color: '#fda4af' },
  exchange:        { bg: 'rgba(139,92,246,0.15)',  color: '#c4b5fd' },
  cancelled:       { bg: 'rgba(107,114,128,0.15)', color: '#9ca3af' },
  draft:           { bg: 'rgba(107,114,128,0.10)', color: '#6b7280' },
  rescheduled:     { bg: 'rgba(6,182,212,0.13)',   color: '#22d3ee' },
  rearranged:      { bg: 'rgba(6,182,212,0.13)',   color: '#22d3ee' },
  date_changed:    { bg: 'rgba(6,182,212,0.13)',   color: '#22d3ee' },
  damaged:         { bg: 'rgba(239,68,68,0.12)',   color: '#f87171' },
  hold:            { bg: 'rgba(245,158,11,0.13)',  color: '#f59e0b' },
  label_print:     { bg: 'rgba(59,130,246,0.13)',  color: '#60a5fa' },
}

const CHANGE_STATUSES = [
  'Dispatch to Deliver',
  'Collected by Deliver',
  'Dispatch to Destination',
  'Received to Destination',
  'Out of Delivery',
  'Delivered',
  'Failed to Deliver',
  'Reschedule',
  'Different Destination',
  'Return',
]

const inpSt = { background: 'rgba(139,92,246,0.10)', border: '1px solid rgba(139,92,246,0.25)', color: '#e8e4ff' }

function ChangeStatusModal({ order, onClose, onDone }) {
  const [status, setStatus] = useState('')
  const [loading, setLoading] = useState(false)

  const submit = async () => {
    if (!status) return toast.error('Select a status')
    setLoading(true)
    try {
      const statusMap = {
        'Dispatch to Deliver': 'dispatched',
        'Collected by Deliver': 'in_transit',
        'Dispatch to Destination': 'in_transit',
        'Received to Destination': 'in_transit',
        'Out of Delivery': 'out_for_delivery',
        'Delivered': 'delivered',
        'Failed to Deliver': 'returned',
        'Reschedule': 'in_transit',
        'Different Destination': 'in_transit',
        'Return': 'returned',
      }
      await api.patch(`/seller/orders/${order.id}/status`, {
        status: statusMap[status] || status.toLowerCase().replace(/ /g, '_'),
        note: status,
      })
      toast.success('Status updated')
      onDone()
    } catch (e) {
      toast.error(e?.response?.data?.message || 'Failed')
    } finally { setLoading(false) }
  }

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
      <div className="rounded-xl shadow-2xl w-full max-w-sm" style={{ background: '#141840', border: '1px solid rgba(139,92,246,0.25)' }}>
        <div className="p-4 border-b" style={{ borderColor: 'rgba(139,92,246,0.15)' }}>
          <h3 className="font-bold" style={{ color: '#e8e4ff' }}>Change Status</h3>
          <p className="text-xs mt-0.5" style={{ color: '#a0a8d0' }}>
            Current: <span style={{ color: '#c4b5fd' }}>{order.status?.replace(/_/g, ' ')}</span>
          </p>
        </div>
        <div className="p-4">
          <label className="block text-xs font-medium mb-1" style={{ color: '#a0a8d0' }}>Select New Status</label>
          <select
            value={status}
            onChange={e => setStatus(e.target.value)}
            className="w-full rounded px-3 py-2 text-sm mb-4 focus:outline-none"
            style={inpSt}
          >
            <option value="">— Select Status —</option>
            {CHANGE_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
          </select>
          <div className="flex gap-2 justify-end">
            <button onClick={onClose}
              className="px-4 py-2 rounded text-sm font-semibold"
              style={{ background: 'rgba(30,40,100,0.8)', border: '1px solid rgba(139,92,246,0.2)', color: '#a0a8d0' }}>
              Cancel
            </button>
            <button onClick={submit} disabled={loading}
              className="px-4 py-2 rounded text-sm font-bold text-white disabled:opacity-50"
              style={{ background: 'linear-gradient(135deg,#7c3aed,#4f46e5)' }}>
              {loading ? 'Saving...' : 'Save'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

function AddNoteModal({ orderId, onClose, onDone }) {
  const [note, setNote] = useState('')
  const [reminderDate, setReminderDate] = useState('')
  const [loading, setLoading] = useState(false)

  const submit = async () => {
    if (!note.trim()) return toast.error('Enter a note')
    setLoading(true)
    try {
      await api.post(`/seller/orders/${orderId}/notes`, { note, reminder_date: reminderDate })
      toast.success('Note added')
      onDone()
    } catch {
      toast.error('Failed to add note')
    } finally { setLoading(false) }
  }

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
      <div className="rounded-xl shadow-2xl w-full max-w-sm" style={{ background: '#141840', border: '1px solid rgba(139,92,246,0.25)' }}>
        <div className="p-4 border-b" style={{ borderColor: 'rgba(139,92,246,0.15)' }}><h3 className="font-bold" style={{ color: '#e8e4ff' }}>Add Note</h3></div>
        <div className="p-4 space-y-3">
          <div>
            <label className="text-xs mb-1 block" style={{ color: '#a0a8d0' }}>Note *</label>
            <textarea value={note} onChange={e => setNote(e.target.value)} rows={3}
              className="w-full rounded px-3 py-2 text-sm resize-none focus:outline-none" style={inpSt} />
          </div>
          <div>
            <label className="text-xs mb-1 block" style={{ color: '#a0a8d0' }}>Reminder Date</label>
            <input type="date" value={reminderDate} onChange={e => setReminderDate(e.target.value)}
              className="w-full rounded px-3 py-2 text-sm focus:outline-none" style={inpSt} />
          </div>
          <div className="flex gap-2 pt-1">
            <button onClick={onClose}
              className="flex-1 py-2 rounded text-sm font-semibold"
              style={{ background: 'rgba(30,40,100,0.8)', border: '1px solid rgba(139,92,246,0.2)', color: '#a0a8d0' }}>
              Cancel
            </button>
            <button onClick={submit} disabled={loading}
              className="flex-1 py-2 rounded text-sm font-bold text-white disabled:opacity-50"
              style={{ background: 'linear-gradient(135deg,#10b981,#059669)' }}>
              {loading ? 'Saving...' : 'Save Note'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

export default function ViewOrder() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [order, setOrder] = useState(null)
  const [notes, setNotes] = useState([])
  const [webhookEvents, setWebhookEvents] = useState([])
  const [loading, setLoading] = useState(true)
  const [showStatusModal, setShowStatusModal] = useState(false)
  const [showNoteModal, setShowNoteModal] = useState(false)

  const loadOrder = async () => {
    try {
      const [orderRes, notesRes, webhookRes] = await Promise.all([
        api.get(`/seller/orders/${id}`),
        api.get(`/seller/orders/${id}/notes`).catch(() => ({ data: [] })),
        api.get(`/seller/orders/${id}/webhook-events`).catch(() => ({ data: [] }))
      ])
      setOrder(orderRes.data)
      setNotes(notesRes.data || [])
      setWebhookEvents(webhookRes.data || [])
    } catch { toast.error('Failed to load order') }
    finally { setLoading(false) }
  }

  useEffect(() => { loadOrder() }, [id])

  const handlePrintInvoice = async () => {
    try {
      const res = await api.get(`/seller/orders/${id}/invoice`, { responseType: 'blob' })
      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }))
      const iframe = document.createElement('iframe')
      iframe.style.cssText = 'position:fixed;top:-9999px;left:-9999px;width:1px;height:1px;'
      iframe.src = url
      document.body.appendChild(iframe)
      iframe.onload = () => {
        try { iframe.contentWindow.focus(); iframe.contentWindow.print() } catch {
          // Fallback: open in new tab
          window.open(url, '_blank')
        }
        setTimeout(() => { document.body.removeChild(iframe); window.URL.revokeObjectURL(url) }, 60000)
      }
    } catch { toast.error('Failed to generate invoice') }
  }

  const handlePrintWaybill = async () => {
    try {
      const res = await api.get(`/seller/orders/${id}/waybill`, { responseType: 'blob' })
      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }))
      const iframe = document.createElement('iframe')
      iframe.style.cssText = 'position:fixed;top:-9999px;left:-9999px;width:1px;height:1px;'
      iframe.src = url
      document.body.appendChild(iframe)
      iframe.onload = () => {
        try { iframe.contentWindow.focus(); iframe.contentWindow.print() } catch {
          window.open(url, '_blank')
        }
        setTimeout(() => { document.body.removeChild(iframe); window.URL.revokeObjectURL(url) }, 60000)
      }
      // Also reload order to get the generated waybill number
      loadOrder()
    } catch { toast.error('Failed to generate waybill') }
  }

  if (loading) return (
    <DashboardLayout>
      <div className="flex items-center justify-center h-64">
        <div className="spinner" />
      </div>
    </DashboardLayout>
  )

  if (!order) return (
    <DashboardLayout>
      <div className="text-center text-gray-500 py-16">Order not found</div>
    </DashboardLayout>
  )

  const effectiveStatus = order.order_status_extended || order.status
  const statusCfg = STATUS_COLORS[effectiveStatus] || { bg: '#f1f5f9', color: '#475569' }
  const latestWebhookEvent = webhookEvents[0] || null
  const statusUpdatedAt = order.courier_raw_status_at
    || order.delivered_at
    || order.returned_at
    || order.dispatched_at
    || order.updated_at
    || null
  const lastCallbackAt = latestWebhookEvent?.created_at || latestWebhookEvent?.received_at || null
  const webhookBadge = latestWebhookEvent
    ? {
        label: `Webhook active${lastCallbackAt ? ` · Last callback ${new Date(lastCallbackAt).toLocaleString()}` : ''}${order.courier_raw_status_at ? ` · Courier status at ${new Date(order.courier_raw_status_at).toLocaleString()}` : ''}`,
        bg: 'rgba(16,185,129,0.12)',
        border: 'rgba(16,185,129,0.25)',
        color: '#059669',
      }
    : {
        label: 'No callback received yet',
        bg: 'rgba(245,158,11,0.12)',
        border: 'rgba(245,158,11,0.25)',
        color: '#b45309',
      }
  const decisionTone = (decision) => {
    switch (decision) {
      case 'updated': return { bg: 'rgba(16,185,129,0.12)', border: 'rgba(16,185,129,0.25)', color: '#059669' }
      case 'duplicate_unchanged':
      case 'unchanged_timestamps_synced': return { bg: 'rgba(59,130,246,0.10)', border: 'rgba(59,130,246,0.22)', color: '#2563eb' }
      case 'backward_blocked':
      case 'unknown_status':
      case 'invalid_payload':
      case 'order_not_found': return { bg: 'rgba(239,68,68,0.10)', border: 'rgba(239,68,68,0.22)', color: '#dc2626' }
      default: return { bg: 'rgba(124,58,237,0.08)', border: 'rgba(124,58,237,0.16)', color: '#7c3aed' }
    }
  }

  return (
    <DashboardLayout>
      <div className="flex items-center gap-2 mb-4">
        <button onClick={() => navigate(-1)} className="p-1.5 rounded text-gray-500 hover:bg-gray-100">
          <ArrowLeft size={18} />
        </button>
        <h1 className="text-lg font-bold text-gray-800">Order Details</h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Left: Order Details */}
        <div className="lg:col-span-2 space-y-4">
          {/* Actions + Status */}
          <div className="bg-white rounded-lg border border-gray-200 p-4">
            <div className="flex flex-wrap gap-2 mb-4">
              <button onClick={handlePrintInvoice}
                className="btn btn-dark flex items-center gap-1.5 text-xs">
                <Printer size={13} /> PRINT INVOICE
              </button>
              <button onClick={handlePrintWaybill}
                className="btn btn-dark flex items-center gap-1.5 text-xs">
                <Printer size={13} /> PRINT WAYBILL
              </button>
              <button onClick={() => setShowStatusModal(true)}
                className="btn btn-primary flex items-center gap-1.5 text-xs">
                <RefreshCw size={13} /> CHANGE STATUS
              </button>
            </div>

            {/* Order fields */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3">
              {[
                ['Current Status',
                  <span className="inline-block px-3 py-1 rounded-full text-xs font-bold uppercase"
                  style={{ background: statusCfg.bg, color: statusCfg.color }}>
                  {String(effectiveStatus || '').replace(/_/g, ' ')}
                </span>],
                ['Status Updated Date', statusUpdatedAt ? new Date(statusUpdatedAt).toLocaleString() : '—'],
                ['Waybill ID', order.waybill_number || order.courier_waybill_id || '—'],
                ['Order Number', order.order_number],
                ['Weight (Kg)', order.weight || '—'],
                ['Payment Type', order.payment_type?.toUpperCase() || '—'],
                ['COD Amount', Number(order.cod_amount || 0).toFixed(2)],
                ['Delivery Charge', Number(order.delivery_charge || 0).toFixed(2)],
                ['Actual Delivery Charge', order.actual_delivery_charge
                  ? Number(order.actual_delivery_charge).toFixed(2)
                  : <span className="text-red-400 italic">not set</span>],
                ['Description', order.product_description || order.product_name || '—'],
                ['Remarks', order.remarks || '—'],
                ['Lead Source', order.lead_source || '—'],
                ['Deliver', order.deliver_name || order.deliver_id || order.courier_name || '—'],
              ].map(([label, value]) => (
                <div key={label} className="flex flex-col">
                  <span className="text-xs text-gray-400 font-medium">{label}</span>
                  <span className="text-sm text-gray-800 mt-0.5">{value}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Customer Details */}
          <div className="bg-white rounded-lg border border-gray-200 p-4">
            <h3 className="font-semibold text-gray-800 mb-3 text-sm">Customer Details</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3">
              {[
                ['Customer Name', order.customer_name],
                ['District', order.customer_district || '—'],
                ['Phone 1', order.customer_phone],
                ['Phone 2', order.customer_phone_2 || order.customer_alt_phone || <span className="text-red-400 italic">not set</span>],
                ['Order Address', order.customer_address],
                ['City', order.customer_city || '—'],
              ].map(([label, value]) => (
                <div key={label} className="flex flex-col">
                  <span className="text-xs text-gray-400 font-medium">{label}</span>
                  <span className="text-sm text-gray-800 mt-0.5">{value}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Order Items */}
          {order.items && order.items.length > 0 && (
            <div className="bg-white rounded-lg border border-gray-200 p-4">
              <h3 className="font-semibold text-gray-800 mb-3 text-sm">Order Items</h3>
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-gray-50">
                    <th className="px-3 py-2 text-left text-gray-500 font-semibold">Item</th>
                    <th className="px-3 py-2 text-left text-gray-500 font-semibold">Description</th>
                    <th className="px-3 py-2 text-right text-gray-500 font-semibold">Qty</th>
                    <th className="px-3 py-2 text-right text-gray-500 font-semibold">Unit Price</th>
                    <th className="px-3 py-2 text-right text-gray-500 font-semibold">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {order.items.map((item, i) => (
                    <tr key={i} className="border-t border-gray-100">
                      <td className="px-3 py-2 text-gray-800">{item.item_code || item.product?.name || `Item ${i + 1}`}</td>
                      <td className="px-3 py-2 text-gray-600">{item.description}</td>
                      <td className="px-3 py-2 text-right text-gray-800">{item.quantity}</td>
                      <td className="px-3 py-2 text-right text-gray-800">{Number(item.selling_price).toFixed(2)}</td>
                      <td className="px-3 py-2 text-right font-semibold text-gray-800">{Number(item.total).toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t border-gray-200">
                    <td colSpan={4} className="px-3 py-2 text-right text-gray-600 font-medium">Subtotal</td>
                    <td className="px-3 py-2 text-right font-semibold text-gray-800">
                      {order.items.reduce((s, i) => s + Number(i.total || 0), 0).toFixed(2)}
                    </td>
                  </tr>
                  <tr>
                    <td colSpan={4} className="px-3 py-2 text-right text-gray-600 font-medium">Delivery Charge</td>
                    <td className="px-3 py-2 text-right font-semibold text-gray-800">{Number(order.delivery_charge || 0).toFixed(2)}</td>
                  </tr>
                  <tr style={{ background: 'linear-gradient(135deg, #6d28d9, #4f46e5)' }}>
                    <td colSpan={4} className="px-3 py-2 text-right text-white font-bold">Grand Total</td>
                    <td className="px-3 py-2 text-right font-bold text-white">
                      {(order.items.reduce((s, i) => s + Number(i.total || 0), 0) + Number(order.delivery_charge || 0)).toFixed(2)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </div>

        {/* Right: Status Workflow + Notes */}
        <div className="space-y-4">
          {/* Status Workflow */}
          <div className="bg-white rounded-lg border border-gray-200 p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-semibold text-gray-800 text-sm">Status Workflow</h3>
              <span className="px-3 py-1 rounded-full text-white text-xs font-bold"
                style={{ background: 'linear-gradient(135deg,#dc2626,#b91c1c)' }}>
                {order.waybill_number || order.order_number}
              </span>
            </div>
            <div className="mb-3 rounded-lg border px-3 py-2" style={{ background: webhookBadge.bg, borderColor: webhookBadge.border }}>
              <p className="text-xs font-semibold" style={{ color: webhookBadge.color }}>{webhookBadge.label}</p>
            </div>
            <div className="relative pl-4">
              {(order.statusLogs || []).map((log, i) => (
                <div key={i} className="relative mb-4">
                  <div className="absolute -left-4 w-3 h-3 rounded-full border-2"
                    style={{ background: i === 0 ? '#f59e0b' : '#4f46e5', borderColor: i === 0 ? '#fbbf24' : '#818cf8', top: '4px' }} />
                  {i < (order.statusLogs.length - 1) && (
                    <div className="absolute -left-3 top-3 w-0.5 h-full" style={{ background: 'rgba(139,92,246,0.20)' }} />
                  )}
                  <div className="ml-2 p-3 rounded-lg" style={{ background: i === 0 ? 'rgba(245,158,11,0.12)' : 'rgba(255,255,255,0.04)', border: '1px solid ' + (i === 0 ? 'rgba(245,158,11,0.25)' : 'rgba(139,92,246,0.12)') }}>
                    <p className="text-xs" style={{ color: '#6870a0' }}>{new Date(log.created_at).toLocaleString()}</p>
                    <p className="text-sm font-semibold mt-1"
                      style={{ color: i === 0 ? '#fbbf24' : '#c4b5fd' }}>
                      {log.to_status?.replace(/_/g, ' ').toUpperCase()}
                    </p>
                    {log.note && <p className="text-xs text-gray-500 mt-0.5">{log.note}</p>}
                  </div>
                </div>
              ))}
              {(!order.statusLogs || order.statusLogs.length === 0) && (
                <p className="text-xs text-gray-400">No status history</p>
              )}
            </div>
            <div className="flex justify-center mt-3">
              <div className="w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-bold"
                style={{ background: '#3b5bdb' }}>
                START
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg border border-gray-200 p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-semibold text-gray-800 text-sm">Courier Webhook Timeline</h3>
              <span className="text-[11px] text-gray-400">Latest 50 callbacks</span>
            </div>
            <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
              {webhookEvents.map((event) => {
                const tone = decisionTone(event.decision)
                return (
                  <div key={event.id} className="rounded-lg border p-3" style={{ background: tone.bg, borderColor: tone.border }}>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-semibold uppercase" style={{ color: tone.color }}>
                          {(event.decision || 'received').replace(/_/g, ' ')}
                        </p>
                        <p className="text-xs text-gray-500 mt-0.5">
                          {new Date(event.created_at || event.received_at).toLocaleString()}
                        </p>
                      </div>
                      <div className="text-right text-[11px] text-gray-500">
                        <div>{event.waybill_number || '—'}</div>
                      </div>
                    </div>
                    <div className="mt-2 text-xs text-gray-700 space-y-1">
                      <p><span className="font-semibold text-gray-600">Raw:</span> {event.raw_status || '—'}</p>
                      <p><span className="font-semibold text-gray-600">Mapped:</span> {event.mapped_status || '—'}{event.mapped_extended_status ? ` / ${event.mapped_extended_status}` : ''}</p>
                      {event.note && <p className="text-gray-500 break-words">{event.note}</p>}
                    </div>
                  </div>
                )
              })}
              {webhookEvents.length === 0 && (
                <div className="rounded-lg border border-dashed border-gray-200 px-4 py-5 text-center">
                  <p className="text-xs text-gray-500">No webhook callbacks have been stored for this order since the new audit table was deployed.</p>
                </div>
              )}
            </div>
          </div>

          {/* Notes */}
          <div className="bg-white rounded-lg border border-gray-200 p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-semibold text-gray-800 text-sm">Notes</h3>
              <button onClick={() => setShowNoteModal(true)}
                className="btn btn-emerald btn-xs flex items-center gap-1">
                <Plus size={12} /> ADD NOTE
              </button>
            </div>
            <table className="w-full text-xs">
              <thead>
                <tr className="text-gray-400 border-b border-gray-100">
                  <th className="pb-2 text-left font-medium">Note</th>
                  <th className="pb-2 text-left font-medium">Reminder</th>
                  <th className="pb-2 text-left font-medium">By</th>
                  <th className="pb-2 text-left font-medium">Date</th>
                </tr>
              </thead>
              <tbody>
                {notes.length === 0 ? (
                  <tr><td colSpan={4} className="py-4 text-center text-gray-400">No notes yet.</td></tr>
                ) : notes.map((n, i) => (
                  <tr key={i} className="border-b border-gray-50">
                    <td className="py-2 text-gray-700 max-w-[180px] break-words">{n.note}</td>
                    <td className="py-2 text-gray-500">{n.reminder_date || '—'}</td>
                    <td className="py-2 text-gray-500">{n.created_by || '—'}</td>
                    <td className="py-2 text-gray-400">{n.created_at ? new Date(n.created_at).toLocaleDateString() : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {showStatusModal && (
        <ChangeStatusModal
          order={order}
          onClose={() => setShowStatusModal(false)}
          onDone={() => { setShowStatusModal(false); loadOrder() }}
        />
      )}
      {showNoteModal && (
        <AddNoteModal
          orderId={order.id}
          onClose={() => setShowNoteModal(false)}
          onDone={() => { setShowNoteModal(false); loadOrder() }}
        />
      )}
    </DashboardLayout>
  )
}
