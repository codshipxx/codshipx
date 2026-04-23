import { useEffect, useState, useRef, useCallback } from 'react'
import { Link } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Search, Shield, Star, MapPin, Package, TrendingUp,
  Zap, Users, CheckCircle, ChevronRight, Award, BarChart2,
  Truck, Globe, ArrowRight, Filter, ChevronLeft, Phone,
  MessageSquare, AlertTriangle, RefreshCw, ThumbsUp,
} from 'lucide-react'
import api from '@/utils/api'
import Navbar from '@/components/layout/Navbar'

const fadeUp = (delay = 0) => ({
  initial: { opacity: 0, y: 30 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true },
  transition: { duration: 0.6, delay, ease: [0.16, 1, 0.3, 1] },
})

const CATEGORIES = [
  'All', 'Fashion & Clothing', 'Electronics & Gadgets', 'Beauty & Health',
  'Home & Kitchen', 'Kids & Baby', 'Sports & Fitness', 'Food & Organic', 'Automotive',
]

const FEATURES = [
  { icon: Shield,     title: 'KYC Verified',       desc: 'Every seller is identity-verified before listing.' },
  { icon: TrendingUp, title: 'Performance Scored',  desc: 'Real delivery metrics — not fake reviews.' },
  { icon: Award,      title: 'Badge System',        desc: 'Elite, Top Seller, Trusted & Verified tiers.' },
  { icon: Truck,      title: 'COD Integrated',      desc: 'Direct cash-on-delivery logistics tracking.' },
  { icon: BarChart2,  title: 'Live Analytics',      desc: 'Transparent delivery & return rate data.' },
  { icon: Globe,      title: '25 Districts',        desc: 'Covering all major districts across Sri Lanka.' },
]

const STATS = [
  { label: 'Verified Sellers', value: '500+', color: '#98CC40' },
  { label: 'Orders Processed', value: '50K+', color: '#38bdf8' },
  { label: 'Success Rate',     value: '94%',  color: '#34d399' },
  { label: 'Districts',        value: '25',   color: '#fb923c' },
]

const badgeConfig = {
  elite:      { label: 'Elite',      color: '#fbbf24', bg: 'rgba(245,158,11,0.15)',  icon: '👑' },
  top_seller: { label: 'Top Seller', color: '#98CC40', bg: 'rgba(152,204,64,0.15)', icon: '🏆' },
  trusted:    { label: 'Trusted',    color: '#34d399', bg: 'rgba(16,185,129,0.15)',  icon: '✅' },
  verified:   { label: 'Verified',   color: '#38bdf8', bg: 'rgba(56,189,248,0.15)',  icon: '🔵' },
}

function SellerCard({ s, index, onSelect }) {
  const badge    = badgeConfig[s.badge_level] || badgeConfig.verified
  const initials = (s.business_name || s.seller_name || '?').charAt(0).toUpperCase()
  return (
    <motion.div
      initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ delay: (index % 6) * 0.06, duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
      whileHover={{ y: -5, scale: 1.01 }}
      onClick={() => onSelect && onSelect(s)}
      className="glass-card relative overflow-hidden group cursor-pointer"
    >
      <div
        className="absolute top-0 left-0 right-0 h-0.5 opacity-0 group-hover:opacity-100 transition-opacity duration-300"
        style={{ background: `linear-gradient(90deg, transparent, ${badge.color}, transparent)` }}
      />
      <div className="relative p-5">
        <div className="flex items-start justify-between mb-4">
          <div className="flex items-center gap-3">
            <div
              className="w-12 h-12 rounded-xl flex items-center justify-center text-xl font-bold text-white flex-shrink-0"
              style={{ background: 'linear-gradient(135deg, #101D38, #98CC40)' }}
            >
              {initials}
            </div>
            <div className="min-w-0">
              <h3 className="text-white font-semibold text-sm truncate">{s.business_name || s.seller_name}</h3>
              {s.district && (
                <p className="text-slate-400 text-xs flex items-center gap-1 mt-0.5">
                  <MapPin size={9} className="flex-shrink-0" />{s.district}
                </p>
              )}
            </div>
          </div>
          <span className="text-lg flex-shrink-0">{badge.icon}</span>
        </div>
        {s.category && <p className="text-xs text-slate-500 mb-3 truncate">{s.category}</p>}
        <div className="flex items-center gap-2 mb-4">
          <span className="text-xs font-semibold px-2.5 py-1 rounded-full" style={{ background: badge.bg, color: badge.color }}>
            {badge.label}
          </span>
        </div>
        <div className="grid grid-cols-3 gap-2 mb-4">
          <div className="text-center p-2 rounded-lg" style={{ background: 'rgba(255,255,255,0.04)' }}>
            <p className="text-sm font-bold" style={{ color: '#98CC40' }}>{Number(s.delivery_rate || 0).toFixed(0)}%</p>
            <p className="text-xs text-slate-500 mt-0.5">Delivery</p>
          </div>
          <div className="text-center p-2 rounded-lg" style={{ background: 'rgba(255,255,255,0.04)' }}>
            <p className="text-sm font-bold" style={{ color: '#38bdf8' }}>{Number(s.score || 0).toFixed(0)}</p>
            <p className="text-xs text-slate-500 mt-0.5">Score</p>
          </div>
          <div className="text-center p-2 rounded-lg" style={{ background: 'rgba(255,255,255,0.04)' }}>
            <p className="text-sm font-bold text-white">{s.total_orders || 0}</p>
            <p className="text-xs text-slate-500 mt-0.5">Orders</p>
          </div>
        </div>
        {s.description && <p className="text-xs text-slate-400 line-clamp-2 mb-3">{s.description}</p>}
        <div className="flex items-center justify-between pt-3 border-t border-white/5">
          <div className="flex">
            {[...Array(5)].map((_, i) => (
              <Star key={i} size={11}
                className={i < Math.round((s.score || 0) / 20) ? 'fill-amber-400 text-amber-400' : 'text-slate-700'}
              />
            ))}
          </div>
          <span className="text-xs flex items-center gap-1 font-medium group-hover:gap-2 transition-all" style={{ color: '#98CC40' }}>
            View <ChevronRight size={11} />
          </span>
        </div>
      </div>
    </motion.div>
  )
}

