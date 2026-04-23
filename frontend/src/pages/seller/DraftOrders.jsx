import OrderListByStatus from './OrderListByStatus'

export default function DraftOrders() {
  return <OrderListByStatus title="Draft Orders" statusFilter={["draft"]} />
}
