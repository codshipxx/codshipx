import { useEffect, useState, useRef, useCallback, memo } from 'react'
import { Link } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Shield, TrendingUp, Award, Truck, Globe, Zap, CheckCircle,
  ArrowRight, ChevronLeft, ChevronRight, Star, Package, BarChart2,
  Users, Play, MapPin, Phone, MessageSquare,
} from 'lucide-react'
import api from '@/utils/api'
import Navbar from '@/components/layout/Navbar'

const fadeUp = (delay = 0) => ({
  initial: { opacity: 0, y: 30 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true },
  transition: { duration: 0.6, delay, ease: [0.16, 1, 0.3, 1] },
})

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

const HERO_IMAGES = [
  { url: 'https://images.unsplash.com/photo-1552664730-d307ca884978?w=1200&h=400&fit=crop', alt: 'Professional delivery service' },
  { url: 'https://images.unsplash.com/photo-1454165804606-c3d57bc86b40?w=1200&h=400&fit=crop', alt: 'Trusted e-commerce' },
  { url: 'https://images.unsplash.com/photo-1552821554-5fefe8c9ef14?w=1200&h=400&fit=crop', alt: 'Business growth' },
]

// ── Seller Card Component (Memoized to prevent unnecessary re-renders) ─────────────────────────────────
const SellerCard = memo(function SellerCard({ seller, index }) {
  const badge = badgeConfig[seller.badge_level] || badgeConfig.verified
  const initials = (seller.business_name || seller.seller_name || '?').charAt(0).toUpperCase()

  return (
    <motion.div
      initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ delay: (index % 3) * 0.08, duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
      className="glass-card relative overflow-hidden group h-full"
    >
      <div
        className="absolute top-0 left-0 right-0 h-0.5 opacity-0 group-hover:opacity-100 transition-opacity duration-300"
        style={{ background: `linear-gradient(90deg, transparent, ${badge.color}, transparent)` }}
      />
      <div className="relative p-5 flex flex-col h-full">
        <div className="flex items-start justify-between mb-4">
          <div className="flex items-center gap-3">
            <div
              className="w-12 h-12 rounded-xl flex items-center justify-center text-lg font-bold text-white flex-shrink-0"
              style={{ background: 'linear-gradient(135deg, #101D38, #98CC40)' }}
            >
              {initials}
            </div>
            <div className="min-w-0">
              <h3 className="text-white font-semibold text-sm truncate">{seller.business_name || seller.seller_name}</h3>
              {seller.district && (
                <p className="text-slate-400 text-xs flex items-center gap-1 mt-0.5">
                  <MapPin size={10} className="flex-shrink-0" />{seller.district}
                </p>
              )}
            </div>
          </div>
          <span className="text-lg flex-shrink-0">{badge.icon}</span>
        </div>

        <span className="inline-flex w-fit text-xs font-semibold px-2.5 py-1 rounded-full mb-4" style={{ background: badge.bg, color: badge.color }}>
          {badge.label}
        </span>

        <div className="grid grid-cols-3 gap-2 mb-4">
          <div className="text-center p-2 rounded-lg" style={{ background: 'rgba(255,255,255,0.04)' }}>
            <p className="text-sm font-bold" style={{ color: '#98CC40' }}>{Number(seller.delivery_rate || 0).toFixed(0)}%</p>
            <p className="text-xs text-slate-500 mt-0.5">Delivery</p>
          </div>
          <div className="text-center p-2 rounded-lg" style={{ background: 'rgba(255,255,255,0.04)' }}>
            <p className="text-sm font-bold" style={{ color: '#38bdf8' }}>{Number(seller.score || 0).toFixed(0)}</p>
            <p className="text-xs text-slate-500 mt-0.5">Score</p>
          </div>
          <div className="text-center p-2 rounded-lg" style={{ background: 'rgba(255,255,255,0.04)' }}>
            <p className="text-sm font-bold text-white">{seller.total_orders || 0}</p>
            <p className="text-xs text-slate-500 mt-0.5">Orders</p>
          </div>
        </div>

        <div className="flex items-center justify-between pt-3 border-t border-white/5 mt-auto">
          <div className="flex">
            {[...Array(5)].map((_, i) => (
              <Star key={i} size={11}
                className={i < Math.round((seller.score || 0) / 20) ? 'fill-amber-400 text-amber-400' : 'text-slate-700'}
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
})

// ── Sellers Slider Component (Memoized) ─────────────────────────────────
const SellersSlider = memo(function SellersSlider({ title, sellers, color, showMore }) {
  const [currentIdx, setCurrentIdx] = useState(0)
  const containerRef = useRef(null)
  const itemsPerView = 4
  const totalItems = sellers.length
  const maxIdx = Math.max(0, totalItems - itemsPerView)

  const prev = useCallback(() => {
    setCurrentIdx(i => Math.max(0, i - 1))
  }, [])

  const next = useCallback(() => {
    setCurrentIdx(i => Math.min(maxIdx, i + 1))
  }, [maxIdx])

  if (!totalItems) return null

  return (
    <motion.div {...fadeUp()} className="w-full">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h3 className="text-2xl font-bold font-display text-white">{title}</h3>
          <p className="text-slate-400 text-sm mt-1">Dynamically updated based on real performance</p>
        </div>
        {showMore && (
          <Link to="/directory" className="text-sm font-medium flex items-center gap-1 transition-all hover:gap-2" style={{ color }}>
            View All <ChevronRight size={14} />
          </Link>
        )}
      </div>

      <div className="relative">
        {/* Slider Container */}
        <div ref={containerRef} className="overflow-hidden">
          <div className="flex gap-4 transition-transform duration-500 ease-out"
            style={{ transform: `translateX(calc(-${currentIdx * (100 / itemsPerView)}% - ${currentIdx * 1}rem))` }}>
            {sellers.map((seller, idx) => (
              <div key={seller.id} className="flex-shrink-0" style={{ width: `calc(${100 / itemsPerView}% - ${(itemsPerView - 1) * 0.25}rem)` }}>
                <SellerCard seller={seller} index={idx} />
              </div>
            ))}
          </div>
        </div>

        {/* Navigation Buttons */}
        {totalItems > itemsPerView && (
          <>
            <motion.button
              whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.95 }}
              onClick={prev} disabled={currentIdx === 0}
              className="absolute -left-5 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full flex items-center justify-center transition-all disabled:opacity-30 disabled:cursor-not-allowed"
              style={{
                background: currentIdx === 0 ? 'rgba(255,255,255,0.05)' : `${color}20`,
                border: `1px solid ${currentIdx === 0 ? 'rgba(255,255,255,0.1)' : color}40`,
                color: color,
              }}
            >
              <ChevronLeft size={18} />
            </motion.button>

            <motion.button
              whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.95 }}
              onClick={next} disabled={currentIdx >= maxIdx}
              className="absolute -right-5 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full flex items-center justify-center transition-all disabled:opacity-30 disabled:cursor-not-allowed"
              style={{
                background: currentIdx >= maxIdx ? 'rgba(255,255,255,0.05)' : `${color}20`,
                border: `1px solid ${currentIdx >= maxIdx ? 'rgba(255,255,255,0.1)' : color}40`,
                color: color,
              }}
            >
              <ChevronRight size={18} />
            </motion.button>
          </>
        )}

        {/* Pagination Dots */}
        {totalItems > itemsPerView && (
          <div className="flex items-center justify-center gap-1 mt-6">
            {[...Array(maxIdx + 1)].map((_, i) => (
              <motion.button
                key={i} onClick={() => setCurrentIdx(i)}
                whileHover={{ scale: 1.2 }} whileTap={{ scale: 0.95 }}
                className="w-2 h-2 rounded-full transition-all"
                style={{
                  background: i === currentIdx ? color : 'rgba(255,255,255,0.2)',
                  width: i === currentIdx ? '24px' : '8px',
                }}
              />
            ))}
          </div>
        )}
      </div>
    </motion.div>
  )
})