function TopSellersSlider({ title, sellers, color }) {
  const [idx, setIdx] = useState(0)
  const timer = useRef(null)
  const next = useCallback(() => setIdx(i => (i + 1) % sellers.length), [sellers.length])
  const prev = () => setIdx(i => (i - 1 + sellers.length) % sellers.length)

  useEffect(() => {
    if (sellers.length < 2) return
    timer.current = setInterval(next, 3500)
    return () => clearInterval(timer.current)
  }, [next, sellers.length])

  if (!sellers.length) return null

  const s      = sellers[idx]
  const initials = (s.business_name || '?').charAt(0).toUpperCase()
  const stars  = Math.min(5, Math.round(s.avg_rating || (s.score / 20) || 0))

  return (
    <div className="glass-card p-5 flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-white">{title}</h3>
        <div className="flex items-center gap-1">
          <button onClick={prev} className="w-6 h-6 rounded-md flex items-center justify-center hover:bg-white/10 transition-colors text-slate-400">
            <ChevronLeft size={14} />
          </button>
          <button onClick={next} className="w-6 h-6 rounded-md flex items-center justify-center hover:bg-white/10 transition-colors text-slate-400">
            <ChevronRight size={14} />
          </button>
        </div>
      </div>
      <AnimatePresence mode="wait">
        <motion.div
          key={idx}
          initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -20 }} transition={{ duration: 0.3 }}
          className="flex items-center gap-3"
        >
          <div
            className="w-14 h-14 rounded-xl flex items-center justify-center text-2xl font-bold text-white flex-shrink-0"
            style={{ background: `linear-gradient(135deg, #101D38, ${color})` }}
          >
            {initials}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-white font-semibold text-sm truncate">{s.business_name}</p>
            {s.district && <p className="text-slate-400 text-xs flex items-center gap-1"><MapPin size={9} />{s.district}</p>}
            <div className="flex items-center gap-1 mt-1">
              {[...Array(5)].map((_, i) => (
                <Star key={i} size={10} className={i < stars ? 'fill-amber-400 text-amber-400' : 'text-slate-700'} />
              ))}
              <span className="text-xs text-slate-500 ml-1">
                {stars > 0 ? (s.avg_rating || (s.score / 20))?.toFixed(1) : 'No ratings'}
              </span>
            </div>
          </div>
          <div className="text-right flex-shrink-0">
            <p className="text-sm font-bold" style={{ color }}>{Number(s.delivery_rate || 0).toFixed(0)}%</p>
            <p className="text-xs text-slate-500">delivery</p>
          </div>
        </motion.div>
      </AnimatePresence>
      <div className="flex items-center justify-center gap-1.5">
        {sellers.map((_, i) => (
          <button key={i} onClick={() => setIdx(i)} className="rounded-full transition-all"
            style={{ width: i === idx ? 16 : 6, height: 6, background: i === idx ? color : 'rgba(255,255,255,0.15)' }}
          />
        ))}
      </div>
    </div>
  )
}

