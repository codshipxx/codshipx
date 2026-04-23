import OrderListByStatus from './OrderListByStatus'

export default function DeliveredOrders() {
  return <OrderListByStatus title="Delivered Orders" statusFilter={["delivered"]} color="emerald" showPayment />
}
