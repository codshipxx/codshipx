import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Search, Globe, Eye, EyeOff, Plus, Trash2, Edit2,
  CheckCircle, X, Award, ExternalLink
} from 'lucide-react'
import toast from 'react-hot-toast'
import DashboardLayout from '@/components/layout/DashboardLayout'
import { GlassCard } from '@/components/ui/Cards'
import { BadgeLevelBadge } from '@/components/ui/StatusBadge'
import api from '@/utils/api'

const CATEGORIES = [
  'Fashion & Clothing', 'Electronics & Gadgets', 'Beauty & Health',
  'Home & Kitchen', 'Kids & Baby', 'Sports & Fitness', 'Food & Organic', 'Automotive', 'Other',
]

const inpSt = {
  background: 'rgba(255,255,255,0.04)',
  border: '1px solid rgba(255,255,255,0.1)',
  color: '#e2e8f0',
  borderRadius: '8px',
  padding: '8px 12px',
  width: '100%',
  fontSize: '14px',
  outline: 'none',
}

export default function AdminDirectory() {
  const [sellers, setSellers]   = useState([])
  const [loading, setLoading]   = useState(true)
  const [search, setSearch]     = useState('')
  const [filter, setFilter]     = useState('all')   // 'all' | 'listed' | 'unlisted'
  const [editModal, setEditModal] = useState(null)   // seller to add/edit
  const [form, setForm]         = useState({})
  const [saving, setSaving]     = useState(false)

  const load = () => {
    setLoading(true)
    const params = { search }
    if (filter === 'listed')   params.listed = 'true'
    if (filter === 'unlisted') params.listed = 'false'
    api.get('/admin/directory', { params })
      .then(r => setSellers(r.data.data || []))
      .catch(() => toast.error('Failed to load sellers'))
      .finally(() => setLoading(false))
  }

  useEffect(() => { load() }, [search, filter])

  const openAdd = (seller) => {
    const d = seller.directory_listing
    setForm({
      display_name:   d?.display_name   || seller.business_name || seller.name,
      category:       d?.category       || '',
      contact_number: d?.contact_number || seller.mobile || '',
      website_url:    d?.website_url    || '',
      description:    d?.description    || '',
      is_visible:     d?.is_visible     ?? true,
      sort_order:     d?.sort_order     ?? 0,
    })
    setEditModal(seller)
  }

  const handleSave = async () => {
    if (!editModal) return
    setSaving(true)
    try {
      const isListed = !!editModal.directory_listing
      if (isListed) {
        await api.put(`/admin/directory/${editModal.id}`, form)
        toast.success('Directory listing updated')
      } else {
        await api.post(`/admin/directory/${editModal.id}/add`, form)
        toast.success('Seller added to directory')
      }
      setEditModal(null)
      load()
    } catch (e) {
      toast.error(e?.response?.data?.message || 'Failed to save')
    } finally { setSaving(false) }
  }

  const handleToggle = async (seller) => {
    try {
      const r = await api.patch(`/admin/directory/${seller.id}/toggle`)
      toast.success(r.data.message)
      load()
    } catch { toast.error('Failed to toggle visibility') }
  }

  const handleRemove = async (seller) => {
    if (!confirm(`Remove ${seller.name} from directory?`)) return
    try {
      await api.delete(`/admin/directory/${seller.id}`)
      toast.success('Removed from directory')
      load()
    } catch { toast.error('Failed to remove') }
  }

  return (
    <DashboardLayout isAdmin>
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-white font-display flex items-center gap-2">
            <Globe size={22} className="text-violet-400" />
            Verified <span className="gradient-text">Directory</span>
          </h1>
          <p className="text-slate-400 text-sm mt-0.5">Manage which sellers appear on the public directory page</p>
        </div>
        <a href="/directory" target="_blank" rel="noopener noreferrer"
          className="flex items-center gap-1.5 text-xs font-medium px-3 py-2 rounded-lg"
          style={{ background: 'rgba(124,58,237,0.15)', color: '#c4b5fd', border: '1px solid rgba(124,58,237,0.2)' }}>
          <ExternalLink size={13} /> View Public Page
        </a>
      </div>

      <GlassCard className="p-4 mb-5" delay={0.05}>
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
            <input value={search} onChange={e => setSearch(e.target.value)}
              placeholder="Search sellers..." className="input-dark w-full pl-9 pr-4 py-2.5 text-sm" />
          </div>
          {[['all', 'All Sellers'], ['listed', 'Listed'], ['unlisted', 'Not Listed']].map(([val, label]) => (
            <button key={val} onClick={() => setFilter(val)}
              className={`px-4 py-2 rounded-lg text-xs font-medium transition-all
                ${filter === val ? 'bg-violet-600 text-white' : 'text-slate-400 hover:text-slate-200'}`}
              style={filter !== val ? { background: 'rgba(255,255,255,0.03)' } : {}}>
              {label}
            </button>
          ))}
        </div>
      </GlassCard>

      <GlassCard className="overflow-hidden" delay={0.1}>
        {loading ? (
          <div className="p-6 space-y-3">{[...Array(5)].map((_, i) => <div key={i} className="shimmer h-14 rounded-xl" />)}</div>
        ) : sellers.length === 0 ? (
          <div className="text-center py-16 text-slate-400">No sellers found</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th className="text-left">Seller</th>
                  <th className="text-left hidden md:table-cell">Business</th>
                  <th className="text-center hidden lg:table-cell">Badge</th>
                  <th className="text-center">Directory</th>
                  <th className="text-center hidden md:table-cell">Category</th>
                  <th className="text-center">Visible</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {sellers.map((s, i) => {
                  const listed = !!s.directory_listing
                  return (
                    <motion.tr key={s.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.03 }}>
                      <td>
                        <p className="text-sm text-white font-medium">{s.name}</p>
                        <p className="text-xs text-slate-400">{s.mobile}</p>
                      </td>
                      <td className="hidden md:table-cell text-sm text-slate-300">{s.business_name || '—'}</td>
                      <td className="text-center hidden lg:table-cell">
                        <BadgeLevelBadge level={s.badge?.level || 'none'} />
                      </td>
                      <td className="text-center">
                        {listed ? (
                          <span className="inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full"
                            style={{ background: 'rgba(16,185,129,0.15)', color: '#34d399' }}>
                            <CheckCircle size={11} /> Listed
                          </span>
                        ) : (
                          <span className="text-xs text-slate-500">Not listed</span>
                        )}
                      </td>
                      <td className="text-center hidden md:table-cell text-sm text-slate-400">
                        {s.directory_listing?.category || '—'}
                      </td>
                      <td className="text-center">
                        {listed ? (
                          <button onClick={() => handleToggle(s)}
                            className="text-xs px-2 py-1 rounded-full font-medium"
                            style={s.directory_listing?.is_visible
                              ? { background: 'rgba(16,185,129,0.15)', color: '#34d399' }
                              : { background: 'rgba(100,116,139,0.15)', color: '#94a3b8' }}>
                            {s.directory_listing?.is_visible ? 'Visible' : 'Hidden'}
                          </button>
                        ) : <span className="text-slate-600">—</span>}
                      </td>
                      <td>
                        <div className="flex items-center gap-1">
                          <motion.button whileHover={{ scale: 1.1 }} onClick={() => openAdd(s)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-violet-400 hover:bg-violet-400/10"
                            title={listed ? 'Edit listing' : 'Add to directory'}>
                            {listed ? <Edit2 size={14} /> : <Plus size={14} />}
                          </motion.button>
                          {listed && (
                            <>
                              <motion.button whileHover={{ scale: 1.1 }} onClick={() => handleToggle(s)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-amber-400 hover:bg-amber-400/10"
                                title="Toggle visibility">
                                {s.directory_listing?.is_visible ? <EyeOff size={14} /> : <Eye size={14} />}
                              </motion.button>
                              <motion.button whileHover={{ scale: 1.1 }} onClick={() => handleRemove(s)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-400/10"
                                title="Remove from directory">
                                <Trash2 size={14} />
                              </motion.button>
                            </>
                          )}
                        </div>
                      </td>
                    </motion.tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </GlassCard>

      {/* Add / Edit Modal */}
      <AnimatePresence>
        {editModal && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4"
            onClick={e => e.target === e.currentTarget && setEditModal(null)}>
            <motion.div initial={{ scale: 0.9 }} animate={{ scale: 1 }} exit={{ scale: 0.9 }}
              className="glass-card p-6 w-full max-w-md max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between mb-5">
                <div>
                  <h3 className="text-lg font-bold text-white">
                    {editModal.directory_listing ? 'Edit Listing' : 'Add to Directory'}
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">{editModal.name} — {editModal.business_name}</p>
                </div>
                <button onClick={() => setEditModal(null)} className="text-slate-400 hover:text-white"><X size={20} /></button>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="text-xs text-slate-400 block mb-1">Display Name</label>
                  <input style={inpSt} value={form.display_name || ''}
                    onChange={e => setForm(f => ({ ...f, display_name: e.target.value }))} />
                </div>
                <div>
                  <label className="text-xs text-slate-400 block mb-1">Category</label>
                  <select style={inpSt} value={form.category || ''}
                    onChange={e => setForm(f => ({ ...f, category: e.target.value }))}>
                    <option value="">Select category...</option>
                    {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-xs text-slate-400 block mb-1">Contact Number</label>
                  <input style={inpSt} value={form.contact_number || ''}
                    onChange={e => setForm(f => ({ ...f, contact_number: e.target.value }))} />
                </div>
                <div>
                  <label className="text-xs text-slate-400 block mb-1">Website URL</label>
                  <input style={inpSt} value={form.website_url || ''} placeholder="https://"
                    onChange={e => setForm(f => ({ ...f, website_url: e.target.value }))} />
                </div>
                <div>
                  <label className="text-xs text-slate-400 block mb-1">Description</label>
                  <textarea style={{ ...inpSt, resize: 'none', height: 80 }} value={form.description || ''}
                    onChange={e => setForm(f => ({ ...f, description: e.target.value }))} />
                </div>
                <div>
                  <label className="text-xs text-slate-400 block mb-1">Sort Order (lower = higher)</label>
                  <input type="number" min={0} style={inpSt} value={form.sort_order ?? 0}
                    onChange={e => setForm(f => ({ ...f, sort_order: parseInt(e.target.value) || 0 }))} />
                </div>
                <div className="flex items-center gap-3">
                  <input type="checkbox" id="visible" checked={form.is_visible ?? true}
                    onChange={e => setForm(f => ({ ...f, is_visible: e.target.checked }))}
                    className="w-4 h-4 accent-violet-500" />
                  <label htmlFor="visible" className="text-sm text-slate-300">Visible on public directory</label>
                </div>
              </div>

              <div className="flex gap-3 mt-6">
                <button onClick={() => setEditModal(null)}
                  className="flex-1 py-2.5 rounded-xl text-sm text-slate-400"
                  style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)' }}>
                  Cancel
                </button>
                <button onClick={handleSave} disabled={saving}
                  className="flex-1 py-2.5 rounded-xl text-sm font-bold text-white disabled:opacity-50"
                  style={{ background: 'linear-gradient(135deg,#7c3aed,#4f46e5)' }}>
                  {saving ? 'Saving...' : (editModal.directory_listing ? 'Update Listing' : 'Add to Directory')}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </DashboardLayout>
  )
}
