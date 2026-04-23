import OrderListByStatus from './OrderListByStatus'

export default function OngoingOrders() {
  return <OrderListByStatus title="Ongoing Orders" statusFilter={['in_transit','out_for_delivery']} showFardar showReschedule />
}
