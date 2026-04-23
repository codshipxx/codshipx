import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Bell, Plus, Trash2, Users, Info, AlertTriangle, CheckCircle, Zap, X } from 'lucide-react'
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

const blank = { title: '', message: '', type: 'info', expires_at: '' }

export default function AdminNotifications() {
  const [notifications, setNotifications] = useState([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState(blank)
  const [saving, setSaving] = useState(false)

  const load = () => {
    setLoading(true)
    api.get('/admin/notifications')
      .then(r => setNotifications(r.data))
      .catch(() => toast.error('Failed to load'))
      .finally(() => setLoading(false))
  }

  useEffect(() => { load() }, [])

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
      load()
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
      setNotifications(prev => prev.filter(n => n.id !== id))
      toast.success('Deleted')
    } catch {
      toast.error('Failed to delete')
    }
  }

  return (
    <DashboardLayout isAdmin>
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white font-display">Broadcast Notifications</h1>
          <p className="text-slate-400 text-sm mt-0.5">Send announcements to all sellers</p>
        </div>
        <button
          onClick={() => setShowForm(v => !v)}
          className="btn-gradient px-4 py-2 rounded-xl text-sm font-semibold flex items-center gap-2 relative z-10"
        >
          <Plus size={16} /> New Notification
        </button>
      </div>

      <AnimatePresence>
        {showForm && (
          <motion.div
            initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}
            className="mb-6"
          >
            <GlassCard className="p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-white font-semibold flex items-center gap-2"><Bell size={16} className="text-violet-400" /> Create Broadcast</h3>
                <button onClick={() => setShowForm(false)} className="text-slate-400 hover:text-white"><X size={18} /></button>
              </div>
              <form onSubmit={submit} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Title *</label>
                    <input
                      value={form.title}
                      onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
                      className="input-dark w-full px-3 py-2 text-sm"
                      placeholder="Notification title"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Type</label>
                    <select
                      value={form.type}
                      onChange={e => setForm(f => ({ ...f, type: e.target.value }))}
                      className="input-dark w-full px-3 py-2 text-sm"
                    >
                      {Object.entries(TYPE_CONFIG).map(([val, cfg]) => (
                        <option key={val} value={val}>{cfg.label}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Message *</label>
                  <textarea
                    value={form.message}
                    onChange={e => setForm(f => ({ ...f, message: e.target.value }))}
                    rows={3}
                    className="input-dark w-full px-3 py-2 text-sm resize-none"
                    placeholder="Write your announcement..."
                  />
                </div>
                <div className="md:w-64">
                  <label className="block text-xs text-slate-400 mb-1">Expires At (optional)</label>
                  <input
                    type="datetime-local"
                    value={form.expires_at}
                    onChange={e => setForm(f => ({ ...f, expires_at: e.target.value }))}
                    className="input-dark w-full px-3 py-2 text-sm"
                  />
                </div>
                <div className="flex gap-3">
                  <button type="submit" disabled={saving} className="btn-gradient px-6 py-2 rounded-xl text-sm font-semibold relative z-10 disabled:opacity-50">
                    {saving ? 'Sending...' : 'Send to All Sellers'}
                  </button>
                  <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2 rounded-xl text-sm text-slate-400" style={{ background: 'rgba(255,255,255,0.05)' }}>
                    Cancel
                  </button>
                </div>
              </form>
            </GlassCard>
          </motion.div>
        )}
      </AnimatePresence>

      {loading ? (
        <div className="text-center py-12 text-slate-400">Loading...</div>
      ) : notifications.length === 0 ? (
        <GlassCard className="p-12 text-center">
          <Bell size={40} className="mx-auto mb-3 text-slate-600" />
          <p className="text-slate-400">No notifications sent yet</p>
        </GlassCard>
      ) : (
        <div className="space-y-3">
          {notifications.map(n => {
            const cfg = TYPE_CONFIG[n.type] || TYPE_CONFIG.info
            const Icon = cfg.icon
            return (
              <motion.div
                key={n.id}
                initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
                className="rounded-xl p-4 flex items-start gap-4"
                style={{ background: cfg.bg, border: `1px solid ${cfg.border}` }}
              >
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
    </DashboardLayout>
  )
}
