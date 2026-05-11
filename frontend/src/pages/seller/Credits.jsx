import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { CreditCard, History, TrendingUp, ShoppingCart, Gift, AlertTriangle, CheckCircle, X, Clock, Zap, ShieldAlert } from 'lucide-react'
import toast from 'react-hot-toast'
import { useSearchParams, useNavigate } from 'react-router-dom'
import { useSelector, useDispatch } from 'react-redux'
import DashboardLayout from '@/components/layout/DashboardLayout'
import { StatCard, GlassCard } from '@/components/ui/Cards'
import { setUser } from '@/store/slices/authSlice'
import api from '@/utils/api'
import { KycBlockModal } from '@/hooks/useKycGate'

const COLORS = [
  { ring: 'rgba(124,58,237,0.4)',  bg: 'rgba(124,58,237,0.08)',  text: '#a78bfa', btn: 'linear-gradient(135deg,#7c3aed,#6d28d9)' },
  { ring: 'rgba(6,182,212,0.4)',   bg: 'rgba(6,182,212,0.08)',   text: '#22d3ee', btn: 'linear-gradient(135deg,#06b6d4,#0891b2)' },
  { ring: 'rgba(16,185,129,0.4)',  bg: 'rgba(16,185,129,0.08)',  text: '#34d399', btn: 'linear-gradient(135deg,#10b981,#059669)' },
  { ring: 'rgba(245,158,11,0.4)',  bg: 'rgba(245,158,11,0.08)',  text: '#fbbf24', btn: 'linear-gradient(135deg,#f59e0b,#d97706)' },
  { ring: 'rgba(244,63,94,0.4)',   bg: 'rgba(244,63,94,0.08)',   text: '#fb7185', btn: 'linear-gradient(135deg,#f43f5e,#e11d48)' },
  { ring: 'rgba(14,165,233,0.4)',  bg: 'rgba(14,165,233,0.08)',  text: '#38bdf8', btn: 'linear-gradient(135deg,#0ea5e9,#0284c7)' },
]

const ALLOWED_BANK_SLIP_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/heic', 'image/heif']
const ALLOWED_BANK_SLIP_EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp', 'heic', 'heif']
const MAX_BANK_SLIP_BYTES = 10 * 1024 * 1024

function getApiErrorMessage(error, fallback) {
  const response = error?.response?.data
  const validation = response?.errors && typeof response.errors === 'object'
    ? Object.values(response.errors).flat().filter(Boolean)
    : []

  if (validation.length) {
    return validation[0]
  }

  return response?.message || fallback
}

function ExpiryBadge({ expiresAt }) {
  if (!expiresAt) return null
  const date = new Date(expiresAt)
  const now  = new Date()
  const diff = Math.ceil((date - now) / (1000 * 60 * 60 * 24))
  if (diff < 0) return <span className="text-xs text-rose-400 font-medium">Expired</span>
  if (diff <= 3) return <span className="text-xs text-amber-400 font-medium">Expires in {diff}d</span>
  return <span className="text-xs text-slate-500">{date.toLocaleDateString('en-LK')}</span>
}

function txnColor(type) {
  if (type === 'order_deduction') return 'text-rose-400'
  if (type === 'refund')          return 'text-cyan-400'
  if (type === 'purchase')        return 'text-emerald-400'
  if (type === 'adjustment')      return 'text-amber-400'
  return 'text-emerald-400'
}

