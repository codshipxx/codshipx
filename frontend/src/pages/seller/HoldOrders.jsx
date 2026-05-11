import OrderListByStatus from './OrderListByStatus'

export default function HoldOrders() {
  return (
    <OrderListByStatus
      title="Hold Orders"
      statusFilter={['hold']}
      defaultStatus="hold"
      color="amber"
    />
  )
}
