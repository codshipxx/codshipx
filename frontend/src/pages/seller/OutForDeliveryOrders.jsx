import OrderListByStatus from './OrderListByStatus'

export default function OutForDeliveryOrders() {
  return (
    <OrderListByStatus
      title="Out for Delivery Orders"
      statusFilter={['out_for_delivery']}
      defaultStatus="out_for_delivery"
      color="orange"
    />
  )
}
