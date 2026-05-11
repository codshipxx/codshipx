import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { MessageSquare, CheckCircle2, XCircle, AlertTriangle, Settings, ExternalLink } from 'lucide-react'
import toast from 'react-hot-toast'
import DashboardLayout from '@/components/layout/DashboardLayout'
import { GlassCard } from '@/components/ui/Cards'
import api from '@/utils/api'

const blankApprove = {
  driver: '',
  sender_id: '',
  api_token: '',
  api_key: '',
  api_secret: '',
  is_active: true,
  admin_notes: '',
}

export default function SmsGatewayRequests() {
  const [requests, setRequests] = useState([])
  const [statusFilter, setStatusFilter] = useState('pending')
  const [loading, setLoading] = useState(true)
  const [selected, setSelected] = useState(null)
  const [approveForm, setApproveForm] = useState(blankApprove)
  const [savingApprove, setSavingApprove] = useState(false)
  const [rejectNote, setRejectNote] = useState('')
  const [savingReject, setSavingReject] = useState(false)

  const pendingCount = useMemo(() => requests.filter(r => r.status === 'pending').length, [requests])

  const load = async () => {
    setLoading(true)
    try {
      const res = await api.get(`/admin/sms-gateway/requests?status=${statusFilter}`)
      setRequests(res.data?.data || [])
    } catch {
      toast.error('Failed to load SMS gateway requests')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [statusFilter])

  const openApprove = (req) => {
    setSelected(req)
    setApproveForm({
      ...blankApprove,
      driver: req.requested_driver || '',
      sender_id: req.sender_id || '',
      admin_notes: req.admin_notes || '',
    })
    setRejectNote('')
  }

  const approve = async () => {
    if (!selected) return
    if (!approveForm.driver.trim()) {
      toast.error('Driver is required for approval')
      return
    }

    setSavingApprove(true)
    try {
      await api.post(`/admin/sms-gateway/requests/${selected.id}/approve`, {
        driver: approveForm.driver.trim(),
        sender_id: approveForm.sender_id.trim() || undefined,
        api_token: approveForm.api_token.trim() || undefined,
        api_key: approveForm.api_key.trim() || undefined,
        api_secret: approveForm.api_secret.trim() || undefined,
        is_active: !!approveForm.is_active,
        admin_notes: approveForm.admin_notes.trim() || undefined,
      })
      toast.success('Request approved and seller gateway configured')
      setSelected(null)
      await load()
    } catch (e) {
      toast.error(e?.response?.data?.message || 'Approve failed')
    } finally {
      setSavingApprove(false)
    }
  }

  const reject = async () => {
    if (!selected) return
    if (!rejectNote.trim()) {
      toast.error('Rejection note is required')
      return
    }
    setSavingReject(true)
    try {
      await api.post(`/admin/sms-gateway/requests/${selected.id}/reject`, {
        admin_notes: rejectNote.trim(),
      })
      toast.success('Request rejected with note')
      setSelected(null)
      await load()
    } catch (e) {
      toast.error(e?.response?.data?.message || 'Reject failed')
    } finally {
      setSavingReject(false)
    }
  }

  return (
    <DashboardLayout isAdmin>
      <div className="mb-6 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white font-display">SMS Gateway Requests</h1>
          <p className="text-slate-400 text-sm mt-0.5">Review seller requests and configure credentials for the correct seller account.</p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="input-dark px-3 py-2 text-sm"
          >
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
          </select>
        </div>
      </div>

      {pendingCount > 0 && (
        <div className="rounded-xl p-4 mb-5 flex items-center gap-2"
          style={{ background: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,68,0.3)' }}>
          <AlertTriangle size={16} style={{ color: '#f87171' }} />
          <p className="text-sm font-semibold" style={{ color: '#fca5a5' }}>
            {pendingCount} pending seller SMS request{pendingCount > 1 ? 's' : ''} need admin action.
          </p>
        </div>
      )}

      {loading ? (
        <div className="text-center py-12 text-slate-400">Loading...</div>
      ) : requests.length === 0 ? (
        <GlassCard className="p-12 text-center">
          <MessageSquare size={40} className="mx-auto mb-3 text-slate-600" />
          <p className="text-slate-400">No SMS gateway requests in this filter</p>
        </GlassCard>
      ) : (
        <div className="space-y-3">
          {requests.map((req) => (
            <GlassCard key={req.id} className="p-4">
              <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-white font-semibold text-sm">
                    {req.seller?.business_name || req.seller?.name || 'Seller'}
                    <span className="text-slate-400 font-normal"> (ID: {req.seller_id})</span>
                  </p>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Driver: {req.requested_driver || '-'} | Sender ID: {req.sender_id || '-'} | Contact: {req.contact_phone || '-'}
                  </p>
                  {req.notes && <p className="text-xs text-slate-300 mt-1">Seller Note: {req.notes}</p>}
                  {req.admin_notes && <p className="text-xs mt-1" style={{ color: '#fbbf24' }}>Admin Note: {req.admin_notes}</p>}
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <span className="px-2 py-1 rounded text-xs font-bold uppercase"
                    style={{
                      background: req.status === 'pending' ? 'rgba(245,158,11,0.15)' : req.status === 'approved' ? 'rgba(16,185,129,0.15)' : 'rgba(244,63,94,0.15)',
                      color: req.status === 'pending' ? '#fbbf24' : req.status === 'approved' ? '#34d399' : '#fb7185',
                    }}
                  >
                    {req.status}
                  </span>

                  <Link
                    to={`/admin/sellers/${req.seller_id}`}
                    className="px-3 py-1.5 rounded text-xs font-semibold inline-flex items-center gap-1"
                    style={{ background: 'rgba(96,165,250,0.12)', color: '#93c5fd', border: '1px solid rgba(96,165,250,0.25)' }}
                  >
                    Seller Profile <ExternalLink size={12} />
                  </Link>

                  {req.status === 'pending' && (
                    <button
                      onClick={() => openApprove(req)}
                      className="px-3 py-1.5 rounded text-xs font-semibold inline-flex items-center gap-1"
                      style={{ background: 'rgba(124,58,237,0.20)', color: '#ddd6fe', border: '1px solid rgba(124,58,237,0.35)' }}
                    >
                      <Settings size={12} /> Configure
                    </button>
                  )}
                </div>
              </div>
            </GlassCard>
          ))}
        </div>
      )}

      {selected && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="w-full max-w-2xl rounded-2xl p-5" style={{ background: '#0f172a', border: '1px solid rgba(148,163,184,0.25)' }}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-white font-semibold">Configure SMS Gateway for Seller ID {selected.seller_id}</h3>
              <button onClick={() => setSelected(null)} className="text-slate-400 hover:text-white">Close</button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <input className="input-dark px-3 py-2 text-sm" placeholder="Driver *" value={approveForm.driver} onChange={(e) => setApproveForm(f => ({ ...f, driver: e.target.value }))} />
              <input className="input-dark px-3 py-2 text-sm" placeholder="Sender ID" value={approveForm.sender_id} onChange={(e) => setApproveForm(f => ({ ...f, sender_id: e.target.value }))} />
              <input className="input-dark px-3 py-2 text-sm" placeholder="API Token" value={approveForm.api_token} onChange={(e) => setApproveForm(f => ({ ...f, api_token: e.target.value }))} />
              <input className="input-dark px-3 py-2 text-sm" placeholder="API Key" value={approveForm.api_key} onChange={(e) => setApproveForm(f => ({ ...f, api_key: e.target.value }))} />
              <input className="input-dark px-3 py-2 text-sm md:col-span-2" placeholder="API Secret" value={approveForm.api_secret} onChange={(e) => setApproveForm(f => ({ ...f, api_secret: e.target.value }))} />
              <input className="input-dark px-3 py-2 text-sm md:col-span-2" placeholder="Admin Note (optional)" value={approveForm.admin_notes} onChange={(e) => setApproveForm(f => ({ ...f, admin_notes: e.target.value }))} />
            </div>

            <div className="mt-3 rounded-lg p-3 text-xs" style={{ background: 'rgba(96,165,250,0.08)', border: '1px solid rgba(96,165,250,0.20)', color: '#cbd5e1' }}>
              <p>FitSMS setup note: use the API Token field only. Do not copy the same FitSMS token into API Key. If the sender was previously BUY POWER and is now approved as CODSHIPX, save CODSHIPX in Sender ID here.</p>
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-300 mt-3">
              <input type="checkbox" checked={approveForm.is_active} onChange={(e) => setApproveForm(f => ({ ...f, is_active: e.target.checked }))} />
              Activate gateway immediately after approval
            </label>

            <div className="mt-4 flex flex-wrap gap-2">
              <button onClick={approve} disabled={savingApprove} className="px-4 py-2 rounded text-sm font-semibold text-white" style={{ background: 'linear-gradient(135deg,#16a34a,#059669)' }}>
                <span className="inline-flex items-center gap-1"><CheckCircle2 size={14} /> {savingApprove ? 'Approving...' : 'Approve & Configure'}</span>
              </button>
            </div>

            <div className="mt-5 pt-4 border-t border-white/10">
              <p className="text-xs text-slate-400 mb-2">Reject this request with reason</p>
              <textarea
                rows={3}
                className="input-dark w-full px-3 py-2 text-sm resize-none"
                placeholder="Required rejection reason"
                value={rejectNote}
                onChange={(e) => setRejectNote(e.target.value)}
              />
              <button onClick={reject} disabled={savingReject} className="mt-2 px-4 py-2 rounded text-sm font-semibold text-white" style={{ background: 'linear-gradient(135deg,#ef4444,#dc2626)' }}>
                <span className="inline-flex items-center gap-1"><XCircle size={14} /> {savingReject ? 'Rejecting...' : 'Reject Request'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  )
}
