import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Package, Plus, Edit2, Trash2, Save, X,
  Settings, Clock, Gift, Zap, Star, TrendingUp, Shield,
} from 'lucide-react'
import toast from 'react-hot-toast'
import DashboardLayout from '@/components/layout/DashboardLayout'
import { GlassCard } from '@/components/ui/Cards'
import api from '@/utils/api'

const PALETTE = [
  { bg: 'linear-gradient(135deg,#1e1040,#2d1b69)', border: 'rgba(139,92,246,0.5)',  accent: '#a78bfa', btn: 'linear-gradient(135deg,#7c3aed,#6d28d9)', glow: 'rgba(124,58,237,0.25)' },
  { bg: 'linear-gradient(135deg,#0c2340,#0e3a6e)', border: 'rgba(6,182,212,0.5)',   accent: '#22d3ee', btn: 'linear-gradient(135deg,#0891b2,#0e7490)', glow: 'rgba(6,182,212,0.25)' },
  { bg: 'linear-gradient(135deg,#0a2e1a,#064e2a)', border: 'rgba(16,185,129,0.5)',  accent: '#34d399', btn: 'linear-gradient(135deg,#059669,#047857)', glow: 'rgba(16,185,129,0.25)' },
  { bg: 'linear-gradient(135deg,#2d1a00,#4a2c00)', border: 'rgba(245,158,11,0.5)',  accent: '#fbbf24', btn: 'linear-gradient(135deg,#d97706,#b45309)', glow: 'rgba(245,158,11,0.25)' },
  { bg: 'linear-gradient(135deg,#2d0a1a,#4a0e2a)', border: 'rgba(244,63,94,0.5)',   accent: '#fb7185', btn: 'linear-gradient(135deg,#e11d48,#be123c)', glow: 'rgba(244,63,94,0.25)' },
  { bg: 'linear-gradient(135deg,#0a1e2d,#0e2d40)', border: 'rgba(14,165,233,0.5)',  accent: '#38bdf8', btn: 'linear-gradient(135deg,#0284c7,#0369a1)', glow: 'rgba(14,165,233,0.25)' },
]

