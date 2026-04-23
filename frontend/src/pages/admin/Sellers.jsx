import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import {
  Search, Users, CreditCard, ShieldBan,
  CheckCircle, X, Plus, Minus, Eye
} from 'lucide-react'
import toast from 'react-hot-toast'
import DashboardLayout from '@/components/layout/DashboardLayout'
import { GlassCard } from '@/components/ui/Cards'
import StatusBadge, { BadgeLevelBadge } from '@/components/ui/StatusBadge'
import api from '@/utils/api'

export default function AdminSellers() {
  const navigate = useNavigate()
  const [sellers, setSellers]   = useState([])
  const [loading, setLoading]   = useState(true)
  const [search, setSearch]     = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [selected, setSelected] = useState(null)   // for detail modal
  const [creditModal, setCreditModal] = useState(null) // { seller, amount }
  const [confirmModal, setConfirmModal] = useState(null) // { seller, action, status, label, color }
  const [actionLoading, setActionLoading] = useState(false)

  const load = () => {
    setLoading(true)
    api.get('/admin/sellers', { params: { search, status: statusFilter === 'all' ? '' : statusFilter } })
      .then((r) => setSellers(r.data.data || []))
      .catch(() => toast.error('Failed to load sellers'))
      .finally(() => setLoading(false))
  }

  useEffect(() => { load() }, [search, statusFilter])

  const updateStatus = async (id, status) => {
    setActionLoading(true)
    try {
      await api.patch(`/admin/sellers/${id}/status`, { status })
      toast.success(`Seller ${status}`)
      load()
      setSelected(null)
      setConfirmModal(null)
    } catch { toast.error('Failed to update status') }
    finally { setActionLoading(false) }
  }

  const openConfirm = (seller, newStatus) => {
    const configs = {
      suspended: { label: 'Suspend Seller',  desc: `This will block ${seller.name} from creating new orders.`,     color: '#be123c', btnText: 'Yes, Suspend' },
      active:    { label: 'Activate Seller', desc: `This will restore ${seller.name}'s access to the platform.`,   color: '#059669', btnText: 'Yes, Activate' },
      banned:    { label: 'Ban Seller',      desc: `This will permanently ban ${seller.name} from the platform.`,  color: '#7f1d1d', btnText: 'Yes, Ban Permanently' },
    }
    setConfirmModal({ seller, status: newStatus, ...configs[newStatus] })
    setSelected(null)
  }

  const assignCredits = async () => {
    if (!creditModal?.amount || creditModal.amount <= 0) { toast.error('Enter valid credit amount'); return }
    setActionLoading(true)
    try {
      await api.post(`/admin/sellers/${creditModal.seller.id}/credits`, { amount: creditModal.amount })
      toast.success(`${creditModal.amount} credits assigned!`)
      setCreditModal(null)
      load()
    } catch { toast.error('Failed to assign credits') }
    finally { setActionLoading(false) }
  }

  return (
    <DashboardLayout isAdmin>
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-white font-display">Sellers</h1>
          <p className="text-slate-400 text-sm mt-0.5">{sellers.length} sellers registered</p>
        </div>
      </div>

      {/* Filters */}
      <GlassCard className="p-4 mb-5" delay={0.05}>
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name, business, mobile..."
              className="input-dark w-full pl-9 pr-4 py-2.5 text-sm"
            />
          </div>
          {['all', 'active', 'pending', 'suspended', 'banned'].map((s) => (
            <button key={s}
              onClick={() => setStatusFilter(s)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all capitalize
                ${statusFilter === s ? 'bg-violet-600 text-white' : 'text-slate-400 hover:text-slate-200 hover:bg-white/5'}`}
              style={statusFilter === s ? {} : { background: 'rgba(255,255,255,0.03)' }}
            >
              {s}
            </button>
          ))}
        </div>
      </GlassCard>

      {/* Table */}
      <GlassCard className="overflow-hidden" delay={0.1}>
        {loading ? (
          <div className="p-6 space-y-3">{[...Array(5)].map((_, i) => <div key={i} className="shimmer h-14 rounded-xl" />)}</div>
        ) : sellers.length === 0 ? (
          <div className="text-center py-16">
            <Users size={48} className="mx-auto text-slate-600 mb-3" />
            <p className="text-slate-400">No sellers found</p>
          </div>
        ) : (
          <>
          <div className="md:hidden divide-y divide-white/5">
            {sellers.map((s) => (
              <div key={s.id} className="p-4 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm text-white font-medium">{s.name}</p>
                    <p className="text-xs text-slate-400">{s.mobile}</p>
                  </div>
                  <StatusBadge status={s.status} />
                </div>
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div><p className="text-slate-500">Business</p><p className="text-slate-200">{s.business_name || '—'}</p></div>
                  <div><p className="text-slate-500">Credits</p><p className="text-violet-400 font-semibold">{s.credit?.balance ?? 0}</p></div>
                  <div><p className="text-slate-500">KYC</p><div className="mt-1"><StatusBadge status={s.kyc?.status || 'none'} /></div></div>
                  <div><p className="text-slate-500">Orders</p><p className="text-slate-200">{s.orders_count ?? 0}</p></div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button onClick={() => setSelected(s)} className="px-3 py-1.5 rounded-lg text-xs font-semibold text-violet-300 bg-violet-400/10">Details</button>
                  <button onClick={() => setCreditModal({ seller: s, amount: '' })} className="px-3 py-1.5 rounded-lg text-xs font-semibold text-emerald-300 bg-emerald-400/10">Credits</button>
                  {s.status === 'active' && <button onClick={() => openConfirm(s, 'suspended')} className="px-3 py-1.5 rounded-lg text-xs font-semibold text-rose-300 bg-rose-400/10">Suspend</button>}
                  {s.status === 'suspended' && <button onClick={() => openConfirm(s, 'active')} className="px-3 py-1.5 rounded-lg text-xs font-semibold text-emerald-300 bg-emerald-400/10">Activate</button>}
                </div>
              </div>
            ))}
          </div>

          <div className="hidden md:block overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th className="text-left">Seller</th>
                  <th className="text-left hidden md:table-cell">Business</th>
                  <th className="text-center">Status</th>
                  <th className="text-center hidden lg:table-cell">KYC</th>
                  <th className="text-center hidden lg:table-cell">Badge</th>
                  <th className="text-center">Credits</th>
                  <th className="text-center hidden md:table-cell">Orders</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {sellers.map((s, i) => (
                  <motion.tr key={s.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.03 }}>
                    <td>
                      <p className="text-sm text-white font-medium">{s.name}</p>
                      <p className="text-xs text-slate-400">{s.mobile}</p>
                    </td>
                    <td className="hidden md:table-cell">
                      <p className="text-sm text-slate-300 truncate max-w-xs">{s.business_name || '—'}</p>
                    </td>
                    <td className="text-center"><StatusBadge status={s.status} /></td>
                    <td className="text-center hidden lg:table-cell"><StatusBadge status={s.kyc?.status || 'none'} /></td>
                    <td className="text-center hidden lg:table-cell"><BadgeLevelBadge level={s.badge?.level || 'none'} /></td>
                    <td className="text-center">
                      <span className="text-sm font-bold text-violet-400">{s.credit?.balance ?? 0}</span>
                    </td>
                    <td className="text-center hidden md:table-cell">
                      <span className="text-sm text-slate-300">{s.orders_count ?? 0}</span>
                    </td>
                    <td>
                      <div className="flex items-center gap-1">
                        <motion.button whileHover={{ scale: 1.1 }} onClick={() => setSelected(s)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-violet-400 hover:bg-violet-400/10 transition-all">
                          <Eye size={14} />
                        </motion.button>
                        <motion.button whileHover={{ scale: 1.1 }} onClick={() => setCreditModal({ seller: s, amount: '' })}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-400 hover:bg-emerald-400/10 transition-all">
                          <CreditCard size={14} />
                        </motion.button>
                        {s.status === 'active' && (
                          <motion.button whileHover={{ scale: 1.1 }} onClick={() => openConfirm(s, 'suspended')}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-400/10 transition-all" title="Suspend">
                            <ShieldBan size={14} />
                          </motion.button>
                        )}
                        {s.status === 'suspended' && (
                          <motion.button whileHover={{ scale: 1.1 }} onClick={() => openConfirm(s, 'active')}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-400 hover:bg-emerald-400/10 transition-all" title="Activate">
                            <CheckCircle size={14} />
                          </motion.button>
                        )}
                      </div>
                    </td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
          </div>
          </>
        )}
      </GlassCard>

      {/* Seller detail modal */}
      <AnimatePresence>
        {selected && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4"
            onClick={(e) => e.target === e.currentTarget && setSelected(null)}>
            <motion.div initial={{ scale: 0.9 }} animate={{ scale: 1 }} exit={{ scale: 0.9 }}
              className="glass-card p-4 sm:p-6 w-full max-w-md">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-bold text-white">{selected.name}</h3>
                <button onClick={() => setSelected(null)} className="text-slate-400 hover:text-white"><X size={20} /></button>
              </div>
              <div className="space-y-3 text-sm">
                {[
                  ['Business', selected.business_name],
                  ['Mobile', selected.mobile],
                  ['Status', <StatusBadge key="s" status={selected.status} />],
                  ['KYC',    <StatusBadge key="k" status={selected.kyc?.status || 'none'} />],
                  ['Badge',  <BadgeLevelBadge key="b" level={selected.badge?.level || 'none'} />],
                  ['Credits', selected.credit?.balance ?? 0],
                  ['Total Orders', selected.orders_count ?? 0],
                  ['Score', selected.score?.score ?? '—'],
                  ['Joined', new Date(selected.created_at).toLocaleDateString('en-LK')],
                ].map(([l, v]) => (
                  <div key={l} className="flex justify-between py-1.5 border-b border-white/5">
                    <span className="text-slate-400">{l}</span>
                    <span className="text-white font-medium">{v}</span>
                  </div>
                ))}
              </div>
              <div className="flex flex-col sm:flex-row gap-2 mt-5">
                <button onClick={() => { setSelected(null); navigate(`/admin/sellers/${selected.id}`) }}
                  className="flex-1 py-2 rounded-xl text-xs font-semibold text-white bg-white/10 hover:bg-white/20">
                  View Full Details
                </button>
                {selected.status === 'active'    && <button disabled={actionLoading} onClick={() => openConfirm(selected, 'suspended')} className="flex-1 py-2 rounded-xl text-xs font-semibold text-white" style={{ background: '#be123c' }}>Suspend</button>}
                {selected.status === 'suspended' && <button disabled={actionLoading} onClick={() => openConfirm(selected, 'active')}    className="flex-1 py-2 rounded-xl text-xs font-semibold text-white" style={{ background: '#059669' }}>Activate</button>}
                {selected.status === 'pending'   && <button disabled={actionLoading} onClick={() => openConfirm(selected, 'active')}    className="flex-1 py-2 rounded-xl text-xs font-semibold text-white" style={{ background: '#059669' }}>Approve</button>}
                <button onClick={() => { setCreditModal({ seller: selected, amount: '' }); setSelected(null) }}
                  className="flex-1 py-2 rounded-xl text-xs font-semibold text-white" style={{ background: 'rgba(124,58,237,0.4)' }}>
                  Assign Credits
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Credit assign modal */}
      <AnimatePresence>
        {creditModal && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4"
            onClick={(e) => e.target === e.currentTarget && setCreditModal(null)}>
            <motion.div initial={{ scale: 0.9 }} animate={{ scale: 1 }} exit={{ scale: 0.9 }}
              className="glass-card p-6 w-full max-w-sm">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-bold text-white">Assign Credits</h3>
                <button onClick={() => setCreditModal(null)} className="text-slate-400 hover:text-white"><X size={20} /></button>
              </div>
              <p className="text-slate-400 text-sm mb-4">Assign free credits to <strong className="text-white">{creditModal.seller.name}</strong></p>
              <div className="flex items-center gap-3 mb-5">
                <button onClick={() => setCreditModal((m) => ({ ...m, amount: Math.max(0, (m.amount||0) - 1) }))}
                  className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/5">
                  <Minus size={16} />
                </button>
                <input
                  type="number" min={1}
                  value={creditModal.amount}
                  onChange={(e) => setCreditModal((m) => ({ ...m, amount: Number(e.target.value) }))}
                  className="input-dark flex-1 py-3 text-center text-xl font-bold"
                />
                <button onClick={() => setCreditModal((m) => ({ ...m, amount: (m.amount||0) + 1 }))}
                  className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/5">
                  <Plus size={16} />
                </button>
              </div>
              <motion.button
                onClick={assignCredits}
                disabled={actionLoading || !creditModal.amount}
                whileTap={{ scale: 0.97 }}
                className="btn-gradient w-full py-2.5 rounded-xl text-sm font-semibold relative z-10 disabled:opacity-50"
              >
                {actionLoading ? 'Assigning...' : `Assign ${creditModal.amount || 0} Credits`}
              </motion.button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      {/* Confirm Action Modal */}
      <AnimatePresence>
        {confirmModal && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4"
            onClick={(e) => e.target === e.currentTarget && setConfirmModal(null)}>
            <motion.div initial={{ scale: 0.9, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.9 }}
              className="glass-card p-6 w-full max-w-sm">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-full flex items-center justify-center"
                  style={{ background: confirmModal.color + '22' }}>
                  <ShieldBan size={18} style={{ color: confirmModal.color }} />
                </div>
                <div>
                  <h3 className="font-bold text-white">{confirmModal.label}</h3>
                  <p className="text-xs text-slate-400">{confirmModal.seller.name}</p>
                </div>
              </div>
              <p className="text-sm text-slate-300 mb-5">{confirmModal.desc}</p>
              <div className="flex gap-3">
                <button onClick={() => setConfirmModal(null)}
                  className="flex-1 py-2.5 rounded-xl text-sm font-semibold text-slate-400 hover:text-white"
                  style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)' }}>
                  Cancel
                </button>
                <button onClick={() => updateStatus(confirmModal.seller.id, confirmModal.status)}
                  disabled={actionLoading}
                  className="flex-1 py-2.5 rounded-xl text-sm font-bold text-white disabled:opacity-50"
                  style={{ background: confirmModal.color }}>
                  {actionLoading ? 'Processing...' : confirmModal.btnText}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </DashboardLayout>
  )
}
