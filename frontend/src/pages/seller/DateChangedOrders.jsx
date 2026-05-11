import OrderListByStatus from './OrderListByStatus'

export default function DateChangedOrders() {
  return (
    <OrderListByStatus
      title="Date Changed Orders"
      statusFilter={['date_changed']}
      defaultStatus="date_changed"
      color="cyan"
    />
  )
}
