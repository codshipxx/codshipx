import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Bell, Plus, Trash2, Users, Info, AlertTriangle, CheckCircle, Zap, X, Inbox, ExternalLink } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import DashboardLayout from '@/components/layout/DashboardLayout'
import { GlassCard } from '@/components/ui/Cards'
import api from '@/utils/api'

const TYPE_CONFIG = {
  info:    { icon: Info,          color: '#60a5fa', bg: 'rgba(96,165,250,0.10)',  border: 'rgba(96,165,250,0.25)',  label: 'Info' },
  success: { icon: CheckCircle,   color: '#34d399', bg: 'rgba(52,211,153,0.10)',  border: 'rgba(52,211,153,0.25)',  label: 'Success' },
  warning: { icon: AlertTriangle, color: '#fbbf24', bg: 'rgba(251,191,36,0.10)',  border: 'rgba(251,191,36,0.25)',  label: 'Warning' },
  urgent:  { icon: Zap,           color: '#fb7185', bg: 'rgba(251,113,133,0.10)', border: 'rgba(251,113,133,0.25)', label: 'Urgent' },
}

// Map notification title keywords to an admin route for "Take Action" button
function getActionLink(title = '') {
  const t = title.toLowerCase()
  if (t.includes('complaint') || t.includes('complaint warning')) return { label: 'Review Complaints', path: '/admin/complaints' }
  if (t.includes('bank transfer') || t.includes('credit transfer')) return { label: 'Review in Credits', path: '/admin/credits' }
  if (t.includes('kyc')) return { label: 'Review KYC', path: '/admin/kyc' }
  if (t.includes('sms') || t.includes('gateway')) return { label: 'SMS Requests', path: '/admin/sms-gateway-requests' }
  if (t.includes('seller') || t.includes('account')) return { label: 'View Sellers', path: '/admin/sellers' }
  return null
}

function extractSellerIdFromMessage(message = '') {
  const m = message.match(/Seller ID:\s*(\d+)/i)
  if (!m) return null
  return Number(m[1]) || null
}

const blank = { title: '', message: '', type: 'info', expires_at: '' }

