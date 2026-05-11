import { useState, useEffect, useCallback } from 'react'
import { CheckCircle, AlertTriangle, Send } from 'lucide-react'
import toast from 'react-hot-toast'
import DashboardLayout from '@/components/layout/DashboardLayout'
import api from '@/services/api'

const inp = 'w-full rounded px-3 py-2 text-sm focus:outline-none'
const inpStyle = { background: 'var(--color-card-hover)', border: '1px solid var(--color-border)', color: 'var(--text-primary)' }
const cardStyle = { background: 'var(--color-card)', border: '1px solid var(--color-border)', boxShadow: 'var(--shadow-card)' }
const textPrimary = { color: 'var(--text-primary)' }
const textSecondary = { color: 'var(--text-secondary)' }
const buttonPrimary = { background: 'var(--gradient-primary)', color: '#101d38' }
const buttonMuted = { background: 'rgba(152,204,64,0.08)', border: '1px solid var(--color-border)', color: 'var(--text-primary)' }

const emptyRequestForm = {
  requested_driver: '',
  sender_id: '',
  contact_phone: '',
  notes: '',
}

function StatusBadge({ status }) {
  if (status === 'approved') {
    return <span className="text-xs font-semibold px-2 py-1 rounded" style={{ color: 'var(--text-primary)', background: 'rgba(152,204,64,0.10)', border: '1px solid var(--color-border)' }}>Approved</span>
  }
  if (status === 'rejected') {
    return <span className="text-xs font-semibold px-2 py-1 rounded" style={{ color: 'var(--text-primary)', background: 'rgba(244,63,94,0.10)', border: '1px solid var(--color-border)' }}>Rejected</span>
  }
  return <span className="text-xs font-semibold px-2 py-1 rounded" style={{ color: 'var(--text-primary)', background: 'rgba(152,204,64,0.06)', border: '1px solid var(--color-border)' }}>Pending Review</span>
}

