import OrderListByStatus from './OrderListByStatus'

export default function CourierStatusOrders({ title, statusFilter, defaultStatus, rawBucketFilter }) {
  return (
    <OrderListByStatus
      title={title}
      statusFilter={statusFilter}
      defaultStatus={defaultStatus}
      rawBucketFilter={rawBucketFilter}
    />
  )
}
