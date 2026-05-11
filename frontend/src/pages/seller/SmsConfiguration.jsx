import { useState, useEffect, useCallback } from 'react'
import { Plus, Edit2, Trash2, X } from 'lucide-react'
import toast from 'react-hot-toast'
import DashboardLayout from '@/components/layout/DashboardLayout'
import api from '@/services/api'

const SMS_PARAMS = [
  '@COMPANY_NAME', '@STORE_NAME', '@COMPANY_CONTACT', '@STORE_CONTACT',
  '@WAYBILL_ID', '@ORDER_NUMBER', '@CUSTOMER_NAME', '@CUSTOMER_PHONE_1',
  '@PAYMENT_TYPE', '@COD_AMOUNT', '@ORDER_ADDRESS', '@INVOICE_LINK',
]

const emptyForm = { store_id: '', status_code: '', content: '', status: 'Active' }
const inp = 'w-full rounded px-3 py-2 text-sm focus:outline-none'
const inpStyle = { background: 'rgba(139,92,246,0.08)', border: '1px solid rgba(139,92,246,0.2)', color: '#e8e4ff' }

function ConfigModal({ title, form, setForm, statusCodes, stores, onSave, onClose, saving, onInsertParam, isLight }) {
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }))
  const textareaRef = useState(null)
  const modalBg = isLight ? '#ffffff' : '#141840'
  const modalBorder = isLight ? '1px solid #111111' : '1px solid rgba(139,92,246,0.25)'
  const labelColor = isLight ? '#111111' : '#a0a8d0'
  const titleColor = isLight ? '#111111' : '#e8e4ff'
  const closeBtnColor = isLight ? '#111111' : '#a0a8d0'
  const fieldStyle = isLight
    ? { background: '#ffffff', border: '1px solid #111111', color: '#111111' }
    : inpStyle

  const appendInvoiceLinkToken = () => {
    if (form.content.includes('@INVOICE_LINK')) return
    const needsNewLine = form.content.trim() !== ''
    const next = `${form.content}${needsNewLine ? '\n' : ''}Invoice: @INVOICE_LINK`
    set('content', next)
  }

  const removeInvoiceLinkToken = () => {
    const next = form.content
      .split('\n')
      .filter((line) => !line.includes('@INVOICE_LINK'))
      .join('\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim()
    set('content', next)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.6)' }}>
      <div className="w-full max-w-2xl rounded-2xl p-6" style={{ background: modalBg, border: modalBorder }}>
        <div className="flex items-center justify-between mb-5">
          <h3 className="text-base font-bold" style={{ color: titleColor }}>{title}</h3>
          <button onClick={onClose}><X size={18} style={{ color: closeBtnColor }} /></button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-3">
          <div>
            <label className="block text-xs mb-1" style={{ color: labelColor }}>Store</label>
            <select value={form.store_id} onChange={e => set('store_id', e.target.value)} className={inp} style={fieldStyle}>
              <option value="">All Stores</option>
              {stores.map(s => <option key={s.id} value={s.id}>{s.store_name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs mb-1" style={{ color: labelColor }}>Status Code *</label>
            <select value={form.status_code} onChange={e => set('status_code', e.target.value)} className={inp} style={fieldStyle}>
              <option value="">Select Status Code</option>
              {statusCodes.map(sc => <option key={sc} value={sc}>{sc}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs mb-1" style={{ color: labelColor }}>Status</label>
            <select value={form.status} onChange={e => set('status', e.target.value)} className={inp} style={fieldStyle}>
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
            </select>
          </div>
        </div>
        <div className="mb-4">
          <label className="block text-xs mb-1" style={{ color: labelColor }}>Content *</label>
          <textarea
            id="sms-content-textarea"
            value={form.content}
            onChange={e => set('content', e.target.value)}
            rows={5}
            className={`${inp} resize-none`}
            style={fieldStyle}
            placeholder="Type your SMS message. Use parameters from the right panel..." />
        </div>
        <div className="mb-4">
          <p className="text-xs mb-2" style={{ color: labelColor }}>Click to insert parameter:</p>
          <div className="flex flex-wrap gap-2">
            {SMS_PARAMS.map(p => (
              <button key={p} type="button"
                onClick={() => {
                  const el = document.getElementById('sms-content-textarea')
                  const start = el.selectionStart; const end = el.selectionEnd
                  const newContent = form.content.substring(0, start) + p + form.content.substring(end)
                  set('content', newContent)
                  setTimeout(() => { el.focus(); el.setSelectionRange(start + p.length, start + p.length) }, 0)
                }}
                className="px-2 py-1 rounded text-xs font-medium"
                style={{ background: 'rgba(245,158,11,0.15)', color: '#fbbf24', border: '1px solid rgba(245,158,11,0.3)' }}>
                {p}
              </button>
            ))}
          </div>
          <div className="mt-3">
            <label className="mb-2 inline-flex items-center gap-2 text-xs" style={{ color: labelColor }}>
              <input
                type="checkbox"
                checked={form.content.includes('@INVOICE_LINK')}
                onChange={(e) => {
                  if (e.target.checked) appendInvoiceLinkToken()
                  else removeInvoiceLinkToken()
                }}
              />
              Attach invoice link in customer SMS
            </label>
            <div>
            <button
              type="button"
              onClick={appendInvoiceLinkToken}
              className="px-3 py-1.5 rounded text-xs font-semibold"
              style={{ background: 'rgba(16,185,129,0.15)', color: '#34d399', border: '1px solid rgba(16,185,129,0.3)' }}
            >
              Add Invoice Link To SMS
            </button>
            </div>
            <p className="text-[11px] mt-1" style={{ color: labelColor }}>
              This will insert <strong>@INVOICE_LINK</strong> so customers can open their order invoice directly.
            </p>
          </div>
        </div>
        <div className="flex gap-3">
          <button onClick={onClose}
            className="flex-1 py-2 rounded text-sm font-semibold"
            style={{ background: isLight ? '#ffffff' : 'rgba(30,40,100,0.8)', border: isLight ? '1px solid #111111' : '1px solid rgba(139,92,246,0.25)', color: isLight ? '#111111' : '#a0a8d0' }}>
            CLOSE
          </button>
          <button onClick={onSave} disabled={saving}
            className="flex-1 py-2 rounded text-sm font-bold text-white disabled:opacity-50"
            style={{ background: 'linear-gradient(135deg,#10b981,#059669)' }}>
            {saving ? 'SAVING...' : 'SAVE'}
          </button>
        </div>
      </div>
    </div>
  )
}

export default function SmsConfiguration() {
  const isLight = document.documentElement.dataset.theme === 'light'
  const [rows, setRows]             = useState([])
  const [stores, setStores]         = useState([])
  const [statusCodes, setStatusCodes] = useState([])
  const [loading, setLoading]       = useState(false)
  const [saving, setSaving]         = useState(false)
  const [modal, setModal]           = useState(null)
  const [editing, setEditing]       = useState(null)
  const [form, setForm]             = useState({ ...emptyForm })

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [r, s, sc] = await Promise.all([
        api.get('/seller/sms-config'),
        api.get('/seller/stores'),
        api.get('/seller/sms-config/status-codes'),
      ])
      setRows(r.data || [])
      setStores(s.data || [])
      setStatusCodes(sc.data || [])
    } catch { toast.error('Failed to load') }
    finally { setLoading(false) }
  }, [])

  useEffect(() => { load() }, [load])

  const openCreate = () => { setForm({ ...emptyForm }); setEditing(null); setModal('create') }
  const openEdit = (row) => {
    setForm({ store_id: row.store_id || '', status_code: row.status_code, content: row.content, status: row.status })
    setEditing(row); setModal('edit')
  }

  const save = async () => {
    if (!form.status_code) { toast.error('Status code is required'); return }
    if (!form.content.trim()) { toast.error('Content is required'); return }
    setSaving(true)
    try {
      if (modal === 'create') {
        await api.post('/seller/sms-config', form)
        toast.success('SMS config created')
      } else {
        await api.put(`/seller/sms-config/${editing.id}`, form)
        toast.success('SMS config updated')
      }
      setModal(null); load()
    } catch (e) { toast.error(e?.response?.data?.message || 'Failed') }
    finally { setSaving(false) }
  }

  const del = async (id) => {
    if (!confirm('Delete this SMS config?')) return
    try { await api.delete(`/seller/sms-config/${id}`); toast.success('Deleted'); load() }
    catch { toast.error('Failed') }
  }

  const th = 'px-4 py-2 text-left text-xs font-semibold uppercase tracking-wider'
  const td = 'px-4 py-2 text-sm'
  const panelBg = isLight ? '#ffffff' : '#141840'
  const panelBorder = isLight ? '1px solid #111111' : '1px solid rgba(139,92,246,0.18)'
  const titleColor = isLight ? '#111111' : '#e8e4ff'
  const muted = isLight ? '#111111' : '#a0a8d0'
  const headerBg = isLight ? '#ffffff' : 'rgba(124,58,237,0.05)'
  const headerBorder = isLight ? '1px solid #111111' : '1px solid rgba(139,92,246,0.15)'
  const headerText = '#111111'
  const rowBorder = isLight ? '1px solid #111111' : '1px solid rgba(139,92,246,0.08)'
  const emptyText = isLight ? '#111111' : '#6870a0'

  return (
    <DashboardLayout>
      {modal && (
        <ConfigModal
          title={modal === 'create' ? 'Create SMS Configuration' : 'Update SMS Configuration'}
          form={form} setForm={setForm}
          statusCodes={statusCodes} stores={stores}
          onSave={save} onClose={() => setModal(null)} saving={saving}
          isLight={isLight}
        />
      )}

      <div className="flex items-center justify-between mb-4">
        <h1 className="text-lg font-bold" style={{ color: titleColor }}>SMS Configuration</h1>
        <button onClick={openCreate}
          className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-bold text-white"
          style={{ background: 'var(--gradient-primary)' }}>
          <Plus size={15} /> CREATE SMS CONFIG
        </button>
      </div>

      {/* Parameters reference */}
      <div className="rounded-xl p-4 mb-4" style={{ background: panelBg, border: panelBorder }}>
        <p className="text-xs font-semibold mb-2" style={{ color: '#111111' }}>SMS Parameters</p>
        <div className="flex flex-wrap gap-2">
          {SMS_PARAMS.map(p => (
            <span key={p} className="px-2 py-1 rounded text-xs font-medium"
              style={{ background: 'rgba(245,158,11,0.15)', color: '#fbbf24', border: '1px solid rgba(245,158,11,0.3)' }}>
              {p}
            </span>
          ))}
        </div>
      </div>

      <div className="rounded-xl overflow-hidden" style={{ background: panelBg, border: panelBorder }}>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr style={{ borderBottom: headerBorder, background: headerBg }}>
                {['#', 'SMS Config Code', 'Status Code', 'Content', 'Status', 'Created Date', ''].map(h => (
                  <th key={h} className={th} style={{ color: headerText }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={7} className="text-center py-10 text-xs" style={{ color: emptyText }}>Loading...</td></tr>
              ) : rows.length === 0 ? (
                <tr><td colSpan={7} className="text-center py-10 text-xs" style={{ color: emptyText }}>No SMS configurations yet.</td></tr>
              ) : rows.map((row, i) => (
                <tr key={row.id} style={{ borderBottom: rowBorder }} className={isLight ? 'hover:bg-gray-50 transition-colors' : 'hover:bg-[#1f2460] transition-colors'}>
                  <td className={td} style={{ color: muted }}>{i + 1}</td>
                  <td className={td} style={{ color: muted }}>{row.id}</td>
                  <td className={td} style={{ color: '#111111' }}>{row.status_code}</td>
                  <td className={td} style={{ color: muted, maxWidth: 350 }}>
                    <span className="truncate block" title={row.content}>{row.content}</span>
                  </td>
                  <td className={td}>
                    <span className="px-2 py-0.5 rounded-full text-xs font-bold"
                      style={{
                        background: row.status === 'Active' ? 'rgba(16,185,129,0.15)' : 'rgba(100,116,139,0.15)',
                        color: row.status === 'Active' ? '#34d399' : '#94a3b8',
                      }}>
                      {row.status}
                    </span>
                  </td>
                  <td className={td} style={{ color: muted }}>{row.created_at?.slice(0, 10)}</td>
                  <td className={td}>
                    <div className="flex items-center gap-2">
                      <button onClick={() => openEdit(row)} className="text-blue-400 hover:text-blue-300">
                        <Edit2 size={14} />
                      </button>
                      <button onClick={() => del(row.id)} className="text-red-400 hover:text-red-300">
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </DashboardLayout>
  )
}