function PackageCard({ pkg, palette, onEdit, onDelete, index }) {
  const p = palette
  const pricePerCredit = pkg.credits > 0 ? Math.round(pkg.price / pkg.credits) : 0
  const totalCredits   = pkg.credits + (pkg.bonus_credits || 0)

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.07 }}
      whileHover={{ y: -4, scale: 1.02 }}
      className="relative rounded-2xl overflow-hidden"
      style={{ background: p.bg, border: `1.5px solid ${p.border}`, boxShadow: `0 8px 32px ${p.glow}` }}
    >
      {/* Popular badge */}
      {pkg.is_popular && (
        <div className="absolute top-0 right-0">
          <div className="flex items-center gap-1 px-3 py-1 text-xs font-bold text-white rounded-bl-xl"
            style={{ background: p.btn }}>
            <Star size={10} fill="white" /> Popular
          </div>
        </div>
      )}

      {/* Inactive overlay */}
      {!pkg.is_active && (
        <div className="absolute inset-0 bg-black/50 flex items-center justify-center z-10 rounded-2xl">
          <span className="text-slate-400 text-sm font-semibold bg-black/60 px-3 py-1 rounded-full">Inactive</span>
        </div>
      )}

      <div className="p-5">
        {/* Header */}
        <div className="flex items-start justify-between mb-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest mb-1" style={{ color: p.accent }}>{pkg.name}</p>
            <div className="flex items-end gap-2">
              <span className="text-5xl font-black text-white leading-none">{pkg.credits}</span>
              {pkg.bonus_credits > 0 && (
                <span className="text-lg font-bold mb-1" style={{ color: p.accent }}>+{pkg.bonus_credits}</span>
              )}
            </div>
            <p className="text-xs mt-0.5" style={{ color: `${p.accent}99` }}>
              {pkg.bonus_credits > 0 ? `${totalCredits} total credits` : 'credits'}
            </p>
          </div>
          <div className="w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0"
            style={{ background: `${p.accent}18`, border: `1px solid ${p.border}` }}>
            <Zap size={22} style={{ color: p.accent }} />
          </div>
        </div>

        {/* Divider */}
        <div className="h-px mb-4" style={{ background: `${p.border}` }} />

        {/* Price */}
        <div className="mb-3">
          <p className="text-2xl font-black text-white">LKR {Number(pkg.price).toLocaleString()}</p>
          <p className="text-xs mt-0.5" style={{ color: `${p.accent}99` }}>≈ LKR {pricePerCredit} per credit</p>
        </div>

        {/* Meta */}
        <div className="flex items-center gap-3 mb-4">
          <div className="flex items-center gap-1">
            <Clock size={11} style={{ color: p.accent }} />
            <span className="text-xs" style={{ color: `${p.accent}cc` }}>{pkg.expiry_days}d expiry</span>
          </div>
          {pkg.description && (
            <p className="text-xs truncate" style={{ color: `${p.accent}80` }}>{pkg.description}</p>
          )}
        </div>

        {/* Actions */}
        <div className="flex gap-2">
          <button onClick={() => onEdit(pkg)}
            className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold text-white transition-all hover:opacity-90"
            style={{ background: 'rgba(255,255,255,0.1)', border: '1px solid rgba(255,255,255,0.15)' }}>
            <Edit2 size={12} /> Edit
          </button>
          <button onClick={() => onDelete(pkg.id)}
            className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold transition-all hover:opacity-90"
            style={{ background: 'rgba(244,63,94,0.15)', border: '1px solid rgba(244,63,94,0.3)', color: '#fb7185' }}>
            <Trash2 size={12} /> Delete
          </button>
        </div>
      </div>
    </motion.div>
  )
}

