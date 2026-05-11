import { useCallback, useEffect, useMemo, useState } from 'react'
import { Users, TrendingUp, Clock, CreditCard, BarChart2, AlertCircle, RefreshCw } from 'lucide-react'
import DashboardLayout from '@/components/layout/DashboardLayout'
import api from '@/utils/api'

const fmtMoney = (value) => Number(value || 0).toLocaleString(undefined, {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

export default function AdminFinance() {
  const [dash, setDash] = useState(null)
  const [loading, setLoading] = useState(true)

  const stats = useMemo(() => ([
    { icon: <Users size={18} />, label: 'Active Sellers', value: dash?.active_sellers ?? 0, accent: '#10b981' },
    { icon: <Users size={18} />, label: 'Total Sellers', value: dash?.total_sellers ?? 0, accent: '#0ea5e9' },
    { icon: <TrendingUp size={18} />, label: 'COD Received', value: `Rs ${fmtMoney(dash?.cod_received)}`, accent: '#22c55e', small: true },
    { icon: <Clock size={18} />, label: 'COD Pending', value: `Rs ${fmtMoney(dash?.cod_pending)}`, accent: '#f59e0b', small: true },
    { icon: <BarChart2 size={18} />, label: 'Commission Total', value: `Rs ${fmtMoney(dash?.total_commission)}`, accent: '#8b5cf6', small: true },
    {
      icon: <CreditCard size={18} />,
      label: 'Entries',
      value: (dash?.cod_received_count ?? 0) + (dash?.cod_pending_count ?? 0),
      accent: '#ec4899',
    },
  ]), [dash])

  const loadDashboard = useCallback(async () => {
    setLoading(true)
    try {
      const res = await api.get('/admin/finance/dashboard')
      setDash(res.data || null)
    } catch {
      setDash(null)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadDashboard()
  }, [loadDashboard])

  return (
    <DashboardLayout isAdmin>
      <div className="relative overflow-hidden rounded-2xl p-6 mb-5" style={{
        background: 'radial-gradient(1200px 280px at 10% 0%, rgba(59,130,246,0.24), rgba(2,6,23,0.92)), linear-gradient(140deg, rgba(2,6,23,0.96), rgba(15,23,42,0.96))',
        border: '1px solid rgba(148,163,184,0.2)',
      }}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-white">Finance Intelligence</h1>
            <p className="text-sm mt-1" style={{ color: '#9ca3af' }}>
              Live finance insights from seller credits and COD ledger records
            </p>
          </div>

          <button
            onClick={loadDashboard}
            disabled={loading}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold disabled:opacity-60"
            style={{ background: 'rgba(14,165,233,0.16)', color: '#7dd3fc', border: '1px solid rgba(14,165,233,0.28)' }}
          >
            <RefreshCw size={14} />
            {loading ? 'Refreshing...' : 'Refresh Data'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3 mb-5">
        {stats.map((s) => (
          <StatCard key={s.label} icon={s.icon} label={s.label} value={loading ? '...' : s.value} accent={s.accent} small={s.small} />
        ))}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <Panel
          title="Latest Credit Buyers"
          icon={<CreditCard size={16} className="text-cyan-300" />}
          borderColor="rgba(34,211,238,0.24)"
          loading={loading}
          empty="No recent credit purchases found"
          rows={dash?.latest_credit_buyers || []}
          renderRow={(item) => (
            <>
              <div>
                <p className="text-sm font-semibold text-white">{item.user?.business_name || item.user?.name || 'Unknown Seller'}</p>
                <p className="text-xs" style={{ color: '#94a3b8' }}>
                  {(item.user?.client_id || 'No Client ID')} | {(item.created_at || '').split(' ')[0] || '-'}
                </p>
              </div>
              <span className="text-sm font-bold" style={{ color: '#34d399' }}>Rs {fmtMoney(item.amount)}</span>
            </>
          )}
        />

        <Panel
          title="Credits Expiring Soon (30 Days)"
          icon={<AlertCircle size={16} className="text-amber-300" />}
          borderColor="rgba(251,191,36,0.24)"
          loading={loading}
          empty="No credits expiring soon"
          rows={dash?.expiring_credits || []}
          renderRow={(item) => (
            <>
              <div>
                <p className="text-sm font-semibold text-white">{item.user?.business_name || item.user?.name || 'Unknown Seller'}</p>
                <p className="text-xs" style={{ color: '#94a3b8' }}>
                  {(item.user?.client_id || 'No Client ID')} | Expires {(item.expires_at || '').split(' ')[0] || '-'}
                </p>
              </div>
              <span className="text-sm font-bold" style={{ color: '#fbbf24' }}>Rs {fmtMoney(item.remaining)}</span>
            </>
          )}
        />
      </div>
    </DashboardLayout>
  )
}

function StatCard({ icon, label, value, accent, small = false }) {
  return (
    <div className="rounded-xl px-4 py-3" style={{
      background: 'linear-gradient(140deg, rgba(15,23,42,0.92), rgba(3,7,18,0.92))',
      border: `1px solid ${accent}33`,
      boxShadow: `0 0 0 1px ${accent}12 inset, 0 8px 30px ${accent}14`,
    }}>
      <div className="flex items-center gap-2" style={{ color: accent }}>
        {icon}
        <span className="text-xs" style={{ color: '#a3aed0' }}>{label}</span>
      </div>
      <p className={`font-bold text-white mt-2 ${small ? 'text-sm' : 'text-xl'}`}>{value}</p>
    </div>
  )
}

function Panel({ title, icon, borderColor, loading, empty, rows, renderRow }) {
  return (
    <div className="rounded-2xl p-4" style={{
      background: 'linear-gradient(160deg, rgba(2,6,23,0.96), rgba(15,23,42,0.92))',
      border: `1px solid ${borderColor}`,
    }}>
      <div className="flex items-center gap-2 mb-3">
        {icon}
        <h3 className="text-sm font-bold text-white">{title}</h3>
      </div>

      {loading ? (
        <p className="text-sm text-center py-8" style={{ color: '#64748b' }}>Loading...</p>
      ) : rows.length === 0 ? (
        <p className="text-sm text-center py-8" style={{ color: '#64748b' }}>{empty}</p>
      ) : (
        <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
          {rows.map((r) => (
            <div key={r.id} className="flex items-center justify-between rounded-xl px-3 py-2" style={{
              background: 'rgba(30,41,59,0.45)',
              border: '1px solid rgba(148,163,184,0.12)',
            }}>
              {renderRow(r)}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
