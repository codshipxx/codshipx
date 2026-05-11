import { useState, useEffect } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useDispatch } from 'react-redux'
import api from '@/utils/api'
import DashboardLayout from '@/components/layout/DashboardLayout'
import { setUser } from '@/store/slices/authSlice'
import toast from 'react-hot-toast'
import { Search, CheckCircle, XCircle, AlertTriangle, RotateCcw, Plus } from 'lucide-react'

const TABS = [
  { label: 'Products Management',      to: '/seller/inventory' },
  { label: 'GRN',                      to: '/seller/inventory/grn' },
  { label: 'Order Returns / Exchange', to: '/seller/inventory/returns' },
]

const tabStyle = (isActive, label) => {
  if (!isActive) {
    return 'text-slate-400 bg-white/5 hover:text-slate-200 hover:bg-white/10'
  }

  if (label === 'Order Returns / Exchange') {
    return 'text-white'
  }

  return 'bg-violet-600 text-white'
}

const emptyForm = {
  waybill_id: '', item_code: '', item_name: '',
  quantity: 1, returned_date: new Date().toISOString().slice(0, 10),
  type: 'return', note: '',
}

export default function InventoryReturns() {
  const location = useLocation()
  const dispatch  = useDispatch()
  const [returns, setReturns]           = useState([])
  const [loading, setLoading]           = useState(false)
  const [form, setForm]                 = useState(emptyForm)
  const [saving, setSaving]             = useState(false)
  const [verifying, setVerifying]       = useState(false)
  const [verification, setVerification] = useState(null)
  const [showForm, setShowForm]         = useState(false)

  const load = () => {
    setLoading(true)
    api.get('/seller/inventory-returns')
      .then(r => setReturns(r.data.data || r.data || []))
      .catch(() => toast.error('Failed to load'))
      .finally(() => setLoading(false))
  }

  useEffect(() => { load() }, [])

  const verifyWaybill = async () => {
    if (!form.waybill_id.trim()) { toast.error('Enter a waybill ID'); return }
    setVerifying(true)
    setVerification(null)
    try {
      const r = await api.post('/seller/inventory-returns/verify', { waybill_id: form.waybill_id.trim() })
      setVerification(r.data)
      // Auto-fill fields from order data
      if (r.data.order) {
        setForm(f => ({
          ...f,
          item_name: r.data.order.product_name || f.item_name,
          item_code: r.data.order.item_code || f.item_code,
        }))
      }
    } catch (e) {
      setVerification({ verified: false, message: e?.response?.data?.message || 'Verification failed' })
    } finally { setVerifying(false) }
  }

  const save = async () => {
    if (!form.quantity || form.quantity < 1) { toast.error('Quantity required'); return }
    if (form.waybill_id && !verification?.is_return) {
      toast.error('Waybill must be verified as a return from Fardar before recording')
      return
    }
    setSaving(true)
    try {
      const r = await api.post('/seller/inventory-returns', {
        ...form,
        fardar_verified: verification?.is_return ? 1 : 0,
      })
      toast.success(r.data.message || 'Return recorded')
      if (r.data.credit_refunded) {
        const me = await api.get('/auth/me').catch(() => null)
        if (me?.data?.id) dispatch(setUser(me.data))
      }
      setForm(emptyForm)
      setVerification(null)
      setShowForm(false)
      load()
    } catch (e) {
      toast.error(e?.response?.data?.message || 'Failed to save')
    } finally { setSaving(false) }
  }

  const th  = 'px-3 py-2 text-left text-[11px] font-semibold text-slate-400 uppercase tracking-wide whitespace-nowrap border-b border-white/5 bg-slate-900/40'
  const td  = 'px-3 py-2 text-[11px] text-slate-300 whitespace-nowrap'
  const inp = 'w-full rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-violet-500 border border-white/10 bg-white/5'

  return (
    <DashboardLayout>
      <div className="flex flex-col gap-4">
        <div className="flex gap-1 px-6 pt-6 border-b border-white/5">
          {TABS.map(t => (
            <Link key={t.to} to={t.to}
              className={`px-4 py-2 text-sm font-medium rounded-t-xl ${tabStyle(location.pathname === t.to, t.label)}`}
              style={location.pathname === t.to && t.label === 'Order Returns / Exchange'
                ? { background: 'linear-gradient(135deg,#581c87,#6d28d9)' }
                : undefined}>
              {t.label}
            </Link>
          ))}
        </div>

        <div className="px-6 pb-6 space-y-4">
          {/* Add Return Button */}
          <div className="flex justify-end">
            <button onClick={() => setShowForm(v => !v)}
              className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold text-white"
              style={{ background: 'linear-gradient(135deg,#7c3aed,#4f46e5)' }}>
              <Plus size={14} /> Record Return
            </button>
          </div>

          {/* Return Form */}
          {showForm && (
            <div className="rounded-2xl p-5 space-y-4"
              style={{ background: 'var(--color-card)', border: '1px solid rgba(139,92,246,0.25)' }}>
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <RotateCcw size={15} className="text-violet-400" /> Record Order Return
              </h3>

              {/* Waybill verification */}
              <div>
                <label className="block text-xs text-slate-400 mb-1.5">Waybill ID (Fardar) *</label>
                <div className="flex gap-2">
                  <input
                    value={form.waybill_id}
                    onChange={e => { setForm(f => ({ ...f, waybill_id: e.target.value })); setVerification(null) }}
                    placeholder="Enter waybill ID to verify with Fardar"
                    className={inp}
                  />
                  <button onClick={verifyWaybill} disabled={verifying}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold text-white flex-shrink-0 disabled:opacity-50"
                    style={{ background: 'linear-gradient(135deg,#0891b2,#0e7490)' }}>
                    <Search size={13} /> {verifying ? 'Checking...' : 'Verify'}
                  </button>
                </div>

                {verification && (
                  <div className="mt-2 rounded-xl p-3 flex items-start gap-2"
                    style={{
                      background: verification.is_return
                        ? 'rgba(16,185,129,0.10)'
                        : verification.verified
                          ? 'rgba(245,158,11,0.10)'
                          : 'rgba(244,63,94,0.10)',
                      border: `1px solid ${verification.is_return
                        ? 'rgba(16,185,129,0.3)'
                        : verification.verified
                          ? 'rgba(245,158,11,0.3)'
                          : 'rgba(244,63,94,0.3)'}`,
                    }}>
                    {verification.is_return
                      ? <CheckCircle size={14} className="text-emerald-400 flex-shrink-0 mt-0.5" />
                      : verification.verified
                        ? <AlertTriangle size={14} className="text-amber-400 flex-shrink-0 mt-0.5" />
                        : <XCircle size={14} className="text-rose-400 flex-shrink-0 mt-0.5" />}
                    <div>
                      <p className={`text-xs font-semibold ${
                        verification.is_return ? 'text-emerald-300'
                          : verification.verified ? 'text-amber-300'
                          : 'text-rose-300'}`}>
                        {verification.message}
                      </p>
                      {verification.order && (
                        <p className="text-xs text-slate-400 mt-0.5">
                          Order: {verification.order.order_number} · {verification.order.customer_name} · {verification.order.product_name}
                        </p>
                      )}
                      {verification.fardar_status && (
                        <p className="text-xs text-slate-500 mt-0.5">
                          Fardar status: <span className="font-semibold">{verification.fardar_status}</span>
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs text-slate-400 mb-1.5">Item Code</label>
                  <input value={form.item_code} onChange={e => setForm(f => ({ ...f, item_code: e.target.value }))}
                    placeholder="Auto-filled from waybill" disabled
                    className={inp + ' opacity-50 cursor-not-allowed'} />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1.5">Item Name</label>
                  <input value={form.item_name} onChange={e => setForm(f => ({ ...f, item_name: e.target.value }))}
                    placeholder="Auto-filled from waybill" disabled
                    className={inp + ' opacity-50 cursor-not-allowed'} />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1.5">Quantity *</label>
                  <input type="number" min="1" value={form.quantity}
                    onChange={e => setForm(f => ({ ...f, quantity: Number(e.target.value) }))}
                    disabled={!verification?.is_return}
                    className={inp + (!verification?.is_return ? ' opacity-50 cursor-not-allowed' : '')} />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1.5">Returned Date</label>
                  <input type="date" value={form.returned_date}
                    onChange={e => setForm(f => ({ ...f, returned_date: e.target.value }))}
                    disabled
                    className={inp + ' opacity-50 cursor-not-allowed'} />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1.5">Type</label>
                  <select value={form.type} onChange={e => setForm(f => ({ ...f, type: e.target.value }))}
                    className={inp}>
                    <option value="return">Return</option>
                    <option value="exchange">Exchange</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1.5">Note</label>
                  <input value={form.note} onChange={e => setForm(f => ({ ...f, note: e.target.value }))}
                    placeholder="Optional"
                    disabled={!verification?.is_return}
                    className={inp + (!verification?.is_return ? ' opacity-50 cursor-not-allowed' : '')} />
                </div>
              </div>

              {verification?.is_return && (
                <div className="flex items-center gap-2 p-3 rounded-xl"
                  style={{ background: 'rgba(16,185,129,0.08)', border: '1px solid rgba(16,185,129,0.2)' }}>
                  <CheckCircle size={13} className="text-emerald-400" />
                  <p className="text-xs text-emerald-300 font-medium">
                    1 credit will be refunded to your balance upon saving.
                  </p>
                </div>
              )}

              <div className="flex gap-2 justify-end">
                <button
                  onClick={() => { setShowForm(false); setVerification(null); setForm(emptyForm) }}
                  className="px-4 py-2 rounded-xl text-sm text-slate-400 hover:text-white"
                  style={{ background: 'rgba(255,255,255,0.05)' }}>
                  Cancel
                </button>
                <button onClick={save} disabled={saving}
                  className="px-5 py-2 rounded-xl text-sm font-semibold text-white disabled:opacity-50"
                  style={{ background: 'linear-gradient(135deg,#7c3aed,#4f46e5)' }}>
                  {saving ? 'Saving...' : 'Save Return'}
                </button>
              </div>
            </div>
          )}

          {/* Returns table */}
          <div className="rounded-xl overflow-hidden"
            style={{ background: 'var(--color-card)', border: '1px solid rgba(255,255,255,0.05)' }}>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr>
                    <th className={th}>Waybill ID</th>
                    <th className={th}>Order</th>
                    <th className={th}>Item</th>
                    <th className={th}>Qty</th>
                    <th className={th}>Date</th>
                    <th className={th}>Type</th>
                    <th className={th}>Note</th>
                  </tr>
                </thead>
                <tbody>
                  {loading && <tr><td colSpan={7} className="text-center py-8 text-slate-500 text-sm">Loading...</td></tr>}
                  {!loading && returns.length === 0 && (
                    <tr><td colSpan={7} className="text-center py-8 text-slate-500 text-sm">No returns recorded yet.</td></tr>
                  )}
                  {!loading && returns.map(r => (
                    <tr key={r.id} className="border-t border-white/5 hover:bg-white/[0.02]">
                      <td className={td}>{r.waybill_id || '-'}</td>
                      <td className={td}>{r.order?.order_number || '-'}</td>
                      <td className={td}>
                        <div>{r.item_code || '-'}</div>
                        <div className="text-slate-500 text-[10px]">{r.item_name || ''}</div>
                      </td>
                      <td className={td}>{r.quantity}</td>
                      <td className={td}>{r.returned_date?.slice(0, 10)}</td>
                      <td className={td}>
                        <span className="inline-block px-2 py-0.5 rounded border text-[10px] font-bold bg-amber-500/20 text-amber-300 border-amber-500/30">
                          {(r.type || 'RETURN').toUpperCase()}
                        </span>
                      </td>
                      <td className={td}>{r.note || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  )
}
