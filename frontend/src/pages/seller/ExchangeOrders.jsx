import { useLocation } from 'react-router-dom'
import OrderListByStatus from './OrderListByStatus'

const TABS = [
  { label: 'Exchange Orders',   status: ['exchange'],          path: '/seller/orders/exchange',          props: {} },
  { label: 'Exchange Received', status: ['exchange_received'], path: '/seller/orders/exchange-received', props: {} },
]

export default function ExchangeOrders() {
  const location = useLocation()
  const tab = location.pathname.includes('exchange-received') ? 1 : 0

  return (
    <OrderListByStatus
      title={TABS[tab].label}
      statusFilter={TABS[tab].status}
      {...TABS[tab].props}
    />
  )
}
