export default function OrdersPage({ orders, loadingOrders, onRefresh }) {
  return (
    <div className="rounded-[28px] p-6 shadow-sm" style={{ border: '1px solid var(--color-border)', background: 'var(--color-card)' }}>
      <div className="mb-5 flex items-center justify-between gap-2">
        <h3 className="text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>Order History</h3>
        <button type="button" onClick={onRefresh} disabled={loadingOrders} className="h-10 rounded-xl px-4 text-xs font-semibold disabled:opacity-60" style={{ border: '1px solid var(--color-border)', background: 'rgba(152,204,64,0.08)', color: 'var(--text-primary)' }}>
          {loadingOrders ? 'Refreshing...' : 'Refresh'}
        </button>
      </div>

      <div className="overflow-hidden rounded-[24px]" style={{ border: '1px solid var(--color-border)' }}>
        <div className="hidden grid-cols-[1.2fr_1.1fr_0.7fr_0.8fr_1fr] gap-4 px-5 py-3 text-[11px] font-semibold uppercase tracking-[0.16em] md:grid" style={{ background: 'rgba(152,204,64,0.06)', color: 'var(--text-muted)' }}>
          <span>Order</span>
          <span>Seller</span>
          <span>Status</span>
          <span>COD</span>
          <span>Created</span>
        </div>

        <div className="max-h-[560px] overflow-auto">
          {orders.length === 0 && <p className="px-5 py-6 text-sm" style={{ color: 'var(--text-secondary)' }}>No orders found.</p>}
          {orders.map((o) => (
            <div key={o.id} className="px-5 py-4 first:border-t-0" style={{ borderTop: '1px solid var(--color-border)' }}>
              <div className="grid gap-3 md:grid-cols-[1.2fr_1.1fr_0.7fr_0.8fr_1fr] md:items-center">
                <div>
                  <p className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>{o.order_number}</p>
                  <p className="mt-1 text-xs md:hidden" style={{ color: 'var(--text-muted)' }}>Created: {new Date(o.created_at).toLocaleString()}</p>
                </div>
                <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>{o.seller?.business_name || o.seller?.name || '-'}</p>
                <div>
                  <span className="inline-flex rounded-full px-3 py-1 text-xs font-semibold capitalize text-white" style={{ background: 'var(--gradient-navy)' }}>{String(o.status || '-').replaceAll('_', ' ')}</span>
                </div>
                <p className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>Rs. {o.cod_amount}</p>
                <p className="hidden text-sm md:block" style={{ color: 'var(--text-secondary)' }}>{new Date(o.created_at).toLocaleString()}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
