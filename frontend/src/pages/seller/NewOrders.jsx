import OrderListByStatus from './OrderListByStatus'

export default function NewOrders() {
  return <OrderListByStatus title="New Orders" statusFilter={['pending', 'confirmed']} showScanBar />
}