function SellerLookup() {
  const [clientId, setClientId] = useState('')
  const [result, setResult]     = useState(null)
  const [loading, setLoading]   = useState(false)
  const [error, setError]       = useState('')

  const lookup = async () => {
    if (!clientId.trim()) { setError('Enter a Client ID'); return }
    setError(''); setLoading(true); setResult(null)
    try {
      const r = await api.get(`/public/seller/${clientId.trim()}`)
      setResult(r.data)
    } catch { setError('Seller not found for this Client ID') }
    finally { setLoading(false) }
  }

  return (
    <div className="glass-card p-6 sm:p-8">
      <div className="flex items-center gap-3 mb-6">
        <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
          style={{ background: 'rgba(56,189,248,0.15)', border: '1px solid rgba(56,189,248,0.3)' }}>
          <Search size={18} className="text-sky-400" />
        </div>
        <div>
          <h3 className="text-white font-bold text-lg">Seller Lookup</h3>
          <p className="text-slate-400 text-sm">Find a seller by their CODShipX Client ID</p>
        </div>
      </div>
      <div className="flex gap-2 mb-4">
        <input value={clientId} onChange={e => setClientId(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && lookup()}
          placeholder="e.g. CX-001234" className="input-dark flex-1" />
        <motion.button whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}
          onClick={lookup} disabled={loading}
          className="btn-primary px-5 rounded-xl font-semibold text-white flex items-center gap-2 whitespace-nowrap">
          {loading ? <RefreshCw size={16} className="animate-spin" /> : <Search size={16} />}
          {loading ? '' : 'Search'}
        </motion.button>
      </div>
      {error && <p className="text-sm mb-4" style={{ color: '#fca5a5' }}>{error}</p>}
      {result && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
          className="rounded-xl p-4 space-y-3"
          style={{ background: 'rgba(152,204,64,0.06)', border: '1px solid rgba(152,204,64,0.2)' }}>
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl flex items-center justify-center text-xl font-bold text-white"
              style={{ background: 'linear-gradient(135deg, #101D38, #98CC40)' }}>
              {(result.business_name || result.name || '?').charAt(0).toUpperCase()}
            </div>
            <div>
              <p className="text-white font-semibold">{result.business_name || result.name}</p>
              {result.district && <p className="text-slate-400 text-xs flex items-center gap-1"><MapPin size={9} />{result.district}</p>}
            </div>
            {result.kyc_verified && (
              <span className="ml-auto flex items-center gap-1 text-xs font-medium px-2.5 py-1 rounded-full"
                style={{ background: 'rgba(52,211,153,0.15)', color: '#34d399', border: '1px solid rgba(52,211,153,0.3)' }}>
                <CheckCircle size={11} /> KYC Verified
              </span>
            )}
          </div>
          <div className="grid grid-cols-3 gap-2">
            {[
              ['Delivery', `${Number(result.score?.delivery_rate || 0).toFixed(0)}%`, '#98CC40'],
              ['Score',    Number(result.score?.score || 0).toFixed(0),               '#38bdf8'],
              ['Reviews',  result.review_count || 0,                                  '#fbbf24'],
            ].map(([label, val, color]) => (
              <div key={label} className="text-center p-2 rounded-lg" style={{ background: 'rgba(255,255,255,0.04)' }}>
                <p className="text-sm font-bold" style={{ color }}>{val}</p>
                <p className="text-xs text-slate-500 mt-0.5">{label}</p>
              </div>
            ))}
          </div>
        </motion.div>
      )}
    </div>
  )
}

