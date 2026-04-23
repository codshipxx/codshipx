import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { useSelector, useDispatch } from 'react-redux'
import { useEffect, lazy, Suspense, memo } from 'react'
import { fetchMe } from '@/store/slices/authSlice'

// Auth
import Login            from '@/pages/auth/Login'
import Register         from '@/pages/auth/Register'
import OTPVerification  from '@/pages/auth/OTPVerification'
import ForgotPassword   from '@/pages/auth/ForgotPassword'
import GoogleComplete   from '@/pages/auth/GoogleComplete'

// Seller
import SellerDashboard    from '@/pages/seller/Dashboard'
import SellerOrders       from '@/pages/seller/Orders'
import CreateOrder        from '@/pages/seller/CreateOrder'
import SellerCredits      from '@/pages/seller/Credits'
import SellerKYC          from '@/pages/seller/KYC'
import DraftOrders        from '@/pages/seller/DraftOrders'
import NewOrders          from '@/pages/seller/NewOrders'
import DispatchedOrders   from '@/pages/seller/DispatchedOrders'
import OngoingOrders      from '@/pages/seller/OngoingOrders'
import ReturnOrders       from '@/pages/seller/ReturnOrders'
import DeliveredOrders    from '@/pages/seller/DeliveredOrders'
import CancelledOrders    from '@/pages/seller/CancelledOrders'
import BulkOrders         from '@/pages/seller/BulkOrders'
import Inventory          from '@/pages/seller/Inventory'
import ExchangeOrders     from '@/pages/seller/ExchangeOrders'
import WarrantyOrders     from '@/pages/seller/WarrantyOrders'
import GRN                from '@/pages/seller/GRN'
import InventoryReturns   from '@/pages/seller/InventoryReturns'
import Finance            from '@/pages/seller/Finance'
import Reports            from '@/pages/seller/Reports'
import UpdateStatus       from '@/pages/seller/UpdateStatus'
import ExternalOrders     from '@/pages/seller/ExternalOrders'
import OrdersManage       from '@/pages/seller/OrdersManage'
import ViewOrder          from '@/pages/seller/ViewOrder'
import EditOrder          from '@/pages/seller/EditOrder'
import UploadExcel        from '@/pages/seller/UploadExcel'
import Contacts          from '@/pages/seller/Contacts'
import Notes             from '@/pages/seller/Notes'
import SmsConfiguration  from '@/pages/seller/SmsConfiguration'
import SmsGateway        from '@/pages/seller/SmsGateway'
import MyCompany         from '@/pages/seller/MyCompany'

// Admin — lazy loaded for performance
const AdminDashboard    = lazy(() => import('@/pages/admin/Dashboard'))
const AdminSellers      = lazy(() => import('@/pages/admin/Sellers'))
const AdminOrders       = lazy(() => import('@/pages/admin/Orders'))
const AdminKYCReview    = lazy(() => import('@/pages/admin/KYCReview'))
const AdminCredits      = lazy(() => import('@/pages/admin/CreditManagement'))
const PlatformReports   = lazy(() => import('@/pages/admin/PlatformReports'))
const AdminSettings     = lazy(() => import('@/pages/admin/AdminSettings'))
const AdminDirectory    = lazy(() => import('@/pages/admin/Directory'))
const SellerDetail      = lazy(() => import('@/pages/admin/SellerDetail'))
const AdminCreditPackages = lazy(() => import('@/pages/admin/CreditPackages'))
const AdminNotifications  = lazy(() => import('@/pages/admin/Notifications'))

// Public
import Home             from '@/pages/public/Home'
import Directory        from '@/pages/public/Directory'
import About            from '@/pages/public/About'
import Terms            from '@/pages/public/Terms'
import Privacy          from '@/pages/public/Privacy'
import RefundPolicy     from '@/pages/public/RefundPolicy'

const PageLoader = () => (
  <div className="flex items-center justify-center min-h-screen" style={{ background: 'var(--color-bg)' }}>
    <div className="spinner" />
  </div>
)

// Guards
const SellerRoute = memo(function SellerRoute({ children }) {
  const { user } = useSelector((s) => s.auth)
  const location = useLocation()

  if (!user) return <Navigate to="/login" replace />
  if (user?.role !== 'seller') return <Navigate to="/admin" replace />

  const kycStatus = user?.kyc?.status
  const isApproved = user?.seller_is_approved

  if (!kycStatus && location.pathname !== '/seller/kyc') {
    return <Navigate to="/seller/kyc" replace />
  }

  if (!isApproved) {
    const allowed = ['/seller', '/seller/kyc']
    if (!allowed.includes(location.pathname)) {
      return <Navigate to="/seller" replace />
    }
  }

  return children
})

