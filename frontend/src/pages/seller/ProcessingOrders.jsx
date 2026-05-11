import OrderListByStatus from './OrderListByStatus'

export default function ProcessingOrders() {
  return (
    <OrderListByStatus
      title="Processing Orders"
      statusFilter={['dispatched', 'processing']}
      color="blue"
    />
  )
}
