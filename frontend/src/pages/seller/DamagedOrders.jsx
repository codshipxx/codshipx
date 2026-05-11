import OrderListByStatus from './OrderListByStatus'

export default function DamagedOrders() {
  return (
    <OrderListByStatus
      title="Damaged Orders"
      statusFilter={['damaged']}
      defaultStatus="damaged"
      color="red"
    />
  )
}
