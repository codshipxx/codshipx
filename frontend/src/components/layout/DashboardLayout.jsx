import { useEffect, useRef, useState } from 'react'
import { useSelector } from 'react-redux' 
import { Link, useNavigate } from 'react-router-dom'
import { useDispatch } from 'react-redux'
import { Bell, Search, ChevronDown, Menu, LogOut, User, Zap, Moon, Sun, Info, AlertTriangle, CheckCircle, X } from 'lucide-react'
import Sidebar from './Sidebar'
import { logout, setUser } from '@/store/slices/authSlice'
import toast from 'react-hot-toast'
import api from '@/utils/api'

function TopHeader({ onMenuToggle, isAdmin, onToggleTheme, theme, togglingTheme }) {
  const { user } = useSelector(s => s.auth)
  const dispatch = useDispatch()
  const navigate = useNavigate()
  const [showUserMenu, setShowUserMenu] = useState(false)
  const [search, setSearch] = useState('')
  const [notifications, setNotifications] = useState([])
  const [unread, setUnread] = useState(0)
  const [showBell, setShowBell] = useState(false)
  const bellRef = useRef(null)

  const NOTIF_ICONS = { info: Info, warning: AlertTriangle, success: CheckCircle, urgent: Zap }
  const NOTIF_COLORS = { info: '#60a5fa', warning: '#fbbf24', success: '#34d399', urgent: '#fb7185' }

  useEffect(() => {
    if (isAdmin) return
    const load = () => {
      api.get('/seller/notifications').then(r => {
        setNotifications(r.data.notifications || [])
        setUnread(r.data.unread || 0)
      }).catch(() => {})
    }
    load()
    const t = setInterval(load, 60000)
    return () => clearInterval(t)
  }, [isAdmin])

  useEffect(() => {
    const handler = (e) => { if (bellRef.current && !bellRef.current.contains(e.target)) setShowBell(false) }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  const markRead = async (id) => {
    await api.post(`/seller/notifications/${id}/read`).catch(() => {})
    setNotifications(prev => prev.map(n => n.id === id ? { ...n, is_read: true } : n))
    setUnread(prev => Math.max(0, prev - 1))
  }

  const markAllRead = async () => {
    await api.post('/seller/notifications/read-all').catch(() => {})
    setNotifications(prev => prev.map(n => ({ ...n, is_read: true })))
    setUnread(0)
  }

  const handleLogout = () => {
    dispatch(logout())
    toast.success('Logged out successfully')
    navigate('/login')
  }

  const creditBalance = user?.credit?.balance ?? 0
  const lowCreditThreshold = user?.low_credit_threshold ?? 10
  const businessName = user?.business_name || user?.name || 'My Company'

  return (
    <header className="h-14 flex items-center px-4 gap-3 sticky top-0 z-40" style={{
      background: 'var(--header-bg)',
      backdropFilter: 'blur(16px)',
      borderBottom: '1px solid var(--header-border)',
      boxShadow: 'var(--header-shadow)',
    }}>
      {/* Mobile menu */}
      <button onClick={onMenuToggle} className="lg:hidden p-1.5 rounded-lg transition-colors" style={{ color: 'var(--color-primary)' }} onMouseEnter={e=>e.currentTarget.style.background='var(--sidebar-hover)'} onMouseLeave={e=>e.currentTarget.style.background='transparent'}>
        <Menu size={20} />
      </button>

      {/* Company name + credits */}
      {!isAdmin && (
        <div className="flex items-center gap-2 mr-2">
          <span className="font-bold text-sm hidden sm:block truncate max-w-[140px]" style={{ color: 'var(--text-primary)' }}>{businessName}</span>
          <span className="hidden sm:flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold text-white"
            style={{ background: creditBalance < lowCreditThreshold ? 'linear-gradient(135deg,#f43f5e,#e11d48)' : 'linear-gradient(135deg,#10b981,#059669)' }}>
            <Zap size={9} />
            {creditBalance} credits
          </span>
        </div>
      )}

      {/* ORDERS / LEADS nav pills */}
      {!isAdmin && (
        <div className="hidden md:flex gap-1.5">
          <Link to="/seller/orders/manage"
            className="px-3 py-1 text-white text-xs font-bold rounded-lg transition-all hover:scale-105"
            style={{ background: 'linear-gradient(135deg, #101D38, #1a3060)', boxShadow: '0 2px 8px rgba(16,29,56,0.35)' }}>
            ORDERS
          </Link>
          <Link to="/seller/orders/new-orders"
            className="px-3 py-1 text-white text-xs font-bold rounded-lg transition-all hover:scale-105"
            style={{ background: 'linear-gradient(135deg, #101D38, #1a3060)', boxShadow: '0 2px 8px rgba(16,29,56,0.40)' }}>
            LEADS
          </Link>
        </div>
      )}

      {/* Search */}
      <div className="flex-1 max-w-md">
        <div className="relative">
          <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: '#98CC40' }} />
          <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--color-primary)' }} />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search Waybill / Order Number / Name / Phone..."
            className="w-full pl-8 pr-4 py-1.5 rounded-xl text-xs outline-none transition-all"
            style={{
              background: 'var(--header-input-bg)',
              border: '1.5px solid var(--color-border)',
              color: 'var(--text-primary)',
            }}
            onFocus={e => {
              e.target.style.border = '1.5px solid var(--color-border-strong)'
              e.target.style.background = 'var(--header-input-focus-bg)'
              e.target.style.boxShadow = '0 0 0 3px var(--color-primary-glow)'
            }}
            onBlur={e => {
              e.target.style.border = '1.5px solid var(--color-border)'
              e.target.style.background = 'var(--header-input-bg)'
              e.target.style.boxShadow = 'none'
            }}
          />
        </div>
      </div>

      <div className="flex items-center gap-2 ml-auto">
        <button
          type="button"
          onClick={onToggleTheme}
          disabled={togglingTheme}
          className="p-1.5 rounded-lg transition-colors"
          style={{ color: 'var(--color-primary)' }}
          onMouseEnter={e=>e.currentTarget.style.background='var(--sidebar-hover)'}
          onMouseLeave={e=>e.currentTarget.style.background='transparent'}
        >
          {theme === 'light' ? <Moon size={17} /> : <Sun size={17} />}
        </button>

        {/* Notification bell */}
        <div className="relative" ref={bellRef}>
          <button
            className="relative p-1.5 rounded-lg transition-colors"
            style={{ color: 'var(--color-primary)' }}
            onClick={() => setShowBell(v => !v)}
            onMouseEnter={e=>e.currentTarget.style.background='var(--sidebar-hover)'}
            onMouseLeave={e=>e.currentTarget.style.background='transparent'}
          >
            <Bell size={17} style={{ color: 'var(--color-primary)' }} />
            {!isAdmin && unread > 0 && (
              <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full text-[9px] font-bold text-white flex items-center justify-center" style={{ background: '#fb7185' }}>
                {unread > 9 ? '9+' : unread}
              </span>
            )}
          </button>

          {showBell && !isAdmin && (
            <div className="absolute right-0 top-full mt-1 w-80 rounded-xl z-50 overflow-hidden"
              style={{ background: 'var(--color-card)', border: '1px solid var(--color-border)', boxShadow: 'var(--shadow-card)' }}>
              <div className="flex items-center justify-between px-4 py-2.5 border-b" style={{ borderColor: 'var(--color-border)' }}>
                <span className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>Notifications</span>
                <div className="flex items-center gap-2">
                  {unread > 0 && (
                    <button onClick={markAllRead} className="text-xs" style={{ color: 'var(--color-primary)' }}>Mark all read</button>
                  )}
                  <button onClick={() => setShowBell(false)} className="text-slate-400 hover:text-white"><X size={14} /></button>
                </div>
              </div>
              <div className="max-h-80 overflow-y-auto">
                {notifications.length === 0 ? (
                  <p className="text-center py-6 text-xs" style={{ color: 'var(--text-muted)' }}>No notifications</p>
                ) : notifications.map(n => {
                  const Icon = NOTIF_ICONS[n.type] || Info
                  const color = NOTIF_COLORS[n.type] || '#60a5fa'
                  return (
                    <div
                      key={n.id}
                      onClick={() => !n.is_read && markRead(n.id)}
                      className="flex items-start gap-3 px-4 py-3 cursor-pointer transition-colors"
                      style={{ background: n.is_read ? 'transparent' : 'rgba(124,58,237,0.06)', borderBottom: '1px solid var(--color-border)' }}
                      onMouseEnter={e=>e.currentTarget.style.background='var(--sidebar-hover)'}
                      onMouseLeave={e=>e.currentTarget.style.background=n.is_read?'transparent':'rgba(124,58,237,0.06)'}
                    >
                      <Icon size={14} className="flex-shrink-0 mt-0.5" style={{ color }} />
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>{n.title}</p>
                        <p className="text-[11px] mt-0.5 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>{n.message}</p>
                        <p className="text-[10px] mt-1" style={{ color: 'var(--text-muted)' }}>{new Date(n.created_at).toLocaleString()}</p>
                      </div>
                      {!n.is_read && <span className="w-2 h-2 rounded-full flex-shrink-0 mt-1" style={{ background: '#7c3aed' }} />}
                    </div>
                  )
                })}
              </div>
            </div>
          )}
        </div>

        {/* User menu */}
        <div className="relative">
          <button
            onClick={() => setShowUserMenu(v => !v)}
            className="flex items-center gap-2 px-2 py-1 rounded-xl transition-colors"
            onMouseEnter={e=>e.currentTarget.style.background='rgba(152,204,64,0.10)'}
            onMouseLeave={e=>e.currentTarget.style.background='transparent'}
          >
            <div className="w-7 h-7 rounded-full flex items-center justify-center text-white text-xs font-bold"
              style={{ background: 'linear-gradient(135deg, var(--color-navy), var(--color-primary))' }}>
              {user?.name?.charAt(0)?.toUpperCase() || 'U'}
            </div>
            <span className="text-sm font-semibold hidden sm:block" style={{ color: 'var(--text-primary)' }}>{user?.name?.split(' ')[0]}</span>
            <ChevronDown size={13} className="hidden sm:block" style={{ color: 'var(--color-primary)' }} />
          </button>
          {showUserMenu && (
            <div className="absolute right-0 top-full mt-1 w-44 rounded-xl z-50 py-1.5 overflow-hidden"
              style={{ background: 'var(--color-card)', border: '1px solid var(--color-border)', boxShadow: 'var(--shadow-card)' }}>
              <button onClick={() => { setShowUserMenu(false); navigate(isAdmin ? '/admin' : '/seller') }}
                className="flex items-center gap-2 px-3 py-2 w-full text-sm transition-colors"
                style={{ color: 'var(--text-secondary)' }}
                onMouseEnter={e=>e.currentTarget.style.background='var(--sidebar-hover)'}
                onMouseLeave={e=>e.currentTarget.style.background='transparent'}>
                <User size={13} style={{ color: 'var(--color-primary)' }} /> Profile
              </button>
              <hr className="my-1" style={{ borderColor: 'var(--color-border)' }} />
              <button onClick={handleLogout}
                className="flex items-center gap-2 px-3 py-2 w-full text-sm transition-colors"
                style={{ color: '#fb7185' }}
                onMouseEnter={e=>e.currentTarget.style.background='rgba(244,63,94,0.12)'}
                onMouseLeave={e=>e.currentTarget.style.background='transparent'}>
                <LogOut size={13} /> Logout
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}

export default function DashboardLayout({ children, isAdmin = false }) {
  const dispatch = useDispatch()
  const { user } = useSelector((s) => s.auth)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [togglingTheme, setTogglingTheme] = useState(false)
  const theme = user?.preferred_theme || 'dark'

  useEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])

  const handleToggleTheme = async () => {
    const nextTheme = theme === 'light' ? 'dark' : 'light'
    document.documentElement.dataset.theme = nextTheme
    setTogglingTheme(true)
    try {
      let res
      try {
        res = await api.patch('/auth/theme', { theme: nextTheme })
      } catch (error) {
        if (![404, 405].includes(error?.response?.status)) {
          throw error
        }

        res = await api.post('/auth/theme', { theme: nextTheme })
      }

      dispatch(setUser(res.data.user))
      toast.success(`${nextTheme === 'light' ? 'Light' : 'Dark'} mode enabled`)
    } catch {
      document.documentElement.dataset.theme = theme
      toast.error('Failed to update theme')
    } finally {
      setTogglingTheme(false)
    }
  }

  return (
    <div className="flex min-h-screen" style={{ background: 'var(--color-bg)' }}>
      {/* Subtle animated background */}
      <div className="bg-animated" />

      {/* Sidebar */}
      <Sidebar isAdmin={isAdmin} mobileOpen={mobileOpen} onMobileClose={() => setMobileOpen(false)} />

      {/* Mobile overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-30 lg:hidden" onClick={() => setMobileOpen(false)} />
      )}

      {/* Main area */}
      <div className="flex-1 flex flex-col min-w-0">
        <TopHeader
          onMenuToggle={() => setMobileOpen(v => !v)}
          isAdmin={isAdmin}
          onToggleTheme={handleToggleTheme}
          theme={theme}
          togglingTheme={togglingTheme}
        />
        <main className="flex-1 p-4 lg:p-6 overflow-x-hidden page-enter">
          {children}
        </main>
      </div>
    </div>
  )
}
