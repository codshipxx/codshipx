import { useLocation } from 'react-router-dom'
import OrderListByStatus from './OrderListByStatus'

const TABS = [
  {
    label: 'Return Orders',
    path: '/seller/orders/returned',
    props: {
      rawBucketFilter: ['return', 'return_pending'],
      requireWaybill: true,
      showReturnBtn: false,
      returnExtended: null,
    },
  },
  {
    label: 'Return Transferred',
    path: '/seller/orders/return-received',
    props: {
      rawBucketFilter: ['return_transfer', 'return_transferred'],
      requireWaybill: true,
      returnExtended: null,
    },
  },
  {
    label: 'Return Complete',
    path: '/seller/orders/return-complete',
    props: {
      rawBucketFilter: ['return_complete'],
      requireWaybill: true,
      returnExtended: null,
    },
  },
]

export default function ReturnOrders() {
  const location = useLocation()
  const tab = location.pathname.includes('return-complete')
    ? 2
    : location.pathname.includes('return-received')
      ? 1
      : 0

  return (
    <OrderListByStatus
      title={TABS[tab].label}
      {...TABS[tab].props}
    />
  )
}