function AdminRoute({ children }) {
  const { user } = useSelector((s) => s.auth)
  if (!user) return <Navigate to="/login" replace />
  if (user.role !== 'admin') return <Navigate to="/seller" replace />
  return children
}

function PublicOnlyRoute({ children }) {
  const { user } = useSelector((s) => s.auth)
  if (user?.role === 'admin')  return <Navigate to="/admin"  replace />
  if (user?.role === 'seller') return <Navigate to="/seller" replace />
  return children
}

export default function App() {
  const dispatch = useDispatch()
  const { token } = useSelector((s) => s.auth)

  useEffect(() => {
    const stored = localStorage.getItem('auth_user')
    if (stored && (stored === 'undefined' || stored === 'null' || stored.startsWith('<') || stored.startsWith('{')=== false)) {
      localStorage.removeItem('auth_user')
      localStorage.removeItem('auth_token')
    }
    if (token) dispatch(fetchMe())
  }, [token, dispatch])

  return (
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <Routes>
        {/* Public */}
        <Route path="/"               element={<Home />} />
        <Route path="/directory"      element={<Directory />} />
        <Route path="/about"          element={<About />} />
        <Route path="/terms"          element={<Terms />} />
        <Route path="/privacy"        element={<Privacy />} />
        <Route path="/refund-policy"  element={<RefundPolicy />} />

        {/* Auth */}
        <Route path="/login"      element={<PublicOnlyRoute><Login /></PublicOnlyRoute>} />
        <Route path="/register"   element={<PublicOnlyRoute><Register /></PublicOnlyRoute>} />
        <Route path="/forgot-password" element={<PublicOnlyRoute><ForgotPassword /></PublicOnlyRoute>} />
        <Route path="/google-complete"  element={<GoogleComplete />} />
        <Route path="/verify-otp" element={<OTPVerification />} />

        {/* Seller */}
        <Route path="/seller"                           element={<SellerRoute><SellerDashboard /></SellerRoute>} />
        <Route path="/seller/update-status"             element={<SellerRoute><UpdateStatus /></SellerRoute>} />
        <Route path="/seller/orders"                    element={<SellerRoute><SellerOrders /></SellerRoute>} />
        <Route path="/seller/orders/new"                element={<SellerRoute><CreateOrder /></SellerRoute>} />
        <Route path="/seller/orders/manage"             element={<SellerRoute><OrdersManage /></SellerRoute>} />
        <Route path="/seller/orders/upload-excel"       element={<SellerRoute><UploadExcel /></SellerRoute>} />
        <Route path="/seller/orders/bulk"               element={<SellerRoute><BulkOrders /></SellerRoute>} />
        <Route path="/seller/orders/external"           element={<SellerRoute><ExternalOrders /></SellerRoute>} />
        <Route path="/seller/orders/draft"              element={<SellerRoute><DraftOrders /></SellerRoute>} />
        <Route path="/seller/orders/new-orders"         element={<SellerRoute><NewOrders /></SellerRoute>} />
        <Route path="/seller/orders/dispatched"         element={<SellerRoute><DispatchedOrders /></SellerRoute>} />
        <Route path="/seller/orders/ongoing"            element={<SellerRoute><OngoingOrders /></SellerRoute>} />
        <Route path="/seller/orders/returned"           element={<SellerRoute><ReturnOrders /></SellerRoute>} />
        <Route path="/seller/orders/return-received"    element={<SellerRoute><ReturnOrders /></SellerRoute>} />
        <Route path="/seller/orders/exchange"           element={<SellerRoute><ExchangeOrders /></SellerRoute>} />
        <Route path="/seller/orders/exchange-received"  element={<SellerRoute><ExchangeOrders /></SellerRoute>} />
        <Route path="/seller/orders/warranty"           element={<SellerRoute><WarrantyOrders /></SellerRoute>} />
        <Route path="/seller/orders/warranty-received"  element={<SellerRoute><WarrantyOrders /></SellerRoute>} />
        <Route path="/seller/orders/delivered"          element={<SellerRoute><DeliveredOrders /></SellerRoute>} />
        <Route path="/seller/orders/cancelled"          element={<SellerRoute><CancelledOrders /></SellerRoute>} />
        <Route path="/seller/orders/:id/view"           element={<SellerRoute><ViewOrder /></SellerRoute>} />
        <Route path="/seller/orders/:id/edit"           element={<SellerRoute><EditOrder /></SellerRoute>} />
        <Route path="/seller/inventory"                 element={<SellerRoute><Inventory /></SellerRoute>} />
        <Route path="/seller/inventory/grn"             element={<SellerRoute><GRN /></SellerRoute>} />
        <Route path="/seller/inventory/returns"         element={<SellerRoute><InventoryReturns /></SellerRoute>} />
        <Route path="/seller/finance"                        element={<SellerRoute><Finance /></SellerRoute>} />
        <Route path="/seller/finance/expenses"               element={<SellerRoute><Finance /></SellerRoute>} />
        <Route path="/seller/finance/cod-received"           element={<SellerRoute><Finance /></SellerRoute>} />
        <Route path="/seller/finance/cod-pending"            element={<SellerRoute><Finance /></SellerRoute>} />
        <Route path="/seller/finance/general-payments"       element={<SellerRoute><Finance /></SellerRoute>} />
        <Route path="/seller/finance/marketing"              element={<SellerRoute><Finance /></SellerRoute>} />
        <Route path="/seller/reports"                        element={<SellerRoute><Reports /></SellerRoute>} />
        <Route path="/seller/reports/orders"                 element={<SellerRoute><Reports /></SellerRoute>} />
        <Route path="/seller/reports/inventory"              element={<SellerRoute><Reports /></SellerRoute>} />
        <Route path="/seller/reports/delivery"               element={<SellerRoute><Reports /></SellerRoute>} />
        <Route path="/seller/reports/grn"                    element={<SellerRoute><Reports /></SellerRoute>} />
        <Route path="/seller/reports/expenses"               element={<SellerRoute><Reports /></SellerRoute>} />
        <Route path="/seller/reports/income"                 element={<SellerRoute><Reports /></SellerRoute>} />
        <Route path="/seller/reports/customers"              element={<SellerRoute><Reports /></SellerRoute>} />
        <Route path="/seller/reports/profit-loss"            element={<SellerRoute><Reports /></SellerRoute>} />
        <Route path="/seller/reports/item-pl"                element={<SellerRoute><Reports /></SellerRoute>} />
        <Route path="/seller/credits"                   element={<SellerRoute><SellerCredits /></SellerRoute>} />
        <Route path="/seller/kyc"                       element={<SellerRoute><SellerKYC /></SellerRoute>} />
        <Route path="/seller/contacts"                  element={<SellerRoute><Contacts /></SellerRoute>} />
        <Route path="/seller/notes"                     element={<SellerRoute><Notes /></SellerRoute>} />
        <Route path="/seller/sms-config"                element={<SellerRoute><SmsConfiguration /></SellerRoute>} />
        <Route path="/seller/sms-gateway"               element={<SellerRoute><SmsGateway /></SellerRoute>} />
        <Route path="/seller/company"                   element={<SellerRoute><MyCompany /></SellerRoute>} />
        <Route path="/seller/company/:tab"              element={<SellerRoute><MyCompany /></SellerRoute>} />

        {/* Admin */}
        <Route path="/admin"                  element={<AdminRoute><Suspense fallback={<PageLoader />}><AdminDashboard /></Suspense></AdminRoute>} />
        <Route path="/admin/sellers"          element={<AdminRoute><Suspense fallback={<PageLoader />}><AdminSellers /></Suspense></AdminRoute>} />
        <Route path="/admin/sellers/:id"      element={<AdminRoute><Suspense fallback={<PageLoader />}><SellerDetail /></Suspense></AdminRoute>} />
        <Route path="/admin/orders"           element={<AdminRoute><Suspense fallback={<PageLoader />}><AdminOrders /></Suspense></AdminRoute>} />
        <Route path="/admin/kyc"              element={<AdminRoute><Suspense fallback={<PageLoader />}><AdminKYCReview /></Suspense></AdminRoute>} />
        <Route path="/admin/credits"          element={<AdminRoute><Suspense fallback={<PageLoader />}><AdminCredits /></Suspense></AdminRoute>} />
        <Route path="/admin/reports"          element={<AdminRoute><Suspense fallback={<PageLoader />}><PlatformReports /></Suspense></AdminRoute>} />
        <Route path="/admin/settings"         element={<AdminRoute><Suspense fallback={<PageLoader />}><AdminSettings /></Suspense></AdminRoute>} />
        <Route path="/admin/directory"         element={<AdminRoute><Suspense fallback={<PageLoader />}><AdminDirectory /></Suspense></AdminRoute>} />
        <Route path="/admin/credit-packages"   element={<AdminRoute><Suspense fallback={<PageLoader />}><AdminCreditPackages /></Suspense></AdminRoute>} />
        <Route path="/admin/notifications"      element={<AdminRoute><Suspense fallback={<PageLoader />}><AdminNotifications /></Suspense></AdminRoute>} />

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}