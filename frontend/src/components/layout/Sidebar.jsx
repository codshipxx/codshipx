import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useSelector } from 'react-redux'
import { AnimatePresence, motion } from 'framer-motion'
import {
  LayoutDashboard, Package, CreditCard, Shield,
  Truck, RotateCcw, CheckCircle, XCircle, RefreshCw, Archive,
  Upload, Box, BarChart2, Users, DollarSign, RefreshCcw,
  ChevronDown, ChevronUp, Globe, FileText,
  Repeat, Wrench, Inbox, Edit, X, Phone, FileSpreadsheet,
  MessageSquare, Building, Settings, Bell,
} from 'lucide-react'

const sellerNav = [
  { to: '/seller',               icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/seller/update-status', icon: RefreshCcw,      label: 'Update Status' },
  {
    label: 'Orders', icon: Package, group: true,
    children: [
      { to: '/seller/orders/draft',        icon: Archive,         label: 'Draft' },
      { to: '/seller/orders/external',     icon: Globe,           label: 'External Orders' },
      { to: '/seller/orders/manage',       icon: Edit,            label: 'Add / Edit Orders' },
      { to: '/seller/orders/new-orders',   icon: Inbox,           label: 'New Orders' },
      { to: '/seller/orders/dispatched',   icon: Truck,           label: 'Dispatched Orders' },
      { to: '/seller/orders/ongoing',      icon: RefreshCw,       label: 'Ongoing Orders' },
      { to: '/seller/orders/returned',     icon: RotateCcw,       label: 'Return Orders' },
      { to: '/seller/orders/exchange',     icon: Repeat,          label: 'Exchange Orders' },
      { to: '/seller/orders/warranty',     icon: Wrench,          label: 'Warranty Orders' },
      { to: '/seller/orders/delivered',    icon: CheckCircle,     label: 'Delivered Orders' },
      { to: '/seller/orders/cancelled',    icon: XCircle,         label: 'Canceled Orders' },
      { to: '/seller/orders/upload-excel', icon: Upload,          label: 'Upload Excel' },
      { to: '/seller/orders/bulk',         icon: FileSpreadsheet, label: 'Bulk Orders' },
    ],
  },
  {
    label: 'Inventory', icon: Box, group: true,
    children: [
      { to: '/seller/inventory',         icon: Package,   label: 'Products Management' },
      { to: '/seller/inventory/grn',     icon: FileText,  label: 'GRN' },
      { to: '/seller/inventory/returns', icon: RotateCcw, label: 'Order Returns' },
    ],
  },
  {
    label: 'Finance', icon: DollarSign, group: true,
    children: [
      { to: '/seller/finance/expenses',         label: 'Expenses' },
      { to: '/seller/finance/cod-received',     label: 'COD Payments Received' },
      { to: '/seller/finance/cod-pending',      label: 'COD Payments Pending' },
      { to: '/seller/finance/general-payments', label: 'General Payments' },
      { to: '/seller/finance/marketing',        label: 'Marketing Expenses' },
    ],
  },
  {
    label: 'Reports', icon: BarChart2, group: true,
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
  { to: '/seller/contacts',        icon: Phone,         label: 'My Contact' },
  { to: '/seller/notes',            icon: FileText,      label: 'My Notes' },
  { to: '/seller/sms-config',       icon: MessageSquare, label: 'SMS Configuration' },
  { to: '/seller/sms-gateway',      icon: MessageSquare, label: 'SMS Gateway' },
  {
    label: 'My Company', icon: Building, group: true,
    children: [
      { to: '/seller/company/company',  label: 'Company Management' },
      { to: '/seller/company/stores',   label: 'Stores Management' },
      { to: '/seller/company/users',    label: 'User Management' },
      { to: '/seller/company/waybill',  label: 'Set Waybill Range' },
    ],
  },
  { to: '/seller/credits', icon: CreditCard,    label: 'Subscriptions' },
]

const adminNav = [
  { to: '/admin',           icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/admin/sellers',   icon: Users,           label: 'Sellers' },
  { to: '/admin/orders',    icon: Package,         label: 'All Orders' },
  { to: '/admin/kyc',       icon: Shield,          label: 'KYC Review' },
  { to: '/admin/credits',          icon: CreditCard,      label: 'Credits' },
  { to: '/admin/credit-packages',   icon: Package,         label: 'Credit Packages' },
  { to: '/admin/notifications',      icon: Bell,            label: 'Notifications' },
  { to: '/admin/reports',   icon: BarChart2,       label: 'Reports' },
  { to: '/admin/directory', icon: Globe,           label: 'Directory' },
  { to: '/admin/settings',  icon: Settings,        label: 'Settings' },
]

function NavItem({ item, depth = 0, onClose }) {
  const location = useLocation()
  const isActive = item.to && (
    location.pathname === item.to ||
    (item.to !== '/seller' && item.to !== '/admin' && location.pathname.startsWith(item.to))
  )
  const isChildActive = (item.children || []).some(c =>
    c.to && (location.pathname === c.to || (c.to !== '/seller' && location.pathname.startsWith(c.to)))
  )
  const [open, setOpen] = useState(isChildActive)

  if (item.divider) {
    return (
      <div className="px-4 pt-5 pb-1.5">
        <p className="text-[9px] font-bold uppercase tracking-[0.15em]" style={{ color: 'rgba(180,180,220,0.35)' }}>
          {item.label}
        </p>
      </div>
    )
  }

  if (item.group) {
    return (
      <div>
        <button
          onClick={() => setOpen(o => !o)}
          className="flex items-center gap-3 w-full px-4 py-2.5 text-left transition-all duration-200 rounded-none hover:bg-white/5"
          style={{ color: isChildActive ? '#98CC40' : 'rgba(180,200,230,0.65)' }}
        >
          <item.icon size={15} className="flex-shrink-0" />
          <span className="text-sm font-medium flex-1">{item.label}</span>
            <span style={{ color: isChildActive ? '#98CC40' : 'rgba(180,200,230,0.35)' }}>
            {open ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
          </span>
        </button>
        <AnimatePresence>
          {open && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="overflow-hidden"
            >
              <div style={{ borderLeft: '1px solid rgba(152,204,64,0.15)', marginLeft: '28px' }}>
                {item.children.map((child, i) => (
                  <NavItem key={i} item={child} depth={depth + 1} onClose={onClose} />
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    )
  }

  return (
    <Link to={item.to} onClick={onClose}>
      <div
        className="flex items-center gap-3 py-2 text-sm cursor-pointer transition-all duration-200"
        style={{
          paddingLeft: depth > 0 ? `${16 + depth * 12}px` : '16px',
          paddingRight: '16px',
          color: isActive ? '#ffffff' : 'rgba(180,200,230,0.62)',
          background: isActive
            ? 'linear-gradient(135deg, rgba(152,204,64,0.20) 0%, rgba(122,170,48,0.12) 100%)'
            : 'transparent',
          borderLeft: isActive ? '3px solid #98CC40' : '3px solid transparent',
          borderRadius: isActive ? '0 8px 8px 0' : '0',
        }}
      >
        {item.icon ? (
          isActive ? (
            <item.icon size={depth > 0 ? 12 : 15} className="flex-shrink-0" style={{ color: '#98CC40' }} />
          ) : (
            <item.icon size={depth > 0 ? 12 : 15} className="flex-shrink-0 opacity-70" />
          )
        ) : (
          <span className="flex-shrink-0" style={{ width: depth > 0 ? 12 : 15, height: depth > 0 ? 12 : 15 }} />
        )}
        <span className={depth > 0 ? 'text-[11px] font-medium' : 'text-[13px] font-medium'}>{item.label}</span>
      </div>
    </Link>
  )
}

export default function Sidebar({ isAdmin = false, mobileOpen = false, onMobileClose }) {
  const { user } = useSelector(s => s.auth)
  const items = isAdmin ? adminNav : sellerNav

  const SidebarContent = () => (
    <div className="flex flex-col h-full" style={{
    background: 'linear-gradient(180deg, #070e1c 0%, #0a1428 60%, #07101f 100%)',
    }}>
      {/* Logo */}
      <div className="flex items-center gap-3 px-4 py-4" style={{ borderBottom: '1px solid rgba(152,204,64,0.12)' }}>
        <img src="/logo.png" alt="CODShipX" className="h-10 w-auto object-contain" />
        <div>
          <p className="font-bold text-white text-[13px] leading-tight tracking-tight">CODShipX</p>
          <p className="text-[10px] font-medium" style={{ color: '#506080' }}>
            {isAdmin ? 'Admin Panel' : 'Seller Portal'}
          </p>
        </div>
      </div>

      {/* User info */}
      {user && (
        <div className="mx-3 my-3 px-3 py-2.5 rounded-xl" style={{
          background: 'linear-gradient(135deg, rgba(152,204,64,0.10), rgba(16,29,56,0.40))',
          border: '1px solid rgba(152,204,64,0.15)',
        }}>
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full flex items-center justify-center text-white text-sm font-bold flex-shrink-0"
              style={{ background: 'linear-gradient(135deg, #101D38, #98CC40)', boxShadow: '0 2px 8px rgba(152,204,64,0.25)' }}>
              {user.name?.charAt(0)?.toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="text-[13px] font-semibold text-white truncate leading-tight">{user.name}</p>
              <p className="text-[10px] truncate" style={{ color: '#506080' }}>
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
      <div className="p-3 text-center" style={{ borderTop: '1px solid rgba(152,204,64,0.08)' }}>
        <p className="text-[10px]" style={{ color: 'rgba(150,180,200,0.20)' }}>© 2026 CODShipX v2.0</p>
      </div>
    </div>
  )

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="hidden lg:flex flex-col w-60 min-h-screen flex-shrink-0 sticky top-0 h-screen overflow-hidden">
        <SidebarContent />
      </aside>

      {/* Mobile sidebar */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.aside
            initial={{ x: -240 }} animate={{ x: 0 }} exit={{ x: -240 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
            className="fixed left-0 top-0 bottom-0 w-60 z-50 lg:hidden overflow-y-auto"
          >
            <div className="absolute top-3 right-3 z-10">
              <button onClick={onMobileClose} className="p-1.5 rounded-lg hover:bg-white/10 text-white/50 hover:text-white transition-colors">
                <X size={16} />
              </button>
            </div>
            <SidebarContent />
          </motion.aside>
        )}
      </AnimatePresence>
    </>
  )
}