// ── Hero Image Slider ─────────────────────────────────
function HeroImageSlider() {
  const [currentImg, setCurrentImg] = useState(0)

  const prev = useCallback(() => {
    setCurrentImg(i => (i - 1 + HERO_IMAGES.length) % HERO_IMAGES.length)
  }, [])

  const next = useCallback(() => {
    setCurrentImg(i => (i + 1) % HERO_IMAGES.length)
  }, [])

  return (
    <div className="relative w-full h-[300px] md:h-[400px] rounded-2xl overflow-hidden group">
      <AnimatePresence mode="wait">
        <motion.img
          key={currentImg}
          src={HERO_IMAGES[currentImg].url}
          alt={HERO_IMAGES[currentImg].alt}
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          transition={{ duration: 0.6 }}
          className="absolute inset-0 w-full h-full object-cover"
        />
      </AnimatePresence>

      {/* Dark overlay */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />

      {/* Navigation Buttons */}
      <motion.button
        whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.95 }}
        onClick={prev}
        className="absolute left-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/20 hover:bg-white/30 flex items-center justify-center text-white transition-colors"
      >
        <ChevronLeft size={20} />
      </motion.button>

      <motion.button
        whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.95 }}
        onClick={next}
        className="absolute right-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/20 hover:bg-white/30 flex items-center justify-center text-white transition-colors"
      >
        <ChevronRight size={20} />
      </motion.button>

      {/* Pagination Dots */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex gap-2">
        {HERO_IMAGES.map((_, i) => (
          <motion.button
            key={i} onClick={() => setCurrentImg(i)}
            whileHover={{ scale: 1.2 }} whileTap={{ scale: 0.95 }}
            className="w-2 h-2 rounded-full transition-all"
            style={{
              background: i === currentImg ? 'white' : 'rgba(255,255,255,0.5)',
              width: i === currentImg ? '24px' : '8px',
            }}
          />
        ))}
      </div>
    </div>
  )
}

