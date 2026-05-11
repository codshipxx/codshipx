import OrderListByStatus from './OrderListByStatus'

export default function OngoingOrders() {
  return <OrderListByStatus title="Ongoing Orders" statusFilter={['processing','in_transit','out_for_delivery']} defaultStatus="in_transit" showFardar />
}
