import { useEffect, useRef, useState } from 'react'
import {
  AlertTriangle, CheckCircle2, ChevronDown, Eye,
  MessageSquare, RefreshCw, Send, ShieldAlert, XCircle,
} from 'lucide-react'
import toast from 'react-hot-toast'
import DashboardLayout from '@/components/layout/DashboardLayout'
import api from '@/utils/api'

const STATUS_OPTIONS = ['all', 'pending', 'reviewed', 'resolved', 'dismissed']
const TYPE_OPTIONS = [
  { value: 'all', label: 'All Types' },
  { value: 'complaint', label: 'Complaints' },
  { value: 'review', label: 'Reviews' },
]

const STATUS_STYLE = {
  pending:   { color: '#fbbf24', bg: 'rgba(251,191,36,0.12)',  border: 'rgba(251,191,36,0.30)',  icon: AlertTriangle },
  reviewed:  { color: '#60a5fa', bg: 'rgba(96,165,250,0.12)',  border: 'rgba(96,165,250,0.30)',  icon: Eye },
  resolved:  { color: '#34d399', bg: 'rgba(52,211,153,0.12)', border: 'rgba(52,211,153,0.30)',  icon: CheckCircle2 },
  dismissed: { color: '#f87171', bg: 'rgba(248,113,113,0.12)', border: 'rgba(248,113,113,0.30)', icon: XCircle },
}

const COMPLAINT_TYPE_LABELS = {
  wrong_product: 'Wrong Product',
  poor_quality: 'Poor Quality',
  damaged_item: 'Damaged Item',
  fake_advertisement: 'Fake Advertisement',
  wrong_size_color: 'Wrong Size / Color',
  phone_not_working: 'Phone Not Working',
  other: 'Other',
  complaint: 'Complaint',
  review: 'Review',
}

const apiBase = import.meta.env.VITE_API_URL?.replace(/\/api$/, '') || ''

function photoUrl(path) {
  if (!path) return null
  if (/^https?:\/\//i.test(path)) return path
  return `${apiBase}/storage/${path.replace(/^\//, '')}`
}

function StatusBadge({ status }) {
  const cfg = STATUS_STYLE[status] || STATUS_STYLE.pending
  const Icon = cfg.icon
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold capitalize"
      style={{ color: cfg.color, background: cfg.bg, border: `1px solid ${cfg.border}` }}
    >
      <Icon size={10} />
      {status}
    </span>
  )
}

function PhotoPreview({ url, label }) {
  const [open, setOpen] = useState(false)
  if (!url) return null
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="group relative overflow-hidden rounded-xl"
        style={{ border: '1px solid var(--color-border)' }}
      >
        <img src={url} alt={label} className="h-28 w-full object-cover transition-transform group-hover:scale-105" />
        <div className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 transition-opacity group-hover:opacity-100">
          <Eye size={20} className="text-white" />
        </div>
        <span className="absolute bottom-1 left-1 rounded bg-black/60 px-1.5 py-0.5 text-[10px] text-white">{label}</span>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-[200] flex items-center justify-center bg-black/80 p-4"
          onClick={() => setOpen(false)}
        >
          <img src={url} alt={label} className="max-h-[90vh] max-w-[90vw] rounded-2xl object-contain shadow-2xl" />
        </div>
      )}
    </>
  )
}

