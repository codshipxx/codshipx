import { useEffect, useState } from 'react'
import { Settings, Save, RefreshCw, ToggleLeft, ToggleRight, Plus, Trash2 } from 'lucide-react'
import toast from 'react-hot-toast'
import DashboardLayout from '@/components/layout/DashboardLayout'
import { GlassCard } from '@/components/ui/Cards'
import api from '@/utils/api'

export default function AdminSettings() {
  const [settings, setSettings] = useState(null)
  const [loading, setLoading]   = useState(true)
  const [saving, setSaving]     = useState(false)
  const [newCourier, setNewCourier] = useState('')

  useEffect(() => {
    api.get('/admin/settings')
      .then(r => setSettings(r.data))
      .catch(() => toast.error('Failed to load settings'))
      .finally(() => setLoading(false))
  }, [])

  const save = async () => {
    setSaving(true)
    try {
      const r = await api.put('/admin/settings', settings)
      setSettings(r.data.settings)
      toast.success('Settings saved!')
    } catch { toast.error('Failed to save') }
    finally { setSaving(false) }
  }

  const reset = async () => {
    if (!confirm('Reset all settings to defaults?')) return
    setSaving(true)
    try {
      const r = await api.post('/admin/settings/reset')
      setSettings(r.data.settings)
      toast.success('Settings reset to defaults')
    } catch { toast.error('Failed') }
    finally { setSaving(false) }
  }

  const set = (key, value) => setSettings(s => ({ ...s, [key]: value }))

  const addCourier = () => {
    const c = newCourier.trim()
    if (!c) return
    if ((settings.couriers || []).includes(c)) { toast.error('Courier already exists'); return }
    set('couriers', [...(settings.couriers || []), c])
    setNewCourier('')
  }

  const removeCourier = (name) => set('couriers', (settings.couriers || []).filter(c => c !== name))

  if (loading) return <DashboardLayout isAdmin><p className="text-slate-400 text-center py-20">Loading settings...</p></DashboardLayout>

  return (
    <DashboardLayout isAdmin>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-white font-display flex items-center gap-2">
            <Settings size={22} className="text-violet-400" /> Platform Settings
          </h1>
          <p className="text-slate-400 text-sm mt-0.5">Configure platform-wide preferences</p>
        </div>
        <div className="flex gap-2">
          <button onClick={reset} className="btn-secondary px-4 py-2 text-sm flex items-center gap-2">
            <RefreshCw size={14} /> Reset Defaults
          </button>
          <button onClick={save} disabled={saving} className="btn-primary px-4 py-2 text-sm flex items-center gap-2">
            <Save size={14} /> {saving ? 'Saving...' : 'Save Settings'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Platform Info */}
        <GlassCard className="p-5 space-y-4">
          <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wide mb-3">Platform Information</h2>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Platform Name</label>
            <input value={settings.platform_name || ''} onChange={e => set('platform_name', e.target.value)} className="input-dark w-full px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Tagline</label>
            <input value={settings.platform_tagline || ''} onChange={e => set('platform_tagline', e.target.value)} className="input-dark w-full px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Support Email</label>
            <input type="email" value={settings.support_email || ''} onChange={e => set('support_email', e.target.value)} className="input-dark w-full px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Support Phone</label>
            <input value={settings.support_phone || ''} onChange={e => set('support_phone', e.target.value)} className="input-dark w-full px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Delivery Regions</label>
            <input value={settings.delivery_regions || ''} onChange={e => set('delivery_regions', e.target.value)} className="input-dark w-full px-3 py-2 text-sm" />
          </div>
        </GlassCard>

        {/* Credit & Order Settings */}
        <GlassCard className="p-5 space-y-4">
          <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wide mb-3">Credits & Orders</h2>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Default Credit Amount (new sellers)</label>
            <input type="number" min="0" value={settings.default_credit_amount || 0} onChange={e => set('default_credit_amount', Number(e.target.value))} className="input-dark w-full px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Credits Deducted Per Order</label>
            <input type="number" min="0" value={settings.credit_per_order || 1} onChange={e => set('credit_per_order', Number(e.target.value))} className="input-dark w-full px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Max COD Amount (LKR)</label>
            <input type="number" min="0" value={settings.max_cod_amount || 50000} onChange={e => set('max_cod_amount', Number(e.target.value))} className="input-dark w-full px-3 py-2 text-sm" />
          </div>

          <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wide mt-4 mb-2">Platform Controls</h2>
          {[
            { key: 'maintenance_mode',    label: 'Maintenance Mode',     desc: 'Disable seller access temporarily' },
            { key: 'allow_registrations', label: 'Allow Registrations',  desc: 'Enable new seller sign-ups' },
            { key: 'kyc_required',        label: 'KYC Required',         desc: 'Require KYC before order placement' },
          ].map(({ key, label, desc }) => (
            <div key={key} className="flex items-center justify-between p-3 bg-white/5 rounded-lg">
              <div>
                <p className="text-sm text-white font-medium">{label}</p>
                <p className="text-xs text-slate-400">{desc}</p>
              </div>
              <button onClick={() => set(key, !settings[key])} className="flex-shrink-0 ml-4">
                {settings[key]
                  ? <ToggleRight size={28} className="text-violet-400" />
                  : <ToggleLeft  size={28} className="text-slate-500" />}
              </button>
            </div>
          ))}
        </GlassCard>

        {/* Courier Management */}
        <GlassCard className="p-5 lg:col-span-2">
          <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wide mb-4">Courier Companies</h2>
          <div className="flex gap-2 mb-4">
            <input value={newCourier} onChange={e => setNewCourier(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && addCourier()}
              placeholder="Add new courier name..."
              className="input-dark flex-1 px-3 py-2 text-sm" />
            <button onClick={addCourier} className="btn-primary px-4 py-2 text-sm flex items-center gap-2">
              <Plus size={14} /> Add
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {(settings.couriers || []).map(courier => (
              <div key={courier} className="flex items-center justify-between px-3 py-2 bg-white/5 rounded-lg">
                <span className="text-sm text-slate-300 truncate mr-2">{courier}</span>
                <button onClick={() => removeCourier(courier)} className="text-red-400 hover:text-red-300 flex-shrink-0">
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>
        </GlassCard>
      </div>
    </DashboardLayout>
  )
}
