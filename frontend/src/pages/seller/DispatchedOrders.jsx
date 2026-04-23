import OrderListByStatus from './OrderListByStatus'

export default function DispatchedOrders() {
  return <OrderListByStatus title="Dispatched Orders" statusFilter={["dispatched"]} showDispatchedBar showDispatchBtn />
}
