import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { ArrowLeft, User, Package, CreditCard, Shield, Star, Phone, Mail, MapPin, Building, Calendar, Save, FileText } from 'lucide-react'
import toast from 'react-hot-toast'
import DashboardLayout from '@/components/layout/DashboardLayout'
import { GlassCard, StatCard } from '@/components/ui/Cards'
import StatusBadge from '@/components/ui/StatusBadge'
import api from '@/utils/api'

export default function SellerDetail() {
  const { id }    = useParams()
  const navigate  = useNavigate()
  const [seller, setSeller]   = useState(null)
  const [loading, setLoading] = useState(true)
  const [creditAmt, setCreditAmt] = useState('')
  const [creditNote, setCreditNote] = useState('')
  const [assigning, setAssigning]  = useState(false)
  const [courierForm, setCourierForm] = useState({
    courier_name: 'Fardar Express Domestic (PVT) LTD',
    courier_client_id: '',
    courier_api_key: '',
    courier_api_secret: '',
    reverse_api_url: '',
    website_url: '',
    is_active: true,
  })
  const [savingCourier, setSavingCourier] = useState(false)

  useEffect(() => {
    api.get(`/admin/sellers/${id}`)
      .then(r => setSeller(r.data))
      .catch(() => { toast.error('Seller not found'); navigate('/admin/sellers') })
      .finally(() => setLoading(false))
  }, [id])

  useEffect(() => {
    if (!seller) return

    setCourierForm({
      courier_name: seller.courier_account?.courier_name || 'Fardar Express Domestic (PVT) LTD',
      courier_client_id: '',
      courier_api_key: '',
      courier_api_secret: '',
      reverse_api_url: seller.courier_account?.reverse_api_url || '',
      website_url: seller.courier_account?.website_url || '',
      is_active: seller.courier_account?.is_active ?? true,
    })
  }, [seller])

  const assignCredits = async () => {
    if (!creditAmt || Number(creditAmt) <= 0) { toast.error('Enter valid amount'); return }
    setAssigning(true)
    try {
      await api.post(`/admin/sellers/${id}/credits`, { amount: Number(creditAmt), note: creditNote })
      toast.success(`${creditAmt} credits assigned!`)
      setCreditAmt('')
      setCreditNote('')
      // Refresh seller data
      const r = await api.get(`/admin/sellers/${id}`)
      setSeller(r.data)
    } catch { toast.error('Failed to assign credits') }
    finally { setAssigning(false) }
  }

  const updateStatus = async (status) => {
    if (!confirm(`Set seller status to "${status}"?`)) return
    try {
      await api.patch(`/admin/sellers/${id}/status`, { status })
      toast.success(`Seller ${status}`)
      setSeller(s => ({ ...s, status }))
    } catch { toast.error('Failed') }
  }

  const saveCourier = async () => {
    if (!seller?.kyc?.id) {
      toast.error('Seller has not submitted KYC yet')
      return
    }

    if (!courierForm.courier_name) {
      toast.error('Courier name is required')
      return
    }

    setSavingCourier(true)
    try {
      await api.patch(`/admin/kyc/${seller.kyc.id}/courier-account`, courierForm)
      toast.success('Courier credentials updated')
      const r = await api.get(`/admin/sellers/${id}`)
      setSeller(r.data)
    } catch (e) {
      toast.error(e.response?.data?.message || 'Failed to update courier credentials')
    } finally {
      setSavingCourier(false)
    }
  }

  if (loading) return <DashboardLayout isAdmin><p className="text-slate-400 text-center py-20">Loading...</p></DashboardLayout>
  if (!seller)  return null

  const recentOrders = seller.orders || []
  const score = seller.score || {}
  const credit = seller.credit || {}
  const kyc = seller.kyc || {}
  const courier = seller.courier_account || {}

  return (
    <DashboardLayout isAdmin>
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate('/admin/sellers')} className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-slate-400">
            <ArrowLeft size={18} />
          </button>
          <div>
            <h1 className="text-xl font-bold text-white font-display">{seller.business_name || seller.name}</h1>
            <p className="text-slate-400 text-sm">Seller #{seller.id} · Joined {seller.created_at?.slice(0,10)}</p>
          </div>
        </div>
        <div className="flex gap-2 flex-wrap w-full sm:w-auto">
          {seller.status !== 'active'     && <button onClick={() => updateStatus('active')}     className="px-3 py-1.5 text-xs rounded-lg bg-green-600 text-white hover:bg-green-500 flex-1 sm:flex-none">Activate</button>}
          {seller.status !== 'suspended'  && <button onClick={() => updateStatus('suspended')}  className="px-3 py-1.5 text-xs rounded-lg bg-yellow-600 text-white hover:bg-yellow-500 flex-1 sm:flex-none">Suspend</button>}
          {seller.status !== 'banned'     && <button onClick={() => updateStatus('banned')}     className="px-3 py-1.5 text-xs rounded-lg bg-red-700 text-white hover:bg-red-600 flex-1 sm:flex-none">Ban</button>}
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <StatCard title="Total Orders"   value={seller.orders_count ?? recentOrders.length} icon={Package}   color="purple" delay={0} />
        <StatCard title="Credit Balance" value={credit.balance ?? 0}                         icon={CreditCard} color="blue"   delay={0.05} />
        <StatCard title="Del. Rate"      value={`${score.delivery_rate ?? 0}%`}              icon={Star}       color="green"  delay={0.1} />
        <StatCard title="Return Rate"    value={`${score.return_rate ?? 0}%`}                icon={Star}       color="yellow" delay={0.15} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Seller Info */}
        <GlassCard className="p-5 space-y-3">
          <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wide mb-3 flex items-center gap-2">
            <User size={14} /> Seller Information
          </h2>
          <InfoRow icon={User}     label="Full Name"    value={seller.name} />
          <InfoRow icon={Building} label="Business"     value={seller.business_name} />
          <InfoRow icon={Phone}    label="Mobile"       value={seller.mobile} />
          <InfoRow icon={Mail}     label="Email"        value={seller.email || '—'} />
          <InfoRow icon={MapPin}   label="Address"      value={seller.address || '—'} />
          <InfoRow icon={Calendar} label="Joined"       value={seller.created_at?.slice(0,10)} />
          <div className="flex items-center justify-between pt-2">
            <span className="text-xs text-slate-400">Account Status</span>
            <StatusBadge status={seller.status} />
          </div>
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400">KYC Status</span>
            <StatusBadge status={kyc.status || 'not_submitted'} />
          </div>
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400">Seller Approval</span>
            <StatusBadge status={seller.seller_is_approved ? 'approved' : 'pending'} />
          </div>
        </GlassCard>

        {/* Assign Credits */}
        <GlassCard className="p-5">
          <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wide mb-4 flex items-center gap-2">
            <CreditCard size={14} /> Assign Credits
          </h2>
          <div className="space-y-3">
            <div>
              <label className="text-xs text-slate-400 block mb-1">Current Balance</label>
              <p className="text-2xl font-bold text-violet-400">{credit.balance ?? 0} <span className="text-sm text-slate-400">credits</span></p>
            </div>
            <div>
              <label className="text-xs text-slate-400 block mb-1">Amount to Assign</label>
              <input type="number" min="1" value={creditAmt} onChange={e => setCreditAmt(e.target.value)} placeholder="e.g. 50" className="input-dark w-full px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="text-xs text-slate-400 block mb-1">Note (optional)</label>
              <input value={creditNote} onChange={e => setCreditNote(e.target.value)} placeholder="Reason..." className="input-dark w-full px-3 py-2 text-sm" />
            </div>
            <button onClick={assignCredits} disabled={assigning} className="btn-primary w-full py-2 text-sm">
              {assigning ? 'Assigning...' : 'Assign Credits'}
            </button>
          </div>

          {/* Seller Score */}
          {score.total_score != null && (
            <div className="mt-5 pt-5 border-t border-white/10">
              <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-3 flex items-center gap-2"><Star size={12}/> Seller Score</h3>
              <div className="space-y-2 text-sm">
                <ScoreRow label="Total Score"   value={score.total_score} suffix="/100" color="text-violet-400" />
                <ScoreRow label="Delivery Rate" value={score.delivery_rate} suffix="%" color="text-green-400" />
                <ScoreRow label="Return Rate"   value={score.return_rate}  suffix="%" color="text-red-400" />
                <ScoreRow label="Fake Reports"  value={score.fake_count ?? 0}  suffix="" color="text-yellow-400" />
              </div>
            </div>
          )}
        </GlassCard>

        {/* KYC Info */}
        <GlassCard className="p-5">
          <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wide mb-4 flex items-center gap-2">
            <Shield size={14} /> KYC Details
          </h2>
          {kyc.id ? (
            <div className="space-y-3 text-sm">
              <InfoRow icon={User}  label="ID Type" value={kyc.id_type?.toUpperCase() || '—'} />
              <InfoRow icon={User}  label="ID Number" value={kyc.id_number || '—'} />
              <InfoRow icon={Building} label="Business Name" value={kyc.business_name || seller.business_name || '—'} />
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-400">Status</span>
                <StatusBadge status={kyc.status} />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-400">Reviewed By</span>
                <span className="text-xs text-slate-300">{kyc.reviewer?.name || '—'}</span>
              </div>
              {kyc.rejection_reason && (
                <div className="p-2 bg-red-500/10 rounded-lg">
                  <p className="text-xs text-red-400 font-medium">Rejection Reason:</p>
                  <p className="text-xs text-slate-300 mt-0.5">{kyc.rejection_reason}</p>
                </div>
              )}
              <div className="space-y-2 pt-2">
                {[
                  ['Front ID', kyc.id_photo_front_url],
                  ['Back ID', kyc.id_photo_back_url],
                  ['Selfie', kyc.selfie_photo_url],
                  ['Business Reg', kyc.business_reg_doc_url],
                ].filter(([, url]) => !!url).map(([label, url]) => (
                  <a key={label} href={url} target="_blank" rel="noreferrer" className="flex items-center gap-2 text-xs text-violet-400 hover:underline">
                    <FileText size={12} /> {label}
                  </a>
                ))}
              </div>
            </div>
          ) : (
            <p className="text-sm text-slate-500 text-center py-8">KYC not submitted</p>
          )}
        </GlassCard>

        <GlassCard className="p-5">
          <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wide mb-4 flex items-center gap-2">
            <Shield size={14} /> Courier Credentials
          </h2>
          <div className="space-y-3">
            <div>
              <label className="text-xs text-slate-400 block mb-1">Courier Name</label>
              <input value={courierForm.courier_name} onChange={e => setCourierForm(f => ({ ...f, courier_name: e.target.value }))} className="input-dark w-full px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="text-xs text-slate-400 block mb-1">Client ID</label>
              <input value={courierForm.courier_client_id} onChange={e => setCourierForm(f => ({ ...f, courier_client_id: e.target.value }))} placeholder={courier.masked_client_id || 'Enter client ID'} className="input-dark w-full px-3 py-2 text-sm" />
              {courier.masked_client_id && <p className="text-[11px] text-slate-500 mt-1">Saved: {courier.masked_client_id}</p>}
            </div>
            <div>
              <label className="text-xs text-slate-400 block mb-1">API Key</label>
              <input value={courierForm.courier_api_key} onChange={e => setCourierForm(f => ({ ...f, courier_api_key: e.target.value }))} placeholder={courier.masked_api_key || 'Enter API key'} className="input-dark w-full px-3 py-2 text-sm" />
              {courier.masked_api_key && <p className="text-[11px] text-slate-500 mt-1">Saved: {courier.masked_api_key}</p>}
            </div>
            <div>
              <label className="text-xs text-slate-400 block mb-1">API Secret</label>
              <input value={courierForm.courier_api_secret} onChange={e => setCourierForm(f => ({ ...f, courier_api_secret: e.target.value }))} placeholder={courier.has_api_secret ? 'Saved secret available. Enter to replace' : 'Enter API secret'} className="input-dark w-full px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="text-xs text-slate-400 block mb-1">Reverse API URL</label>
              <input value={courierForm.reverse_api_url || ''} onChange={e => setCourierForm(f => ({ ...f, reverse_api_url: e.target.value }))} placeholder={courier.reverse_api_url || 'Enter reverse API URL'} className="input-dark w-full px-3 py-2 text-sm" />
              {courier.reverse_api_url && <p className="text-[11px] text-slate-500 mt-1">Saved: {courier.reverse_api_url}</p>}
            </div>
            <div>
              <label className="text-xs text-slate-400 block mb-1">Fardar Website Link</label>
              <input value={courierForm.website_url || ''} onChange={e => setCourierForm(f => ({ ...f, website_url: e.target.value }))} placeholder={courier.website_url || 'Enter Fardar website link'} className="input-dark w-full px-3 py-2 text-sm" />
              {courier.website_url && <p className="text-[11px] text-slate-500 mt-1">Saved: {courier.website_url}</p>}
            </div>
            <label className="flex items-center gap-2 text-xs text-slate-300">
              <input type="checkbox" checked={courierForm.is_active} onChange={e => setCourierForm(f => ({ ...f, is_active: e.target.checked }))} />
              Courier account active
            </label>
            <div className="rounded-lg p-3 text-xs" style={{ background: 'rgba(255,255,255,0.03)' }}>
              <p className="text-slate-300">Current state: <span className="font-semibold text-white">{courier.masked_client_id || 'Not saved yet'}</span></p>
              <p className="text-slate-500 mt-1">Approved at: {courier.approved_at ? new Date(courier.approved_at).toLocaleString('en-LK') : '—'}</p>
            </div>
            <button onClick={saveCourier} disabled={savingCourier} className="btn-primary w-full py-2 text-sm flex items-center justify-center gap-2">
              <Save size={14} /> {savingCourier ? 'Saving...' : 'Save Courier Credentials'}
            </button>
          </div>
        </GlassCard>

        {/* Recent Orders */}
        <GlassCard className="p-5 lg:col-span-3">
          <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wide mb-4 flex items-center gap-2">
            <Package size={14} /> Recent Orders (last 10)
          </h2>
          {recentOrders.length === 0 ? (
            <p className="text-sm text-slate-500 text-center py-8">No orders yet</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b border-white/10">
                  <tr className="text-slate-400 text-xs">
                    <th className="text-left p-2">Order#</th>
                    <th className="text-left p-2 hidden sm:table-cell">Customer</th>
                    <th className="text-left p-2 hidden md:table-cell">Courier</th>
                    <th className="text-right p-2">COD</th>
                    <th className="text-left p-2">Status</th>
                    <th className="text-left p-2 hidden lg:table-cell">Date</th>
                  </tr>
                </thead>
                <tbody>
                  {recentOrders.map(o => (
                    <tr key={o.id} className="border-b border-white/5 text-slate-300 hover:bg-white/5">
                      <td className="p-2 font-mono text-xs">{o.order_number}</td>
                      <td className="p-2 hidden sm:table-cell">{o.customer_name}</td>
                      <td className="p-2 hidden md:table-cell text-xs">{o.deliver_name || '—'}</td>
                      <td className="p-2 text-right">{o.cod_amount ? `LKR ${Number(o.cod_amount).toLocaleString()}` : '—'}</td>
                      <td className="p-2"><span className={`px-2 py-0.5 rounded text-xs font-medium status-${o.status}`}>{o.status?.replace(/_/g,' ')}</span></td>
                      <td className="p-2 hidden lg:table-cell text-xs text-slate-500">{o.created_at?.slice(0,10)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </GlassCard>
      </div>
    </DashboardLayout>
  )
}

function InfoRow({ icon: Icon, label, value }) {
  return (
    <div className="flex items-start gap-2">
      <Icon size={13} className="text-slate-500 mt-0.5 flex-shrink-0" />
      <div className="min-w-0">
        <span className="text-xs text-slate-500">{label}: </span>
        <span className="text-sm text-slate-300 break-words">{value}</span>
      </div>
    </div>
  )
}

function ScoreRow({ label, value, suffix, color }) {
  return (
    <div className="flex justify-between items-center">
      <span className="text-slate-400">{label}</span>
      <span className={`font-medium ${color}`}>{value ?? '—'}{suffix}</span>
    </div>
  )
}
