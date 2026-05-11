import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useSelector } from 'react-redux'
import {
  LayoutDashboard, Package, CreditCard, Shield,
  Truck, RotateCcw, CheckCircle, XCircle, RefreshCw, Archive,
  Upload, Box, BarChart2, Users, DollarSign, RefreshCcw,
  ChevronDown, ChevronUp, Globe, FileText,
  Repeat, Wrench, Inbox, Edit, X, Phone, FileSpreadsheet,
  MessageSquare, Building, Settings, Bell, KeyRound, AlertCircle, ShieldAlert,
} from 'lucide-react'

// Persist sidebar group open/close state across page navigations (Sidebar remounts on each page)
const sidebarGroupOpenState = {}

const persistCurrentDashboardScroll = () => {
  const el = document.getElementById('dash-content')
  if (!el) return
  try {
    sessionStorage.setItem('dash:pendingScrollTop', String(el.scrollTop || 0))
  } catch {
    // Ignore storage errors and continue navigation.
  }
}

const resolveImageUrl = (path) => {
  if (!path) return ''
  if (/^https?:\/\//i.test(path)) return path
  const apiBase = import.meta.env.VITE_API_URL || '/api'
  let origin = window.location.origin
  try {
    origin = new URL(apiBase, window.location.origin).origin
  } catch {
    origin = window.location.origin
  }
  return `${origin}${path.startsWith('/') ? path : `/${path}`}`
}

const sellerNav = [
  { to: '/seller',               icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/seller/update-status', icon: RefreshCcw,      label: 'Update Status', roles: ['seller_admin', 'seller_user'] },
  {
    label: 'Orders', icon: Package, group: true,
    children: [
      { to: '/seller/orders/draft',        icon: Archive,         label: 'Draft' },
      { to: '/seller/orders/external',     icon: Globe,           label: 'External Orders' },
      { to: '/seller/orders/manage',       icon: Edit,            label: 'Add / Edit Orders' },
      { to: '/seller/orders/new-orders',   icon: Inbox,           label: 'New Orders' },
      { to: '/seller/orders/processing',   icon: RefreshCw,       label: 'Processing Orders' },
      { to: '/seller/orders/dispatched',   icon: Truck,           label: 'Dispatched Orders' },
      { to: '/seller/orders/in-transit',   icon: RefreshCw,       label: 'In Transit Orders' },
      { to: '/seller/orders/ongoing',      icon: RefreshCw,       label: 'Ongoing Orders' },
      { to: '/seller/orders/farder-mirror',icon: Globe,           label: 'Farder Mirror' },
      { to: '/seller/orders/upload-excel', icon: Upload,          label: 'Upload Excel' },
      { to: '/seller/orders/bulk',         icon: FileSpreadsheet, label: 'Bulk Orders' },
    ],
  },
  {
    label: 'After Sales', icon: RotateCcw, group: true,
    children: [
      { to: '/seller/orders/returned',          icon: RotateCcw,   label: 'Return Orders' },
      { to: '/seller/orders/return-received',   icon: CheckCircle, label: 'Return Transferred' },
      { to: '/seller/orders/return-complete',   icon: CheckCircle, label: 'Return Complete' },
      { to: '/seller/orders/exchange',          icon: Repeat,      label: 'Exchange Orders' },
      { to: '/seller/orders/exchange-received', icon: CheckCircle, label: 'Exchange Received' },
      { to: '/seller/orders/warranty',          icon: Wrench,      label: 'Warranty Orders' },
      { to: '/seller/orders/warranty-received', icon: CheckCircle, label: 'Warranty Received' },
      { to: '/seller/orders/rescheduled',       icon: RefreshCw,   label: 'Rescheduled Orders' },
      { to: '/seller/orders/date-changed',      icon: RefreshCw,   label: 'Date Changed Orders' },
      { to: '/seller/orders/rearranged',        icon: RefreshCw,   label: 'Rearranged Orders' },
      { to: '/seller/orders/damaged',           icon: AlertCircle, label: 'Damaged Orders' },
      { to: '/seller/orders/hold',              icon: AlertCircle, label: 'Hold Orders' },
      { to: '/seller/orders/label-print',       icon: FileText,    label: 'Label Print Orders' },
      { to: '/seller/orders/delivered',         icon: CheckCircle, label: 'Delivered Orders' },
      { to: '/seller/orders/cancelled',         icon: XCircle,     label: 'Canceled Orders' },
    ],
  },
  {
    label: 'Inventory', icon: Box, group: true, roles: ['seller_admin', 'seller_user'],
    children: [
      { to: '/seller/inventory',         icon: Package,   label: 'Products Management', roles: ['seller_admin', 'seller_user'] },
      { to: '/seller/inventory/grn',     icon: FileText,  label: 'GRN', roles: ['seller_admin'] },
      { to: '/seller/inventory/returns', icon: RotateCcw, label: 'Order Returns', roles: ['seller_admin'] },
    ],
  },
  {
    label: 'Finance', icon: DollarSign, group: true, roles: ['seller_admin'],
    children: [
      { to: '/seller/finance/expenses',         label: 'Expenses' },
      { to: '/seller/finance/cod-received',     label: 'COD Payments Received' },
      { to: '/seller/finance/cod-pending',      label: 'COD Payments Pending' },
      { to: '/seller/finance/general-payments', label: 'General Payments' },
      { to: '/seller/finance/marketing',        label: 'Marketing Expenses' },
    ],
  },
  {
    label: 'Reports', icon: BarChart2, group: true, roles: ['seller_admin', 'seller_viewer'],
    children: [
      { to: '/seller/reports/orders',       label: 'Order Report' },
      { to: '/seller/reports/inventory',    label: 'Inventory Report' },
      { to: '/seller/reports/delivery',     label: 'Delivery Report' },
      { to: '/seller/reports/grn',          label: 'GRN Report' },
      { to: '/seller/reports/expenses',     label: 'Expenses Report' },
      { to: '/seller/reports/income',       label: 'Income Report' },
      { to: '/seller/reports/customers',    label: 'Customer Report' },
      { to: '/seller/reports/profit-loss',  label: 'P & L Report' },
      { to: '/seller/reports/item-pl',      label: 'Item P & L Report' },
    ],
  },
  { divider: true, label: 'MY ACCOUNT' },
  { to: '/seller/contacts',        icon: Phone,         label: 'My Contact', roles: ['seller_admin', 'seller_user'] },
  { to: '/seller/notes',            icon: FileText,      label: 'My Notes', roles: ['seller_admin', 'seller_user'] },
  { to: '/seller/sms-config',       icon: MessageSquare, label: 'SMS Configuration', roles: ['seller_admin'] },
  { to: '/seller/sms-gateway',      icon: MessageSquare, label: 'SMS Gateway', roles: ['seller_admin'] },
  { to: '/seller/security',         icon: KeyRound,      label: 'Password & Security' },
  {
    label: 'My Company', icon: Building, group: true, roles: ['seller_admin'],
    children: [
      { to: '/seller/company/company',  label: 'Company Management' },
      { to: '/seller/company/stores',   label: 'Stores Management' },
      { to: '/seller/company/users',    label: 'User Management' },
      { to: '/seller/company/waybill',  label: 'Set Waybill Range' },
    ],
  },
  { to: '/seller/credits', icon: CreditCard,    label: 'Subscriptions', roles: ['seller_admin'] },
]

const adminNav = [
  { to: '/admin',           icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/admin/sellers',   icon: Users,           label: 'Sellers', roles: ['super_admin', 'admin', 'sales', 'support'] },
  { to: '/admin/orders',    icon: Package,         label: 'All Orders', roles: ['super_admin', 'admin', 'support'] },
  { to: '/admin/kyc',       icon: Shield,          label: 'KYC Review', roles: ['super_admin', 'admin'] },
  { to: '/admin/credits',          icon: CreditCard,      label: 'Credits', roles: ['super_admin', 'admin', 'finance'] },
  { to: '/admin/finance',          icon: DollarSign,      label: 'Finance', roles: ['super_admin', 'finance'] },
  { to: '/admin/credit-packages',   icon: Package,         label: 'Credit Packages', roles: ['super_admin'] },
  { to: '/admin/notifications',      icon: Bell,            label: 'Notifications', roles: ['super_admin', 'admin', 'support'] },
  { to: '/admin/complaints',         icon: ShieldAlert,     label: 'Complaints', roles: ['super_admin', 'admin', 'support'] },
  { to: '/admin/sms-gateway-requests', icon: MessageSquare, label: 'SMS Requests', roles: ['super_admin', 'admin'] },
  { to: '/admin/reports',   icon: BarChart2,       label: 'Reports', roles: ['super_admin', 'admin', 'finance'] },
  { to: '/admin/directory', icon: Globe,           label: 'Directory', roles: ['super_admin', 'admin'] },
  { to: '/admin/settings',  icon: Settings,        label: 'Settings', roles: ['super_admin'] },
  { to: '/admin/admin-users', icon: KeyRound,      label: 'Admin Users', roles: ['super_admin'] },
]

const filterNavByRole = (items, role) => {
  const filtered = items.reduce((acc, item) => {
    if (item.divider) {
      acc.push(item)
      return acc
    }

    const allowed = !item.roles || item.roles.includes(role)

    if (item.group) {
      const children = filterNavByRole(item.children || [], role)
      if (allowed && children.length > 0) {
        acc.push({ ...item, children })
      }
      return acc
    }

    if (allowed) {
      acc.push(item)
    }

    return acc
  }, [])

  return filtered.filter((item, index) => {
    if (!item.divider) {
      return true
    }

    const prev = filtered[index - 1]
    const next = filtered[index + 1]
    return !!prev && !!next && !next.divider
  })
}

function NavItem({ item, depth = 0, onClose }) {
  const location = useLocation()
  const isActive = !item.group && item.to && (
    location.pathname === item.to ||
    (item.to !== '/seller' && item.to !== '/admin' && location.pathname.startsWith(item.to))
  )
  const isChildActive = (item.children || []).some(c =>
    c.to && (location.pathname === c.to || (c.to !== '/seller' && location.pathname.startsWith(c.to)))
  )
  // For groups: read from persistent state so dropdowns survive navigation
  const [open, setOpen] = useState(() => {
    if (!item.group) return isChildActive
    if (!(item.label in sidebarGroupOpenState)) {
      sidebarGroupOpenState[item.label] = isChildActive
    }
    return sidebarGroupOpenState[item.label]
  })

  if (item.divider) {
    return (
      <div className="px-4 pt-5 pb-1.5">
        <p className="text-[9px] font-bold uppercase tracking-[0.15em]" style={{ color: 'var(--sidebar-section-label)' }}>
          {item.label}
        </p>
      </div>
    )
  }

  if (item.group) {
    return (
      <div>
        <button
          onClick={() => {
            const next = !open
            sidebarGroupOpenState[item.label] = next
            setOpen(next)
          }}
          className="flex items-center gap-3 w-full px-4 py-2.5 text-left rounded-none hover:bg-white/5"
          style={{ color: isChildActive ? 'var(--color-primary)' : 'var(--sidebar-text)' }}
        >
          <item.icon size={15} className="flex-shrink-0" />
          <span className="text-[15px] font-medium flex-1">{item.label}</span>
            <span style={{ color: isChildActive ? 'var(--color-primary)' : 'var(--sidebar-text)' }}>
            {open ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
          </span>
        </button>
        {open && (
          <div className="overflow-hidden">
            <div style={{ borderLeft: '1px solid rgba(152,204,64,0.15)', marginLeft: '28px' }}>
              {item.children.map((child, i) => (
                <NavItem key={i} item={child} depth={depth + 1} onClose={onClose} />
              ))}
            </div>
          </div>
        )}
      </div>
    )
  }

  return (
    <Link
      to={item.to}
      onClick={() => {
        persistCurrentDashboardScroll()
        onClose?.()
      }}
    >
      <div
        className="flex items-center gap-3 py-2.5 text-sm cursor-pointer"
        style={{
          paddingLeft: depth > 0 ? `${16 + depth * 12}px` : '16px',
          paddingRight: '16px',
          color: isActive ? 'var(--sidebar-text-active)' : 'var(--sidebar-text)',
          background: isActive
            ? 'var(--sidebar-active-bg)'
            : 'transparent',
          borderLeft: isActive ? '3px solid var(--color-primary)' : '3px solid transparent',
          borderRadius: isActive ? '0 8px 8px 0' : '0',
        }}
      >
        {item.icon ? (
          isActive ? (
            <item.icon size={depth > 0 ? 12 : 15} className="flex-shrink-0" style={{ color: 'var(--color-primary)' }} />
          ) : (
            <item.icon size={depth > 0 ? 12 : 15} className="flex-shrink-0 opacity-70" />
          )
        ) : (
          <span className="flex-shrink-0" style={{ width: depth > 0 ? 12 : 15, height: depth > 0 ? 12 : 15 }} />
        )}
        <span className={depth > 0 ? 'text-[12px] font-medium' : 'text-[14px] font-medium'}>{item.label}</span>
      </div>
    </Link>
  )
}

export default function Sidebar({ isAdmin = false, mobileOpen = false, onMobileClose }) {
  const { user } = useSelector(s => s.auth)
  const adminRole = user?.admin_role || 'super_admin'
  const sellerRole = user?.seller_role || 'seller_admin'
  const filteredAdminNav = filterNavByRole(adminNav, adminRole)
  const filteredSellerNav = filterNavByRole(sellerNav, sellerRole)
  const items = isAdmin ? filteredAdminNav : filteredSellerNav
  const [activeTheme, setActiveTheme] = useState(() => document.documentElement.dataset.theme || user?.preferred_theme || 'dark')

  useEffect(() => {
    const root = document.documentElement
    const observer = new MutationObserver(() => {
      setActiveTheme(root.dataset.theme || user?.preferred_theme || 'dark')
    })
    observer.observe(root, { attributes: true, attributeFilter: ['data-theme'] })
    return () => observer.disconnect()
  }, [user?.preferred_theme])

  const logoSrc = activeTheme === 'light' ? '/Symbol/public-logo-crisp.png' : '/logo.png'
  const avatarSrc = resolveImageUrl(user?.profile_photo)

  const sidebarContent = (
    <div className="flex flex-col h-full" style={{
    background: 'linear-gradient(180deg, var(--sidebar-bg) 0%, var(--sidebar-bg2) 100%)',
    }}>
      {/* Logo */}
      <div className="flex items-center gap-3 px-4 py-4" style={{ borderBottom: '1px solid var(--sidebar-logo-border)' }}>
        <img src={logoSrc} alt="CODShipX" className="h-16 w-auto object-contain" />
      </div>

      {/* User info */}
      {user && (
        <div className="mx-3 my-3 px-3 py-2.5 rounded-xl" style={{
          background: 'var(--sidebar-user-card-bg)',
          border: '1px solid var(--sidebar-user-card-border)',
        }}>
          <div className="flex items-center gap-2.5">
            {avatarSrc ? (
              <img
                src={avatarSrc}
                alt="Profile"
                className="w-8 h-8 rounded-md object-contain flex-shrink-0 p-0.5"
                style={{ background: '#ffffff', border: '1px solid rgba(139,92,246,0.25)' }}
                onError={(e) => { e.currentTarget.style.display = 'none' }}
              />
            ) : (
              <div className="w-8 h-8 rounded-full flex items-center justify-center text-white text-sm font-bold flex-shrink-0"
                style={{ background: 'linear-gradient(135deg, #101D38, #98CC40)', boxShadow: '0 2px 8px rgba(152,204,64,0.25)' }}>
                {user.name?.charAt(0)?.toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <p className="text-[13px] font-semibold truncate leading-tight" style={{ color: 'var(--sidebar-text-active)' }}>{user.name}</p>
              <p className="text-[10px] truncate" style={{ color: 'var(--sidebar-text)' }}>
                {user.business_name || user.role || user.email}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Nav */}
      <nav className="flex-1 py-2 overflow-y-auto">
        {items.map((item, i) => (
          <NavItem key={i} item={item} onClose={onMobileClose} />
        ))}
      </nav>

      {/* Footer */}
      <div className="p-3 text-center" style={{ borderTop: '1px solid var(--sidebar-logo-border)' }}>
        <p className="text-[10px]" style={{ color: 'var(--sidebar-text)' }}>© 2026 CODShipX v2.0</p>
      </div>
    </div>
  )

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="hidden lg:flex flex-col w-60 min-h-screen flex-shrink-0 sticky top-0 h-screen overflow-hidden">
        {sidebarContent}
      </aside>

      {/* Mobile sidebar */}
      {mobileOpen && (
        <aside className="fixed left-0 top-0 bottom-0 w-60 z-50 lg:hidden overflow-y-auto">
          <div className="absolute top-3 right-3 z-10">
            <button onClick={onMobileClose} className="p-1.5 rounded-lg hover:bg-white/10 text-white/50 hover:text-white transition-colors" style={{ color: 'var(--text-muted)' }}>
              <X size={16} />
            </button>
          </div>
          {sidebarContent}
        </aside>
      )}
    </>
  )
}