function CxReviewSection() {
  const [step, setStep]        = useState('mobile')
  const [mobile, setMobile]    = useState('')
  const [otp, setOtp]          = useState('')
  const [sellerId, setSellerId] = useState('')
  const [type, setType]        = useState('review')
  const [rating, setRating]    = useState(5)
  const [message, setMessage]  = useState('')
  const [cxName, setCxName]    = useState('')
  const [error, setError]      = useState('')
  const [loading, setLoading]  = useState(false)
  const [sellers, setSellers]  = useState([])

  useEffect(() => {
    api.get('/directory').then(r => setSellers(r.data.data || [])).catch(() => {})
  }, [])

  const sendOtp = async () => {
    if (!mobile || mobile.length < 9) { setError('Enter a valid mobile number'); return }
    setError(''); setLoading(true)
    try { await api.post('/public/cx/otp/send', { mobile }); setStep('otp') }
    catch (e) { setError(e.response?.data?.message || 'Failed to send OTP') }
    finally { setLoading(false) }
  }

  const verifyOtp = async () => {
    if (!otp || otp.length !== 6) { setError('Enter 6-digit OTP'); return }
    setError(''); setLoading(true)
    try {
      const r = await api.post('/public/cx/otp/verify', { mobile, otp })
      setCxName(r.data.name || ''); setStep('review')
    } catch (e) { setError(e.response?.data?.message || 'Invalid OTP') }
    finally { setLoading(false) }
  }

  const submitReview = async () => {
    if (!sellerId) { setError('Select a seller'); return }
    if (!message || message.length < 10) { setError('Message must be at least 10 characters'); return }
    setError(''); setLoading(true)
    try {
      await api.post('/public/reviews', { seller_id: sellerId, cx_mobile: mobile, cx_name: cxName, type, rating, message })
      setStep('done')
    } catch (e) { setError(e.response?.data?.message || 'Failed to submit review') }
    finally { setLoading(false) }
  }

  const reset = () => { setStep('mobile'); setMobile(''); setOtp(''); setMessage(''); setSellerId(''); setError(''); setCxName('') }

  return (
    <div className="glass-card p-6 sm:p-8">
      <div className="flex items-center gap-3 mb-6">
        <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
          style={{ background: 'rgba(152,204,64,0.15)', border: '1px solid rgba(152,204,64,0.3)' }}>
          <MessageSquare size={18} style={{ color: '#98CC40' }} />
        </div>
        <div>
          <h3 className="text-white font-bold text-lg">Leave a Review</h3>
          <p className="text-slate-400 text-sm">Verify with your mobile to review a seller</p>
        </div>
      </div>
      {error && (
        <div className="mb-4 px-4 py-3 rounded-xl text-sm flex items-center gap-2"
          style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', color: '#fca5a5' }}>
          <AlertTriangle size={14} /> {error}
        </div>
      )}
      {step === 'mobile' && (
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1.5">Your Mobile Number</label>
            <div className="relative">
              <Phone size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
              <input value={mobile} onChange={e => setMobile(e.target.value)} placeholder="07XXXXXXXX" className="input-dark w-full pl-10" />
            </div>
            <p className="text-xs text-slate-500 mt-1.5">We will send an OTP to verify you are a real customer</p>
          </div>
          <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }} onClick={sendOtp} disabled={loading}
            className="btn-primary w-full py-3 rounded-xl font-semibold text-white flex items-center justify-center gap-2">
            {loading ? <RefreshCw size={16} className="animate-spin" /> : <Phone size={16} />}
            {loading ? 'Sending...' : 'Send OTP'}
          </motion.button>
        </div>
      )}
      {step === 'otp' && (
        <div className="space-y-4">
          <p className="text-sm text-slate-400">OTP sent to <span className="text-white font-medium">{mobile}</span></p>
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1.5">Enter 6-digit OTP</label>
            <input value={otp} onChange={e => setOtp(e.target.value)} maxLength={6}
              placeholder="000000" className="input-dark w-full text-center text-2xl tracking-widest font-mono" />
          </div>
          <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }} onClick={verifyOtp} disabled={loading}
            className="btn-primary w-full py-3 rounded-xl font-semibold text-white flex items-center justify-center gap-2">
            {loading ? <RefreshCw size={16} className="animate-spin" /> : <CheckCircle size={16} />}
            {loading ? 'Verifying...' : 'Verify OTP'}
          </motion.button>
          <button onClick={() => setStep('mobile')} className="w-full text-xs text-slate-500 hover:text-slate-300 transition-colors">Back</button>
        </div>
      )}
      {step === 'review' && (
        <div className="space-y-4">
          <p className="text-sm text-slate-400">Verified as <span className="text-white font-medium">{cxName || mobile}</span></p>
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1.5">Select Seller</label>
            <select value={sellerId} onChange={e => setSellerId(e.target.value)} className="input-dark w-full">
              <option value="">Choose a seller...</option>
              {sellers.map(s => <option key={s.id} value={s.id}>{s.business_name || s.seller_name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1.5">Type</label>
            <div className="grid grid-cols-3 gap-2">
              {[['review', 'Review'], ['compliment', 'Compliment'], ['complaint', 'Complaint']].map(([v, l]) => (
                <button key={v} onClick={() => setType(v)} className="py-2 rounded-xl text-xs font-medium transition-all"
                  style={{
                    background: type === v ? 'rgba(152,204,64,0.2)' : 'rgba(255,255,255,0.05)',
                    color:      type === v ? '#98CC40' : '#94a3b8',
                    border:     type === v ? '1px solid rgba(152,204,64,0.4)' : '1px solid rgba(255,255,255,0.08)',
                  }}>
                  {l}
                </button>
              ))}
            </div>
          </div>
          {type !== 'complaint' && (
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1.5">Rating</label>
              <div className="flex items-center gap-2">
                {[1, 2, 3, 4, 5].map(n => (
                  <button key={n} onClick={() => setRating(n)}>
                    <Star size={22} className={n <= rating ? 'fill-amber-400 text-amber-400' : 'text-slate-600'} />
                  </button>
                ))}
              </div>
            </div>
          )}
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1.5">Message</label>
            <textarea value={message} onChange={e => setMessage(e.target.value)} rows={3}
              placeholder="Share your experience (min 10 characters)..." className="input-dark w-full resize-none" />
          </div>
          <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }} onClick={submitReview} disabled={loading}
            className="btn-primary w-full py-3 rounded-xl font-semibold text-white flex items-center justify-center gap-2">
            {loading ? <RefreshCw size={16} className="animate-spin" /> : <ThumbsUp size={16} />}
            {loading ? 'Submitting...' : 'Submit Review'}
          </motion.button>
        </div>
      )}
      {step === 'done' && (
        <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="text-center py-6">
          <div className="text-5xl mb-4">🎉</div>
          <h4 className="text-white font-bold text-lg mb-2">Review Submitted!</h4>
          <p className="text-slate-400 text-sm mb-6">Your review has been submitted and will be visible after moderation.</p>
          <button onClick={reset} className="text-sm font-medium" style={{ color: '#98CC40' }}>Submit another review</button>
        </motion.div>
      )}
    </div>
  )
}

