import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { Search, CreditCard, Plus, Minus, Gift } from 'lucide-react'
import toast from 'react-hot-toast'
import DashboardLayout from '@/components/layout/DashboardLayout'
import { StatCard, GlassCard } from '@/components/ui/Cards'
import api from '@/utils/api'

export default function CreditManagement() {
  const [sellers, setSellers]   = useState([])
  const [search, setSearch]     = useState('')
  const [loading, setLoading]   = useState(false)
  const [stats, setStats]       = useState(null)
  const [amounts, setAmounts]   = useState({})   // { [sellerId]: number }
  const [assigning, setAssigning] = useState(null)

  useEffect(() => {
    api.get('/admin/dashboard').then((r) => setStats(r.data)).catch(() => {})
  }, [])

  useEffect(() => {
    if (!search && !sellers.length) {
      loadSellers()
    } else if (search) {
      const t = setTimeout(loadSellers, 300)
      return () => clearTimeout(t)
    }
  }, [search])

  const loadSellers = () => {
    setLoading(true)
    api.get('/admin/sellers', { params: { search, per_page: 30 } })
      .then((r) => setSellers(r.data.data || []))
      .finally(() => setLoading(false))
  }

  useEffect(() => { loadSellers() }, [])

  const assign = async (seller) => {
    const amount = amounts[seller.id]
    if (!amount || amount <= 0) { toast.error('Enter valid amount'); return }
    setAssigning(seller.id)
    try {
      await api.post(`/admin/sellers/${seller.id}/credits`, { amount })
      toast.success(`${amount} credits assigned to ${seller.name}!`)
      setAmounts((a) => ({ ...a, [seller.id]: '' }))
      loadSellers()
    } catch { toast.error('Failed to assign') }
    finally { setAssigning(null) }
  }

  return (
    <DashboardLayout isAdmin>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-white font-display">Credit Management</h1>
        <p className="text-slate-400 text-sm mt-0.5">Assign and manage seller credits</p>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 mb-7">
        <StatCard title="Total Issued"   value={stats?.credits_issued   ?? '—'} icon={Gift}       color="purple"  delay={0} />
        <StatCard title="Active Sellers" value={stats?.active_sellers   ?? '—'} icon={CreditCard} color="emerald" delay={0.1} />
        <StatCard title="Avg. Balance"   value={stats?.avg_credit_balance ?? '—'} icon={CreditCard} color="cyan"    delay={0.2} />
      </div>

      {/* Search */}
      <GlassCard className="p-4 mb-5" delay={0.1}>
        <div className="relative">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
          <input value={search} onChange={(e) => setSearch(e.target.value)}
            placeholder="Search sellers..."
            className="input-dark w-full pl-9 pr-4 py-2.5 text-sm" />
        </div>
      </GlassCard>

      {/* Seller credit rows */}
      <GlassCard className="overflow-hidden" delay={0.15}>
        {loading ? (
          <div className="p-6 space-y-3">{[...Array(5)].map((_, i) => <div key={i} className="shimmer h-16 rounded-xl" />)}</div>
        ) : (
          <div className="divide-y divide-white/5">
            {sellers.map((s, i) => (
              <motion.div key={s.id}
                initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.04 }}
                className="flex items-center gap-4 p-4">
                <div className="w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm text-white flex-shrink-0"
                     style={{ background: 'linear-gradient(135deg, #7c3aed, #06b6d4)' }}>
                  {s.name?.[0]?.toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-white truncate">{s.name}</p>
                  <p className="text-xs text-slate-400">{s.business_name || s.mobile}</p>
                </div>
                <div className="text-center mx-2">
                  <p className="text-xl font-bold text-violet-400">{s.credit?.balance ?? 0}</p>
                  <p className="text-xs text-slate-500">credits</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setAmounts((a) => ({ ...a, [s.id]: Math.max(0, (a[s.id] || 0) - 1) }))}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/5 transition-all">
                    <Minus size={14} />
                  </button>
                  <input
                    type="number" min={0}
                    value={amounts[s.id] || ''}
                    onChange={(e) => setAmounts((a) => ({ ...a, [s.id]: Number(e.target.value) }))}
                    placeholder="0"
                    className="input-dark w-16 py-1.5 text-center text-sm font-bold"
                  />
                  <button
                    onClick={() => setAmounts((a) => ({ ...a, [s.id]: (a[s.id] || 0) + 1 }))}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/5 transition-all">
                    <Plus size={14} />
                  </button>
                  <motion.button
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    onClick={() => assign(s)}
                    disabled={assigning === s.id || !amounts[s.id]}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold text-white transition-all disabled:opacity-40"
                    style={{ background: 'linear-gradient(135deg, #7c3aed, #06b6d4)' }}>
                    {assigning === s.id ? '…' : 'Assign'}
                  </motion.button>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </GlassCard>
    </DashboardLayout>
  )
}