export default function SmsGatewayPage() {
  const [gateway, setGateway] = useState(null)
  const [latestRequest, setLatestRequest] = useState(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [testing, setTesting] = useState(false)
  const [testPhone, setTestPhone] = useState('')
  const [requestForm, setRequestForm] = useState({ ...emptyRequestForm })

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [gatewayRes, requestRes] = await Promise.all([
        api.get('/seller/sms-gateway').catch(() => ({ data: null })),
        api.get('/seller/sms-gateway/request').catch(() => ({ data: null })),
      ])

      setGateway(gatewayRes.data || null)
      setLatestRequest(requestRes.data || null)

      if (requestRes.data) {
        setRequestForm({
          requested_driver: requestRes.data.requested_driver || '',
          sender_id: requestRes.data.sender_id || '',
          contact_phone: requestRes.data.contact_phone || '',
          notes: requestRes.data.notes || '',
        })
      }
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  const set = (k, v) => setRequestForm((f) => ({ ...f, [k]: v }))

  const submitRequest = async () => {
    if (!requestForm.requested_driver.trim()) {
      toast.error('Requested SMS driver is required')
      return
    }

    setSaving(true)
    try {
      const payload = {
        requested_driver: requestForm.requested_driver.trim(),
        sender_id: requestForm.sender_id.trim() || undefined,
        contact_phone: requestForm.contact_phone.trim() || undefined,
        notes: requestForm.notes.trim() || undefined,
      }
      const r = await api.post('/seller/sms-gateway/request', payload)
      setLatestRequest(r.data.request)
      toast.success(r.data.message || 'Request submitted to admin')
    } catch (e) {
      toast.error(e?.response?.data?.message || 'Failed to submit request')
    } finally {
      setSaving(false)
    }
  }

  const testGateway = async () => {
    if (!gateway?.has_credentials) {
      toast.error('Your gateway is not configured by admin yet')
      return
    }

    setTesting(true)
    try {
      const payload = testPhone.trim() ? { phone: testPhone.trim() } : {}
      const r = await api.post('/seller/sms-gateway/test', payload)
      toast.success(r.data.message)
    } catch (e) {
      toast.error(e?.response?.data?.message || 'Test failed')
    } finally {
      setTesting(false)
    }
  }

  if (loading) {
    return <DashboardLayout><div className="flex items-center justify-center h-64 text-sm" style={textSecondary}>Loading...</div></DashboardLayout>
  }

  return (
    <DashboardLayout>
      <div className="max-w-2xl">
        <h1 className="text-lg font-bold mb-1" style={textPrimary}>SMS Gateway</h1>
        <p className="text-xs mb-5" style={textSecondary}>
          SMS gateway activation is handled by admin. Submit your request and wait for approval.
        </p>

        <div className="rounded-xl p-4 mb-5" style={cardStyle}>
          <p className="text-xs font-semibold mb-2" style={textPrimary}>Workflow</p>
          <ul className="text-xs space-y-1.5" style={textSecondary}>
            <li>• Submit SMS provider details from this page</li>
            <li>• Admin reviews your request and configures credentials securely</li>
            <li>• Once approved, your customer order status SMS is enabled</li>
          </ul>
        </div>

        <div className="rounded-xl p-4 mb-5" style={cardStyle}>
          <p className="text-xs font-semibold mb-2" style={textPrimary}>Credential Guide</p>
          <ul className="text-xs space-y-1.5" style={textSecondary}>
            <li>• FitSMS uses API Token (not API Key).</li>
            <li>• For FitSMS, leave API Key empty unless FitSMS support explicitly gives you a different key field.</li>
            <li>• Current approved FitSMS Sender ID should be CODSHIPX, not the older BUY POWER sender.</li>
            <li>• Dialog uses API Key.</li>
            <li>• Vonage uses API Key + API Secret.</li>
            <li>• You do not need to fill both key and token unless your provider requires both.</li>
          </ul>
        </div>

        {latestRequest && (
          <div className="rounded-xl p-4 mb-5" style={cardStyle}>
            <div className="flex items-center justify-between gap-2 mb-2">
              <p className="text-sm font-semibold" style={textPrimary}>Latest Request</p>
              <StatusBadge status={latestRequest.status} />
            </div>
            <div className="text-xs space-y-1" style={textSecondary}>
              <p><strong style={textPrimary}>Driver:</strong> {latestRequest.requested_driver || '-'}</p>
              <p><strong style={textPrimary}>Sender ID:</strong> {latestRequest.sender_id || '-'}</p>
              <p><strong style={textPrimary}>Contact:</strong> {latestRequest.contact_phone || '-'}</p>
              <p><strong style={textPrimary}>Your Note:</strong> {latestRequest.notes || '-'}</p>
              {latestRequest.admin_notes && <p><strong style={textPrimary}>Admin Note:</strong> {latestRequest.admin_notes}</p>}
            </div>
          </div>
        )}

        {gateway && (
          <div className="rounded-xl p-3 mb-5 flex items-center justify-between gap-3"
            style={cardStyle}>
            <div className="flex items-center gap-2.5">
              {gateway.is_active
                ? <CheckCircle size={16} style={{ color: '#98CC40' }} />
                : <AlertTriangle size={16} style={{ color: '#fbbf24' }} />}
              <div>
                <p className="text-sm font-semibold" style={textPrimary}>{gateway.driver || 'Configured Gateway'}</p>
                <p className="text-xs" style={textSecondary}>
                  {gateway.is_active ? 'Active and ready to send SMS' : 'Configured but currently inactive'}
                </p>
              </div>
            </div>
          </div>
        )}

        <div className="rounded-xl p-5" style={cardStyle}>
          <p className="text-sm font-semibold mb-4" style={textPrimary}>Request SMS Gateway Activation</p>

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-medium mb-1" style={textPrimary}>Requested Driver / Provider *</label>
              <input
                type="text"
                value={requestForm.requested_driver}
                onChange={(e) => set('requested_driver', e.target.value)}
                className={inp}
                style={inpStyle}
                placeholder="e.g. fitsms, vonage, dialog"
              />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1" style={textPrimary}>Preferred Sender ID</label>
              <input
                type="text"
                value={requestForm.sender_id}
                onChange={(e) => set('sender_id', e.target.value)}
                className={inp}
                style={inpStyle}
                placeholder="e.g. MyShop"
              />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1" style={textPrimary}>Contact Phone</label>
              <input
                type="text"
                value={requestForm.contact_phone}
                onChange={(e) => set('contact_phone', e.target.value)}
                className={inp}
                style={inpStyle}
                placeholder="Admin will contact this number if needed"
              />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1" style={textPrimary}>Notes for Admin</label>
              <textarea
                rows={4}
                value={requestForm.notes}
                onChange={(e) => set('notes', e.target.value)}
                className={inp}
                style={inpStyle}
                placeholder="Mention package, expected volume, preferred API mode, etc."
              />
            </div>
          </div>

          <button
            onClick={submitRequest}
            disabled={saving}
            className="w-full mt-5 py-2.5 rounded text-sm font-bold disabled:opacity-50"
            style={buttonPrimary}
          >
            {saving ? 'SUBMITTING...' : latestRequest?.status === 'pending' ? 'UPDATE REQUEST' : 'SUBMIT REQUEST'}
          </button>
        </div>

        {gateway?.has_credentials && (
          <div className="rounded-xl p-4 mt-4" style={cardStyle}>
            <p className="text-sm font-semibold mb-3" style={textPrimary}>Send Test SMS</p>
            <div className="flex gap-2">
              <input
                type="tel"
                value={testPhone}
                onChange={(e) => setTestPhone(e.target.value)}
                placeholder="Phone number (optional)"
                className={`${inp} flex-1`}
                style={inpStyle}
              />
              <button
                onClick={testGateway}
                disabled={testing}
                className="flex items-center gap-2 px-4 py-2 rounded text-sm font-bold disabled:opacity-50 whitespace-nowrap"
                style={buttonPrimary}
              >
                <Send size={14} />
                {testing ? 'Sending...' : 'Send Test'}
              </button>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  )
}