export default function AdminNotifications() {
  const navigate = useNavigate()
  const [tab, setTab] = useState('inbox')
  const [inbox, setInbox] = useState([])
  const [broadcasts, setBroadcasts] = useState([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState(blank)
  const [saving, setSaving] = useState(false)
  const [markingAll, setMarkingAll] = useState(false)

  const loadInbox = () =>
    api.get('/admin/notifications/inbox')
      .then(r => setInbox(r.data.notifications || []))
      .catch(() => toast.error('Failed to load inbox'))

  const loadBroadcasts = () =>
    api.get('/admin/notifications')
      .then(r => setBroadcasts(r.data))
      .catch(() => toast.error('Failed to load broadcasts'))

  useEffect(() => {
    setLoading(true)
    Promise.all([loadInbox(), loadBroadcasts()]).finally(() => setLoading(false))
  }, [])

  const markRead = async (id) => {
    await api.post(`/admin/notifications/${id}/read`).catch(() => {})
    setInbox(prev => prev.map(n => n.id === id ? { ...n, is_read: true } : n))
  }

  const markAllRead = async () => {
    setMarkingAll(true)
    try {
      await api.post('/admin/notifications/read-all')
      setInbox(prev => prev.map(n => ({ ...n, is_read: true })))
      toast.success('All marked as read')
    } catch { toast.error('Failed') }
    finally { setMarkingAll(false) }
  }

  const notifySeller = async (n) => {
    const sellerId = extractSellerIdFromMessage(n.message || '')
    if (!sellerId) {
      toast.error('Seller ID not found in this notification')
      return
    }

    const sellerMessage = window.prompt('Message to seller about this complaint:')
    if (!sellerMessage || !sellerMessage.trim()) return

    try {
      await api.post('/admin/notifications/notify-seller', {
        seller_id: sellerId,
        title: 'Customer Complaint Notice',
        message: sellerMessage.trim(),
        type: 'warning',
      })
      toast.success('Notification sent to seller')
    } catch (e) {
      toast.error(e.response?.data?.message || 'Failed to notify seller')
    }
  }

  const submit = async (e) => {
    e.preventDefault()
    if (!form.title.trim() || !form.message.trim()) {
      toast.error('Title and message are required')
      return
    }
    setSaving(true)
    try {
      await api.post('/admin/notifications', {
        title: form.title,
        message: form.message,
        type: form.type,
        expires_at: form.expires_at || null,
      })
      toast.success('Notification broadcast sent!')
      setForm(blank)
      setShowForm(false)
      loadBroadcasts()
    } catch (e) {
      toast.error(e.response?.data?.message || 'Failed')
    } finally {
      setSaving(false)
    }
  }

  const remove = async (id) => {
    if (!confirm('Delete this notification?')) return
    try {
      await api.delete(`/admin/notifications/${id}`)
      setBroadcasts(prev => prev.filter(n => n.id !== id))
      toast.success('Deleted')
    } catch {
      toast.error('Failed to delete')
    }
  }

  const unreadCount = inbox.filter(n => !n.is_read).length

  return (
    <DashboardLayout isAdmin>
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white font-display">Notifications</h1>
          <p className="text-slate-400 text-sm mt-0.5">Admin inbox and seller broadcasts</p>
        </div>
        {tab === 'broadcasts' && (
          <button
            onClick={() => setShowForm(v => !v)}
            className="btn-gradient px-4 py-2 rounded-xl text-sm font-semibold flex items-center gap-2 relative z-10"
          >
            <Plus size={16} /> New Broadcast
          </button>
        )}
      </div>

      {/* Tab bar */}
      <div className="flex gap-1 mb-6 p-1 rounded-xl" style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.07)' }}>
        {[
          { key: 'inbox',      label: 'Inbox',        icon: Inbox, badge: unreadCount },
          { key: 'broadcasts', label: 'Broadcasts',   icon: Bell,  badge: 0 },
        ].map(({ key, label, icon: Icon, badge }) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className="flex-1 flex items-center justify-center gap-2 py-2 rounded-lg text-sm font-semibold transition-all"
            style={{
              background: tab === key ? 'var(--color-primary)' : 'transparent',
              color:      tab === key ? '#0f172a' : 'var(--text-secondary)',
            }}
          >
            <Icon size={15} />
            {label}
            {badge > 0 && (
              <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold" style={{ background: '#fb7185', color: '#fff' }}>{badge}</span>
            )}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="text-center py-12 text-slate-400">Loading...</div>
      ) : tab === 'inbox' ? (
        /* ── INBOX ─────────────────────────────────────── */
        <>
          {inbox.length > 0 && unreadCount > 0 && (
            <div className="flex justify-end mb-3">
              <button
                onClick={markAllRead}
                disabled={markingAll}
                className="text-xs px-3 py-1.5 rounded-lg font-semibold disabled:opacity-50"
                style={{ background: 'rgba(255,255,255,0.06)', color: 'var(--color-primary)', border: '1px solid rgba(255,255,255,0.12)' }}
              >
                {markingAll ? 'Marking...' : 'Mark all as read'}
              </button>
            </div>
          )}
          {inbox.length === 0 ? (
            <GlassCard className="p-12 text-center">
              <Inbox size={40} className="mx-auto mb-3 text-slate-600" />
              <p className="text-slate-400">No incoming notifications</p>
            </GlassCard>
          ) : (
            <div className="space-y-3">
              {inbox.map(n => {
                const cfg = TYPE_CONFIG[n.type] || TYPE_CONFIG.info
                const Icon = cfg.icon
                const action = getActionLink(n.title)
                const canNotifySeller = /phone not working/i.test(n.title || '') && !!extractSellerIdFromMessage(n.message || '')
                return (
                  <motion.div
                    key={n.id}
                    initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
                    className="rounded-xl p-4 flex items-start gap-4"
                    style={{
                      background: n.is_read ? 'rgba(255,255,255,0.02)' : cfg.bg,
                      border: `1px solid ${n.is_read ? 'rgba(255,255,255,0.07)' : cfg.border}`,
                      opacity: n.is_read ? 0.7 : 1,
                    }}
                  >
                    <div className="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: 'rgba(255,255,255,0.06)' }}>
                      <Icon size={18} style={{ color: cfg.color }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                        <span className="text-white font-semibold text-sm">{n.title}</span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded font-bold uppercase" style={{ background: cfg.border, color: cfg.color }}>{n.type}</span>
                        {!n.is_read && <span className="text-[10px] px-1.5 py-0.5 rounded font-bold" style={{ background: 'rgba(251,113,133,0.2)', color: '#fb7185' }}>NEW</span>}
                      </div>
                      <p className="text-slate-300 text-sm leading-relaxed">{n.message}</p>
                      <div className="flex items-center gap-4 mt-2 text-xs text-slate-500">
                        <span>{new Date(n.created_at).toLocaleString()}</span>
                      </div>
                      {action && (
                        <button
                          onClick={() => { markRead(n.id); navigate(action.path) }}
                          className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all"
                          style={{ background: 'var(--color-primary)', color: '#0f172a' }}
                        >
                          <ExternalLink size={12} /> {action.label}
                        </button>
                      )}
                      {canNotifySeller && (
                        <button
                          onClick={() => notifySeller(n)}
                          className="mt-2 ml-2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all"
                          style={{ background: 'rgba(52,211,153,0.18)', color: '#34d399', border: '1px solid rgba(52,211,153,0.35)' }}
                        >
                          Notify Seller
                        </button>
                      )}
                    </div>
                    {!n.is_read && (
                      <button
                        onClick={() => markRead(n.id)}
                        className="text-xs flex-shrink-0 px-2 py-1 rounded-lg"
                        style={{ color: 'var(--color-primary)', background: 'rgba(255,255,255,0.06)' }}
                        title="Mark as read"
                      >
                        ✓
                      </button>
                    )}
                  </motion.div>
                )
              })}
            </div>
          )}
        </>
      ) : (
        /* ── BROADCASTS ─────────────────────────────────── */
        <>
          <AnimatePresence>
            {showForm && (
              <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="mb-6">
                <GlassCard className="p-6">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-white font-semibold flex items-center gap-2"><Bell size={16} className="text-violet-400" /> Create Broadcast</h3>
                    <button onClick={() => setShowForm(false)} className="text-slate-400 hover:text-white"><X size={18} /></button>
                  </div>
                  <form onSubmit={submit} className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs text-slate-400 mb-1">Title *</label>
                        <input value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} className="input-dark w-full px-3 py-2 text-sm" placeholder="Notification title" />
                      </div>
                      <div>
                        <label className="block text-xs text-slate-400 mb-1">Type</label>
                        <select value={form.type} onChange={e => setForm(f => ({ ...f, type: e.target.value }))} className="input-dark w-full px-3 py-2 text-sm">
                          {Object.entries(TYPE_CONFIG).map(([val, cfg]) => (<option key={val} value={val}>{cfg.label}</option>))}
                        </select>
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs text-slate-400 mb-1">Message *</label>
                      <textarea value={form.message} onChange={e => setForm(f => ({ ...f, message: e.target.value }))} rows={3} className="input-dark w-full px-3 py-2 text-sm resize-none" placeholder="Write your announcement..." />
                    </div>
                    <div className="md:w-64">
                      <label className="block text-xs text-slate-400 mb-1">Expires At (optional)</label>
                      <input type="datetime-local" value={form.expires_at} onChange={e => setForm(f => ({ ...f, expires_at: e.target.value }))} className="input-dark w-full px-3 py-2 text-sm" />
                    </div>
                    <div className="flex gap-3">
                      <button type="submit" disabled={saving} className="btn-gradient px-6 py-2 rounded-xl text-sm font-semibold relative z-10 disabled:opacity-50">
                        {saving ? 'Sending...' : 'Send to All Sellers'}
                      </button>
                      <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2 rounded-xl text-sm text-slate-400" style={{ background: 'rgba(255,255,255,0.05)' }}>Cancel</button>
                    </div>
                  </form>
                </GlassCard>
              </motion.div>
            )}
          </AnimatePresence>

          {broadcasts.length === 0 ? (
            <GlassCard className="p-12 text-center">
              <Bell size={40} className="mx-auto mb-3 text-slate-600" />
              <p className="text-slate-400">No broadcasts sent yet</p>
            </GlassCard>
          ) : (
            <div className="space-y-3">
              {broadcasts.map(n => {
                const cfg = TYPE_CONFIG[n.type] || TYPE_CONFIG.info
                const Icon = cfg.icon
                return (
                  <motion.div key={n.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
                    className="rounded-xl p-4 flex items-start gap-4"
                    style={{ background: cfg.bg, border: `1px solid ${cfg.border}` }}>
                    <div className="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: 'rgba(255,255,255,0.06)' }}>
                      <Icon size={18} style={{ color: cfg.color }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-0.5">
                        <span className="text-white font-semibold text-sm">{n.title}</span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded font-bold uppercase" style={{ background: cfg.border, color: cfg.color }}>{n.type}</span>
                      </div>
                      <p className="text-slate-300 text-sm leading-relaxed">{n.message}</p>
                      <div className="flex items-center gap-4 mt-2 text-xs text-slate-500">
                        <span>{new Date(n.created_at).toLocaleString()}</span>
                        {n.expires_at && <span>Expires: {new Date(n.expires_at).toLocaleString()}</span>}
                        <span className="flex items-center gap-1"><Users size={11} /> {n.read_count} read</span>
                      </div>
                    </div>
                    <button onClick={() => remove(n.id)} className="text-slate-500 hover:text-rose-400 transition-colors p-1 flex-shrink-0">
                      <Trash2 size={15} />
                    </button>
                  </motion.div>
                )
              })}
            </div>
          )}
        </>
      )}
    </DashboardLayout>
  )
}
