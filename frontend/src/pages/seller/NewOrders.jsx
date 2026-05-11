import OrderListByStatus from './OrderListByStatus'

export default function NewOrders() {
  return (
    <OrderListByStatus
      title="New Orders"
      statusFilter={['pending']}
      showScanBar
      showExportTemplate
      showPrintButtons={false}
      showStatusAction={false}
      showEditDelete
    />
  )
}
