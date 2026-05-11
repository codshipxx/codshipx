import { useLocation } from 'react-router-dom'
import OrderListByStatus from './OrderListByStatus'

const TABS = [
  { label: 'Warranty Orders',   status: ['warranty'],          path: '/seller/orders/warranty',          props: {} },
  { label: 'Warranty Received', status: ['warranty_received'], path: '/seller/orders/warranty-received', props: {} },
]

export default function WarrantyOrders() {
  const location = useLocation()
  const tab = location.pathname.includes('warranty-received') ? 1 : 0

  return (
    <OrderListByStatus
      title={TABS[tab].label}
      statusFilter={TABS[tab].status}
      {...TABS[tab].props}
    />
  )
}
