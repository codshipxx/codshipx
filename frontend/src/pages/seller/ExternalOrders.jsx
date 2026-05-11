import OrderListByStatus from './OrderListByStatus'

export default function ExternalOrders() {
  return <OrderListByStatus title="External Orders" statusFilter="pending" />
}
