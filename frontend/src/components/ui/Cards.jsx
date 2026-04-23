import { motion } from 'framer-motion'
import { TrendingUp, TrendingDown } from 'lucide-react'

export function StatCard({ title, value, subtitle, icon: Icon, color = 'purple', trend, delay = 0 }) {
  const colors = {
    purple:  { from: '#7c3aed', to: '#6d28d9', bg: 'rgba(124,58,237,0.1)', text: '#a78bfa' },
    cyan:    { from: '#06b6d4', to: '#0891b2', bg: 'rgba(6,182,212,0.1)',  text: '#22d3ee' },
    emerald: { from: '#10b981', to: '#059669', bg: 'rgba(16,185,129,0.1)', text: '#34d399' },
    amber:   { from: '#f59e0b', to: '#d97706', bg: 'rgba(245,158,11,0.1)', text: '#fbbf24' },
    rose:    { from: '#f43f5e', to: '#e11d48', bg: 'rgba(244,63,94,0.1)',  text: '#fb7185' },
  }
  const c = colors[color] || colors.purple

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay, ease: [0.16, 1, 0.3, 1] }}
      whileHover={{ y: -3, transition: { duration: 0.2 } }}
      className="glass-card p-5 stat-card relative overflow-hidden"
    >
      {/* Top gradient line */}
      <div className="absolute top-0 left-0 right-0 h-0.5 rounded-t-2xl"
           style={{ background: `linear-gradient(90deg, ${c.from}, ${c.to})` }} />

      {/* Background icon */}
      <div className="absolute -right-4 -bottom-4 opacity-5">
        <Icon size={80} />
      </div>

      <div className="flex items-start justify-between">
        <div>
          <p className="text-slate-400 text-xs font-medium uppercase tracking-wider mb-1">{title}</p>
          <motion.p
            className="text-3xl font-bold text-white font-display"
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: delay + 0.2, type: 'spring' }}
          >
            {value}
          </motion.p>
          {subtitle && <p className="text-slate-400 text-xs mt-1">{subtitle}</p>}
          {trend !== undefined && (
            <div className={`flex items-center gap-1 mt-2 text-xs font-medium ${trend >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
              {trend >= 0 ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
              {Math.abs(trend)}% from last month
            </div>
          )}
        </div>
        <motion.div
          className="w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0"
          style={{ background: c.bg }}
          whileHover={{ rotate: 10, scale: 1.05 }}
        >
          <Icon size={22} style={{ color: c.text }} />
        </motion.div>
      </div>
    </motion.div>
  )
}

export function GlassCard({ children, className = '', delay = 0, ...props }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay }}
      className={`glass-card ${className}`}
      {...props}
    >
      {children}
    </motion.div>
  )
}
