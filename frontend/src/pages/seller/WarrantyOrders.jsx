import { useLocation, useNavigate } from 'react-router-dom'
import OrderListByStatus from './OrderListByStatus'

const TABS = [
  { label: 'Warranty Orders',   status: ['warranty'],          path: '/seller/orders/warranty',          props: {} },
  { label: 'Warranty Received', status: ['warranty_received'], path: '/seller/orders/warranty-received', props: {} },
]

export default function WarrantyOrders() {
  const location = useLocation()
  const navigate = useNavigate()
  const tab = location.pathname.includes('warranty-received') ? 1 : 0
  return (
    <>
      <div className="flex gap-2 px-6 pt-6 pb-0">
        {TABS.map((t, i) => (
          <button
            key={i}
            onClick={() => navigate(t.path)}
            className={`px-4 py-1.5 rounded-t-xl text-sm font-medium transition-colors ${
              tab === i
                ? 'bg-blue-600 text-white'
                : 'text-slate-400 bg-white/5 hover:text-slate-200'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>
      <OrderListByStatus
        key={tab}
        title={TABS[tab].label}
        statusFilter={TABS[tab].status}
        {...TABS[tab].props}
      />
    </>
  )
}
