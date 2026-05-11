import OrderListByStatus from './OrderListByStatus'

export default function RearrangedOrders() {
  return (
    <OrderListByStatus
      title="Rearranged Orders"
      statusFilter={['rearranged']}
      defaultStatus="rearranged"
      color="cyan"
    />
  )
}