// ── Main Home Component ─────────────────────────────────
export default function Home() {
  const [topSellers, setTopSellers] = useState({ top_rated: [], verified: [] })
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    setLoading(true)
    api.get('/public/top-sellers')
      .then(r => setTopSellers(r.data))
      .catch(() => setTopSellers({ top_rated: [], verified: [] }))
      .finally(() => setLoading(false))
  }, [])

  return (
    <div className="min-h-screen" style={{ background: 'var(--color-bg)' }}>
      {/* Background orbs */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none z-0">
        <motion.div className="absolute w-[700px] h-[700px] rounded-full opacity-[0.07]"
          style={{ background: 'radial-gradient(circle, #98CC40, transparent)', top: '-200px', left: '-200px' }}
          animate={{ x: [0, 80, 0], y: [0, 40, 0] }} transition={{ duration: 20, repeat: Infinity, ease: 'easeInOut' }} />
        <motion.div className="absolute w-[500px] h-[500px] rounded-full opacity-[0.06]"
          style={{ background: 'radial-gradient(circle, #101D38, transparent)', bottom: '-100px', right: '-100px' }}
          animate={{ x: [0, -60, 0], y: [0, -40, 0] }} transition={{ duration: 25, repeat: Infinity, ease: 'easeInOut' }} />
        <div className="absolute inset-0 opacity-[0.02]"
          style={{
            backgroundImage: 'linear-gradient(rgba(255,255,255,0.1) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.1) 1px, transparent 1px)',
            backgroundSize: '60px 60px',
          }}
        />
      </div>

      <div className="relative z-10">
        <Navbar />

        {/* Hero Section */}
        <section className="relative pt-20 pb-24 px-4 overflow-hidden">
          <div className="max-w-6xl mx-auto">
            {/* Hero Content */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center mb-12">
              <motion.div {...fadeUp(0)} className="text-left">
                <motion.div className="inline-flex items-center gap-2 px-4 py-2 rounded-full mb-6 text-sm font-medium"
                  style={{ background: 'rgba(152,204,64,0.12)', border: '1px solid rgba(152,204,64,0.3)', color: '#98CC40' }}>
                  <Shield size={14} /> Sri Lanka's First Verified COD Seller Ecosystem
                </motion.div>
                <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold font-display text-white mb-4 leading-[1.2]">
                  A complete system with verification, badges, CRM, and zero-return delivery model
                </h1>
                <p className="text-slate-300 text-base sm:text-lg mb-8 leading-relaxed">
                  Connect with verified COD sellers across all 25 districts. Real performance data, transparent scoring, and professional logistics integration.
                </p>
                <div className="flex flex-wrap gap-4">
                  <Link to="/directory">
                    <motion.button
                      whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}
                      className="btn-gradient px-6 py-3 rounded-xl flex items-center gap-2 text-sm font-semibold relative z-10"
                    >
                      Browse Sellers <ArrowRight size={16} />
                    </motion.button>
                  </Link>
                  <Link to="/register">
                    <motion.button
                      whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}
                      className="px-6 py-3 rounded-xl text-sm font-semibold border transition-all"
                      style={{
                        borderColor: 'rgba(152,204,64,0.5)',
                        color: '#98CC40',
                        background: 'rgba(152,204,64,0.08)',
                      }}
                    >
                      Become a Seller
                    </motion.button>
                  </Link>
                </div>
              </motion.div>

              {/* Hero Image Slider */}
              <motion.div {...fadeUp(0.1)}>
                <HeroImageSlider />
              </motion.div>
            </div>

            {/* Stats */}
            <motion.div {...fadeUp(0.2)} className="grid grid-cols-2 md:grid-cols-4 gap-4 p-6 glass-card rounded-2xl">
              {STATS.map(({ label, value, color }) => (
                <div key={label} className="text-center">
                  <p className="text-2xl sm:text-3xl font-bold font-display" style={{ color }}>{value}</p>
                  <p className="text-slate-400 text-xs sm:text-sm mt-2">{label}</p>
                </div>
              ))}
            </motion.div>
          </div>
        </section>

        {/* Top Sellers Sections */}
        {!loading && (
          <section className="relative px-4 py-24">
            <div className="max-w-7xl mx-auto">
              <div className="space-y-20">
                {topSellers.top_rated.length > 0 && (
                  <SellersSlider
                    title="🏆 Top Rated Sellers"
                    sellers={topSellers.top_rated}
                    color="#98CC40"
                    showMore
                  />
                )}

                {topSellers.verified.length > 0 && (
                  <SellersSlider
                    title="✅ Top Verified Sellers"
                    sellers={topSellers.verified}
                    color="#38bdf8"
                    showMore
                  />
                )}
              </div>
            </div>
          </section>
        )}

        {/* Features Section */}
        <section className="relative px-4 py-24">
          <div className="max-w-6xl mx-auto">
            <motion.div {...fadeUp()} className="text-center mb-16">
              <h2 className="text-3xl sm:text-4xl font-bold font-display text-white mb-4">
                Why CODShipX?
              </h2>
              <p className="text-slate-400 text-lg max-w-2xl mx-auto">
                Built for Sri Lankan COD sellers who demand transparency, reliability, and professional tools.
              </p>
            </motion.div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {FEATURES.map(({ icon: Icon, title, desc }, i) => (
                <motion.div
                  key={title} {...fadeUp(i * 0.05)}
                  className="glass-card p-6 rounded-xl hover:border-white/20 transition-colors group"
                >
                  <div className="w-12 h-12 rounded-xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform"
                    style={{ background: 'rgba(152,204,64,0.15)' }}>
                    <Icon size={24} style={{ color: '#98CC40' }} />
                  </div>
                  <h3 className="text-white font-semibold text-lg mb-2">{title}</h3>
                  <p className="text-slate-400 text-sm leading-relaxed">{desc}</p>
                </motion.div>
              ))}
            </div>
          </div>
        </section>

        {/* CTA Section */}
        <section className="relative px-4 py-20">
          <div className="max-w-4xl mx-auto text-center">
            <motion.div {...fadeUp()} className="glass-card p-8 sm:p-12 rounded-2xl border border-white/10">
              <h2 className="text-3xl sm:text-4xl font-bold font-display text-white mb-4">
                Ready to grow your COD business?
              </h2>
              <p className="text-slate-300 text-lg mb-8 max-w-2xl mx-auto">
                Join 500+ verified sellers on Sri Lanka's most trusted COD platform.
              </p>
              <Link to="/register">
                <motion.button
                  whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}
                  className="btn-gradient px-8 py-3 rounded-xl font-semibold text-white relative z-10"
                >
                  Start Selling Free Today
                </motion.button>
              </Link>
            </motion.div>
          </div>
        </section>
      </div>
    </div>
  )
}