export default function Directory() {
  const [sellers,        setSellers]        = useState([])
  const [loading,        setLoading]        = useState(true)
  const [search,         setSearch]         = useState('')
  const [category,       setCategory]       = useState('')
  const [showFilter,     setShowFilter]     = useState(false)
  const [topSellers,     setTopSellers]     = useState({ top_rated: [], verified: [] })
  const [selectedSeller, setSelectedSeller] = useState(null)

  useEffect(() => {
    api.get('/public/top-sellers').then(r => setTopSellers(r.data)).catch(() => {})
  }, [])

  useEffect(() => {
    setLoading(true)
    const t = setTimeout(() => {
      api.get('/directory', { params: { search, category: category === 'All' ? '' : category } })
        .then(r => setSellers(r.data.data || []))
        .catch(() => setSellers([]))
        .finally(() => setLoading(false))
    }, 300)
    return () => clearTimeout(t)
  }, [search, category])

  return (
    <div className="min-h-screen" style={{ background: 'var(--color-bg)' }}>
      <div className="fixed inset-0 overflow-hidden pointer-events-none z-0">
        <motion.div className="absolute w-[700px] h-[700px] rounded-full opacity-[0.07]"
          style={{ background: 'radial-gradient(circle, #98CC40, transparent)', top: '-200px', left: '-200px' }}
          animate={{ x: [0, 80, 0], y: [0, 40, 0] }} transition={{ duration: 20, repeat: Infinity, ease: 'easeInOut' }} />
        <motion.div className="absolute w-[500px] h-[500px] rounded-full opacity-[0.06]"
          style={{ background: 'radial-gradient(circle, #101D38, transparent)', bottom: '-100px', right: '-100px' }}
          animate={{ x: [0, -60, 0], y: [0, -40, 0] }} transition={{ duration: 25, repeat: Infinity, ease: 'easeInOut' }} />
        <div className="absolute inset-0 opacity-[0.02]"
          style={{ backgroundImage: 'linear-gradient(rgba(255,255,255,0.1) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.1) 1px, transparent 1px)', backgroundSize: '60px 60px' }} />
      </div>

      <div className="relative z-10">
        <Navbar />

        <section className="relative pt-32 pb-20 px-4 overflow-hidden">
          <div className="max-w-6xl mx-auto text-center">
            <motion.div {...fadeUp(0)} className="inline-flex items-center gap-2 px-4 py-2 rounded-full mb-6 text-sm font-medium"
              style={{ background: 'rgba(152,204,64,0.12)', border: '1px solid rgba(152,204,64,0.3)', color: '#98CC40' }}>
              <Shield size={14} /> Sri Lanka&apos;s First Verified COD Seller Ecosystem
            </motion.div>
            <motion.h1 {...fadeUp(0.08)}
              className="text-4xl sm:text-5xl lg:text-7xl font-bold font-display text-white mb-4 leading-[1.1]">
              <span style={{ color: '#98CC40' }}>CODShipX</span><br />
              <span className="text-white">Verified Sellers</span><br />
              <span className="text-slate-300 text-3xl sm:text-4xl lg:text-5xl font-semibold">Directory</span>
            </motion.h1>
            <motion.p {...fadeUp(0.12)} className="text-slate-300 text-base sm:text-lg max-w-2xl mx-auto mb-3 leading-relaxed font-medium">
              A complete system with verification, badges, CRM, and zero-return delivery model
            </motion.p>
            <motion.p {...fadeUp(0.17)} className="text-slate-500 text-sm sm:text-base max-w-xl mx-auto mb-10 leading-relaxed">
              Browse KYC-verified COD sellers with proven delivery records.
              Every seller is performance-scored and badge-ranked.
            </motion.p>

            <motion.div {...fadeUp(0.2)} className="relative max-w-2xl mx-auto mb-8">
              <div className="relative flex items-center">
                <Search size={20} className="absolute left-5 text-slate-500 z-10 pointer-events-none" />
                <input value={search} onChange={e => setSearch(e.target.value)}
                  placeholder="Search sellers, businesses, categories..."
                  className="input-dark w-full py-4 text-base rounded-2xl"
                  style={{ paddingLeft: '3.25rem', paddingRight: '7rem' }} />
                <motion.button whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}
                  onClick={() => setShowFilter(v => !v)}
                  className="absolute right-3 flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all"
                  style={{
                    background: showFilter ? 'rgba(152,204,64,0.2)' : 'rgba(255,255,255,0.06)',
                    color:      showFilter ? '#98CC40' : '#94a3b8',
                    border:     showFilter ? '1px solid rgba(152,204,64,0.4)' : '1px solid rgba(255,255,255,0.08)',
                  }}>
                  <Filter size={14} /> Filter
                </motion.button>
              </div>
              {showFilter && (
                <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}
                  className="absolute top-full left-0 right-0 mt-2 p-4 glass-card z-20 text-left">
                  <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">Category</p>
                  <div className="flex flex-wrap gap-2">
                    {CATEGORIES.map(cat => {
                      const active = category === cat || (cat === 'All' && !category)
                      return (
                        <button key={cat} onClick={() => setCategory(cat === 'All' ? '' : cat)}
                          className="px-3 py-1.5 rounded-lg text-xs font-medium transition-all"
                          style={{
                            background: active ? 'rgba(152,204,64,0.2)' : 'rgba(255,255,255,0.05)',
                            color:      active ? '#98CC40' : '#94a3b8',
                            border:     active ? '1px solid rgba(152,204,64,0.4)' : '1px solid rgba(255,255,255,0.06)',
                          }}>
                          {cat}
                        </button>
                      )
                    })}
                  </div>
                </motion.div>
              )}
            </motion.div>

            <motion.div {...fadeUp(0.25)} className="flex flex-wrap items-center justify-center gap-3">
              <Link to="/register">
                <motion.button whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.97 }}
                  className="btn-primary flex items-center gap-2 px-6 py-3 rounded-xl font-semibold text-white">
                  Start Selling Free <ArrowRight size={16} />
                </motion.button>
              </Link>
              <a href="#features">
                <motion.button whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.97 }}
                  className="flex items-center gap-2 px-6 py-3 rounded-xl font-semibold text-slate-300 hover:text-white transition-colors"
                  style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)' }}>
                  <Zap size={16} /> How it Works
                </motion.button>
              </a>
            </motion.div>
          </div>
        </section>

        <motion.section initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}
          className="max-w-5xl mx-auto px-4 mb-16">
          <div className="glass-card p-6">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
              {STATS.map(({ label, value, color }) => (
                <div key={label} className="text-center">
                  <p className="text-2xl sm:text-3xl font-bold font-display" style={{ color }}>{value}</p>
                  <p className="text-slate-400 text-xs sm:text-sm mt-1">{label}</p>
                </div>
              ))}
            </div>
          </div>
        </motion.section>

        {(topSellers.top_rated.length > 0 || topSellers.verified.length > 0) && (
          <section className="max-w-6xl mx-auto px-4 mb-14">
            <motion.div {...fadeUp(0)} className="mb-5">
              <h2 className="text-xl sm:text-2xl font-bold font-display text-white">Top Performing Sellers</h2>
              <p className="text-slate-400 text-sm mt-1">Updated daily based on real delivery performance</p>
            </motion.div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {topSellers.top_rated.length > 0 && (
                <motion.div {...fadeUp(0.05)}>
                  <TopSellersSlider title="Top Rated Sellers" sellers={topSellers.top_rated} color="#98CC40" />
                </motion.div>
              )}
              {topSellers.verified.length > 0 && (
                <motion.div {...fadeUp(0.1)}>
                  <TopSellersSlider title="Top Verified Sellers" sellers={topSellers.verified} color="#38bdf8" />
                </motion.div>
              )}
            </div>
          </section>
        )}

        <section className="max-w-6xl mx-auto px-4 pb-20">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-xl sm:text-2xl font-bold font-display text-white">
                {search || category ? 'Search Results' : 'Verified Sellers'}
              </h2>
              <p className="text-slate-400 text-sm mt-0.5">
                {loading ? 'Loading...' : `${sellers.length} seller${sellers.length !== 1 ? 's' : ''} found`}
              </p>
            </div>
            {(search || category) && (
              <button onClick={() => { setSearch(''); setCategory('') }}
                className="text-xs text-slate-400 hover:text-white transition-colors px-3 py-1.5 rounded-lg hover:bg-white/5">
                Clear filters
              </button>
            )}
          </div>
          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {[...Array(8)].map((_, i) => (
                <div key={i} className="glass-card p-5 animate-pulse">
                  <div className="flex items-center gap-3 mb-4">
                    <div className="w-12 h-12 rounded-xl bg-white/5" />
                    <div className="flex-1 space-y-2"><div className="h-3 bg-white/5 rounded w-3/4" /><div className="h-2 bg-white/5 rounded w-1/2" /></div>
                  </div>
                  <div className="grid grid-cols-3 gap-2 mb-4">{[...Array(3)].map((_, j) => <div key={j} className="h-12 bg-white/5 rounded-lg" />)}</div>
                  <div className="h-2 bg-white/5 rounded mb-2" /><div className="h-2 bg-white/5 rounded w-4/5" />
                </div>
              ))}
            </div>
          ) : sellers.length === 0 ? (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center py-24">
              <div className="text-5xl mb-4">🔍</div>
              <p className="text-slate-300 text-lg font-semibold mb-2">No sellers found</p>
              <p className="text-slate-500 text-sm">Try a different search term or category</p>
            </motion.div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {sellers.map((s, i) => <SellerCard key={s.id} s={s} index={i} onSelect={setSelectedSeller} />)}
            </div>
          )}
        </section>

        <section id="cx" className="max-w-6xl mx-auto px-4 pb-24">
          <motion.div {...fadeUp(0)} className="mb-8 text-center">
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full mb-4 text-sm font-medium"
              style={{ background: 'rgba(152,204,64,0.12)', border: '1px solid rgba(152,204,64,0.3)', color: '#98CC40' }}>
              <Users size={14} /> Customer Zone
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold font-display text-white mb-2">
              Ordered from a CODShipX Seller?
            </h2>
            <p className="text-slate-400 max-w-xl mx-auto">
              Look up a seller by their Client ID or leave a verified review about your experience.
            </p>
          </motion.div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <motion.div {...fadeUp(0.05)}><SellerLookup /></motion.div>
            <motion.div {...fadeUp(0.1)}><CxReviewSection /></motion.div>
          </div>
        </section>

        <section id="features" className="max-w-6xl mx-auto px-4 pb-24">
          <div className="text-center mb-12">
            <motion.div {...fadeUp(0)} className="inline-flex items-center gap-2 px-4 py-2 rounded-full mb-4 text-sm font-medium"
              style={{ background: 'rgba(152,204,64,0.1)', border: '1px solid rgba(152,204,64,0.25)', color: '#98CC40' }}>
              <Zap size={14} /> Platform Features
            </motion.div>
            <motion.h2 {...fadeUp(0.05)} className="text-3xl sm:text-4xl font-bold font-display text-white mb-4">
              Everything to <span style={{ color: '#98CC40' }}>Scale Your COD Business</span>
            </motion.h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {FEATURES.map(({ icon: Icon, title, desc }, i) => (
              <motion.div key={title} {...fadeUp(i * 0.07)} whileHover={{ y: -4 }} className="glass-card p-6 group">
                <div className="w-11 h-11 rounded-xl flex items-center justify-center mb-4"
                  style={{ background: 'rgba(152,204,64,0.12)', border: '1px solid rgba(152,204,64,0.25)' }}>
                  <Icon size={20} style={{ color: '#98CC40' }} />
                </div>
                <h3 className="text-white font-semibold mb-2">{title}</h3>
                <p className="text-slate-400 text-sm leading-relaxed">{desc}</p>
              </motion.div>
            ))}
          </div>
        </section>

        <section className="max-w-4xl mx-auto px-4 pb-24">
          <motion.div {...fadeUp(0)} className="relative overflow-hidden rounded-3xl p-8 sm:p-12 text-center"
            style={{ background: 'linear-gradient(135deg, rgba(16,29,56,0.95) 0%, rgba(13,24,48,0.98) 100%)', border: '1px solid rgba(152,204,64,0.25)' }}>
            <div className="absolute inset-0 pointer-events-none overflow-hidden rounded-3xl">
              <div className="absolute -top-20 -right-20 w-64 h-64 rounded-full opacity-20" style={{ background: 'radial-gradient(circle, #98CC40, transparent)' }} />
              <div className="absolute -bottom-20 -left-20 w-64 h-64 rounded-full opacity-10" style={{ background: 'radial-gradient(circle, #101D38, transparent)' }} />
            </div>
            <div className="relative">
              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full mb-6 text-sm"
                style={{ background: 'rgba(152,204,64,0.15)', border: '1px solid rgba(152,204,64,0.3)', color: '#98CC40' }}>
                <CheckCircle size={14} /> Free to Start — 5 Credits on Signup
              </div>
              <h2 className="text-3xl sm:text-4xl font-bold font-display text-white mb-4">Start Selling COD Today</h2>
              <p className="text-slate-300 mb-8 max-w-lg mx-auto">Register, get KYC verified, and start processing orders with free starter credits.</p>
              <div className="flex flex-wrap items-center justify-center gap-4">
                <Link to="/register">
                  <motion.button whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.97 }}
                    className="btn-primary flex items-center gap-2 px-8 py-3.5 rounded-xl font-semibold text-white text-base">
                    <Package size={18} /> Create Free Account
                  </motion.button>
                </Link>
                <Link to="/login">
                  <motion.button whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.97 }}
                    className="flex items-center gap-2 px-6 py-3.5 rounded-xl font-semibold text-slate-300 hover:text-white transition-colors"
                    style={{ background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.12)' }}>
                    <Users size={16} /> Sign In
                  </motion.button>
                </Link>
              </div>
            </div>
          </motion.div>
        </section>

        <footer className="border-t py-10 px-4" style={{ borderColor: 'rgba(152,204,64,0.1)' }}>
          <div className="max-w-6xl mx-auto">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 mb-8">
              <div className="col-span-2 sm:col-span-1">
                <img src="/logo.png" alt="CODShipX" className="h-8 w-auto object-contain mb-3"
                  onError={e => { e.currentTarget.style.display = 'none' }} />
                <p className="text-slate-500 text-xs leading-relaxed">
                  Sri Lanka&apos;s first verified COD seller ecosystem.
                </p>
              </div>
              <div>
                <p className="text-slate-300 text-xs font-semibold uppercase tracking-wider mb-3">Platform</p>
                <div className="space-y-2">
                  {[['/', 'Home'], ['/directory', 'Directory'], ['/about', 'About Us']].map(([to, label]) => (
                    <Link key={to} to={to} className="block text-slate-500 text-xs hover:text-slate-300 transition-colors">{label}</Link>
                  ))}
                </div>
              </div>
              <div>
                <p className="text-slate-300 text-xs font-semibold uppercase tracking-wider mb-3">Account</p>
                <div className="space-y-2">
                  {[['/login', 'Sign In'], ['/register', 'Register Free']].map(([to, label]) => (
                    <Link key={to} to={to} className="block text-slate-500 text-xs hover:text-slate-300 transition-colors">{label}</Link>
                  ))}
                </div>
              </div>
              <div>
                <p className="text-slate-300 text-xs font-semibold uppercase tracking-wider mb-3">Legal</p>
                <div className="space-y-2">
                  {[['/terms', 'Terms & Conditions'], ['/privacy', 'Privacy Policy'], ['/refund-policy', 'Refund Policy']].map(([to, label]) => (
                    <Link key={to} to={to} className="block text-slate-500 text-xs hover:text-slate-300 transition-colors">{label}</Link>
                  ))}
                </div>
              </div>
            </div>
            <div className="border-t pt-6 flex flex-col sm:flex-row items-center justify-between gap-3" style={{ borderColor: 'rgba(255,255,255,0.05)' }}>
              <p className="text-slate-500 text-xs">© {new Date().getFullYear()} CODShipX (Pvt) Ltd. All rights reserved.</p>
              <p className="text-slate-600 text-xs">Sri Lanka COD Logistics &amp; CRM Platform</p>
            </div>
          </div>
        </footer>
      </div>

      <AnimatePresence>
        {selectedSeller && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            style={{ background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(8px)' }}
            onClick={() => setSelectedSeller(null)}>
            <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }} transition={{ type: 'spring', stiffness: 300, damping: 30 }}
              onClick={e => e.stopPropagation()} className="glass-card p-6 max-w-sm w-full">
              <SellerCard s={selectedSeller} index={0} />
              <button onClick={() => setSelectedSeller(null)}
                className="mt-4 w-full py-2.5 rounded-xl text-sm text-slate-400 hover:text-white transition-colors"
                style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)' }}>
                Close
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}