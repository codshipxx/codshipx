import { motion } from 'framer-motion'
import { Link } from 'react-router-dom'
import {
  Shield, TrendingUp, Award, Truck, Users, Globe, Target, Zap,
  CheckCircle, ArrowRight, Package, BarChart2, Star, Heart,
} from 'lucide-react'
import Navbar from '@/components/layout/Navbar'

const fadeUp = (delay = 0) => ({
  initial: { opacity: 0, y: 30 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true },
  transition: { duration: 0.6, delay, ease: [0.16, 1, 0.3, 1] },
})

const TEAM_VALUES = [
  { icon: Shield,     title: 'Trust First',       desc: 'Every seller is KYC-verified before they can process a single order. No fake sellers, no fraud.' },
  { icon: TrendingUp, title: 'Data Transparency',  desc: 'Real delivery rates, return rates, and performance scores — not curated reviews.' },
  { icon: Heart,      title: 'Seller Success',     desc: 'We succeed when our sellers succeed. Every feature is built to grow your COD business.' },
  { icon: Zap,        title: 'Speed & Reliability', desc: 'Fast waybill generation, instant credit deduction, and real-time courier tracking.' },
]

const MILESTONES = [
  { year: '2024', title: 'Platform Founded', desc: 'CODShipX was born from a simple idea: Sri Lankan COD sellers deserve a professional, verified ecosystem.' },
  { year: '2025', title: 'KYC System Launch', desc: 'Introduced identity verification for all sellers, establishing the first verified COD seller directory in Sri Lanka.' },
  { year: '2025', title: 'Courier Integration', desc: 'Pluggable courier drivers launched — Fardar, Presto, Kapruka, and custom API support.' },
  { year: '2026', title: 'Badge & Scoring System', desc: 'Automated seller reputation scoring with Elite, Top Seller, Trusted, and Verified badge tiers.' },
]

const STATS = [
  { label: 'Verified Sellers',  value: '500+',  color: '#98CC40' },
  { label: 'Orders Processed',  value: '50K+',  color: '#38bdf8' },
  { label: 'Delivery Success',  value: '94%',   color: '#34d399' },
  { label: 'Districts Covered', value: '25',    color: '#fb923c' },
]

