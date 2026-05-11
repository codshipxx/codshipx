import { useState, useEffect } from 'react'
import api from '@/services/api'
import DashboardLayout from '@/components/layout/DashboardLayout'
import toast from 'react-hot-toast'
import { RefreshCw } from 'lucide-react'

export default function UpdateStatus() {
  const [configs, setConfigs] = useState([])
  const [loading, setLoading] = useState(false)
  const [syncing, setSyncing] = useState(false)
  const [perPage, setPerPage] = useState(10)

  const load = async () => {
    setLoading(true)
    try {
      const r = await api.get('/seller/orders?status=in_transit&per_page=50')
      setConfigs(r.data.data || r.data || [])
    } catch { toast.error('Failed to load') }
    finally { setLoading(false) }
  }

  useEffect(() => { load() }, [])

  const sync = async () => {
    setSyncing(true)
    try {
      await api.post('/seller/orders/sync-status')
      toast.success('Synchronization complete')
      load()
    } catch { toast.error('Sync failed') }
    finally { setSyncing(false) }
  }

  const th = 'px-3 py-2 text-left text-[11px] font-semibold text-slate-400 uppercase tracking-wide whitespace-nowrap border-b border-white/5 bg-slate-900/40'
  const td = 'px-3 py-2 text-[11px] text-slate-300 whitespace-nowrap'

  return (
    <DashboardLayout>
    <div className="flex flex-col gap-4 p-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-white">Update Status</h1>
        <div className="flex items-center gap-3">
          <button onClick={sync} disabled={syncing}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-sm font-medium disabled:opacity-50">
            <RefreshCw size={14} className={syncing ? 'animate-spin' : ''} />
            API SYNCHRONIZE
          </button>
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-400">Items Per Page</span>
            <select value={perPage} onChange={e => setPerPage(Number(e.target.value))}
              className="bg-slate-800 border border-white/10 rounded px-2 py-1 text-xs text-white">
              {[10, 25, 50].map(n => <option key={n} value={n}>{n}</option>)}
            </select>
          </div>
        </div>
      </div>

      <div className="rounded-xl overflow-hidden" style={{ background: 'var(--color-card)', border: '1px solid rgba(255,255,255,0.05)' }}>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr>
                <th className={th}>Order Number</th>
                <th className={th}>Store</th>
                <th className={th}>Deliver Name</th>
                <th className={th}>Rec Data</th>
                <th className={th}>Created Date</th>
                <th className={th}>Current Status</th>
              </tr>
            </thead>
            <tbody>
              {loading && <tr><td colSpan={6} className="text-center py-8 text-slate-500 text-sm">Loading...</td></tr>}
              {!loading && configs.length === 0 && <tr><td colSpan={6} className="text-center py-8 text-slate-500 text-sm">No records found.</td></tr>}
              {!loading && configs.slice(0, perPage).map(o => (
                <tr key={o.id} className="border-t border-white/5 hover:bg-white/[0.02] transition-colors">
                  <td className={td}>{o.order_number}</td>
                  <td className={td}>{o.seller?.name || '-'}</td>
                  <td className={td}>{o.deliver_name || o.deliver_id || o.courier_name || '-'}</td>
                  <td className={td}>{o.courier_waybill_id || '-'}</td>
                  <td className={td}>{o.created_at?.slice(0,10)}</td>
                  <td className={td}>
                    <span className="inline-block px-2 py-0.5 rounded border text-[10px] font-bold bg-blue-500/20 text-blue-300 border-blue-500/30">
                      {(o.order_status_extended || o.status || '').replace(/_/g, ' ').toUpperCase()}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
    </DashboardLayout>
  )
}
