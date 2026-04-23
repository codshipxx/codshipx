import { useLocation, useNavigate } from 'react-router-dom'
import OrderListByStatus from './OrderListByStatus'


const TABS = [
  { label: 'Return Orders',   status: ['returned'],        path: '/seller/orders/returned',        props: { showReturnBtn: true } },
  // Removed 'return_received' as it is not a DB status
]

export default function ReturnOrders() {
  const location = useLocation()
  const navigate = useNavigate()
  const tab = location.pathname.includes('return-received') ? 1 : 0
  return (
    <>
      <div className="flex gap-2 px-6 pt-6 pb-0">
        {TABS.map((t, i) => (
          <button
            key={i}
            onClick={() => navigate(t.path)}
            className={`px-4 py-1.5 rounded-t-xl text-sm font-medium transition-colors ${
              tab === i
                ? 'bg-rose-600 text-white'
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