export default function About() {
  return (
    <div className="min-h-screen" style={{ background: 'var(--color-bg)' }}>
      {/* Background orbs */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none z-0">
        <motion.div className="absolute w-[600px] h-[600px] rounded-full opacity-[0.07]"
          style={{ background: 'radial-gradient(circle, #98CC40, transparent)', top: '-150px', right: '-150px' }}
          animate={{ x: [0, -60, 0], y: [0, 40, 0] }} transition={{ duration: 22, repeat: Infinity, ease: 'easeInOut' }} />
        <motion.div className="absolute w-[500px] h-[500px] rounded-full opacity-[0.05]"
          style={{ background: 'radial-gradient(circle, #38bdf8, transparent)', bottom: '-100px', left: '-100px' }}
          animate={{ x: [0, 50, 0], y: [0, -30, 0] }} transition={{ duration: 28, repeat: Infinity, ease: 'easeInOut' }} />
      </div>

      <div className="relative z-10">
        <Navbar />

        {/* Hero */}
        <section className="pt-32 pb-20 px-4 text-center">
          <div className="max-w-4xl mx-auto">
            <motion.div {...fadeUp(0)} className="inline-flex items-center gap-2 px-4 py-2 rounded-full mb-6 text-sm font-medium"
              style={{ background: 'rgba(152,204,64,0.12)', border: '1px solid rgba(152,204,64,0.3)', color: '#98CC40' }}>
              <Heart size={14} /> Our Story
            </motion.div>
            <motion.h1 {...fadeUp(0.08)} className="text-4xl sm:text-5xl lg:text-6xl font-bold font-display text-white mb-6 leading-tight">
              Built for Sri Lanka's<br />
              <span style={{ color: '#98CC40' }}>COD Sellers</span>
            </motion.h1>
            <motion.p {...fadeUp(0.15)} className="text-slate-400 text-lg max-w-2xl mx-auto leading-relaxed">
              CODShipX is Sri Lanka's first verified Cash-on-Delivery seller ecosystem — combining logistics, CRM, 
              reputation scoring, and courier integration into one powerful platform.
            </motion.p>
          </div>
        </section>

        {/* Stats */}
        <motion.section initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}
          className="max-w-5xl mx-auto px-4 mb-20">
          <div className="glass-card p-8">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
              {STATS.map(({ label, value, color }) => (
                <div key={label} className="text-center">
                  <p className="text-3xl sm:text-4xl font-bold font-display" style={{ color }}>{value}</p>
                  <p className="text-slate-400 text-sm mt-2">{label}</p>
                </div>
              ))}
            </div>
          </div>
        </motion.section>

        {/* Mission */}
        <section className="max-w-6xl mx-auto px-4 mb-20">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
            <motion.div {...fadeUp(0)}>
              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full mb-6 text-sm font-medium"
                style={{ background: 'rgba(56,189,248,0.12)', border: '1px solid rgba(56,189,248,0.3)', color: '#38bdf8' }}>
                <Target size={14} /> Our Mission
              </div>
              <h2 className="text-3xl sm:text-4xl font-bold font-display text-white mb-6">
                Sri Lanka's First Verified<br />
                <span style={{ color: '#98CC40' }}>COD Seller Ecosystem</span>
              </h2>
              <p className="text-slate-400 leading-relaxed mb-6">
                We built CODShipX because Sri Lankan e-commerce sellers were operating without proper tools, 
                verification, or reputation systems. Fake orders, high return rates, and no courier visibility 
                were killing businesses.
              </p>
              <p className="text-slate-400 leading-relaxed mb-8">
                CODShipX solves this with a complete system — KYC verification, automated reputation scoring, 
                badge tiers, integrated courier tracking, and a zero-return delivery model that protects sellers.
              </p>
              <div className="space-y-3">
                {[
                  'KYC-verified seller identity',
                  'Automated delivery & return rate scoring',
                  'Pluggable courier API integration',
                  'Prepaid credit wallet system',
                  'Public verified seller directory',
                ].map(item => (
                  <div key={item} className="flex items-center gap-3">
                    <CheckCircle size={16} style={{ color: '#98CC40', flexShrink: 0 }} />
                    <span className="text-slate-300 text-sm">{item}</span>
                  </div>
                ))}
              </div>
            </motion.div>
            <motion.div {...fadeUp(0.1)} className="grid grid-cols-2 gap-4">
              {TEAM_VALUES.map(({ icon: Icon, title, desc }) => (
                <div key={title} className="glass-card p-5">
                  <div className="w-10 h-10 rounded-xl flex items-center justify-center mb-3"
                    style={{ background: 'rgba(152,204,64,0.12)', border: '1px solid rgba(152,204,64,0.25)' }}>
                    <Icon size={18} style={{ color: '#98CC40' }} />
                  </div>
                  <h3 className="text-white font-semibold text-sm mb-2">{title}</h3>
                  <p className="text-slate-400 text-xs leading-relaxed">{desc}</p>
                </div>
              ))}
            </motion.div>
          </div>
        </section>

        {/* What We Offer */}
        <section className="max-w-6xl mx-auto px-4 mb-20">
          <motion.div {...fadeUp(0)} className="text-center mb-12">
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full mb-4 text-sm font-medium"
              style={{ background: 'rgba(152,204,64,0.1)', border: '1px solid rgba(152,204,64,0.25)', color: '#98CC40' }}>
              <Package size={14} /> What We Offer
            </div>
            <h2 className="text-3xl sm:text-4xl font-bold font-display text-white mb-4">
              A Complete System with Verification,<br />
              <span style={{ color: '#98CC40' }}>Badges, CRM & Zero-Return Delivery</span>
            </h2>
            <p className="text-slate-400 max-w-2xl mx-auto">
              Everything a Sri Lankan COD seller needs — from order creation to courier dispatch to customer management.
            </p>
          </motion.div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[
              { icon: Shield,     color: '#98CC40', title: 'KYC Verification',      desc: 'ID + selfie document upload with admin review workflow. Only verified sellers can process orders.' },
              { icon: Award,      color: '#fbbf24', title: 'Badge System',           desc: 'Verified → Trusted → Top Seller → Elite. Auto-assigned based on real performance metrics.' },
              { icon: BarChart2,  color: '#38bdf8', title: 'Seller Scoring',         desc: 'Automated reputation score based on delivery rate, return rate, and fake order reports.' },
              { icon: Truck,      color: '#34d399', title: 'Courier Integration',    desc: 'Pluggable drivers: Fardar, Presto, Kapruka, and custom API. Automatic waybill generation.' },
              { icon: Users,      color: '#fb923c', title: 'CRM & Customer Data',    desc: 'Customer lookup, order history, blacklist detection, and COD limit recommendations.' },
              { icon: Globe,      color: '#a78bfa', title: 'Public Directory',       desc: 'Verified seller listing page visible to buyers. Build trust with your customers.' },
            ].map(({ icon: Icon, color, title, desc }, i) => (
              <motion.div key={title} {...fadeUp(i * 0.06)} whileHover={{ y: -4 }} className="glass-card p-6">
                <div className="w-11 h-11 rounded-xl flex items-center justify-center mb-4"
                  style={{ background: `${color}18`, border: `1px solid ${color}30` }}>
                  <Icon size={20} style={{ color }} />
                </div>
                <h3 className="text-white font-semibold mb-2">{title}</h3>
                <p className="text-slate-400 text-sm leading-relaxed">{desc}</p>
              </motion.div>
            ))}
          </div>
        </section>

        {/* Timeline */}
        <section className="max-w-4xl mx-auto px-4 mb-20">
          <motion.div {...fadeUp(0)} className="text-center mb-12">
            <h2 className="text-3xl font-bold font-display text-white mb-4">Our Journey</h2>
            <p className="text-slate-400">From idea to Sri Lanka's leading COD platform</p>
          </motion.div>
          <div className="relative">
            <div className="absolute left-8 top-0 bottom-0 w-px" style={{ background: 'rgba(152,204,64,0.2)' }} />
            <div className="space-y-8">
              {MILESTONES.map(({ year, title, desc }, i) => (
                <motion.div key={year + title} {...fadeUp(i * 0.08)} className="flex gap-6 pl-4">
                  <div className="relative flex-shrink-0">
                    <div className="w-8 h-8 rounded-full flex items-center justify-center z-10 relative"
                      style={{ background: 'rgba(152,204,64,0.2)', border: '2px solid #98CC40' }}>
                      <div className="w-2 h-2 rounded-full" style={{ background: '#98CC40' }} />
                    </div>
                  </div>
                  <div className="glass-card p-5 flex-1">
                    <span className="text-xs font-bold px-2 py-1 rounded-full mb-3 inline-block"
                      style={{ background: 'rgba(152,204,64,0.15)', color: '#98CC40' }}>{year}</span>
                    <h3 className="text-white font-semibold mb-2">{title}</h3>
                    <p className="text-slate-400 text-sm leading-relaxed">{desc}</p>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="max-w-4xl mx-auto px-4 pb-24">
          <motion.div {...fadeUp(0)} className="relative overflow-hidden rounded-3xl p-8 sm:p-12 text-center"
            style={{ background: 'linear-gradient(135deg, rgba(16,29,56,0.95) 0%, rgba(13,24,48,0.98) 100%)', border: '1px solid rgba(152,204,64,0.25)' }}>
            <div className="absolute inset-0 pointer-events-none overflow-hidden rounded-3xl">
              <div className="absolute -top-20 -right-20 w-64 h-64 rounded-full opacity-20" style={{ background: 'radial-gradient(circle, #98CC40, transparent)' }} />
            </div>
            <div className="relative">
              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full mb-6 text-sm"
                style={{ background: 'rgba(152,204,64,0.15)', border: '1px solid rgba(152,204,64,0.3)', color: '#98CC40' }}>
                <Star size={14} /> Join 500+ Verified Sellers
              </div>
              <h2 className="text-3xl sm:text-4xl font-bold font-display text-white mb-4">Ready to Grow Your COD Business?</h2>
              <p className="text-slate-300 mb-8 max-w-lg mx-auto">Register today, complete KYC, and start processing orders with 5 free starter credits.</p>
              <div className="flex flex-wrap items-center justify-center gap-4">
                <Link to="/register">
                  <motion.button whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.97 }}
                    className="btn-primary flex items-center gap-2 px-8 py-3.5 rounded-xl font-semibold text-white text-base">
                    <Package size={18} /> Create Free Account
                  </motion.button>
                </Link>
                <Link to="/directory">
                  <motion.button whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.97 }}
                    className="flex items-center gap-2 px-6 py-3.5 rounded-xl font-semibold text-slate-300 hover:text-white transition-colors"
                    style={{ background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.12)' }}>
                    <Globe size={16} /> View Directory <ArrowRight size={14} />
                  </motion.button>
                </Link>
              </div>
            </div>
          </motion.div>
        </section>

        {/* Footer */}
        <footer className="border-t py-10 px-4" style={{ borderColor: 'rgba(152,204,64,0.1)' }}>
          <div className="max-w-6xl mx-auto">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-8 mb-8">
              <div>
                <img src="/logo.png" alt="CODShipX" className="h-8 w-auto object-contain mb-3"
                  onError={e => { e.currentTarget.style.display = 'none' }} />
                <p className="text-slate-500 text-xs leading-relaxed">
                  Sri Lanka's first verified COD seller ecosystem. Empowering sellers with tools, trust, and technology.
                </p>
              </div>
              <div>
                <p className="text-slate-300 text-sm font-semibold mb-3">Platform</p>
                <div className="space-y-2">
                  {[['/', 'Home'], ['/directory', 'Seller Directory'], ['/about', 'About Us'], ['/register', 'Get Started']].map(([to, label]) => (
                    <Link key={to} to={to} className="block text-slate-500 text-xs hover:text-slate-300 transition-colors">{label}</Link>
                  ))}
                </div>
              </div>
              <div>
                <p className="text-slate-300 text-sm font-semibold mb-3">Legal</p>
                <div className="space-y-2">
                  {[['/terms', 'Terms & Conditions'], ['/privacy', 'Privacy Policy'], ['/refund-policy', 'Refund & Return Policy']].map(([to, label]) => (
                    <Link key={to} to={to} className="block text-slate-500 text-xs hover:text-slate-300 transition-colors">{label}</Link>
                  ))}
                </div>
              </div>
            </div>
            <div className="border-t pt-6 flex flex-col sm:flex-row items-center justify-between gap-4" style={{ borderColor: 'rgba(255,255,255,0.05)' }}>
              <p className="text-slate-500 text-xs">© {new Date().getFullYear()} CODShipX (Pvt) Ltd. All rights reserved.</p>
              <p className="text-slate-600 text-xs">Sri Lanka COD Logistics & CRM Platform</p>
            </div>
          </div>
        </footer>
      </div>
    </div>
  )
}