export default function Credits() {
  const dispatch = useDispatch()
  const navigate = useNavigate()
  const { user } = useSelector((s) => s.auth)
  const isApproved = user?.seller_is_approved
  const [kycBlock, setKycBlock] = useState(!isApproved)
  const [balance, setBalance]               = useState(user?.credit?.balance ?? 0)

  // Sync balance from Redux in real-time whenever credit changes after order creation
  useEffect(() => {
    setBalance(user?.credit?.balance ?? 0)
  }, [user?.credit?.balance])
  const [txns, setTxns]                     = useState([])
  const [batches, setBatches]               = useState([])
  const [packages, setPackages]             = useState([])
  const [paymentEnabled, setPaymentEnabled] = useState(false)
  const [paymentMessage, setPaymentMessage] = useState(null)
  const [sellerApproved, setSellerApproved] = useState(true)
  const [freeExpiryDays, setFreeExpiryDays] = useState(7)
  const [purchasedExpiryDays, setPurchasedExpiryDays] = useState(90)
  const [loading, setLoading]               = useState(true)
  const [purchasing, setPurchasing]         = useState(null)
  const [bankTransferFor, setBankTransferFor] = useState(null)
  const [bankTransferFiles, setBankTransferFiles] = useState({})
  const [submittingBankTransfer, setSubmittingBankTransfer] = useState(null)
  const [latestBankTransferRequest, setLatestBankTransferRequest] = useState(null)
  const [payAlert, setPayAlert]             = useState(null)
  const payFormRef                          = useRef(null)
  const [payFormData, setPayFormData]       = useState(null)
  const [searchParams, setSearchParams]     = useSearchParams()

  useEffect(() => {
    const payment = searchParams.get('payment')
    if (payment === 'success')   { setPayAlert('success');   setSearchParams({}) }
    if (payment === 'cancelled') { setPayAlert('cancelled'); setSearchParams({}) }
  }, [])

  useEffect(() => { loadData() }, [])

  const loadData = async () => {
    try {
      const pkgRes = await api.get('/seller/credits/packages').catch(() => ({ data: {} }))
      setPackages(pkgRes.data.packages || [])
      setPaymentEnabled(pkgRes.data.payment_enabled ?? false)
      setPaymentMessage(pkgRes.data.payment_message ?? null)
      setSellerApproved(pkgRes.data.seller_approved ?? true)
      setFreeExpiryDays(pkgRes.data.free_credit_expiry_days ?? 7)
      setPurchasedExpiryDays(pkgRes.data.purchased_credit_expiry_days ?? 90)

      const [meRes, txnRes, batchRes, bankReqRes] = await Promise.all([
        api.get('/auth/me').catch(() => ({ data: {} })),
        api.get('/seller/credits/transactions').catch(() => ({ data: { data: [] } })),
        api.get('/seller/credits/batches').catch(() => ({ data: [] })),
        api.get('/seller/credits/bank-transfer/request').catch(() => ({ data: null })),
      ])
      const freshUser = meRes.data
      if (freshUser?.id) {
        dispatch(setUser(freshUser))
        setBalance(freshUser.credit?.balance ?? 0)
      }
      setTxns(txnRes.data.data || [])
      setBatches(Array.isArray(batchRes.data) ? batchRes.data : [])
      setLatestBankTransferRequest(bankReqRes?.data || null)
    } finally {
      setLoading(false)
    }
  }

  const submitBankTransferRequest = async (pkg) => {
    if (!isApproved) { setKycBlock(true); return }

    const file = bankTransferFiles[pkg.id]
    if (!file) {
      toast.error('Please attach a bank slip image first')
      return
    }

    setSubmittingBankTransfer(pkg.id)
    try {
      const form = new FormData()
      form.append('package_id', String(pkg.id))
      form.append('slip', file)

      const res = await api.post('/seller/credits/bank-transfer/request', form, {
        headers: {
          Accept: 'application/json',
          'Content-Type': 'multipart/form-data',
        },
      })

      setLatestBankTransferRequest(res?.data?.request || null)
      setBankTransferFiles((prev) => {
        const next = { ...prev }
        delete next[pkg.id]
        return next
      })
      toast.success(res?.data?.message || 'Bank transfer request sent to admin')
    } catch (e) {
      toast.error(getApiErrorMessage(e, 'Failed to submit bank transfer request'))
    } finally {
      setSubmittingBankTransfer(null)
    }
  }

  const handleBankSlipChange = (pkgId, file) => {
    if (!file) {
      setBankTransferFiles((prev) => ({ ...prev, [pkgId]: null }))
      return
    }

    const fileName = String(file.name || '').toLowerCase()
    const fileExt = fileName.includes('.') ? fileName.split('.').pop() : ''
    const typeAllowed = ALLOWED_BANK_SLIP_TYPES.includes(file.type)
    const extAllowed = ALLOWED_BANK_SLIP_EXTENSIONS.includes(fileExt)

    if (!typeAllowed && !extAllowed) {
      toast.error('Bank slip must be JPG, PNG, WebP, or HEIC')
      return
    }

    if (file.size > MAX_BANK_SLIP_BYTES) {
      toast.error('Bank slip image must be 10 MB or smaller')
      return
    }

    setBankTransferFiles((prev) => ({ ...prev, [pkgId]: file }))
  }

  const purchasePackage = async (pkg) => {
    if (!isApproved) { setKycBlock(true); return }
    if (!paymentEnabled) return
    setPurchasing(pkg.id)
    try {
      const res = await api.post('/seller/credits/payment/initiate', { package_id: pkg.id })
      const d   = res.data
      if (d.error) { toast.error(d.message || 'Payment error'); return }
      setPayFormData(d)
      setTimeout(() => payFormRef.current?.submit(), 100)
    } catch (e) {
      toast.error(e?.response?.data?.message || 'Failed to initiate payment')
    } finally {
      setPurchasing(null)
    }
  }

  const totalPurchased = txns.filter(t => t.amount > 0).reduce((s, t) => s + t.amount, 0)
  const totalUsed      = txns.filter(t => t.amount < 0).reduce((s, t) => s + Math.abs(t.amount), 0)

  // Find soonest expiring active batch
  const nextExpiry = batches
    .filter(b => b.expires_at)
    .sort((a, b) => new Date(a.expires_at) - new Date(b.expires_at))[0]

  return (
    <DashboardLayout>
      <KycBlockModal show={kycBlock} onClose={() => setKycBlock(false)} />
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-white font-display">Subscriptions & Credits</h1>
        <p className="text-slate-400 text-sm mt-0.5">Manage your prepaid order credits</p>
      </div>

      {/* Payment alerts */}
      {payAlert === 'success' && (
        <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}
          className="flex items-center justify-between gap-3 rounded-xl p-4 mb-5"
          style={{ background: 'rgba(16,185,129,0.12)', border: '1px solid rgba(16,185,129,0.3)' }}>
          <div className="flex items-center gap-2">
            <CheckCircle size={18} className="text-emerald-400 flex-shrink-0" />
            <span className="text-emerald-300 text-sm font-medium">Payment successful! Credits have been added to your account.</span>
          </div>
          <button onClick={() => setPayAlert(null)}><X size={16} className="text-slate-400" /></button>
        </motion.div>
      )}
      {payAlert === 'cancelled' && (
        <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}
          className="flex items-center justify-between gap-3 rounded-xl p-4 mb-5"
          style={{ background: 'rgba(245,158,11,0.12)', border: '1px solid rgba(245,158,11,0.3)' }}>
          <div className="flex items-center gap-2">
            <AlertTriangle size={18} className="text-amber-400 flex-shrink-0" />
            <span className="text-amber-300 text-sm font-medium">Payment was cancelled. No credits were deducted.</span>
          </div>
          <button onClick={() => setPayAlert(null)}><X size={16} className="text-slate-400" /></button>
        </motion.div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 mb-6">
        <StatCard title="Current Balance" value={balance}        icon={CreditCard}   color="purple"  delay={0} />
        <StatCard title="Total Received"  value={totalPurchased} icon={ShoppingCart} color="cyan"    delay={0.1} />
        <StatCard title="Total Used"      value={totalUsed}      icon={TrendingUp}   color="emerald" delay={0.2} />
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}
          className="rounded-2xl p-4 flex flex-col justify-between"
          style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.07)' }}>
          <div className="flex items-center gap-2 mb-2">
            <Clock size={16} className="text-amber-400" />
            <span className="text-xs text-slate-400 uppercase tracking-wide">Next Expiry</span>
          </div>
          {nextExpiry ? (
            <div>
              <p className="text-lg font-bold text-white">{nextExpiry.amount} credits</p>
              <ExpiryBadge expiresAt={nextExpiry.expires_at} />
            </div>
          ) : (
            <p className="text-sm text-slate-500">No expiring credits</p>
          )}
        </motion.div>
      </div>

      {/* Active credit batches — FIFO breakdown */}
      {batches.length > 0 && (
        <GlassCard className="p-6 mb-6" delay={0.05}>
          <h3 className="text-white font-semibold mb-1 flex items-center gap-2">
            <Clock size={16} className="text-amber-400" /> Active Credit Batches
          </h3>
          <p className="text-slate-400 text-xs mb-4">Credits are used in FIFO order — soonest expiring first</p>
          <div className="space-y-2">
            {batches.map((b, i) => {
              const isExpiringSoon = b.expires_at && Math.ceil((new Date(b.expires_at) - new Date()) / 86400000) <= 3
              const isFree = b.type === 'free_assign'
              return (
                <motion.div key={b.id}
                  initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.04 }}
                  className="flex items-center justify-between p-3 rounded-xl"
                  style={{
                    background: isExpiringSoon ? 'rgba(245,158,11,0.08)' : 'rgba(255,255,255,0.03)',
                    border: `1px solid ${isExpiringSoon ? 'rgba(245,158,11,0.25)' : 'rgba(255,255,255,0.06)'}`,
                  }}>
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
                      style={{ background: isFree ? 'rgba(16,185,129,0.15)' : 'rgba(124,58,237,0.15)' }}>
                      {isFree ? <Gift size={14} className="text-emerald-400" /> : <CreditCard size={14} className="text-violet-400" />}
                    </div>
                    <div>
                      <p className="text-sm font-medium text-white">
                        {isFree ? 'Free Credits' : 'Purchased Credits'}
                        {i === 0 && <span className="ml-2 text-xs px-1.5 py-0.5 rounded-full bg-amber-500/20 text-amber-400">Next to use</span>}
                      </p>
                      <p className="text-xs text-slate-400">{b.note}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-lg font-bold text-white">{b.remaining}</p>
                    <p className="text-xs text-slate-500">remaining</p>
                    {b.expires_at
                      ? <ExpiryBadge expiresAt={b.expires_at} />
                      : <span className="text-xs text-slate-500">No expiry</span>
                    }
                  </div>
                </motion.div>
              )
            })}
          </div>
        </GlassCard>
      )}

      {/* Payment unavailable banner */}
      {paymentMessage && (
        <div className="flex items-start gap-3 rounded-xl p-4 mb-5"
          style={{ background: 'rgba(245,158,11,0.10)', border: '1px solid rgba(245,158,11,0.25)' }}>
          <AlertTriangle size={18} className="text-amber-400 flex-shrink-0 mt-0.5" />
          <div>
            <p className="text-amber-300 text-sm font-medium">
              {sellerApproved ? 'Credit Purchase Unavailable' : 'Approval Required'}
            </p>
            <p className="text-amber-200/70 text-xs mt-0.5">{paymentMessage}</p>
          </div>
        </div>
      )}

      {/* Credit packages */}
      <GlassCard className="p-6 mb-6" delay={0.1}>
        <div className="flex items-center justify-between mb-1">
          <h3 className="text-white font-semibold text-lg">Purchase Credits</h3>
          <div className="flex items-center gap-1.5 text-xs text-slate-400">
            <Zap size={12} className="text-amber-400" />
            Free credits expire in {freeExpiryDays} days · Purchased expire in {purchasedExpiryDays} days
          </div>
        </div>
        <p className="text-slate-400 text-sm mb-5">1 credit = 1 order. Select a package below.</p>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[...Array(3)].map((_, i) => <div key={i} className="shimmer h-52 rounded-xl" />)}
          </div>
        ) : packages.length === 0 ? (
          <div className="text-center py-12">
            <Gift size={40} className="text-slate-600 mx-auto mb-3" />
            <p className="text-slate-400 text-sm">No credit packages available yet.</p>
            <p className="text-slate-500 text-xs mt-1">Contact admin to set up credit packages.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {packages.map((pkg, i) => {
              const c = COLORS[i % COLORS.length]
              return (
                <motion.div key={pkg.id}
                  initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.1 + i * 0.06 }} whileHover={{ y: -3, scale: 1.01 }}
                  className="rounded-xl p-5 relative overflow-hidden"
                  style={{ background: c.bg, border: `1px solid ${pkg.popular ? c.ring : 'rgba(255,255,255,0.07)'}`,
                           boxShadow: pkg.popular ? `0 0 24px ${c.ring}` : 'none' }}>
                  {pkg.popular && (
                    <div className="absolute top-3 right-3 text-xs font-bold px-2 py-0.5 rounded-full text-white"
                      style={{ background: c.btn }}>Most Popular</div>
                  )}
                  <p className="text-slate-400 text-xs uppercase tracking-wide mb-1">{pkg.label}</p>
                  <div className="flex items-end gap-1 mb-0.5">
                    <p className="text-3xl font-bold text-white font-display">{pkg.credits}</p>
                    {pkg.bonus_credits > 0 && (
                      <span className="text-emerald-400 text-sm font-bold mb-1">+{pkg.bonus_credits}</span>
                    )}
                  </div>
                  <p className="text-slate-400 text-xs mb-3">
                    {pkg.bonus_credits > 0 ? `${pkg.total_credits} total credits` : 'credits'}
                  </p>
                  <p className="text-xl font-bold mb-0.5" style={{ color: c.text }}>
                    LKR {pkg.price.toLocaleString()}
                  </p>
                  <p className="text-slate-500 text-xs mb-1">≈ LKR {Math.round(pkg.price / pkg.credits)} per credit</p>
                  <div className="flex items-center gap-1 mb-4">
                    <Clock size={10} className="text-slate-500" />
                    <p className="text-slate-500 text-xs">Expires in {pkg.expiry_days} days</p>
                  </div>
                  {pkg.description && (
                    <p className="text-slate-400 text-xs mb-3">{pkg.description}</p>
                  )}
                  <div className="space-y-2">
                    <motion.button
                      onClick={() => purchasePackage(pkg)}
                      disabled={purchasing === pkg.id || !paymentEnabled}
                      whileTap={{ scale: 0.97 }}
                      className="w-full py-2.5 rounded-lg text-white text-sm font-semibold disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                      style={{ background: paymentEnabled ? c.btn : 'rgba(255,255,255,0.08)' }}>
                      {purchasing === pkg.id ? 'Redirecting to PayHere...' : paymentEnabled ? 'Online Payment' : sellerApproved ? 'Unavailable' : 'Approval Needed'}
                    </motion.button>

                    <button
                      type="button"
                      onClick={() => setBankTransferFor((prev) => (prev === pkg.id ? null : pkg.id))}
                      className="w-full py-2.5 rounded-lg text-sm font-semibold transition-all"
                      style={{
                        color: '#e2e8f0',
                        background: 'rgba(255,255,255,0.06)',
                        border: '1px solid rgba(255,255,255,0.15)',
                      }}
                    >
                      Direct Bank Transfer
                    </button>

                    {bankTransferFor === pkg.id && (
                      <div
                        className="rounded-lg p-3 text-xs"
                        style={{
                          background: 'rgba(15,23,42,0.55)',
                          border: '1px solid rgba(148,163,184,0.25)',
                          color: '#e2e8f0',
                        }}
                      >
                        <p className="font-semibold">Captain Ceylon (Pvt) Ltd</p>
                        <p>1000892558</p>
                        <p>Commercial bank</p>
                        <p>Katubedda</p>

                        <div className="mt-3">
                          <label className="block text-[11px] mb-1 text-slate-300">Attach Bank Slip Image</label>
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/jpg,image/webp,image/heic,image/heif,.heic,.heif"
                            onChange={(e) => {
                              const file = e.target.files?.[0]
                              handleBankSlipChange(pkg.id, file)
                            }}
                            className="w-full text-[11px]"
                          />
                        </div>

                        <button
                          type="button"
                          onClick={() => submitBankTransferRequest(pkg)}
                          disabled={submittingBankTransfer === pkg.id || !bankTransferFiles[pkg.id]}
                          className="mt-3 w-full py-2 rounded-lg text-xs font-semibold text-white disabled:opacity-50 disabled:cursor-not-allowed"
                          style={{ background: 'linear-gradient(135deg,#0ea5e9,#0284c7)' }}
                        >
                          {submittingBankTransfer === pkg.id ? 'Sending...' : 'Send to Admin'}
                        </button>

                        {latestBankTransferRequest && latestBankTransferRequest.package_id === pkg.id && (
                          <p className="mt-2 text-[11px] text-slate-300">
                            Latest request status: <span className="font-semibold uppercase">{latestBankTransferRequest.status}</span>
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                </motion.div>
              )
            })}
          </div>
        )}
      </GlassCard>

      {/* Transaction history */}
      <GlassCard className="p-6" delay={0.2}>
        <h3 className="text-white font-semibold mb-4 flex items-center gap-2">
          <History size={18} className="text-violet-400" /> Transaction History
        </h3>
        {loading ? (
          <div className="space-y-2">{[...Array(4)].map((_, i) => <div key={i} className="shimmer h-14 rounded-xl" />)}</div>
        ) : txns.length === 0 ? (
          <p className="text-slate-400 text-sm text-center py-8">No transactions yet</p>
        ) : (
          <div className="space-y-2">
            {txns.map((t, i) => (
              <motion.div key={t.id} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.02 }} className="flex items-center justify-between p-3 rounded-xl"
                style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.04)' }}>
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-white font-medium capitalize">{t.type.replace(/_/g, ' ')}</p>
                  <p className="text-xs text-slate-400 truncate">{t.note}</p>
                  <p className="text-xs text-slate-500">{new Date(t.created_at).toLocaleDateString('en-LK')}</p>
                </div>
                <div className="text-right ml-3 flex-shrink-0">
                  <p className={`text-base font-bold ${txnColor(t.type)}`}>
                    {t.amount > 0 ? `+${t.amount}` : t.amount}
                  </p>
                  <p className="text-xs text-slate-400">Bal: {t.balance_after}</p>
                  {t.expires_at && <ExpiryBadge expiresAt={t.expires_at} />}
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </GlassCard>

      {/* Hidden PayHere form */}
      {payFormData && (
        <form ref={payFormRef} method="POST" action={payFormData.payhere_url} className="hidden">
          {['merchant_id','return_url','cancel_url','notify_url','order_id','items',
            'currency','amount','hash','first_name','last_name','email','phone','address','city','country',
          ].map(k => <input key={k} type="hidden" name={k} value={payFormData[k] ?? ''} />)}
        </form>
      )}
    </DashboardLayout>
  )
}
