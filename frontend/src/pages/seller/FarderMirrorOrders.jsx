import { useEffect, useMemo, useState } from 'react'
import DashboardLayout from '@/components/layout/DashboardLayout'
import api from '@/utils/api'
import { RefreshCw } from 'lucide-react'

const tableHeadCls = 'px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-indigo-200'
const tableCellCls = 'px-3 py-2 text-sm text-slate-200 align-top'

export default function FarderMirrorOrders() {
  const today = new Date().toISOString().slice(0, 10)

  const [rows, setRows] = useState([])
  const [stats, setStats] = useState([])
  const [decisionStats, setDecisionStats] = useState([])
  const [loading, setLoading] = useState(false)
  const [page, setPage] = useState(1)
  const [lastPage, setLastPage] = useState(1)
  const [selectedBucket, setSelectedBucket] = useState('all')
  const [dateFrom, setDateFrom] = useState(today)
  const [dateTo, setDateTo] = useState(today)
  const [viewMode, setViewMode] = useState('snapshot')

  const bucketCountMap = useMemo(() => {
    const map = new Map()
    for (const item of stats) {
      map.set(item.bucket, Number(item.count) || 0)
    }
    return map
  }, [stats])

  const tabs = useMemo(() => {
    return [
      { key: 'all', label: 'All' },
      { key: 'processing', label: 'Processing', buckets: ['processing'] },
      { key: 'transferred', label: 'Transferred', buckets: ['transferred', 'transfer'] },
      { key: 'dispatched', label: 'Dispatched', buckets: ['dispatched'] },
      { key: 'out_for_delivery', label: 'Out for Delivery', buckets: ['out_for_delivery'] },
      { key: 'deliver_parcel', label: 'Deliver Parcel', buckets: ['deliver_parcel'] },
      { key: 'delivered', label: 'Delivered', buckets: ['delivered'] },
      { key: 'return', label: 'Return', buckets: ['return'] },
      { key: 'reschedule', label: 'Reschedule', buckets: ['reschedule'] },
      { key: 'date_changed', label: 'Date Changed', buckets: ['date_changed'] },
      { key: 'rearranged', label: 'Rearranged', buckets: ['rearranged', 'rearrange'] },
      { key: 'removed', label: 'Removed', buckets: ['removed'] },
    ]
  }, [])

  const loadStats = async () => {
    const params = {
      from_date: dateFrom || undefined,
      to_date: dateTo || undefined,
    }

    const url = viewMode === 'parity'
      ? '/seller/orders/fardar-parity/stats'
      : '/seller/orders/fardar-mirror/stats'

    const res = await api.get(url, { params })
    setStats(Array.isArray(res?.data?.buckets) ? res.data.buckets : [])
    setDecisionStats(Array.isArray(res?.data?.decisions) ? res.data.decisions : [])
  }

  const loadRows = async () => {
    setLoading(true)
    try {
      const selectedTab = tabs.find((tab) => tab.key === selectedBucket)
      const bucketValues = selectedBucket !== 'all'
        ? (selectedTab?.buckets || [selectedBucket])
        : undefined

      const params = {
        per_page: 25,
        page,
        from_date: dateFrom || undefined,
        to_date: dateTo || undefined,
        bucket: bucketValues,
      }

      const url = viewMode === 'parity'
        ? '/seller/orders/fardar-parity'
        : '/seller/orders/fardar-mirror'

      const res = await api.get(url, { params })
      const payload = res?.data || {}
      setRows(Array.isArray(payload.data) ? payload.data : [])
      setLastPage(Number(payload.last_page) || 1)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadStats().catch(() => {})
  }, [dateFrom, dateTo, viewMode])

  useEffect(() => {
    loadRows().catch(() => {})
  }, [selectedBucket, page, dateFrom, dateTo, tabs, viewMode])

  return (
    <DashboardLayout title="Farder Mirror Orders" subtitle={viewMode === 'parity' ? 'Webhook receipts received by your website' : 'Local latest raw bucket snapshot'}>
      <div className="space-y-4">
        <div className="rounded-xl border border-violet-500/20 bg-[#121941] p-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="mr-3 inline-flex rounded-lg border border-violet-500/30 bg-[#0f1435] p-1">
              <button
                onClick={() => {
                  setPage(1)
                  setSelectedBucket('all')
                  setViewMode('snapshot')
                }}
                className={`rounded px-3 py-1 text-xs font-semibold ${viewMode === 'snapshot' ? 'bg-indigo-500/30 text-white' : 'text-slate-300'}`}
              >
                Local Snapshot
              </button>
              <button
                onClick={() => {
                  setPage(1)
                  setSelectedBucket('all')
                  setViewMode('parity')
                }}
                className={`rounded px-3 py-1 text-xs font-semibold ${viewMode === 'parity' ? 'bg-indigo-500/30 text-white' : 'text-slate-300'}`}
              >
                Webhook Receipts
              </button>
            </div>
            <label className="text-xs text-slate-300">Date From</label>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => {
                setPage(1)
                setDateFrom(e.target.value)
              }}
              className="rounded border border-violet-500/30 bg-[#0f1435] px-2 py-1 text-sm text-slate-100"
            />
            <label className="ml-2 text-xs text-slate-300">Date To</label>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => {
                setPage(1)
                setDateTo(e.target.value)
              }}
              className="rounded border border-violet-500/30 bg-[#0f1435] px-2 py-1 text-sm text-slate-100"
            />
            <button
              onClick={() => {
                setPage(1)
                loadStats().catch(() => {})
                loadRows().catch(() => {})
              }}
              className="ml-auto inline-flex items-center gap-1 rounded bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500"
            >
              <RefreshCw size={14} /> Refresh
            </button>
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            {tabs.map((tab) => {
              const count = tab.key === 'all'
                ? stats.reduce((sum, item) => sum + (Number(item.count) || 0), 0)
                : (tab.buckets || [tab.key]).reduce((sum, key) => sum + (bucketCountMap.get(key) || 0), 0)

              const active = selectedBucket === tab.key
              return (
                <button
                  key={tab.key}
                  onClick={() => {
                    setPage(1)
                    setSelectedBucket(tab.key)
                  }}
                  className={`rounded-full border px-3 py-1 text-xs font-semibold ${active ? 'border-indigo-300 bg-indigo-500/30 text-white' : 'border-violet-500/30 bg-[#0f1435] text-slate-300 hover:bg-[#182056]'}`}
                >
                  {tab.label} ({count})
                </button>
              )
            })}
          </div>

          {viewMode === 'parity' && decisionStats.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {decisionStats.map((item) => (
                <span
                  key={item.decision}
                  className="rounded-full border border-violet-500/30 bg-[#0f1435] px-3 py-1 text-xs font-semibold text-slate-300"
                >
                  {String(item.decision || 'unknown').replace(/_/g, ' ')} ({Number(item.count) || 0})
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="overflow-hidden rounded-xl border border-violet-500/20 bg-[#121941]">
          <div className="overflow-auto">
            <table className="min-w-full border-collapse">
              <thead className="bg-[#1a2358]">
                <tr>
                  <th className={tableHeadCls}>Status Changed</th>
                  <th className={tableHeadCls}>Raw Bucket</th>
                  <th className={tableHeadCls}>Raw Status</th>
                  <th className={tableHeadCls}>Waybill</th>
                  <th className={tableHeadCls}>Order No.</th>
                  <th className={tableHeadCls}>Customer</th>
                  <th className={tableHeadCls}>Local Status</th>
                  {viewMode === 'parity' && <th className={tableHeadCls}>Decision</th>}
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id} className="border-t border-violet-500/10">
                    <td className={tableCellCls}>{row.courier_raw_status_at || row.updated_at || '-'}</td>
                    <td className={tableCellCls}>{row.courier_raw_status_bucket || '-'}</td>
                    <td className={tableCellCls}>{row.courier_raw_status || '-'}</td>
                    <td className={`${tableCellCls} font-mono text-indigo-200`}>{row.waybill_number || row.courier_waybill_id || '-'}</td>
                    <td className={tableCellCls}>{row.order_number || '-'}</td>
                    <td className={tableCellCls}>{row.customer_name || '-'}</td>
                    <td className={tableCellCls}>{row.status || '-'}</td>
                    {viewMode === 'parity' && <td className={tableCellCls}>{row.decision || '-'}</td>}
                  </tr>
                ))}
                {!loading && rows.length === 0 && (
                  <tr>
                    <td className="px-3 py-8 text-center text-sm text-slate-400" colSpan={viewMode === 'parity' ? 8 : 7}>No mirror orders found for selected filters.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between border-t border-violet-500/20 px-3 py-2 text-xs text-slate-300">
            <span>Page {page} of {lastPage}</span>
            <div className="space-x-2">
              <button
                className="rounded border border-violet-500/30 px-2 py-1 disabled:opacity-40"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Prev
              </button>
              <button
                className="rounded border border-violet-500/30 px-2 py-1 disabled:opacity-40"
                disabled={page >= lastPage}
                onClick={() => setPage((p) => Math.min(lastPage, p + 1))}
              >
                Next
              </button>
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  )
}
