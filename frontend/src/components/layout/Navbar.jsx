import { useState, useEffect } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useSelector } from 'react-redux'
import { motion, AnimatePresence } from 'framer-motion'
import { Menu, X, LayoutDashboard, Globe, Info, Zap, ChevronRight, Moon, Sun } from 'lucide-react'
import { useTheme } from '@/hooks/useTheme'

const NAV_LINKS = [
  { to: '/directory', label: 'Directory', icon: Globe,  accent: '#98CC40', badge: 'Live' },
  { to: '/about',     label: 'About',     icon: Info,   accent: '#38bdf8', badge: null  },
]

export default function Navbar() {
  const [scrolled,   setScrolled]   = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const { user } = useSelector((s) => s.auth)
  const location  = useLocation()
  const { theme, toggle: toggleTheme } = useTheme()

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20)
    window.addEventListener('scroll', onScroll)
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => setMobileOpen(false), [location])

  const dashLink  = user?.role === 'admin' ? '/admin' : '/seller'
  const isActive  = (to) => location.pathname === to || location.pathname.startsWith(to + '/')

  return (
    <>
      <motion.header
        initial={{ y: -70 }}
        animate={{ y: 0 }}
        transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
        className="fixed top-0 left-0 right-0 z-50 transition-all duration-300"
        style={{
          background: scrolled ? 'rgba(7,14,28,0.95)' : 'transparent',
          backdropFilter: scrolled ? 'blur(24px)' : 'none',
          WebkitBackdropFilter: scrolled ? 'blur(24px)' : 'none',
          borderBottom: scrolled ? '1px solid rgba(152,204,64,0.15)' : 'none',
          boxShadow: scrolled ? '0 4px 32px rgba(0,0,0,0.3)' : 'none',
        }}
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">

          {/* Logo */}
          <Link to="/" className="flex items-center gap-2.5 group flex-shrink-0">
            <motion.div whileHover={{ scale: 1.05 }} className="flex items-center gap-2">
              <img src="/logo.png" alt="CODShipX" className="h-9 w-auto object-contain"
                onError={e => { e.currentTarget.style.display = 'none' }} />
              <span className="text-lg font-bold tracking-tight" style={{ color: '#98CC40' }}>
                COD<span style={{ color: 'white' }}>ShipX</span>
              </span>
            </motion.div>
          </Link>

          {/* Desktop nav */}
          <nav className="hidden md:flex items-center gap-1">
            {NAV_LINKS.map(({ to, label, icon: Icon, accent, badge }) => {
              const active = isActive(to)
              return (
                <Link key={to} to={to} className="relative px-4 py-2 group">
                  {/* hover bg */}
                  <motion.span
                    className="absolute inset-0 rounded-xl -z-10"
                    style={{ background: `${accent}10` }}
                    initial={{ opacity: 0, scale: 0.9 }}
                    whileHover={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.15 }}
                  />
                  <span className={`text-sm font-medium transition-colors duration-200 flex items-center gap-1.5 ${
                    active ? 'text-white' : 'text-slate-400 group-hover:text-white'
                  }`}>
                    <Icon size={14} className="transition-transform duration-200 group-hover:scale-110" style={{ color: active ? accent : undefined }} />
                    {label}
                    {badge && (
                      <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full animate-pulse"
                        style={{ background: `${accent}25`, color: accent }}>
                        {badge}
                      </span>
                    )}
                  </span>
                  {/* active/hover underline */}
                  <motion.span
                    className="absolute bottom-0.5 left-3 right-3 h-0.5 rounded-full"
                    style={{ background: `linear-gradient(90deg, transparent, ${accent}, transparent)` }}
                    initial={false}
                    animate={{ scaleX: active ? 1 : 0, opacity: active ? 1 : 0 }}
                    whileHover={{ scaleX: 1, opacity: 0.7 }}
                    transition={{ duration: 0.2 }}
                  />
                </Link>
              )
            })}
            <a href="#features" className="relative px-4 py-2 group">
              <motion.span
                className="absolute inset-0 rounded-xl -z-10"
                style={{ background: 'rgba(152,204,64,0.08)' }}
                initial={{ opacity: 0, scale: 0.9 }}
                whileHover={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.15 }}
              />
              <span className="text-sm font-medium text-slate-400 group-hover:text-white transition-colors duration-200 flex items-center gap-1.5">
                <Zap size={14} className="transition-transform duration-200 group-hover:scale-110" />
                Features
              </span>
            </a>
          </nav>

          {/* Desktop CTA */}
          <div className="hidden md:flex items-center gap-2">
            {/* Theme toggle */}
            <motion.button
              whileTap={{ scale: 0.9 }}
              onClick={toggleTheme}
              className="p-2 rounded-xl transition-all"
              style={{ color: '#98CC40', border: '1px solid rgba(152,204,64,0.2)' }}
              title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              onMouseEnter={e => e.currentTarget.style.background = 'rgba(152,204,64,0.12)'}
              onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
            >
              {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
            </motion.button>
            {user ? (
              <Link to={dashLink}>
                <motion.button
                  whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold text-white"
                  style={{ background: 'linear-gradient(135deg, #98CC40, #6ea832)', boxShadow: '0 0 20px rgba(152,204,64,0.3)' }}
                >
                  <LayoutDashboard size={15} /> Dashboard
                </motion.button>
              </Link>
            ) : (
              <>
                <Link to="/login">
                  <motion.button
                    whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}
                    className="px-4 py-2 rounded-xl text-sm font-medium transition-all"
                    style={{ color: 'rgba(255,255,255,0.75)', border: '1px solid rgba(255,255,255,0.1)' }}
                    onMouseEnter={e => { e.currentTarget.style.borderColor = 'rgba(152,204,64,0.4)'; e.currentTarget.style.color = '#fff' }}
                    onMouseLeave={e => { e.currentTarget.style.borderColor = 'rgba(255,255,255,0.1)'; e.currentTarget.style.color = 'rgba(255,255,255,0.75)' }}
                  >
                    Sign In
                  </motion.button>
                </Link>
                <Link to="/register">
                  <motion.button
                    whileHover={{ scale: 1.03, boxShadow: '0 0 24px rgba(152,204,64,0.45)' }}
                    whileTap={{ scale: 0.97 }}
                    className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold text-white"
                    style={{ background: 'linear-gradient(135deg, #98CC40, #6ea832)', boxShadow: '0 0 16px rgba(152,204,64,0.25)' }}
                  >
                    <Zap size={14} /> Get Started
                  </motion.button>
                </Link>
              </>
            )}
          </div>

          {/* Mobile hamburger */}
          <motion.button
            whileTap={{ scale: 0.9 }}
            className="md:hidden p-2 rounded-lg transition-all"
            style={{ color: 'rgba(255,255,255,0.8)', border: '1px solid rgba(255,255,255,0.1)' }}
            onClick={() => setMobileOpen((v) => !v)}
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.span key={mobileOpen ? 'x' : 'menu'}
                initial={{ rotate: -90, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }}
                exit={{ rotate: 90, opacity: 0 }} transition={{ duration: 0.15 }}>
                {mobileOpen ? <X size={20} /> : <Menu size={20} />}
              </motion.span>
            </AnimatePresence>
          </motion.button>
        </div>
      </motion.header>

      {/* Mobile drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="fixed inset-0 z-40 bg-black/70 backdrop-blur-sm md:hidden"
              onClick={() => setMobileOpen(false)}
            />
            <motion.div
              initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 28, stiffness: 300 }}
              className="fixed top-0 right-0 bottom-0 z-50 w-72 md:hidden flex flex-col"
              style={{ background: 'rgba(7,14,28,0.98)', borderLeft: '1px solid rgba(152,204,64,0.12)' }}
            >
              <div className="flex items-center justify-between px-5 py-4 border-b border-white/5">
                <span className="text-base font-bold" style={{ color: '#98CC40' }}>COD<span className="text-white">ShipX</span></span>
                <button onClick={() => setMobileOpen(false)} className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-white/5 transition-all">
                  <X size={18} />
                </button>
              </div>

              <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
                {NAV_LINKS.map(({ to, label, icon: Icon }) => {
                  const active = isActive(to)
                  return (
                    <Link key={to} to={to}
                      className="flex items-center justify-between px-4 py-3 rounded-xl transition-all text-sm font-medium"
                      style={{
                        color: active ? '#98CC40' : 'rgba(180,200,230,0.8)',
                        background: active ? 'rgba(152,204,64,0.1)' : 'transparent',
                        border: active ? '1px solid rgba(152,204,64,0.2)' : '1px solid transparent',
                      }}
                    >
                      <span className="flex items-center gap-3"><Icon size={16} />{label}</span>
                      <ChevronRight size={14} className="opacity-50" />
                    </Link>
                  )
                })}
                <a href="#features" onClick={() => setMobileOpen(false)}
                  className="flex items-center justify-between px-4 py-3 rounded-xl text-sm font-medium transition-all"
                  style={{ color: 'rgba(180,200,230,0.8)', border: '1px solid transparent' }}
                >
                  <span className="flex items-center gap-3"><Zap size={16} />Features</span>
                  <ChevronRight size={14} className="opacity-50" />
                </a>
              </nav>

              <div className="p-4 border-t border-white/5 space-y-2">
                {user ? (
                  <Link to={dashLink}
                    className="w-full flex items-center justify-center gap-2 py-3 rounded-xl font-semibold text-sm text-white"
                    style={{ background: 'linear-gradient(135deg, #98CC40, #6ea832)' }}>
                    <LayoutDashboard size={16} /> Go to Dashboard
                  </Link>
                ) : (
                  <>
                    <Link to="/login"
                      className="w-full flex items-center justify-center py-3 rounded-xl text-sm font-medium transition-all"
                      style={{ color: 'rgba(255,255,255,0.75)', border: '1px solid rgba(255,255,255,0.12)' }}>
                      Sign In
                    </Link>
                    <Link to="/register"
                      className="w-full flex items-center justify-center gap-2 py-3 rounded-xl font-semibold text-sm text-white"
                      style={{ background: 'linear-gradient(135deg, #98CC40, #6ea832)', boxShadow: '0 0 20px rgba(152,204,64,0.3)' }}>
                      <Zap size={15} /> Get Started Free
                    </Link>
                  </>
                )}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  )
}
