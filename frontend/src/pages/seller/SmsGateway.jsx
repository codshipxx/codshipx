import { useState, useEffect, useCallback } from 'react'
import { CheckCircle, AlertTriangle, Send, Trash2, Eye, EyeOff } from 'lucide-react'
import toast from 'react-hot-toast'
import DashboardLayout from '@/components/layout/DashboardLayout'
import api from '@/services/api'

const inp = 'w-full rounded px-3 py-2 text-sm focus:outline-none'
const inpStyle = { background: 'rgba(139,92,246,0.08)', border: '1px solid rgba(139,92,246,0.2)', color: '#e8e4ff' }

function Field({ label, hint, children }) {
  return (
    <div>
      <label className="block text-xs font-medium mb-1" style={{ color: '#a0a8d0' }}>{label}</label>
      {children}
      {hint && <p className="text-[11px] mt-1" style={{ color: '#6870a0' }}>{hint}</p>}
    </div>
  )
}

function SecretInput({ value, onChange, placeholder }) {
  const [show, setShow] = useState(false)
  return (
    <div className="relative">
      <input
        type={show ? 'text' : 'password'}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        className={`${inp} pr-10`}
        style={inpStyle}
      />
      <button
        type="button"
        onClick={() => setShow(s => !s)}
        className="absolute right-3 top-1/2 -translate-y-1/2"
        style={{ color: '#6870a0' }}
      >
        {show ? <EyeOff size={14} /> : <Eye size={14} />}
      </button>
    </div>
  )
}

const emptyForm = {
  driver: '',
  api_url: '',
  api_token: '',
  sender_id: '',
  api_key: '',
  api_secret: '',
  is_active: true,
}

