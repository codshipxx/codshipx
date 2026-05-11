import OrderListByStatus from './OrderListByStatus'

export default function RescheduledOrders() {
  return (
    <OrderListByStatus
      title="Rescheduled Orders"
      statusFilter={['rescheduled']}
      defaultStatus="rescheduled"
      color="cyan"
    />
  )
}
