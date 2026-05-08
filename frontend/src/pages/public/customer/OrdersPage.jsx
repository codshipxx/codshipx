export default function OrdersPage({ orders, loadingOrders, onRefresh }) {
  return (
    <div className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
      <div className="mb-5 flex items-center justify-between gap-2">
        <h3 className="text-lg font-semibold">Order History</h3>
        <button type="button" onClick={onRefresh} disabled={loadingOrders} className="h-10 rounded-xl border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-700 disabled:opacity-60">
          {loadingOrders ? 'Refreshing...' : 'Refresh'}
        </button>
      </div>

      <div className="overflow-hidden rounded-[24px] border border-slate-200">
        <div className="hidden grid-cols-[1.2fr_1.1fr_0.7fr_0.8fr_1fr] gap-4 bg-slate-50 px-5 py-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500 md:grid">
          <span>Order</span>
          <span>Seller</span>
          <span>Status</span>
          <span>COD</span>
          <span>Created</span>
        </div>

        <div className="max-h-[560px] overflow-auto">
          {orders.length === 0 && <p className="px-5 py-6 text-sm text-slate-600">No orders found.</p>}
          {orders.map((o) => (
            <div key={o.id} className="border-t border-slate-200 px-5 py-4 first:border-t-0">
              <div className="grid gap-3 md:grid-cols-[1.2fr_1.1fr_0.7fr_0.8fr_1fr] md:items-center">
                <div>
                  <p className="text-sm font-semibold text-slate-900">{o.order_number}</p>
                  <p className="mt-1 text-xs text-slate-500 md:hidden">Created: {new Date(o.created_at).toLocaleString()}</p>
                </div>
                <p className="text-sm text-slate-700">{o.seller?.business_name || o.seller?.name || '-'}</p>
                <div>
                  <span className="inline-flex rounded-full bg-slate-900 px-3 py-1 text-xs font-semibold capitalize text-white">{String(o.status || '-').replaceAll('_', ' ')}</span>
                </div>
                <p className="text-sm font-semibold text-slate-900">Rs. {o.cod_amount}</p>
                <p className="hidden text-sm text-slate-600 md:block">{new Date(o.created_at).toLocaleString()}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
