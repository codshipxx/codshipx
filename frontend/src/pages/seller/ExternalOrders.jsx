import OrderListByStatus from './OrderListByStatus'

export default function ExternalOrders() {
  return (
    <div className="p-6">
      <h1 className="text-xl font-bold text-white mb-4">External Orders</h1>
      <OrderListByStatus title="External Orders" statusFilter="pending" />
    </div>
  )
}