function FormModal({ open, title, form, setForm, onSave, onClose, saving }) {
  if (!open) return null
  const pricePerCredit = form.credits > 0 ? Math.round((form.price || 0) / form.credits) : 0

  return (
    <AnimatePresence>
      <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
        <motion.div initial={{ opacity: 0, scale: 0.93, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.93 }}
          className="rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto"
          style={{ background: 'linear-gradient(135deg,#0d1b35,#0a1428)', border: '1.5px solid rgba(152,204,64,0.25)', boxShadow: '0 24px 64px rgba(0,0,0,0.6)' }}>
          <div className="p-6">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h2 className="text-xl font-bold text-white">{title}</h2>
                {form.credits > 0 && form.price > 0 && (
                  <p className="text-xs text-slate-400 mt-0.5">LKR {pricePerCredit} per credit</p>
                )}
              </div>
              <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-white/10 transition-colors">
                <X size={18} className="text-slate-400" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1.5 uppercase tracking-wide">Package Name *</label>
                <input value={form.name || ''} onChange={e => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g. Starter Pack" className="input-dark w-full px-3 py-2.5 text-sm" />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1.5 uppercase tracking-wide">Credits *</label>
                  <input type="number" min="1" value={form.credits || ''}
                    onChange={e => {
                      const credits = Number(e.target.value)
                      const lkrPerCredit = form.lkr_per_credit || 0
                      setForm({ ...form, credits, price: credits * lkrPerCredit })
                    }}
                    className="input-dark w-full px-3 py-2.5 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1.5 uppercase tracking-wide">LKR per Credit *</label>
                  <input type="number" min="1" value={form.lkr_per_credit || ''}
                    onChange={e => {
                      const lkrPerCredit = Number(e.target.value)
                      const credits = form.credits || 0
                      setForm({ ...form, lkr_per_credit: lkrPerCredit, price: credits * lkrPerCredit })
                    }}
                    className="input-dark w-full px-3 py-2.5 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1.5 uppercase tracking-wide">Expiry (days)</label>
                  <input type="number" min="0" value={form.expiry_days ?? 90}
                    onChange={e => setForm({ ...form, expiry_days: Number(e.target.value) })}
                    className="input-dark w-full px-3 py-2.5 text-sm" />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1.5 uppercase tracking-wide">Price (LKR) — Auto calculated</label>
                <input type="number" value={form.price || 0} disabled
                  className="input-dark w-full px-3 py-2.5 text-sm opacity-70 cursor-not-allowed" />
                {form.credits > 0 && form.price > 0 && (
                  <p className="text-xs text-emerald-400 mt-1">{form.credits} credits × LKR {form.lkr_per_credit} = LKR {form.price.toLocaleString()}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1.5 uppercase tracking-wide">Description</label>
                <input value={form.description || ''} onChange={e => setForm({ ...form, description: e.target.value })}
                  placeholder="Optional short description" className="input-dark w-full px-3 py-2.5 text-sm" />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1.5 uppercase tracking-wide">Sort Order</label>
                <input type="number" min="0" value={form.sort_order ?? 0}
                  onChange={e => setForm({ ...form, sort_order: Number(e.target.value) })}
                  className="input-dark w-full px-3 py-2.5 text-sm" />
              </div>

              <div className="flex items-center gap-6 pt-1">
                <label className="flex items-center gap-2.5 cursor-pointer group">
                  <div onClick={() => setForm({ ...form, is_active: !form.is_active })}
                    className="w-10 h-5 rounded-full transition-all relative flex-shrink-0"
                    style={{ background: form.is_active ? 'linear-gradient(135deg,#10b981,#059669)' : 'rgba(255,255,255,0.1)' }}>
                    <div className="absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-all"
                      style={{ left: form.is_active ? '22px' : '2px' }} />
                  </div>
                  <span className="text-sm text-slate-300">Active</span>
                </label>
                <label className="flex items-center gap-2.5 cursor-pointer group">
                  <div onClick={() => setForm({ ...form, is_popular: !form.is_popular })}
                    className="w-10 h-5 rounded-full transition-all relative flex-shrink-0"
                    style={{ background: form.is_popular ? 'linear-gradient(135deg,#f59e0b,#d97706)' : 'rgba(255,255,255,0.1)' }}>
                    <div className="absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-all"
                      style={{ left: form.is_popular ? '22px' : '2px' }} />
                  </div>
                  <span className="text-sm text-slate-300">Mark as Popular</span>
                </label>
              </div>
            </div>

            <div className="flex gap-3 mt-6">
              <button onClick={onClose} className="flex-1 btn-secondary py-2.5 text-sm">Cancel</button>
              <button onClick={onSave} disabled={saving}
                className="flex-1 py-2.5 rounded-xl text-sm font-semibold text-white flex items-center justify-center gap-2 transition-all disabled:opacity-50"
                style={{ background: 'linear-gradient(135deg,#98CC40,#6ea832)' }}>
                <Save size={14} /> {saving ? 'Saving...' : 'Save Package'}
              </button>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  )
}

export default function AdminCreditPackages() {
  const [packages, setPackages]         = useState([])
  const [settings, setSettings]         = useState(null)
  const [loading, setLoading]           = useState(true)
  const [editing, setEditing]           = useState(null)
  const [creating, setCreating]         = useState(false)
  const [form, setForm]                 = useState({})
  const [saving, setSaving]             = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)

  useEffect(() => { loadData() }, [])

  const loadData = async () => {
    setLoading(true)
    try {
      const r = await api.get('/admin/credit-packages')
      setPackages(r.data.packages || [])
      setSettings(r.data.settings || {})
    } catch { toast.error('Failed to load packages') }
    finally { setLoading(false) }
  }

  const startCreate = () => {
    setForm({
      name: '', credits: 50, lkr_per_credit: 50, price: 2500, bonus_credits: 0,
      description: '', is_active: true, is_popular: false,
      expiry_days: settings?.purchased_credit_expiry_days ?? 90, sort_order: packages.length,
    })
    setCreating(true)
  }

  const startEdit = (pkg) => { setForm({ ...pkg, lkr_per_credit: pkg.credits > 0 ? Math.round(pkg.price / pkg.credits) : 50 }); setEditing(pkg.id) }
  const closeModal = () => { setForm({}); setCreating(false); setEditing(null) }

  const save = async () => {
    if (!form.name?.trim() || !form.credits || !form.price) {
      toast.error('Name, credits, and price are required')
      return
    }
    setSaving(true)
    try {
      if (creating) {
        await api.post('/admin/credit-packages', form)
        toast.success('Package created!')
      } else {
        await api.put(`/admin/credit-packages/${editing}`, form)
        toast.success('Package updated!')
      }
      closeModal()
      loadData()
    } catch (e) {
      toast.error(e?.response?.data?.message || 'Failed to save')
    } finally { setSaving(false) }
  }

  const remove = async (id) => {
    if (!confirm('Delete this package? This cannot be undone.')) return
    try {
      await api.delete(`/admin/credit-packages/${id}`)
      toast.success('Package deleted')
      loadData()
    } catch { toast.error('Failed to delete') }
  }

  const saveSettings = async () => {
    setSaving(true)
    try {
      await api.put('/admin/credit-packages/settings/save', {
        free_credit_expiry_days:      settings.free_credit_expiry_days,
        purchased_credit_expiry_days: settings.purchased_credit_expiry_days,
        approval_bonus_credits:       settings.approval_bonus_credits,
        low_credit_threshold:         settings.low_credit_threshold,
      })
      toast.success('Credit settings saved!')
      setSettingsOpen(false)
    } catch { toast.error('Failed to save settings') }
    finally { setSaving(false) }
  }

  const activeCount   = packages.filter(p => p.is_active).length
  const totalRevenue  = packages.reduce((s, p) => s + Number(p.price), 0)

  return (
    <DashboardLayout isAdmin>
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <Package size={22} className="text-violet-400" /> Credit Packages
          </h1>
          <p className="text-slate-400 text-sm mt-0.5">Create and manage seller credit packages</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => setSettingsOpen(true)}
            className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold text-slate-300 transition-all hover:text-white"
            style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)' }}>
            <Settings size={14} /> Settings
          </button>
          <button onClick={startCreate}
            className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold text-white transition-all hover:opacity-90"
            style={{ background: 'linear-gradient(135deg,#98CC40,#6ea832)', boxShadow: '0 4px 16px rgba(152,204,64,0.3)' }}>
            <Plus size={14} /> New Package
          </button>
        </div>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
        {[
          { label: 'Total Packages', value: packages.length, icon: Package, color: '#a78bfa' },
          { label: 'Active',         value: activeCount,     icon: Shield,  color: '#34d399' },
          { label: 'Free Expiry',    value: `${settings?.free_credit_expiry_days ?? 7}d`, icon: Clock, color: '#fbbf24' },
          { label: 'Paid Expiry',    value: `${settings?.purchased_credit_expiry_days ?? 90}d`, icon: TrendingUp, color: '#38bdf8' },
        ].map((s, i) => (
          <motion.div key={s.label} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }}
            className="rounded-2xl p-4"
            style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.07)' }}>
            <div className="flex items-center gap-2 mb-2">
              <s.icon size={14} style={{ color: s.color }} />
              <span className="text-xs text-slate-400">{s.label}</span>
            </div>
            <p className="text-2xl font-bold text-white">{s.value}</p>
          </motion.div>
        ))}
      </div>

      {/* Packages grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="shimmer h-64 rounded-2xl" />
          ))}
        </div>
      ) : packages.length === 0 ? (
        <div className="text-center py-20 rounded-2xl"
          style={{ background: 'rgba(255,255,255,0.02)', border: '1px dashed rgba(255,255,255,0.1)' }}>
          <Gift size={48} className="text-slate-600 mx-auto mb-4" />
          <p className="text-slate-300 font-semibold text-lg">No packages yet</p>
          <p className="text-slate-500 text-sm mt-1 mb-5">Create your first credit package for sellers</p>
          <button onClick={startCreate}
            className="px-6 py-2.5 rounded-xl text-sm font-semibold text-white"
            style={{ background: 'linear-gradient(135deg,#98CC40,#6ea832)' }}>
            <Plus size={14} className="inline mr-1.5" /> Create First Package
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {packages.map((pkg, i) => (
            <PackageCard
              key={pkg.id}
              pkg={pkg}
              palette={PALETTE[i % PALETTE.length]}
              onEdit={startEdit}
              onDelete={remove}
              index={i}
            />
          ))}
        </div>
      )}

      {/* Create / Edit modal */}
      <FormModal
        open={creating || !!editing}
        title={creating ? 'Create New Package' : 'Edit Package'}
        form={form}
        setForm={setForm}
        onSave={save}
        onClose={closeModal}
        saving={saving}
      />

      {/* Settings modal */}
      <AnimatePresence>
        {settingsOpen && settings && (
          <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0, scale: 0.93 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.93 }}
              className="rounded-2xl w-full max-w-md"
              style={{ background: 'linear-gradient(135deg,#0d1b35,#0a1428)', border: '1.5px solid rgba(152,204,64,0.25)', boxShadow: '0 24px 64px rgba(0,0,0,0.6)' }}>
              <div className="p-6">
                <div className="flex items-center justify-between mb-6">
                  <div>
                    <h2 className="text-xl font-bold text-white">Credit Settings</h2>
                    <p className="text-xs text-slate-400 mt-0.5">Platform-wide credit configuration</p>
                  </div>
                  <button onClick={() => setSettingsOpen(false)} className="p-1.5 rounded-lg hover:bg-white/10">
                    <X size={18} className="text-slate-400" />
                  </button>
                </div>

                <div className="space-y-4">
                  {[
                    { key: 'free_credit_expiry_days',      label: 'Free Credit Expiry (days)',      desc: 'KYC approval bonus credits expire after this many days', color: '#fbbf24' },
                    { key: 'purchased_credit_expiry_days', label: 'Purchased Credit Expiry (days)', desc: 'Default expiry for purchased credits (overridable per package)', color: '#38bdf8' },
                    { key: 'approval_bonus_credits',       label: 'KYC Approval Bonus Credits',     desc: 'Free credits given when seller KYC is approved', color: '#34d399' },
                    { key: 'low_credit_threshold',         label: 'Low Credit Warning Threshold',   desc: 'Show warning when balance falls below this number', color: '#fb7185' },
                  ].map(({ key, label, desc, color }) => (
                    <div key={key}>
                      <label className="block text-xs font-semibold mb-1.5 uppercase tracking-wide" style={{ color }}>
                        {label}
                      </label>
                      <input type="number" min="0"
                        value={settings[key] ?? 0}
                        onChange={e => setSettings({ ...settings, [key]: Number(e.target.value) })}
                        className="input-dark w-full px-3 py-2.5 text-sm" />
                      <p className="text-xs text-slate-500 mt-1">{desc}</p>
                    </div>
                  ))}
                </div>

                <div className="flex gap-3 mt-6">
                  <button onClick={() => setSettingsOpen(false)} className="flex-1 btn-secondary py-2.5 text-sm">Cancel</button>
                  <button onClick={saveSettings} disabled={saving}
                    className="flex-1 py-2.5 rounded-xl text-sm font-semibold text-white flex items-center justify-center gap-2 disabled:opacity-50"
                    style={{ background: 'linear-gradient(135deg,#98CC40,#6ea832)' }}>
                    <Save size={14} /> {saving ? 'Saving...' : 'Save Settings'}
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </DashboardLayout>
  )
}
