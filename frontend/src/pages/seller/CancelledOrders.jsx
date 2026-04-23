import OrderListByStatus from './OrderListByStatus'

export default function CancelledOrders() {
  return <OrderListByStatus title="Cancelled Orders" statusFilter={["cancelled"]} />
}
