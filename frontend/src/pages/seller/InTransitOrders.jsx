import OrderListByStatus from './OrderListByStatus'

export default function InTransitOrders() {
  return (
    <OrderListByStatus
      title="In Transit Orders"
      statusFilter={['in_transit']}
      defaultStatus="in_transit"
      color="purple"
    />
  )
}
