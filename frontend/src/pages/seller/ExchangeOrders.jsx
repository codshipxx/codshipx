import { useLocation, useNavigate } from 'react-router-dom'
import OrderListByStatus from './OrderListByStatus'

const TABS = [
  { label: 'Exchange Orders',   status: ['exchange'],          path: '/seller/orders/exchange',          props: {} },
  { label: 'Exchange Received', status: ['exchange_received'], path: '/seller/orders/exchange-received', props: {} },
]

export default function ExchangeOrders() {
  const location = useLocation()
  const navigate = useNavigate()
  const tab = location.pathname.includes('exchange-received') ? 1 : 0
  return (
    <>
      <div className="flex gap-2 px-6 pt-6 pb-0">
        {TABS.map((t, i) => (
          <button
            key={i}
            onClick={() => navigate(t.path)}
            className={`px-4 py-1.5 rounded-t-xl text-sm font-medium transition-colors ${
              tab === i
                ? 'bg-amber-600 text-white'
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
