import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { Search, CreditCard, Plus, Minus, Gift, ExternalLink, CheckCircle2, XCircle } from 'lucide-react'
import { Link } from 'react-router-dom'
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
  const [transferRequests, setTransferRequests] = useState([])
  const [loadingRequests, setLoadingRequests] = useState(false)
  const [processingRequestId, setProcessingRequestId] = useState(null)
  const [previewSlip, setPreviewSlip] = useState(null)
  const [previewLoading, setPreviewLoading] = useState(false)
  const [previewError, setPreviewError] = useState('')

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

  const loadTransferRequests = async () => {
    setLoadingRequests(true)
    try {
      const res = await api.get('/admin/credit-transfer/requests', { params: { status: 'pending' } })
      setTransferRequests(res?.data?.data || [])
    } catch {
      toast.error('Failed to load bank transfer requests')
    } finally {
      setLoadingRequests(false)
    }
  }

  useEffect(() => {
    loadSellers()
    loadTransferRequests()
  }, [])

  useEffect(() => {
    return () => {
      if (previewSlip?.url?.startsWith('blob:')) {
        URL.revokeObjectURL(previewSlip.url)
      }
    }
  }, [previewSlip])

  const approveTransferRequest = async (requestId) => {
    setProcessingRequestId(requestId)
    try {
      await api.post(`/admin/credit-transfer/requests/${requestId}/approve`)
      toast.success('Request approved and credits assigned')
      await Promise.all([loadTransferRequests(), loadSellers()])
    } catch (e) {
      toast.error(e?.response?.data?.message || 'Approve failed')
    } finally {
      setProcessingRequestId(null)
    }
  }

  const rejectTransferRequest = async (requestId) => {
    const note = window.prompt('Enter rejection note for seller:')
    if (!note || !note.trim()) {
      toast.error('Rejection note is required')
      return
    }

    setProcessingRequestId(requestId)
    try {
      await api.post(`/admin/credit-transfer/requests/${requestId}/reject`, { admin_note: note.trim() })
      toast.success('Request rejected')
      await loadTransferRequests()
    } catch (e) {
      toast.error(e?.response?.data?.message || 'Reject failed')
    } finally {
      setProcessingRequestId(null)
    }
  }

  const openSlipPreview = async (req) => {
    setPreviewError('')
    setPreviewLoading(true)
    try {
      const res = await api.get(`/admin/credit-transfer/requests/${req.id}/slip`, {
        responseType: 'blob',
        headers: { Accept: 'image/*,*/*' },
      })

      const blob = res?.data
      if (!blob || !(blob instanceof Blob)) {
        throw new Error('Invalid file response')
      }

      const objectUrl = URL.createObjectURL(blob)
      setPreviewSlip({
        id: req.id,
        url: objectUrl,
        sellerName: req?.seller?.business_name || req?.seller?.name || 'Seller',
        sellerId: req?.seller_id,
      })
    } catch {
      setPreviewError('Unable to load slip preview. The file may be missing or inaccessible.')
      toast.error('Unable to load slip preview')
    } finally {
      setPreviewLoading(false)
    }
  }

  const closeSlipPreview = () => {
    if (previewSlip?.url?.startsWith('blob:')) {
      URL.revokeObjectURL(previewSlip.url)
    }
    setPreviewSlip(null)
    setPreviewError('')
  }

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

      <GlassCard className="p-4 mb-5" delay={0.12}>
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-white text-sm font-semibold">Pending Bank Transfer Credit Requests</h3>
          <span className="text-xs text-slate-400">{transferRequests.length} pending</span>
        </div>

        {loadingRequests ? (
          <div className="text-slate-400 text-sm py-4">Loading requests...</div>
        ) : transferRequests.length === 0 ? (
          <p className="text-slate-400 text-sm">No pending bank transfer requests.</p>
        ) : (
          <div className="space-y-3">
            {transferRequests.map((req) => (
              <div key={req.id} className="rounded-xl p-3" style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)' }}>
                <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-white">
                      {req?.seller?.business_name || req?.seller?.name || 'Seller'}
                      <span className="text-slate-400 font-normal"> (ID: {req.seller_id})</span>
                    </p>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Package: {req.requested_package_name || '-'} | Credits: {req.requested_total_credits || 0} | Price: LKR {Number(req.requested_price || 0).toLocaleString()}
                    </p>
                    {req.seller_note && <p className="text-xs text-slate-300 mt-1">Seller Note: {req.seller_note}</p>}
                    <button
                      type="button"
                      onClick={() => openSlipPreview(req)}
                      className="inline-flex items-center gap-1 text-xs mt-2"
                      style={{ color: '#93c5fd' }}
                    >
                      View Slip <ExternalLink size={12} />
                    </button>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    <Link to={`/admin/sellers/${req.seller_id}`}
                      className="px-3 py-1.5 rounded text-xs font-semibold inline-flex items-center gap-1"
                      style={{ background: 'rgba(96,165,250,0.12)', color: '#93c5fd', border: '1px solid rgba(96,165,250,0.25)' }}>
                      Seller Profile <ExternalLink size={12} />
                    </Link>
                    <button
                      onClick={() => approveTransferRequest(req.id)}
                      disabled={processingRequestId === req.id}
                      className="px-3 py-1.5 rounded text-xs font-semibold inline-flex items-center gap-1 text-white disabled:opacity-50"
                      style={{ background: 'linear-gradient(135deg,#16a34a,#059669)' }}
                    >
                      <CheckCircle2 size={12} /> Approve
                    </button>
                    <button
                      onClick={() => rejectTransferRequest(req.id)}
                      disabled={processingRequestId === req.id}
                      className="px-3 py-1.5 rounded text-xs font-semibold inline-flex items-center gap-1 text-white disabled:opacity-50"
                      style={{ background: 'linear-gradient(135deg,#ef4444,#dc2626)' }}
                    >
                      <XCircle size={12} /> Reject
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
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

      {(previewSlip || previewLoading || previewError) && (
        <div
          className="fixed inset-0 z-[999] bg-black/90 flex flex-col"
          onClick={closeSlipPreview}
        >
          <div
            className="flex items-center justify-between px-4 py-3 border-b border-white/15"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <p className="text-white text-sm font-semibold">Bank Slip Preview</p>
              {previewSlip && (
                <p className="text-slate-300 text-xs">
                  {previewSlip.sellerName} (ID: {previewSlip.sellerId})
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={closeSlipPreview}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold"
              style={{ background: 'rgba(255,255,255,0.12)', color: '#fff' }}
            >
              Close
            </button>
          </div>

          <div className="flex-1 flex items-center justify-center p-4" onClick={(e) => e.stopPropagation()}>
            {previewLoading ? (
              <p className="text-slate-300 text-sm">Loading slip...</p>
            ) : previewError ? (
              <p className="text-rose-300 text-sm">{previewError}</p>
            ) : (
              <img
                src={previewSlip.url}
                alt="Bank transfer slip"
                className="max-w-full max-h-full object-contain rounded-lg"
                onError={() => setPreviewError('Preview failed. This format may not be supported by your browser (for example HEIC).')}
              />
            )}
          </div>
        </div>
      )}
    </DashboardLayout>
  )
}
