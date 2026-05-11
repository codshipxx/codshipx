import OrderListByStatus from './OrderListByStatus'

export default function LabelPrintOrders() {
  return (
    <OrderListByStatus
      title="Label Print Orders"
      statusFilter={['label_print']}
      defaultStatus="label_print"
      color="blue"
    />
  )
}