export default function SmsGatewayPage() {
  const [gateway, setGateway]   = useState(null)   // saved gateway info (no secrets)
  const [loading, setLoading]   = useState(true)
  const [saving, setSaving]     = useState(false)
  const [testing, setTesting]   = useState(false)
  const [testPhone, setTestPhone] = useState('')
  const [form, setForm]         = useState({ ...emptyForm })

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const r = await api.get('/seller/sms-gateway')
      if (r.data) {
        const gw = r.data
        setGateway(gw)
        setForm({
          driver:     gw.driver    || '',
          sender_id:  gw.sender_id || '',
          api_url:    gw.api_url   || '',
          is_active:  gw.is_active === true || gw.is_active === 1,
          api_token:  '',
          api_key:    '',
          api_secret: '',
        })
      }
    } catch { /* no gateway yet */ }
    finally { setLoading(false) }
  }, [])

  useEffect(() => { load() }, [load])

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }))

  const save = async () => {
    if (!form.driver.trim()) { toast.error('SMS Driver / Service name is required'); return }
    setSaving(true)
    try {
      const payload = {
        driver:    form.driver,
        sender_id: form.sender_id,
        is_active: form.is_active,
      }
      if (form.api_token.trim()) payload.api_token = form.api_token
      if (form.api_key.trim())   payload.api_key   = form.api_key
      if (form.api_secret.trim()) payload.api_secret = form.api_secret

      const r = await api.post('/seller/sms-gateway', payload)
      const gw = r.data
      setGateway(gw)
      // Update form with saved values — keep driver/sender_id, clear secrets
      setForm({
        driver:     gw.driver    || form.driver,
        sender_id:  gw.sender_id || form.sender_id || '',
        api_url:    '',
        is_active:  gw.is_active === true || gw.is_active === 1,
        api_token:  '',
        api_key:    '',
        api_secret: '',
      })
      toast.success('SMS gateway saved successfully')
    } catch (e) { toast.error(e?.response?.data?.message || 'Failed to save') }
    finally { setSaving(false) }
  }

  const testGateway = async () => {
    if (!gateway?.has_credentials) {
      toast.error('Save your gateway credentials first, then test')
      return
    }
    setTesting(true)
    try {
      const params = testPhone.trim() ? { phone: testPhone.trim() } : {}
      const r = await api.post('/seller/sms-gateway/test', params)
      toast.success(r.data.message)
    } catch (e) { toast.error(e?.response?.data?.message || 'Test failed') }
    finally { setTesting(false) }
  }

  const usePlatformCredentials = async () => {
    if (!confirm('This will copy the platform SMS credentials to your account for testing. You can remove them later. Continue?')) return
    setSaving(true)
    try {
      const r = await api.post('/seller/sms-gateway/use-platform')
      const gw = r.data
      setGateway(gw)
      setForm(f => ({ ...f, driver: gw.driver || '', sender_id: gw.sender_id || '', is_active: gw.is_active === true || gw.is_active === 1 }))
      toast.success('Platform credentials copied. You can now test SMS.')
    } catch (e) { toast.error(e?.response?.data?.message || 'Failed') }
    finally { setSaving(false) }
  }

  const remove = async () => {
    if (!confirm('Remove SMS gateway configuration? Customers will no longer receive order status SMS.')) return
    try {
      await api.delete('/seller/sms-gateway')
      setGateway(null)
      setForm({ ...emptyForm })
      toast.success('Gateway removed')
    } catch { toast.error('Failed') }
  }

  if (loading) {
    return <DashboardLayout><div className="flex items-center justify-center h-64 text-sm" style={{ color: '#6870a0' }}>Loading...</div></DashboardLayout>
  }

  return (
    <DashboardLayout>
      <div className="max-w-2xl">
        <h1 className="text-lg font-bold mb-1" style={{ color: '#e8e4ff' }}>SMS Gateway</h1>
        <p className="text-xs mb-5" style={{ color: '#6870a0' }}>Configure your own SMS gateway to send order status notifications to customers.</p>

        {/* How it works */}
        <div className="rounded-xl p-4 mb-5" style={{ background: 'rgba(139,92,246,0.08)', border: '1px solid rgba(139,92,246,0.18)' }}>
          <p className="text-xs font-semibold mb-2" style={{ color: '#c4b5fd' }}>How it works</p>
          <ul className="text-xs space-y-1.5" style={{ color: '#a0a8d0' }}>
            <li>• <strong style={{ color: '#e8e4ff' }}>Platform SMS</strong> (OTP, login) always uses the admin gateway — no action needed</li>
            <li>• <strong style={{ color: '#e8e4ff' }}>Customer notifications</strong> (dispatch, delivery, return) use <strong style={{ color: '#98CC40' }}>your own SMS gateway</strong></li>
            <li>• If not configured, customers will NOT receive order status updates via SMS</li>
            <li>• Works with any SMS provider — enter your API credentials below</li>
          </ul>
        </div>

        {/* Current status banner */}
        {gateway && (
          <div className="rounded-xl p-3 mb-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
            style={{ background: gateway.is_active ? 'rgba(16,185,129,0.08)' : 'rgba(100,116,139,0.08)', border: `1px solid ${gateway.is_active ? 'rgba(16,185,129,0.25)' : 'rgba(100,116,139,0.25)'}` }}>
            <div className="flex items-center gap-2.5">
              {gateway.is_active
                ? <CheckCircle size={16} style={{ color: '#34d399' }} />
                : <AlertTriangle size={16} style={{ color: '#94a3b8' }} />}
              <div>
                <p className="text-sm font-semibold" style={{ color: '#e8e4ff' }}>
                  {gateway.driver || 'Custom Gateway'}
                  <span className="ml-2 text-xs font-normal" style={{ color: gateway.is_active ? '#34d399' : '#94a3b8' }}>
                    {gateway.is_active ? '● Active' : '● Inactive'}
                  </span>
                </p>
                <p className="text-xs" style={{ color: '#a0a8d0' }}>
                  {gateway.sender_id ? `Sender ID: ${gateway.sender_id} · ` : ''}
                  {gateway.has_credentials ? '✓ Credentials saved' : '⚠ No credentials saved'}
                </p>
              </div>
            </div>
            <button onClick={remove} className="flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-bold self-start sm:self-auto"
              style={{ background: 'rgba(239,68,68,0.10)', color: '#f87171', border: '1px solid rgba(239,68,68,0.25)' }}>
              <Trash2 size={12} /> Remove
            </button>
          </div>
        )}

        {/* Test SMS section — only show if gateway exists */}
        {gateway?.has_credentials && (
          <div className="rounded-xl p-4 mb-5" style={{ background: '#141840', border: '1px solid rgba(16,185,129,0.20)' }}>
            <p className="text-sm font-semibold mb-3" style={{ color: '#34d399' }}>Test Your Gateway</p>
            <p className="text-xs mb-3" style={{ color: '#a0a8d0' }}>
              Send a test SMS to verify your gateway is working. Leave phone blank to send to your registered mobile.
            </p>
            <div className="flex gap-2">
              <input
                type="tel"
                value={testPhone}
                onChange={e => setTestPhone(e.target.value)}
                placeholder="Phone number (optional, e.g. 0771234567)"
                className={`${inp} flex-1`}
                style={inpStyle}
              />
              <button onClick={testGateway} disabled={testing}
                className="flex items-center gap-2 px-4 py-2 rounded text-sm font-bold text-white disabled:opacity-50 whitespace-nowrap"
                style={{ background: 'linear-gradient(135deg,#10b981,#059669)' }}>
                <Send size={14} />
                {testing ? 'Sending...' : 'Send Test'}
              </button>
            </div>
          </div>
        )}

        {/* Use platform credentials for testing */}
        {!gateway && (
          <div className="rounded-xl p-4 mb-5" style={{ background: 'rgba(245,158,11,0.06)', border: '1px solid rgba(245,158,11,0.20)' }}>
            <p className="text-xs font-semibold mb-1" style={{ color: '#fbbf24' }}>Want to test quickly?</p>
            <p className="text-xs mb-3" style={{ color: '#a0a8d0' }}>
              You can temporarily use the platform's SMS credentials to test if customers receive order status messages.
              You can replace with your own credentials later.
            </p>
            <button onClick={usePlatformCredentials} disabled={saving}
              className="px-4 py-2 rounded text-xs font-bold disabled:opacity-50"
              style={{ background: 'rgba(245,158,11,0.15)', color: '#fbbf24', border: '1px solid rgba(245,158,11,0.30)' }}>
              Use Platform Credentials for Testing
            </button>
          </div>
        )}

        {/* Configuration form */}
        <div className="rounded-xl p-5" style={{ background: '#141840', border: '1px solid rgba(139,92,246,0.18)' }}>
          <p className="text-sm font-semibold mb-4" style={{ color: '#e8e4ff' }}>
            {gateway ? 'Update Gateway Configuration' : 'Configure SMS Gateway'}
          </p>

          <div className="space-y-4">
            <Field
              label="SMS Service / Driver Name *"
              hint="Enter your SMS provider name (e.g. fitsms, vonage, dialog, textbelt, or any custom name)"
            >
              <input
                type="text"
                value={form.driver}
                onChange={e => set('driver', e.target.value)}
                className={inp}
                style={inpStyle}
                placeholder="e.g. fitsms"
              />
            </Field>

            <Field
              label="Sender ID / From Name"
              hint="The name or number that appears as the sender on the customer's phone"
            >
              <input
                type="text"
                value={form.sender_id}
                onChange={e => set('sender_id', e.target.value)}
                className={inp}
                style={inpStyle}
                placeholder="e.g. MyShop or 0771234567"
              />
            </Field>

            <Field
              label="API Token / Bearer Token"
              hint={gateway?.has_credentials ? 'Leave blank to keep existing token' : 'Your SMS API token or bearer token'}
            >
              <SecretInput
                value={form.api_token}
                onChange={e => set('api_token', e.target.value)}
                placeholder={gateway?.has_credentials ? '(leave blank to keep existing)' : 'Paste your API token here'}
              />
            </Field>

            <Field
              label="API Key"
              hint={gateway?.has_credentials ? 'Leave blank to keep existing key' : 'API key if your provider uses key+secret auth'}
            >
              <SecretInput
                value={form.api_key}
                onChange={e => set('api_key', e.target.value)}
                placeholder={gateway?.has_credentials ? '(leave blank to keep existing)' : 'API Key (if applicable)'}
              />
            </Field>

            <Field
              label="API Secret"
              hint={gateway?.has_credentials ? 'Leave blank to keep existing secret' : 'API secret if required by your provider'}
            >
              <SecretInput
                value={form.api_secret}
                onChange={e => set('api_secret', e.target.value)}
                placeholder={gateway?.has_credentials ? '(leave blank to keep existing)' : 'API Secret (if applicable)'}
              />
            </Field>

            <Field label="Status">
              <select
                value={form.is_active ? 'true' : 'false'}
                onChange={e => set('is_active', e.target.value === 'true')}
                className={inp}
                style={inpStyle}
              >
                <option value="true">Active — customers will receive SMS</option>
                <option value="false">Inactive — SMS notifications paused</option>
              </select>
            </Field>
          </div>

          <button onClick={save} disabled={saving}
            className="w-full mt-5 py-2.5 rounded text-sm font-bold text-white disabled:opacity-50"
            style={{ background: 'linear-gradient(135deg,#7c3aed,#6d28d9)' }}>
            {saving ? 'SAVING...' : gateway ? 'UPDATE GATEWAY' : 'SAVE GATEWAY'}
          </button>

          <p className="text-[11px] mt-3 text-center" style={{ color: '#6870a0' }}>
            Credentials are stored securely. After saving, use the Test SMS button to verify.
          </p>
        </div>

        {/* Supported providers info */}
        <div className="rounded-xl p-4 mt-4" style={{ background: 'rgba(139,92,246,0.05)', border: '1px solid rgba(139,92,246,0.12)' }}>
          <p className="text-xs font-semibold mb-2" style={{ color: '#7c3aed' }}>Supported SMS Providers</p>
          <div className="grid grid-cols-2 gap-1 text-xs" style={{ color: '#6870a0' }}>
            <span>• FitSMS (fitsms) — Sri Lanka</span>
            <span>• Vonage (vonage)</span>
            <span>• Dialog LK (dialog)</span>
            <span>• Textbelt (textbelt)</span>
            <span>• Any custom provider</span>
          </div>
          <p className="text-[11px] mt-2" style={{ color: '#6870a0' }}>
            For FitSMS: use API Token + Sender ID. For Vonage: use API Key + API Secret + Sender Name.
          </p>
        </div>
      </div>
    </DashboardLayout>
  )
}
