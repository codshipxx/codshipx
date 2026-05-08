import { useState } from 'react'
import { LayoutDashboard, ListOrdered, LogOut, Menu, MonitorSmartphone, ShieldAlert, UserCircle2, X } from 'lucide-react'
import api from '@/utils/api'

const sidebarItems = [
  { id: 'overview', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'profile', label: 'Profile', icon: UserCircle2 },
  { id: 'orders', label: 'Orders', icon: ListOrdered },
  { id: 'complaints', label: 'Complaints', icon: ShieldAlert },
  { id: 'sessions', label: 'Devices', icon: MonitorSmartphone },
]

export default function DashboardLayout({ customer, activeTab, onTabChange, onLogout, needsProfileCompletion, children }) {
  const [mobileOpen, setMobileOpen] = useState(false)
  const apiOrigin = (() => {
    try {
      return new URL(api?.defaults?.baseURL || '/api', window.location.origin).origin
    } catch {
      return window.location.origin
    }
  })()
  const avatarUrl = customer?.avatar_url
    ? (/^https?:\/\//i.test(customer.avatar_url)
      ? customer.avatar_url
      : `${apiOrigin}${customer.avatar_url.startsWith('/') ? customer.avatar_url : `/${customer.avatar_url}`}`)
    : ''

  const SidebarPanel = (
    <aside className="flex h-full flex-col text-slate-100" style={{ borderRight: '1px solid var(--color-border)', background: 'var(--sidebar-bg)' }}>
      <div className="px-5 py-5" style={{ borderBottom: '1px solid var(--color-border)' }}>
        <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-lime-300">Customer Portal</p>
        <div className="mt-4 flex items-center gap-3">
          {avatarUrl ? (
            <img src={avatarUrl} alt="Customer avatar" className="h-12 w-12 rounded-2xl object-cover ring-2 ring-white/10" onError={(e) => { e.currentTarget.style.display = 'none' }} />
          ) : (
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10 text-lg font-bold text-white">
              {(customer?.name || customer?.mobile || 'C').charAt(0).toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-white">{customer?.name || 'Customer Account'}</p>
            <p className="truncate text-xs text-slate-300">{customer?.mobile || '-'}</p>
          </div>
        </div>
      </div>

      <div className="flex-1 px-3 py-4">
        <div className="space-y-1.5">
          {sidebarItems.map((item) => {
            const Icon = item.icon
            const selected = activeTab === item.id
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onTabChange(item.id)
                  setMobileOpen(false)
                }}
                className={`flex h-11 w-full items-center gap-3 rounded-2xl px-4 text-sm font-medium transition ${selected ? 'text-white shadow-[0_8px_30px_rgba(22,163,74,0.28)]' : 'text-slate-300 hover:bg-white/5 hover:text-white'}`}
                style={selected ? { background: 'var(--gradient-primary)' } : undefined}
              >
                <Icon size={16} />
                {item.label}
              </button>
            )
          })}
        </div>
      </div>

      <div className="px-4 py-4" style={{ borderTop: '1px solid var(--color-border)' }}>
        <button type="button" onClick={onLogout} className="flex h-11 w-full items-center justify-center gap-2 rounded-2xl border border-rose-400/25 bg-rose-500/10 text-sm font-semibold text-rose-200 transition hover:bg-rose-500/15">
          <LogOut size={15} /> Logout
        </button>
      </div>
    </aside>
  )

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[280px_1fr]">
      <div className="hidden lg:block">{SidebarPanel}</div>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 lg:hidden">
          <div className="absolute inset-y-0 left-0 w-[290px] shadow-2xl">
            <div className="flex items-center justify-end border-b border-white/10 bg-[#081b2f] px-4 py-3">
              <button type="button" onClick={() => setMobileOpen(false)} className="rounded-xl p-2 text-slate-200 hover:bg-white/10">
                <X size={18} />
              </button>
            </div>
            {SidebarPanel}
          </div>
        </div>
      )}

      <div className="min-h-screen" style={{ background: 'var(--color-bg)' }}>
        <header className="sticky top-0 z-30 backdrop-blur" style={{ background: 'var(--header-bg)', borderBottom: '1px solid var(--header-border)' }}>
          <div className="flex items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
            <div className="flex items-center gap-3">
              <button type="button" onClick={() => setMobileOpen(true)} className="rounded-2xl p-2 lg:hidden" style={{ border: '1px solid var(--color-border)', color: 'var(--text-primary)' }}>
                <Menu size={18} />
              </button>
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.26em]" style={{ color: 'var(--color-primary)' }}>Dashboard</p>
                <h1 className="text-xl font-bold" style={{ color: 'var(--text-primary)' }}>Welcome back, {customer?.name?.split(' ')[0] || 'Customer'}</h1>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2">
              <div className="rounded-2xl px-4 py-2 text-right" style={{ border: '1px solid var(--color-border)', background: 'var(--color-card)' }}>
                <p className="text-[11px] font-semibold uppercase tracking-[0.2em]" style={{ color: 'var(--text-muted)' }}>Mobile</p>
                <p className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>{customer?.mobile || '-'}</p>
              </div>
              <div className={`rounded-2xl px-4 py-2 text-sm font-semibold ${needsProfileCompletion ? 'border border-amber-400/30 bg-amber-500/10 text-amber-300' : 'border border-emerald-400/30 bg-emerald-500/10 text-emerald-300'}`}>
                {needsProfileCompletion ? 'Profile completion required' : 'Profile completed'}
              </div>
            </div>
          </div>
        </header>

        <main className="px-4 py-6 sm:px-6 lg:px-8">
          <section className="space-y-5">{children}</section>
        </main>
      </div>
    </div>
  )
}
