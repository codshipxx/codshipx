const STATUS_MAP = {
  pending:          { label: 'Pending',          cls: 'status-pending' },
  confirmed:        { label: 'Confirmed',         cls: 'status-dispatched' },
  dispatched:       { label: 'Dispatched',        cls: 'status-dispatched' },
  in_transit:       { label: 'In Transit',        cls: 'status-dispatched' },
  out_for_delivery: { label: 'Out for Delivery',  cls: 'status-dispatched' },
  delivered:        { label: 'Delivered',         cls: 'status-delivered' },
  failed:           { label: 'Failed',            cls: 'status-cancelled' },
  returned:         { label: 'Returned',          cls: 'status-returned' },
  cancelled:        { label: 'Cancelled',         cls: 'status-cancelled' },
  rescheduled:      { label: 'Rescheduled',        cls: 'status-pending' },
  rearranged:       { label: 'Rearranged',         cls: 'status-pending' },
  date_changed:     { label: 'Date Changed',       cls: 'status-pending' },
  return_received:  { label: 'Return Received',    cls: 'status-returned' },
  exchange:         { label: 'Exchange',           cls: 'status-dispatched' },
  active:           { label: 'Active',            cls: 'status-active' },
  suspended:        { label: 'Suspended',         cls: 'status-suspended' },
  banned:           { label: 'Banned',            cls: 'status-suspended' },
  approved:         { label: 'Approved',          cls: 'status-approved' },
  rejected:         { label: 'Rejected',          cls: 'status-rejected' },
  good:             { label: 'Good',              cls: 'status-active' },
  warning:          { label: 'Warning',           cls: 'status-pending' },
  none:             { label: 'Unverified',        cls: 'status-cancelled' },
  verified:         { label: 'Verified',          cls: 'status-approved' },
  trusted:          { label: 'Trusted',           cls: 'status-active' },
  top_seller:       { label: 'Top Seller',        cls: 'status-pending' },
  elite:            { label: 'Elite',             cls: 'status-dispatched' },
}

export default function StatusBadge({ status }) {
  const s = STATUS_MAP[status] || { label: status, cls: 'status-cancelled' }
  return <span className={`status-badge ${s.cls}`}>{s.label}</span>
}

export function BadgeLevelBadge({ level = 'none' }) {
  const labels = {
    none: 'Unverified', verified: 'Verified', trusted: 'Trusted',
    top_seller: 'Top Seller', elite: 'Elite'
  }
  const icons = { none: '⬜', verified: '✅', trusted: '💎', top_seller: '🏆', elite: '👑' }
  return (
    <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold text-white badge-${level}`}>
      {icons[level]} {labels[level]}
    </span>
  )
}