function ComplaintModal({ item, onClose, onSaved }) {
  const [status, setStatus] = useState(item.status || 'pending')
  const [adminNote, setAdminNote] = useState(item.admin_note || '')
  const [sendWarning, setSendWarning] = useState(false)
  const [warningMessage, setWarningMessage] = useState('')
  const [saving, setSaving] = useState(false)

  const save = async () => {
    setSaving(true)
    try {
      const payload = {
        status,
        admin_note: adminNote.trim() || null,
        send_warning: sendWarning,
        warning_message: sendWarning ? warningMessage.trim() : undefined,
      }
      const res = await api.patch(`/admin/reviews/${item.id}`, payload)
      toast.success('Complaint updated')
      onSaved(res.data)
      onClose()
    } catch (e) {
      toast.error(e.response?.data?.message || 'Failed to save')
    } finally {
      setSaving(false)
    }
  }

  const liveUrl   = photoUrl(item.evidence_live_photo_url || item.evidence_live_photo_path)
  const galUrl    = photoUrl(item.evidence_gallery_photo_url || item.evidence_gallery_photo_path)

  return (
    <div className="fixed inset-0 z-[100] flex items-start justify-center overflow-y-auto p-4 pt-10"
      style={{ background: 'rgba(0,0,0,0.70)' }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        className="relative w-full max-w-2xl rounded-[24px] shadow-2xl"
        style={{ background: 'var(--color-card)', border: '1px solid var(--color-border)' }}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 rounded-t-[24px] p-5"
          style={{ borderBottom: '1px solid var(--color-border)' }}>
          <div>
            <p className="text-xs font-bold uppercase tracking-widest" style={{ color: 'var(--color-primary)' }}>
              Complaint #{item.id}
            </p>
            <h2 className="mt-1 text-lg font-bold" style={{ color: 'var(--text-primary)' }}>
              {COMPLAINT_TYPE_LABELS[item.complaint_type] || COMPLAINT_TYPE_LABELS[item.type] || 'Complaint'}
            </h2>
          </div>
          <button onClick={onClose} className="rounded-xl p-2 transition-colors hover:bg-white/10" style={{ color: 'var(--text-muted)' }}>
            <XCircle size={18} />
          </button>
        </div>

        <div className="space-y-5 p-5">
          {/* Info grid */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl p-4" style={{ background: 'rgba(152,204,64,0.06)', border: '1px solid var(--color-border)' }}>
              <p className="mb-1 text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>Customer</p>
              <p className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>{item.cx_name || item.customer?.name || '—'}</p>
              <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>{item.cx_mobile}</p>
              {item.customer?.email && <p className="mt-0.5 text-xs" style={{ color: 'var(--text-muted)' }}>{item.customer.email}</p>}
            </div>
            <div className="rounded-2xl p-4" style={{ background: 'rgba(152,204,64,0.06)', border: '1px solid var(--color-border)' }}>
              <p className="mb-1 text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>Seller</p>
              <p className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>{item.seller?.business_name || item.seller?.name || '—'}</p>
              <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>Client ID: {item.seller?.client_id || '—'}</p>
              <p className="mt-0.5 text-xs" style={{ color: 'var(--text-muted)' }}>Mobile: {item.seller?.mobile || '—'}</p>
            </div>
          </div>

          {/* Message */}
          {item.message && (
            <div className="rounded-2xl p-4" style={{ background: 'rgba(152,204,64,0.04)', border: '1px solid var(--color-border)' }}>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>Customer Message</p>
              <p className="text-sm leading-6" style={{ color: 'var(--text-primary)' }}>{item.message}</p>
            </div>
          )}

          {/* Photos */}
          {(liveUrl || galUrl) && (
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>Evidence Photos</p>
              <div className="grid grid-cols-2 gap-3">
                <PhotoPreview url={liveUrl}  label="Live Capture" />
                <PhotoPreview url={galUrl}   label="Gallery Upload" />
              </div>
            </div>
          )}

          {/* Meta */}
          <div className="grid grid-cols-3 gap-3">
            {[
              { label: 'Type', value: COMPLAINT_TYPE_LABELS[item.type] || item.type },
              { label: 'Submitted', value: item.created_at ? new Date(item.created_at).toLocaleDateString() : '—' },
              { label: 'Current Status', value: <StatusBadge status={item.status} /> },
            ].map(({ label, value }) => (
              <div key={label} className="rounded-xl p-3 text-center" style={{ background: 'rgba(152,204,64,0.05)', border: '1px solid var(--color-border)' }}>
                <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>{label}</p>
                <div className="mt-1 text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>{value}</div>
              </div>
            ))}
          </div>

          {/* ── Admin Actions ── */}
          <div className="rounded-2xl p-4 space-y-4" style={{ background: 'var(--color-bg)', border: '1px solid var(--color-border-strong)' }}>
            <p className="text-xs font-bold uppercase tracking-widest" style={{ color: 'var(--color-primary)' }}>Admin Actions</p>

            {/* Status */}
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide" style={{ color: 'var(--text-secondary)' }}>Update Status</label>
              <div className="flex flex-wrap gap-2">
                {['pending', 'reviewed', 'resolved', 'dismissed'].map((s) => {
                  const cfg = STATUS_STYLE[s]
                  return (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setStatus(s)}
                      className="rounded-xl px-3 py-1.5 text-xs font-semibold capitalize transition-all"
                      style={status === s
                        ? { background: cfg.bg, color: cfg.color, border: `1.5px solid ${cfg.color}`, boxShadow: `0 0 8px ${cfg.color}40` }
                        : { background: 'transparent', color: 'var(--text-muted)', border: '1px solid var(--color-border)' }
                      }
                    >
                      {s}
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Admin note */}
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide" style={{ color: 'var(--text-secondary)' }}>Admin Note (visible to customer)</label>
              <textarea
                value={adminNote}
                onChange={(e) => setAdminNote(e.target.value)}
                rows={3}
                placeholder="Add a note about the outcome or resolution..."
                className="w-full rounded-xl px-3 py-2.5 text-sm outline-none transition"
                style={{ background: 'var(--color-card)', border: '1.5px solid var(--color-border)', color: 'var(--text-primary)', resize: 'vertical' }}
              />
            </div>

            {/* Warn seller toggle */}
            <div className="rounded-xl p-3" style={{ background: 'rgba(251,191,36,0.06)', border: '1px solid rgba(251,191,36,0.20)' }}>
              <label className="flex cursor-pointer items-start gap-3">
                <input
                  type="checkbox"
                  checked={sendWarning}
                  onChange={(e) => setSendWarning(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-amber-400"
                />
                <div>
                  <p className="text-sm font-semibold" style={{ color: '#fbbf24' }}>Send Warning Notification to Seller</p>
                  <p className="text-xs" style={{ color: 'var(--text-muted)' }}>This sends a warning notification directly to the seller's dashboard.</p>
                </div>
              </label>

              {sendWarning && (
                <textarea
                  value={warningMessage}
                  onChange={(e) => setWarningMessage(e.target.value)}
                  rows={3}
                  placeholder={`Optional custom message. If blank, a default warning about complaint #${item.id} will be sent.`}
                  className="mt-3 w-full rounded-xl px-3 py-2.5 text-sm outline-none transition"
                  style={{ background: 'var(--color-bg)', border: '1.5px solid rgba(251,191,36,0.40)', color: 'var(--text-primary)', resize: 'vertical' }}
                />
              )}
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex flex-wrap gap-3 pt-1">
            <button
              type="button"
              onClick={save}
              disabled={saving}
              className="flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold text-white transition disabled:opacity-60"
              style={{ background: 'var(--gradient-primary)', boxShadow: '0 4px 14px rgba(152,204,64,0.30)', border: '1px solid rgba(152,204,64,0.40)' }}
            >
              <Send size={14} />
              {saving ? 'Saving…' : 'Save & Apply Actions'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl px-5 py-2.5 text-sm font-semibold transition"
              style={{ border: '1px solid var(--color-border)', color: 'var(--text-secondary)', background: 'transparent' }}
            >
              Cancel
            </button>
            {item.seller_id && (
              <a
                href={`/admin/sellers/${item.seller_id}`}
                className="ml-auto flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold transition"
                style={{ border: '1px solid rgba(96,165,250,0.40)', color: '#60a5fa', background: 'rgba(96,165,250,0.08)' }}
              >
                View Seller Profile
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

export default function AdminComplaints() {
  const [items, setItems]       = useState([])
  const [loading, setLoading]   = useState(true)
  const [meta, setMeta]         = useState(null)
  const [page, setPage]         = useState(1)
  const [statusFilter, setStatusFilter] = useState('pending')
  const [typeFilter, setTypeFilter]     = useState('complaint')
  const [selected, setSelected] = useState(null)
  const prevAbort = useRef(null)

  const load = async (p = 1, status = statusFilter, type = typeFilter) => {
    prevAbort.current?.abort()
    const ctrl = new AbortController()
    prevAbort.current = ctrl

    setLoading(true)
    try {
      const params = { page: p }
      if (status !== 'all') params.status = status
      if (type   !== 'all') params.type   = type

      const res = await api.get('/admin/reviews', { params, signal: ctrl.signal })
      setItems(res.data.data || [])
      setMeta(res.data)
      setPage(p)
    } catch (e) {
      if (e.name !== 'CanceledError') toast.error('Failed to load complaints')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load(1, statusFilter, typeFilter) }, [statusFilter, typeFilter])

  const handleSaved = (updated) => {
    setItems((prev) => prev.map((it) => it.id === updated.id ? { ...it, ...updated } : it))
  }

  const unreadCount = items.filter((i) => i.status === 'pending').length

  return (
    <DashboardLayout isAdmin>
      <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">

        {/* Page header */}
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <ShieldAlert size={22} style={{ color: 'var(--color-primary)' }} />
              <h1 className="text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>Customer Complaints</h1>
              {unreadCount > 0 && (
                <span className="rounded-full px-2 py-0.5 text-xs font-bold text-white"
                  style={{ background: 'var(--gradient-rose)' }}>{unreadCount} pending</span>
              )}
            </div>
            <p className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>
              Review, take action, and notify sellers about customer complaints.
            </p>
          </div>
          <button
            type="button"
            onClick={() => load(page)}
            disabled={loading}
            className="flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition disabled:opacity-60"
            style={{ border: '1px solid var(--color-border)', background: 'rgba(152,204,64,0.08)', color: 'var(--text-primary)' }}
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            Refresh
          </button>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap gap-3">
          {/* Status filter */}
          <div className="flex flex-wrap gap-1.5">
            {STATUS_OPTIONS.map((s) => {
              const cfg = STATUS_STYLE[s] || { color: '#98CC40', bg: 'rgba(152,204,64,0.12)', border: 'rgba(152,204,64,0.30)' }
              const active = statusFilter === s
              return (
                <button
                  key={s}
                  type="button"
                  onClick={() => setStatusFilter(s)}
                  className="rounded-xl px-3 py-1.5 text-xs font-semibold capitalize transition-all"
                  style={active
                    ? { background: cfg.bg, color: cfg.color, border: `1.5px solid ${cfg.color}` }
                    : { background: 'transparent', color: 'var(--text-muted)', border: '1px solid var(--color-border)' }
                  }
                >
                  {s === 'all' ? 'All Statuses' : s}
                </button>
              )
            })}
          </div>

          {/* Type filter */}
          <div className="relative">
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="h-9 rounded-xl pl-3 pr-8 text-xs font-semibold outline-none appearance-none cursor-pointer"
              style={{ border: '1px solid var(--color-border)', background: 'var(--color-card)', color: 'var(--text-primary)' }}
            >
              {TYPE_OPTIONS.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
            </select>
            <ChevronDown size={12} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-muted)' }} />
          </div>
        </div>

        {/* Table / Cards */}
        {loading ? (
          <div className="py-16 text-center text-sm" style={{ color: 'var(--text-muted)' }}>Loading complaints…</div>
        ) : items.length === 0 ? (
          <div className="rounded-[24px] py-16 text-center" style={{ border: '1px solid var(--color-border)', background: 'var(--color-card)' }}>
            <ShieldAlert size={36} className="mx-auto mb-3 opacity-30" style={{ color: 'var(--text-muted)' }} />
            <p className="text-sm font-semibold" style={{ color: 'var(--text-secondary)' }}>No complaints match the current filter.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {items.map((item) => {
              const liveUrl = photoUrl(item.evidence_live_photo_url || item.evidence_live_photo_path)
              const galUrl  = photoUrl(item.evidence_gallery_photo_url || item.evidence_gallery_photo_path)
              return (
                <div
                  key={item.id}
                  className="rounded-[20px] p-4 transition-shadow hover:shadow-[0_4px_20px_rgba(152,204,64,0.10)]"
                  style={{ border: '1px solid var(--color-border)', background: 'var(--color-card)' }}
                >
                  <div className="flex flex-wrap items-start gap-3">
                    {/* Left info */}
                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold uppercase tracking-widest" style={{ color: 'var(--text-muted)' }}>#{item.id}</span>
                        <StatusBadge status={item.status} />
                        <span className="rounded-full bg-slate-700/50 px-2 py-0.5 text-[11px] font-semibold capitalize" style={{ color: '#60a5fa' }}>
                          {COMPLAINT_TYPE_LABELS[item.complaint_type] || COMPLAINT_TYPE_LABELS[item.type] || '—'}
                        </span>
                        {(liveUrl || galUrl) && (
                          <span className="text-[10px] font-semibold" style={{ color: 'var(--color-primary)' }}>📸 Photos attached</span>
                        )}
                      </div>

                      <div className="flex flex-wrap gap-x-4 gap-y-0.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
                        <span><strong style={{ color: 'var(--text-primary)' }}>Customer:</strong> {item.cx_name || item.customer?.name || '—'} · {item.cx_mobile}</span>
                        <span><strong style={{ color: 'var(--text-primary)' }}>Seller:</strong> {item.seller?.business_name || item.seller?.name || '—'} ({item.seller?.client_id || '—'})</span>
                      </div>

                      {item.message && (
                        <p className="mt-1 line-clamp-2 text-sm leading-5" style={{ color: 'var(--text-muted)' }}>{item.message}</p>
                      )}

                      <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                        {item.created_at ? new Date(item.created_at).toLocaleString() : '—'}
                      </p>
                    </div>

                    {/* Action button */}
                    <button
                      type="button"
                      onClick={() => setSelected(item)}
                      className="flex shrink-0 items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition"
                      style={{ border: '1.5px solid var(--color-border-strong)', background: 'rgba(152,204,64,0.08)', color: 'var(--text-primary)' }}
                    >
                      <MessageSquare size={14} />
                      Review &amp; Act
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}

        {/* Pagination */}
        {meta && meta.last_page > 1 && (
          <div className="flex items-center justify-center gap-2 pt-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => load(page - 1)}
              className="rounded-xl px-3 py-1.5 text-sm font-semibold disabled:opacity-40"
              style={{ border: '1px solid var(--color-border)', color: 'var(--text-secondary)' }}
            >← Prev</button>
            <span className="text-sm" style={{ color: 'var(--text-secondary)' }}>Page {page} of {meta.last_page}</span>
            <button
              type="button"
              disabled={page >= meta.last_page}
              onClick={() => load(page + 1)}
              className="rounded-xl px-3 py-1.5 text-sm font-semibold disabled:opacity-40"
              style={{ border: '1px solid var(--color-border)', color: 'var(--text-secondary)' }}
            >Next →</button>
          </div>
        )}
      </div>

      {selected && (
        <ComplaintModal
          item={selected}
          onClose={() => setSelected(null)}
          onSaved={handleSaved}
        />
      )}
    </DashboardLayout>
  )
}
