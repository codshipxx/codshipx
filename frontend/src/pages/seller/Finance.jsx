import { useState, useEffect, useCallback, useRef } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import api from '@/services/api'
import DashboardLayout from '@/components/layout/DashboardLayout'
import toast from 'react-hot-toast'
import { Trash2, Pencil, Download, Plus, X, Check, Upload, RefreshCw } from 'lucide-react'
import * as XLSX from 'xlsx'

// ── constants ────────────────────────────────────────────────────
const EXPENSE_CATEGORIES = [
  'Products Purchasing','Fuel costs','Maintenance and repairs','Insurance (auto insurance)',
  'Lease or rental payments','Vehicle registration and licensing fees','Wages and salaries',
  'Overtime pay','Commission pay','Benefits (health insurance, retirement contributions, etc.)',
  'Training expenses','Mobile phones and data plans','Rent or lease for warehouse space',
  'Utilities (electricity, water, heating/cooling)','Warehouse equipment (shelving, forklifts, pallet jacks)',
  'Packaging materials (Shipping Bags, boxes, tape, bubble wrap, label & sticker)',
  'Rent or lease for office space','Utilities (electricity, water, internet)',
  'Office supplies (computers, printers, paper, ink, pens)',
]
const MARKETING_TYPES = ['Facebook','Google','WhatsApp','TikTok','Instagram','YouTube','Other']

const SUBCATEGORIES = [
  { key: 'expenses',         label: 'Expenses' },
  { key: 'seller-ongoing',   label: 'Seller Ongoing' },
  { key: 'cod-received',     label: 'COD Payments Received' },
  { key: 'cod-pending',      label: 'COD Payments Pending' },
  { key: 'general-payments', label: 'General Payments' },
  { key: 'marketing',        label: 'Marketing Expenses' },
]

// ── styles ────────────────────────────────────────────────────────
const inp  = 'w-full rounded px-3 py-2 text-sm focus:outline-none'
const th   = 'px-3 py-2 text-left text-xs font-semibold whitespace-nowrap border-b'
const td   = 'px-3 py-2 text-xs whitespace-nowrap'
const formCard = { background: 'var(--color-card)', border: '1px solid rgba(139,92,246,0.18)' }

// ── helper: CSV export ─────────────────────────────────────────────
function csvExport(headers, rows, filename) {
  const csv = [headers, ...rows].map(r => r.map(c => `"${c ?? ''}"`).join(',')).join('\n')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }))
  a.download = filename; a.click()
}

// ════════════════════════════════════════════════════════════════
// EXPENSES sub-page
// ════════════════════════════════════════════════════════════════
function ExpensesTab() {
  const empty = { category: '', expense_date: new Date().toISOString().slice(0,10), amount: '', description: '' }
  const [rows, setRows]   = useState([])
  const [form, setForm]   = useState(empty)
  const [editId, setEditId] = useState(null)
  const [loading, setLoading] = useState(false)
  const [saving, setSaving]   = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try { const r = await api.get('/seller/finance/expenses'); setRows(r.data || []) }
    catch { toast.error('Failed to load expenses') }
    finally { setLoading(false) }
  }, [])

  useEffect(() => { load() }, [load])

  const setF = (k,v) => setForm(f => ({ ...f, [k]: v }))

  const save = async () => {
    if (!form.category || !form.amount) { toast.error('Category and amount are required'); return }
    setSaving(true)
    try {
      if (editId) await api.put(`/seller/finance/expenses/${editId}`, form)
      else        await api.post('/seller/finance/expenses', form)
      toast.success(editId ? 'Updated' : 'Saved')
      setForm(empty); setEditId(null); load()
    } catch (e) { toast.error(e?.response?.data?.message || 'Failed') }
    finally { setSaving(false) }
  }

  const startEdit = (row) => { setForm({ category: row.category, expense_date: row.expense_date, amount: row.amount, description: row.description }); setEditId(row.id) }
  const cancelEdit = () => { setForm(empty); setEditId(null) }

  const del = async (id) => {
    if (!confirm('Delete this expense?')) return
    try { await api.delete(`/seller/finance/expenses/${id}`); toast.success('Deleted'); load() }
    catch { toast.error('Failed') }
  }

  const total = rows.reduce((s, r) => s + parseFloat(r.amount || 0), 0)

  return (
    <div className="flex flex-col gap-4">
      {/* Form */}
      <div className="rounded-xl p-4" style={formCard}>
        <h3 className="text-sm font-semibold mb-3" style={{ color: '#e8e4ff' }}>
          {editId ? 'Edit Expense' : 'Add Expense'}
        </h3>
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-3 items-end">
          <div>
            <label className="block text-xs mb-1" style={{ color: '#a0a8d0' }}>Category *</label>
            <select value={form.category} onChange={e => setF('category', e.target.value)} className={inp}>
              <option value="">Select Category...</option>
              {EXPENSE_CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs mb-1" style={{ color: '#a0a8d0' }}>Date *</label>
            <input type="date" value={form.expense_date} onChange={e => setF('expense_date', e.target.value)} className={inp} />
          </div>
          <div>
            <label className="block text-xs mb-1" style={{ color: '#a0a8d0' }}>Amount *</label>
            <input type="number" value={form.amount} onChange={e => setF('amount', e.target.value)} placeholder="0.00" className={inp} />
          </div>
          <div>
            <label className="block text-xs mb-1" style={{ color: '#a0a8d0' }}>Description</label>
            <input value={form.description} onChange={e => setF('description', e.target.value)} placeholder="Description" className={inp} />
          </div>
          <div className="flex gap-2">
            {editId && (
              <button onClick={cancelEdit} className="flex-1 px-3 py-2 rounded text-xs font-bold"
                style={{ background: 'rgba(148,163,184,0.15)', color: '#94a3b8' }}>
                <X size={12} className="inline mr-1" />Cancel
              </button>
            )}
            <button onClick={save} disabled={saving}
              className="flex-1 px-4 py-2 rounded text-white text-xs font-bold disabled:opacity-50"
              style={{ background: 'linear-gradient(135deg,#10b981,#059669)' }}>
              {saving ? 'SAVING...' : 'SAVE'}
            </button>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="rounded-xl overflow-hidden" style={formCard}>
        <div className="px-4 py-3 border-b flex items-center justify-between" style={{ borderColor: 'rgba(139,92,246,0.15)' }}>
          <span className="text-sm font-semibold" style={{ color: '#e8e4ff' }}>Expenses</span>
          <div className="flex items-center gap-4">
            <span className="text-xs font-bold px-3 py-1 rounded-full" style={{ background: 'rgba(239,68,68,0.15)', color: '#f87171' }}>
              Total: Rs {total.toLocaleString(undefined,{minimumFractionDigits:2})}
            </span>
            <button onClick={() => csvExport(
              ['Category','Date','Amount','Description'],
              rows.map(r => [r.category, r.expense_date, r.amount, r.description]),
              'expenses.csv'
            )} className="flex items-center gap-1 px-2 py-1 rounded text-xs" style={{ background: 'rgba(16,185,129,0.12)', color: '#34d399' }}>
              <Download size={11} /> Export
            </button>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr>
                {['#','Category','Date','Amount','Description','Actions'].map(h => (
                  <th key={h} className={th} style={{ color: '#7c3aed', borderColor: 'rgba(139,92,246,0.15)', background: 'rgba(124,58,237,0.05)' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? <tr><td colSpan={6} className="text-center py-8 text-xs" style={{ color: '#6870a0' }}>Loading...</td></tr>
              : rows.length === 0 ? <tr><td colSpan={6} className="text-center py-8 text-xs" style={{ color: '#6870a0' }}>No expenses yet.</td></tr>
              : rows.map((r,i) => (
                <tr key={r.id} style={{ borderBottom: '1px solid rgba(139,92,246,0.08)' }} className="hover:bg-[#1f2460] transition-colors">
                  <td className={td} style={{ color: '#a0a8d0' }}>{i+1}</td>
                  <td className={td} style={{ color: '#e8e4ff' }}>{r.category}</td>
                  <td className={td} style={{ color: '#a0a8d0' }}>{r.expense_date}</td>
                  <td className={td} style={{ color: '#f87171', fontWeight: 600 }}>Rs {parseFloat(r.amount).toLocaleString()}</td>
                  <td className={td} style={{ color: '#a0a8d0' }}>{r.description || '—'}</td>
                  <td className={td}>
                    <div className="flex gap-2">
                      <button onClick={() => startEdit(r)} className="p-1 rounded" style={{ color: '#818cf8' }}><Pencil size={13} /></button>
                      <button onClick={() => del(r.id)} className="p-1 rounded" style={{ color: '#fb7185' }}><Trash2 size={13} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

// ════════════════════════════════════════════════════════════════
// COD PAYMENTS (Received / Pending) — ledger-based with Excel upload
// ════════════════════════════════════════════════════════════════
function CodTab({ mode }) {
  const [rows, setRows]     = useState([])
  const [summary, setSummary] = useState(null)
  const [loading, setLoading] = useState(false)
  const [viewLoading, setViewLoading] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [syncing, setSyncing] = useState(false)
  const [deletingInvoices, setDeletingInvoices] = useState(false)
  const [replaceExisting, setReplaceExisting] = useState(false)
  const [perPage, setPerPage] = useState(25)
  const [page, setPage]     = useState(1)
  const [total, setTotal]   = useState(0)
  const [filePreview, setFilePreview] = useState(null) // { cols, rowCount, sample }
  const [invoiceModal, setInvoiceModal] = useState(null)
  const [selectedInvoices, setSelectedInvoices] = useState([])
  const [isModalExpanded, setIsModalExpanded] = useState(false)
  const fileRef = useRef(null)

  const isInvoiceMode = mode === 'received' || mode === 'pending'
  const isSellerOngoing = mode === 'ongoing'

  const listEndpoint =
    mode === 'ongoing'
      ? '/seller/finance/cod-ledger/ongoing'
      : mode === 'received'
        ? '/seller/finance/cod-ledger/received/invoices'
        : '/seller/finance/cod-ledger/pending/invoices'
  const detailEndpoint =
    mode === 'received'
      ? '/seller/finance/cod-ledger/received/invoice-details'
      : '/seller/finance/cod-ledger/pending/invoice-details'
  const deleteInvoiceEndpoint =
    mode === 'received'
      ? '/seller/finance/cod-ledger/received/invoices/delete'
      : '/seller/finance/cod-ledger/pending/invoices/delete'
  const importEndpoint =
    mode === 'ongoing'
      ? '/seller/finance/cod-ledger/ongoing/import'
      : mode === 'received'
        ? '/seller/finance/cod-ledger/received/import'
        : '/seller/finance/cod-ledger/pending/import'
  const deleteEndpoint = (id) => `/seller/finance/cod-ledger/${id}`

  const fmt = (v) => Number(v || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const r = await api.get(listEndpoint, { params: { page, per_page: perPage } })
      const d = r.data
      setRows(d.data || [])
      setTotal(d.total || 0)
      setSummary(d.summary || null)
    } catch {
      toast.error('Failed to load COD ledger data')
    } finally {
      setLoading(false)
    }
  }, [listEndpoint, page, perPage])

  const fetchInvoiceDetails = async (invoice) => {
    const r = await api.get(detailEndpoint, { params: { source_file: invoice.source_file } })
    return {
      ...invoice,
      rows: r?.data?.rows || [],
      summary: r?.data?.summary || null,
    }
  }

  const openInvoice = async (invoice) => {
    if (!isInvoiceMode) return
    setViewLoading(true)
    try {
      setInvoiceModal(await fetchInvoiceDetails(invoice))
      setIsModalExpanded(false)
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to load invoice details')
    } finally {
      setViewLoading(false)
    }
  }

  const exportInvoiceCsv = async (invoice) => {
    setViewLoading(true)
    try {
      const data = await fetchInvoiceDetails(invoice)
      csvExport(
        ['ID', 'Waybill ID', 'Order ID', 'Client', 'Delivered Date', 'Delivered By', 'Status', 'Amount', 'Delivery Fee', 'COD Commission', 'Return Fee'],
        (data.rows || []).map(r => [
          r.id, r.waybill_id, r.order_id, r.client, r.delivered_date,
          r.delivered_by, r.delivery_status, r.amount, r.delivery_fee,
          r.cod_commission, r.return_fee,
        ]),
        `${invoice.invoice_id || 'invoice'}_${mode}.csv`
      )
    } catch (err) {
      toast.error(err?.response?.data?.message || 'CSV export failed')
    } finally {
      setViewLoading(false)
    }
  }

  const printInvoice = async (invoice) => {
    setViewLoading(true)
    try {
      const data = await fetchInvoiceDetails(invoice)
      const win = window.open('', '_blank')
      if (!win) {
        toast.error('Popup blocked. Please allow popups to print.')
        return
      }

      const rowsHtml = (data.rows || []).map((r) => `
        <tr>
          <td>${r.id ?? ''}</td>
          <td>${r.waybill_id ?? ''}</td>
          <td>${r.order_id ?? ''}</td>
          <td>${r.client ?? ''}</td>
          <td>${r.delivered_date ?? ''}</td>
          <td>${r.delivered_by ?? ''}</td>
          <td>${r.delivery_status ?? ''}</td>
          <td>${Number(r.amount || 0).toFixed(2)}</td>
          <td>${Number(r.delivery_fee || 0).toFixed(2)}</td>
          <td>${Number(r.cod_commission || 0).toFixed(2)}</td>
          <td>${Number(r.return_fee || 0).toFixed(2)}</td>
        </tr>
      `).join('')

      win.document.write(`
        <html>
          <head>
            <title>Invoice ${data.invoice_id || data.source_file || ''}</title>
            <style>
              body { font-family: Arial, sans-serif; margin: 16px; }
              h2 { margin: 0 0 8px 0; }
              .meta { margin-bottom: 12px; font-size: 12px; }
              table { width: 100%; border-collapse: collapse; font-size: 12px; }
              th, td { border: 1px solid #ccc; padding: 4px 6px; text-align: left; }
              th { background: #f4f4f4; }
            </style>
          </head>
          <body>
            <h2>Client Payment Invoice - ${data.invoice_id || data.source_file || ''}</h2>
            <div class="meta">
              Client: ${data.client || ''}<br />
              Date: ${data.invoice_date || ''}<br />
              Delivered Parcel Count: ${data.summary?.delivered_parcel_count ?? 0}<br />
              Return Completed Parcel Count: ${data.summary?.return_completed_parcel_count ?? 0}
            </div>
            <table>
              <thead>
                <tr>
                  <th>ID</th><th>Waybill ID</th><th>Order ID</th><th>Client</th><th>Delivered Date</th>
                  <th>Delivered By</th><th>Status</th><th>Amount</th><th>Delivery Fee</th><th>COD Commission</th><th>Return Fee</th>
                </tr>
              </thead>
              <tbody>${rowsHtml}</tbody>
            </table>
          </body>
        </html>
      `)
      win.document.close()
      win.focus()
      win.print()
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Print failed')
    } finally {
      setViewLoading(false)
    }
  }

  const toggleInvoiceSelection = (sourceFile, checked) => {
    setSelectedInvoices((prev) => checked
      ? Array.from(new Set([...prev, sourceFile]))
      : prev.filter((x) => x !== sourceFile)
    )
  }

  const selectAllCurrentPage = (checked) => {
    const pageFiles = rows.map((r) => r.source_file).filter(Boolean)
    if (checked) {
      setSelectedInvoices((prev) => Array.from(new Set([...prev, ...pageFiles])))
    } else {
      setSelectedInvoices((prev) => prev.filter((x) => !pageFiles.includes(x)))
    }
  }

  const deleteSelectedInvoices = async () => {
    if (!isInvoiceMode || selectedInvoices.length === 0) return
    if (!confirm(`Delete ${selectedInvoices.length} selected invoices?`)) return
    setDeletingInvoices(true)
    try {
      await api.post(deleteInvoiceEndpoint, { source_files: selectedInvoices })
      toast.success('Selected invoices deleted')
      setSelectedInvoices([])
      await load()
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Delete failed')
    } finally {
      setDeletingInvoices(false)
    }
  }

  useEffect(() => { load() }, [load])

  useEffect(() => {
    if (!isInvoiceMode) {
      setSelectedInvoices([])
      return
    }
    const pageFiles = rows.map((r) => r.source_file).filter(Boolean)
    setSelectedInvoices((prev) => prev.filter((x) => pageFiles.includes(x)))
  }, [rows, isInvoiceMode])

  const syncFromFardar = async () => {
    setSyncing(true)
    try {
      const r = await api.post('/seller/finance/cod/sync-fardar', { replace_existing: replaceExisting })
      const sync = r?.data?.sync
      toast.success(`Synced: ${sync?.processed ?? 0} rows (${sync?.created ?? 0} new, ${sync?.updated ?? 0} updated)`)
      setPage(1)
      await load()
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Fardar sync failed')
    } finally {
      setSyncing(false)
    }
  }

  const onFileUpload = async (e) => {
    const file = e.target.files?.[0]
    if (fileRef.current) fileRef.current.value = ''
    if (!file) return

    setUploading(true)
    try {
      const buf = await file.arrayBuffer()
      // cellDates:true converts Excel date serial numbers to JS Date objects
      const wb  = XLSX.read(buf, { type: 'array', cellDates: true })
      const ws  = wb.Sheets[wb.SheetNames[0]]
      // Convert Date objects to ISO date strings (YYYY-MM-DD) so backend receives parseable values
      const rawRows = XLSX.utils.sheet_to_json(ws, { defval: '' })
      const parsedRows = rawRows.map(row => {
        const out = {}
        for (const [k, v] of Object.entries(row)) {
          if (v instanceof Date) {
            // Format as YYYY-MM-DD
            out[k] = v.toISOString().slice(0, 10)
          } else {
            out[k] = v
          }
        }
        return out
      })

      if (!parsedRows.length) {
        toast.error('No data rows found in the uploaded file')
        return
      }

      // Show column preview before uploading
      const cols = Object.keys(parsedRows[0])
      setFilePreview({ cols, rowCount: parsedRows.length, sample: parsedRows[0] })

      const res = await api.post(importEndpoint, {
        rows: parsedRows,
        source_type: 'excel',
        source_file: file.name,
        replace_existing: replaceExisting,
      })

      const inserted = Number(res?.data?.count ?? 0)
      const requested = Number(res?.data?.requested_count ?? parsedRows.length)
      const missing = Math.max(requested - inserted, 0)

      if (missing > 0) {
        toast.success(`Imported ${inserted}/${requested} rows (${missing} not inserted).`)
      } else {
        toast.success(`Imported ${inserted} rows successfully`)
      }
      setFilePreview(null)
      setPage(1)
      await load()
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Upload failed')
    } finally {
      setUploading(false)
    }
  }

  const removeRow = async (id) => {
    if (!confirm('Delete this COD ledger record?')) return
    try {
      await api.delete(deleteEndpoint(id))
      toast.success('Deleted')
      load()
    } catch {
      toast.error('Delete failed')
    }
  }

  return (
    <div className="rounded-xl overflow-hidden" style={formCard}>
      <div className="px-4 py-3 border-b flex flex-wrap items-center justify-between gap-3" style={{ borderColor: 'rgba(139,92,246,0.15)' }}>
        <div className="flex items-center gap-2">
          <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded cursor-pointer text-xs font-bold"
            style={{
              background: uploading ? 'rgba(59,130,246,0.16)' : 'linear-gradient(135deg, #3b82f6, #2563eb)',
              color: '#ffffff',
              border: '1px solid rgba(59,130,246,0.35)',
              boxShadow: '0 8px 24px rgba(37,99,235,0.25)',
            }}>
            <Upload size={12} />
            {uploading ? 'UPLOADING...' : 'UPLOAD PAYMENT'}
            <input ref={fileRef} type="file" hidden accept=".xlsx,.xls,.csv" onChange={onFileUpload} disabled={uploading} />
          </label>

          <label className="flex items-center gap-1 text-xs" style={{ color: '#a0a8d0' }}>
            <input type="checkbox" checked={replaceExisting} onChange={e => setReplaceExisting(e.target.checked)} className="w-3 h-3" />
            Replace existing
          </label>
        </div>

        <div className="flex items-center gap-2">
          {isInvoiceMode && (
            <button
              onClick={deleteSelectedInvoices}
              disabled={deletingInvoices || selectedInvoices.length === 0}
              className="flex items-center gap-1 px-3 py-2 rounded text-xs font-semibold disabled:opacity-50"
              style={{ background: 'rgba(239,68,68,0.15)', color: '#fda4af', border: '1px solid rgba(244,63,94,0.25)' }}>
              <Trash2 size={11} /> {deletingInvoices ? 'DELETING...' : `DELETE (${selectedInvoices.length})`}
            </button>
          )}

          <button onClick={syncFromFardar} disabled={syncing || loading}
            className="flex items-center gap-1 px-3 py-2 rounded text-xs font-semibold disabled:opacity-50"
            style={{ background: 'rgba(16,185,129,0.16)', color: '#6ee7b7', border: '1px solid rgba(52,211,153,0.3)' }}>
            <RefreshCw size={11} /> {syncing ? 'SYNCING...' : 'SYNC FARDAR'}
          </button>

          <span className="text-xs font-bold px-4 py-2 rounded-lg"
            style={
              mode === 'ongoing'
                ? { background: 'rgba(14,165,233,0.2)', color: '#38bdf8', border: '1px solid rgba(56,189,248,0.35)' }
                : mode === 'received'
                  ? { background: 'rgba(249,115,22,0.2)', color: '#fb923c', border: '1px solid rgba(249,115,22,0.35)' }
                  : { background: 'rgba(239,68,68,0.2)', color: '#f87171', border: '1px solid rgba(239,68,68,0.35)' }
            }>
            {mode === 'ongoing' ? 'ONGOING' : mode === 'received' ? 'PAID' : 'NOT PAID'}
          </span>

          <select value={perPage} onChange={e => { setPerPage(Number(e.target.value)); setPage(1) }}
            className="rounded px-2 py-2 text-xs"
            style={{ background: 'rgba(15,23,42,0.7)', color: '#cbd5e1', border: '1px solid rgba(148,163,184,0.25)' }}>
            {[10, 25, 50, 100].map(n => <option key={n}>{n}</option>)}
          </select>

          <button onClick={() => { setPage(1); load() }} disabled={loading}
            className="flex items-center gap-1 px-3 py-2 rounded text-xs font-semibold"
            style={{ background: 'rgba(99,102,241,0.15)', color: '#a5b4fc', border: '1px solid rgba(129,140,248,0.25)' }}>
            <RefreshCw size={11} /> Refresh
          </button>
        </div>
      </div>

      {summary && (
        <div className="px-4 py-2 border-b text-xs" style={{ color: '#94a3b8', borderColor: 'rgba(139,92,246,0.12)' }}>
          Records: <span className="text-white font-semibold">{isInvoiceMode ? (summary.total_parcel_count ?? 0) : total}</span>
          <span className="mx-2">|</span>
          Pay Amount: <span className="text-violet-300 font-semibold">Rs {fmt(isInvoiceMode ? summary.total_amount_lkr : summary.total_pay_amount)}</span>
          <span className="mx-2">|</span>
          COD Commission: <span className="text-orange-300 font-semibold">Rs {fmt(summary.total_cod_commission)}</span>
        </div>
      )}

      {/* File column preview — shown right after upload to confirm mapping */}
      {filePreview && (
        <div className="px-4 py-3 border-b text-xs" style={{ borderColor: 'rgba(139,92,246,0.15)', background: 'rgba(14,165,233,0.07)' }}>
          <div className="flex items-center justify-between mb-1">
            <span style={{ color: '#38bdf8', fontWeight: 700 }}>
              Detected {filePreview.rowCount} rows — {filePreview.cols.length} columns in uploaded file:
            </span>
            <button onClick={() => setFilePreview(null)} className="text-xs px-2 py-0.5 rounded" style={{ color: '#94a3b8' }}>✕</button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {filePreview.cols.map(c => (
              <span key={c} className="px-2 py-0.5 rounded-full font-mono" style={{ background: 'rgba(56,189,248,0.15)', color: '#7dd3fc', border: '1px solid rgba(56,189,248,0.25)' }}>
                {c}
              </span>
            ))}
          </div>
          <div className="mt-1.5" style={{ color: '#64748b' }}>
            If you see all&nbsp;<span style={{ color: '#f87171' }}>—</span>&nbsp;after import, the column names above don&apos;t match expected names.
          </div>
          <div className="mt-2 grid gap-1" style={{ color: '#94a3b8' }}>
            <div>Fardar to CODShipX mapping: Date ← Last Scan Date or Order Date</div>
            <div>Fardar to CODShipX mapping: Waybill ID ← Waybill ID</div>
            <div>Fardar to CODShipX mapping: Order Number ← Order ID or matched CODShipX order</div>
            <div>Fardar to CODShipX mapping: Customer Name ← matched from your CODShipX order because Fardar export does not include receiver name</div>
            <div>Fardar to CODShipX mapping: COD Amount ← Amount, Delivery Charge ← Delivery Fee, Return Fee ← Return Fee, COD Commission ← COD Commission</div>
          </div>
        </div>
      )}

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr>
              {(isInvoiceMode
                ? ['Select', 'Invoice ID', 'Date', 'Client', 'Count', 'Amount (LKR)', 'Action']
                : isSellerOngoing
                  ? ['ID', 'Waybill ID', 'Client', 'Delivered Date', 'Delivered By', 'Amount', 'Delivery Fee', 'COD Commission', 'Return Fee']
                  : ['Date', 'Waybill ID', 'Order Number', 'Delivered By', 'COD Amount', 'Delivery Charge', 'Return Fee', 'COD Commission', 'Payment', 'Action']
              ).map(h => (
                <th key={h} className={th} style={{ color: '#7c3aed', borderColor: 'rgba(139,92,246,0.15)', background: 'rgba(124,58,237,0.05)' }}>
                  {h === 'Select' ? (
                    <input
                      type="checkbox"
                      checked={rows.length > 0 && rows.every((r) => selectedInvoices.includes(r.source_file))}
                      onChange={(e) => selectAllCurrentPage(e.target.checked)}
                    />
                  ) : h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={isInvoiceMode ? 7 : isSellerOngoing ? 9 : 10} className="text-center py-8 text-xs" style={{ color: '#6870a0' }}>Loading...</td></tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={isInvoiceMode ? 7 : isSellerOngoing ? 9 : 10} className="text-center py-10" style={{ color: '#6870a0' }}>
                  No records found. Upload an Excel file to insert COD records.
                </td>
              </tr>
            ) : isInvoiceMode ? rows.map((r, idx) => (
              <tr key={`${r.source_file}-${idx}`} style={{ borderBottom: '1px solid rgba(139,92,246,0.08)' }} className="hover:bg-[#1f2460] transition-colors">
                <td className={td}>
                  <input
                    type="checkbox"
                    checked={selectedInvoices.includes(r.source_file)}
                    onChange={(e) => toggleInvoiceSelection(r.source_file, e.target.checked)}
                  />
                </td>
                <td className={td} style={{ color: '#c4b5fd', fontWeight: 600 }}>{r.invoice_id || r.source_file || '—'}</td>
                <td className={td} style={{ color: '#a0a8d0' }}>{r.invoice_date || '—'}</td>
                <td className={td} style={{ color: '#e8e4ff' }}>{r.client || '—'}</td>
                <td className={td} style={{ color: '#67e8f9', fontWeight: 600 }}>{r.count ?? 0}</td>
                <td className={td} style={{ color: '#34d399', fontWeight: 600 }}>Rs {fmt(r.amount_lkr)}</td>
                <td className={td}>
                  <button
                    onClick={() => openInvoice(r)}
                    disabled={viewLoading}
                    className="px-2.5 py-1 rounded text-xs font-bold disabled:opacity-50"
                    style={{ background: 'rgba(99,102,241,0.15)', color: '#a5b4fc', border: '1px solid rgba(129,140,248,0.25)' }}>
                    {viewLoading ? 'Loading...' : 'View'}
                  </button>
                  <button
                    onClick={() => printInvoice(r)}
                    disabled={viewLoading}
                    className="ml-1 px-2.5 py-1 rounded text-xs font-bold disabled:opacity-50"
                    style={{ background: 'rgba(14,165,233,0.15)', color: '#7dd3fc', border: '1px solid rgba(56,189,248,0.25)' }}>
                    Print
                  </button>
                  <button
                    onClick={() => exportInvoiceCsv(r)}
                    disabled={viewLoading}
                    className="ml-1 px-2.5 py-1 rounded text-xs font-bold disabled:opacity-50"
                    style={{ background: 'rgba(34,197,94,0.15)', color: '#86efac', border: '1px solid rgba(74,222,128,0.25)' }}>
                    CSV
                  </button>
                </td>
              </tr>
            )) : isSellerOngoing ? rows.map((r, idx) => {
              const client = r?.meta?.raw_row?.Client || '—'
              return (
                <tr key={r.id || idx} style={{ borderBottom: '1px solid rgba(139,92,246,0.08)' }} className="hover:bg-[#1f2460] transition-colors">
                  <td className={td} style={{ color: '#a0a8d0' }}>{idx + 1}</td>
                  <td className={td} style={{ color: '#c4b5fd' }}>{r.waybill_number || '—'}<div style={{ color: '#94a3b8' }}>Order ID : {r.order_number || '—'}</div></td>
                  <td className={td} style={{ color: '#e8e4ff' }}>{client}</td>
                  <td className={td} style={{ color: '#a0a8d0' }}>{r.payment_date || '—'}</td>
                  <td className={td} style={{ color: '#e8e4ff' }}>{r.delivered_by || '(0)'}</td>
                  <td className={td} style={{ color: '#34d399', fontWeight: 600 }}>{fmt(r.parcel_amount)}</td>
                  <td className={td} style={{ color: '#a0a8d0' }}>{fmt(r.delivery_fee)}</td>
                  <td className={td} style={{ color: '#fb923c' }}>{fmt(r.cod_commission_amount)}</td>
                  <td className={td} style={{ color: '#fca5a5' }}>{fmt(r.return_fee)}</td>
                </tr>
              )
            }) : rows.map(r => (
              <tr key={r.id} style={{ borderBottom: '1px solid rgba(139,92,246,0.08)' }} className="hover:bg-[#1f2460] transition-colors">
                <td className={td} style={{ color: '#a0a8d0' }}>{r.payment_date || '—'}</td>
                <td className={td} style={{ color: '#c4b5fd' }}>{r.waybill_number || '—'}</td>
                <td className={td} style={{ color: '#e8e4ff' }}>{r.order_number || '—'}</td>
                <td className={td} style={{ color: '#e8e4ff' }}>{r.delivered_by || '—'}</td>
                <td className={td} style={{ color: '#34d399', fontWeight: 600 }}>Rs {fmt(r.parcel_amount)}</td>
                <td className={td} style={{ color: '#a0a8d0' }}>{fmt(r.delivery_fee)}</td>
                <td className={td} style={{ color: '#a0a8d0' }}>{fmt(r.return_fee)}</td>
                <td className={td} style={{ color: '#fb923c' }}>{fmt(r.cod_commission_amount)}</td>
                <td className={td}>
                  <span className="px-2 py-0.5 rounded-full text-xs font-bold"
                    style={
                      mode === 'ongoing'
                        ? { background: 'rgba(56,189,248,0.2)', color: '#38bdf8' }
                        : mode === 'received'
                          ? { background: 'rgba(34,197,94,0.2)', color: '#22c55e' }
                          : { background: 'rgba(239,68,68,0.2)', color: '#f87171' }
                    }>
                    {mode === 'ongoing' ? 'ONGOING' : mode === 'received' ? 'PAID' : 'NOT PAID'}
                  </span>
                </td>
                <td className={td}>
                  <button onClick={() => removeRow(r.id)} className="p-1 rounded hover:bg-white/10" style={{ color: '#fb7185' }}>
                    <Trash2 size={13} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
          {isSellerOngoing && !!summary && (
            <tfoot>
              <tr style={{ borderTop: '1px solid rgba(139,92,246,0.18)' }}>
                <td className={td} colSpan={5} style={{ color: '#a0a8d0', textAlign: 'right', fontWeight: 600 }}>Total</td>
                <td className={td} style={{ color: '#34d399', fontWeight: 700 }}>{fmt(summary.total_parcel_amount)}</td>
                <td className={td} style={{ color: '#a0a8d0', fontWeight: 700 }}>{fmt(summary.total_delivery_fee)}</td>
                <td className={td} style={{ color: '#fb923c', fontWeight: 700 }}>{fmt(summary.total_cod_commission)}</td>
                <td className={td} style={{ color: '#fca5a5', fontWeight: 700 }}>{fmt(summary.total_return_fee)}</td>
              </tr>
              <tr><td className={td} colSpan={7}></td><td className={td} style={{ color: '#a0a8d0' }}>Sub Pay Amount</td><td className={td} style={{ color: '#e8e4ff', fontWeight: 700 }}>{fmt(summary.total_sub_pay_amount)}</td></tr>
              <tr><td className={td} colSpan={7}></td><td className={td} style={{ color: '#a0a8d0' }}>Previous Credit</td><td className={td} style={{ color: '#e8e4ff', fontWeight: 700 }}>{fmt(summary.total_previous_credit_balance)}</td></tr>
              <tr><td className={td} colSpan={7}></td><td className={td} style={{ color: '#a0a8d0' }}>Pay Amount</td><td className={td} style={{ color: '#34d399', fontWeight: 700 }}>{fmt(summary.total_pay_amount)}</td></tr>
            </tfoot>
          )}
        </table>
      </div>

      {isSellerOngoing && !!summary && (
        <div className="px-4 py-3 border-t text-xs" style={{ color: '#94a3b8', borderColor: 'rgba(139,92,246,0.15)' }}>
          <div>Delivered Parcel Count : <span style={{ color: '#e8e4ff', fontWeight: 700 }}>{summary.delivered_parcel_count ?? 0}</span></div>
          <div>Return Completed Parcel Count : <span style={{ color: '#e8e4ff', fontWeight: 700 }}>{summary.return_completed_parcel_count ?? 0}</span></div>
          <div className="mt-2" style={{ color: '#cbd5e1', fontWeight: 700 }}>Figures :</div>
          <div>Sub Pay Amount = Total Parcel Amount - (Total Delivery Fee + Total Return Fee + Total COD Commission)</div>
          <div>COD Commission = (Parcel Amount - Delivery Fee) * COD Commission Fee %</div>
          <div>Pay Amount = Sub Pay Amount - Previous Credit Balance</div>
        </div>
      )}

      {/* Pagination */}
      {total > perPage && (
        <div className="px-4 py-3 flex items-center justify-between border-t" style={{ borderColor: 'rgba(139,92,246,0.15)' }}>
          <span className="text-xs" style={{ color: '#6870a0' }}>
            Showing {((page - 1) * perPage) + 1}–{Math.min(page * perPage, total)} of {total}
          </span>
          <div className="flex gap-2">
            <button disabled={page === 1} onClick={() => setPage(p => p - 1)}
              className="px-3 py-1 rounded text-xs disabled:opacity-40"
              style={{ background: 'rgba(124,58,237,0.15)', color: '#c4b5fd' }}>Prev</button>
            <button disabled={page * perPage >= total} onClick={() => setPage(p => p + 1)}
              className="px-3 py-1 rounded text-xs disabled:opacity-40"
              style={{ background: 'rgba(124,58,237,0.15)', color: '#c4b5fd' }}>Next</button>
          </div>
        </div>
      )}

      {invoiceModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(2,6,23,0.72)' }}>
          <div
            className="w-full rounded-xl border overflow-hidden"
            style={{
              background: '#0b1438',
              borderColor: 'rgba(129,140,248,0.35)',
              width: isModalExpanded ? '95vw' : '80vw',
              height: isModalExpanded ? '90vh' : '75vh',
              resize: 'both',
              minWidth: '780px',
              minHeight: '420px',
              maxWidth: '98vw',
              maxHeight: '95vh',
            }}>
            <div className="px-4 py-3 flex items-center justify-between border-b" style={{ borderColor: 'rgba(129,140,248,0.25)' }}>
              <div>
                <div className="text-sm font-semibold" style={{ color: '#e8e4ff' }}>
                  Client Payment Invoice - {invoiceModal.invoice_id || invoiceModal.source_file}
                </div>
                <div className="text-xs" style={{ color: '#94a3b8' }}>
                  Client - {invoiceModal.client || '—'} | Date - {invoiceModal.invoice_date || '—'}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => printInvoice(invoiceModal)}
                  className="px-2.5 py-1 rounded text-xs font-bold"
                  style={{ background: 'rgba(14,165,233,0.15)', color: '#7dd3fc', border: '1px solid rgba(56,189,248,0.25)' }}>
                  Print
                </button>
                <button
                  onClick={() => exportInvoiceCsv(invoiceModal)}
                  className="px-2.5 py-1 rounded text-xs font-bold"
                  style={{ background: 'rgba(34,197,94,0.15)', color: '#86efac', border: '1px solid rgba(74,222,128,0.25)' }}>
                  CSV
                </button>
                <button
                  onClick={() => setIsModalExpanded((v) => !v)}
                  className="px-2 py-1 rounded text-xs font-bold"
                  style={{ background: 'rgba(99,102,241,0.15)', color: '#a5b4fc', border: '1px solid rgba(129,140,248,0.25)' }}>
                  {isModalExpanded ? 'Minimize' : 'Expand'}
                </button>
                <button onClick={() => setInvoiceModal(null)} className="p-1 rounded hover:bg-white/10" style={{ color: '#94a3b8' }}>
                  <X size={16} />
                </button>
              </div>
            </div>

            <div className="px-4 py-3 text-xs border-b" style={{ borderColor: 'rgba(129,140,248,0.2)', color: '#cbd5e1' }}>
              <div className="font-semibold mb-1">Parcel Count: {invoiceModal.summary?.parcel_count ?? 0}</div>
              <div>Delivered Parcel Count : {invoiceModal.summary?.delivered_parcel_count ?? 0}</div>
              <div>Return Completed Parcel Count : {invoiceModal.summary?.return_completed_parcel_count ?? 0}</div>
              <div className="mt-2 font-semibold">Figures:</div>
              <div>{invoiceModal.summary?.formula_sub_pay_amount}</div>
              <div>{invoiceModal.summary?.formula_cod_commission}</div>
              <div>{invoiceModal.summary?.formula_pay_amount}</div>
            </div>

            <div style={{ height: 'calc(100% - 150px)', overflow: 'auto' }}>
              <table className="w-full">
                <thead>
                  <tr>
                    {['ID', 'Waybill ID', 'Client', 'Delivered Date', 'Delivered By', 'Status', 'Amount', 'Delivery Fee', 'COD Commission', 'Return Fee'].map(h => (
                      <th key={h} className={th} style={{ color: '#7c3aed', borderColor: 'rgba(139,92,246,0.15)', background: 'rgba(124,58,237,0.05)' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {(invoiceModal.rows || []).map((r) => (
                    <tr key={`${r.id}-${r.waybill_id}`} style={{ borderBottom: '1px solid rgba(139,92,246,0.08)' }}>
                      <td className={td} style={{ color: '#a0a8d0' }}>{r.id}</td>
                      <td className={td} style={{ color: '#c4b5fd' }}>{r.waybill_id || '—'}<div style={{ color: '#94a3b8' }}>Order ID: {r.order_id || '—'}</div></td>
                      <td className={td} style={{ color: '#e8e4ff' }}>{r.client || '—'}</td>
                      <td className={td} style={{ color: '#a0a8d0' }}>{r.delivered_date || '—'}</td>
                      <td className={td} style={{ color: '#e8e4ff' }}>{r.delivered_by || '(0)'}</td>
                      <td className={td} style={{ color: '#a0a8d0' }}>{r.delivery_status || '—'}</td>
                      <td className={td} style={{ color: '#34d399', fontWeight: 600 }}>{fmt(r.amount)}</td>
                      <td className={td} style={{ color: '#a0a8d0' }}>{fmt(r.delivery_fee)}</td>
                      <td className={td} style={{ color: '#fb923c' }}>{fmt(r.cod_commission)}</td>
                      <td className={td} style={{ color: '#fca5a5' }}>{fmt(r.return_fee)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

// ════════════════════════════════════════════════════════════════
// GENERAL PAYMENTS
// ════════════════════════════════════════════════════════════════
function GeneralPaymentsTab() {
  const empty = { deliver_name: '', payment_date: new Date().toISOString().slice(0,10), amount: '', description: '' }
  const [rows, setRows]   = useState([])
  const [couriers, setCouriers] = useState([])
  const [form, setForm]   = useState(empty)
  const [loading, setLoading] = useState(false)
  const [saving, setSaving]   = useState(false)
  const [filter, setFilter]   = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [r, c] = await Promise.all([
        api.get('/seller/finance/general-payments'),
        api.get('/seller/finance/couriers'),
      ])
      setRows(r.data || [])
      setCouriers(c.data || [])
    } catch { toast.error('Failed to load') }
    finally { setLoading(false) }
  }, [])

  useEffect(() => { load() }, [load])

  const setF = (k,v) => setForm(f => ({ ...f, [k]: v }))

  const save = async () => {
    if (!form.deliver_name || !form.amount) { toast.error('Deliver and amount required'); return }
    setSaving(true)
    try {
      await api.post('/seller/finance/general-payments', form)
      toast.success('Saved')
      setForm(empty); load()
    } catch (e) { toast.error(e?.response?.data?.message || 'Failed') }
    finally { setSaving(false) }
  }

  const del = async (id) => {
    if (!confirm('Delete this payment?')) return
    try { await api.delete(`/seller/finance/general-payments/${id}`); toast.success('Deleted'); load() }
    catch { toast.error('Failed') }
  }

  const visible = filter ? rows.filter(r => r.deliver_name?.toLowerCase().includes(filter.toLowerCase())) : rows
  const total = visible.reduce((s, r) => s + parseFloat(r.amount || 0), 0)

  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-xl p-4" style={formCard}>
        <h3 className="text-sm font-semibold mb-3" style={{ color: '#e8e4ff' }}>Add General Payment</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-3 items-end">
          <div>
            <label className="block text-xs mb-1" style={{ color: '#a0a8d0' }}>Delivers *</label>
            <select value={form.deliver_name} onChange={e => setF('deliver_name', e.target.value)} className={inp}>
              <option value="">Select Deliver...</option>
              {couriers.map(c => <option key={typeof c === 'string' ? c : (c.id||c.deliver_name||c.name)} value={typeof c === 'string' ? c : (c.deliver_name||c.name||'')}>{typeof c === 'string' ? c : (c.deliver_name||c.name||'')}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs mb-1" style={{ color: '#a0a8d0' }}>Date *</label>
            <input type="date" value={form.payment_date} onChange={e => setF('payment_date', e.target.value)} className={inp} />
          </div>
          <div>
            <label className="block text-xs mb-1" style={{ color: '#a0a8d0' }}>Amount *</label>
            <input type="number" value={form.amount} onChange={e => setF('amount', e.target.value)} placeholder="0.00" className={inp} />
          </div>
          <div>
            <label className="block text-xs mb-1" style={{ color: '#a0a8d0' }}>Description</label>
            <input value={form.description} onChange={e => setF('description', e.target.value)} placeholder="Description" className={inp} />
          </div>
          <div>
            <button onClick={save} disabled={saving}
              className="w-full px-4 py-2 rounded text-white text-sm font-bold disabled:opacity-50"
              style={{ background: 'linear-gradient(135deg,#10b981,#059669)' }}>
              {saving ? 'SAVING...' : 'SAVE'}
            </button>
          </div>
        </div>
      </div>

      <div className="rounded-xl overflow-hidden" style={formCard}>
        <div className="px-4 py-3 border-b flex flex-wrap items-center gap-3" style={{ borderColor: 'rgba(139,92,246,0.15)' }}>
          <span className="text-sm font-semibold" style={{ color: '#e8e4ff' }}>General Payments</span>
          <input value={filter} onChange={e => setFilter(e.target.value)} placeholder="Filter by deliver..."
            className="rounded px-3 py-1 text-xs" style={{ background: 'rgba(139,92,246,0.1)', color: '#e8e4ff', border: '1px solid rgba(139,92,246,0.2)', outline: 'none' }} />
          <div className="ml-auto flex items-center gap-3">
            <span className="text-xs font-bold px-3 py-1 rounded-full" style={{ background: 'rgba(239,68,68,0.15)', color: '#f87171' }}>
              Total: Rs {total.toLocaleString(undefined,{minimumFractionDigits:2})}
            </span>
            <button onClick={() => csvExport(
              ['Deliver','Date','Amount','Description'],
              visible.map(r => [r.deliver_name, r.payment_date, r.amount, r.description]),
              'general_payments.csv'
            )} className="flex items-center gap-1 px-2 py-1 rounded text-xs" style={{ background: 'rgba(16,185,129,0.12)', color: '#34d399' }}>
              <Download size={11} /> Export
            </button>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr>
                {['#','Deliver Name','Date','Amount','Description','Actions'].map(h => (
                  <th key={h} className={th} style={{ color: '#7c3aed', borderColor: 'rgba(139,92,246,0.15)', background: 'rgba(124,58,237,0.05)' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? <tr><td colSpan={6} className="text-center py-8 text-xs" style={{ color: '#6870a0' }}>Loading...</td></tr>
              : visible.length === 0 ? <tr><td colSpan={6} className="text-center py-8 text-xs" style={{ color: '#6870a0' }}>No payments yet.</td></tr>
              : visible.map((r,i) => (
                <tr key={r.id} style={{ borderBottom: '1px solid rgba(139,92,246,0.08)' }} className="hover:bg-[#1f2460] transition-colors">
                  <td className={td} style={{ color: '#a0a8d0' }}>{i+1}</td>
                  <td className={td} style={{ color: '#e8e4ff' }}>{r.deliver_name}</td>
                  <td className={td} style={{ color: '#a0a8d0' }}>{r.payment_date}</td>
                  <td className={td} style={{ color: '#f87171', fontWeight: 600 }}>Rs {parseFloat(r.amount).toLocaleString()}</td>
                  <td className={td} style={{ color: '#a0a8d0' }}>{r.description || '—'}</td>
                  <td className={td}>
                    <button onClick={() => del(r.id)} className="p-1 rounded" style={{ color: '#fb7185' }}><Trash2 size={13} /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

// ════════════════════════════════════════════════════════════════
// MARKETING EXPENSES
// ════════════════════════════════════════════════════════════════
function MarketingTab() {
  const empty = {
    expense_date: new Date().toISOString().slice(0,10),
    expenses_type: '', product_id: '', description: '', amount: '',
  }
  const [rows, setRows]     = useState([])
  const [products, setProducts] = useState([])
  const [form, setForm]     = useState(empty)
  const [loading, setLoading] = useState(false)
  const [saving, setSaving]   = useState(false)
  const [search, setSearch]   = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [r, p] = await Promise.all([
        api.get('/seller/finance/marketing'),
        api.get('/seller/products'),
      ])
      setRows(r.data || [])
      setProducts(p.data?.data || p.data || [])
    } catch { toast.error('Failed to load') }
    finally { setLoading(false) }
  }, [])

  useEffect(() => { load() }, [load])

  const setF = (k,v) => setForm(f => ({ ...f, [k]: v }))

  const save = async () => {
    if (!form.expenses_type || !form.amount) { toast.error('Type and amount required'); return }
    setSaving(true)
    try {
      await api.post('/seller/finance/marketing', form)
      toast.success('Saved')
      setForm(empty); load()
    } catch (e) { toast.error(e?.response?.data?.message || 'Failed') }
    finally { setSaving(false) }
  }

  const del = async (id) => {
    if (!confirm('Delete this entry?')) return
    try { await api.delete(`/seller/finance/marketing/${id}`); toast.success('Deleted'); load() }
    catch { toast.error('Failed') }
  }

  const filteredProducts = search
    ? products.filter(p => p.name?.toLowerCase().includes(search.toLowerCase()) || p.item_code?.toLowerCase().includes(search.toLowerCase()))
    : products

  const total = rows.reduce((s, r) => s + parseFloat(r.amount || 0), 0)

  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-xl p-4" style={formCard}>
        <h3 className="text-sm font-semibold mb-3" style={{ color: '#e8e4ff' }}>Add Marketing Expense</h3>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 items-end">
          <div>
            <label className="block text-xs mb-1" style={{ color: '#a0a8d0' }}>Date *</label>
            <input type="date" value={form.expense_date} onChange={e => setF('expense_date', e.target.value)} className={inp} />
          </div>
          <div>
            <label className="block text-xs mb-1" style={{ color: '#a0a8d0' }}>Expenses Type *</label>
            <select value={form.expenses_type} onChange={e => setF('expenses_type', e.target.value)} className={inp}>
              <option value="">Select Type...</option>
              {MARKETING_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs mb-1" style={{ color: '#a0a8d0' }}>Item Code</label>
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search item..." className={inp} style={{ marginBottom: 4 }} />
            <select value={form.product_id} onChange={e => setF('product_id', e.target.value)} className={inp}>
              <option value="">Select Item...</option>
              {filteredProducts.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs mb-1" style={{ color: '#a0a8d0' }}>Description</label>
            <input value={form.description} onChange={e => setF('description', e.target.value)} placeholder="Description" className={inp} />
          </div>
          <div>
            <label className="block text-xs mb-1" style={{ color: '#a0a8d0' }}>Amount *</label>
            <input type="number" value={form.amount} onChange={e => setF('amount', e.target.value)} placeholder="0.00" className={inp} />
          </div>
          <div>
            <button onClick={save} disabled={saving}
              className="w-full px-4 py-2 rounded text-white text-sm font-bold disabled:opacity-50"
              style={{ background: 'linear-gradient(135deg,#10b981,#059669)' }}>
              {saving ? 'SAVING...' : 'SAVE'}
            </button>
          </div>
        </div>
      </div>

      <div className="rounded-xl overflow-hidden" style={formCard}>
        <div className="px-4 py-3 border-b flex items-center justify-between" style={{ borderColor: 'rgba(139,92,246,0.15)' }}>
          <span className="text-sm font-semibold" style={{ color: '#e8e4ff' }}>Marketing Expenses</span>
          <div className="flex items-center gap-3">
            <span className="text-xs font-bold px-3 py-1 rounded-full" style={{ background: 'rgba(239,68,68,0.15)', color: '#f87171' }}>
              Total: Rs {total.toLocaleString(undefined,{minimumFractionDigits:2})}
            </span>
            <button onClick={() => csvExport(
              ['Date','Type','Item','Description','Amount'],
              rows.map(r => [r.expense_date, r.expenses_type, r.product?.name || '—', r.description, r.amount]),
              'marketing.csv'
            )} className="flex items-center gap-1 px-2 py-1 rounded text-xs" style={{ background: 'rgba(16,185,129,0.12)', color: '#34d399' }}>
              <Download size={11} /> Export
            </button>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr>
                {['#','Item','Expenses Type','Description','Amount','Created Date','Actions'].map(h => (
                  <th key={h} className={th} style={{ color: '#7c3aed', borderColor: 'rgba(139,92,246,0.15)', background: 'rgba(124,58,237,0.05)' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? <tr><td colSpan={7} className="text-center py-8 text-xs" style={{ color: '#6870a0' }}>Loading...</td></tr>
              : rows.length === 0 ? <tr><td colSpan={7} className="text-center py-8 text-xs" style={{ color: '#6870a0' }}>No marketing expenses yet.</td></tr>
              : rows.map((r,i) => (
                <tr key={r.id} style={{ borderBottom: '1px solid rgba(139,92,246,0.08)' }} className="hover:bg-[#1f2460] transition-colors">
                  <td className={td} style={{ color: '#a0a8d0' }}>{i+1}</td>
                  <td className={td} style={{ color: '#e8e4ff' }}>{r.product?.name || '—'}</td>
                  <td className={td} style={{ color: '#c4b5fd' }}>{r.expenses_type}</td>
                  <td className={td} style={{ color: '#a0a8d0' }}>{r.description || '—'}</td>
                  <td className={td} style={{ color: '#f87171', fontWeight: 600 }}>Rs {parseFloat(r.amount).toLocaleString()}</td>
                  <td className={td} style={{ color: '#a0a8d0' }}>{r.expense_date}</td>
                  <td className={td}>
                    <button onClick={() => del(r.id)} className="p-1 rounded" style={{ color: '#fb7185' }}><Trash2 size={13} /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

// ════════════════════════════════════════════════════════════════
// MAIN Finance component
// ════════════════════════════════════════════════════════════════
export default function Finance() {
  const location = useLocation()
  const navigate = useNavigate()
  const deriveTabKey = useCallback((pathname) => {
    if (pathname.endsWith('/finance/cod-ongoing')) {
      return 'seller-ongoing'
    }

    const activeKey = SUBCATEGORIES.find(s => pathname.endsWith(`/finance/${s.key}`))?.key
      || pathname.split('/').pop()
      || 'expenses'

    return SUBCATEGORIES.some(s => s.key === activeKey) ? activeKey : 'expenses'
  }, [])
  const [activeKey, setActiveKey] = useState(() => deriveTabKey(location.pathname))

  const openTab = useCallback((key) => {
    if (!SUBCATEGORIES.some(s => s.key === key)) return
    setActiveKey(key)
    navigate(`/seller/finance/${key}`)
  }, [navigate])

  useEffect(() => {
    setActiveKey(deriveTabKey(location.pathname))
  }, [deriveTabKey, location.pathname])

  return (
    <DashboardLayout>
      <div className="flex flex-col gap-4">
        {/* Sub-nav tabs */}
        <div className="overflow-x-auto border-b" style={{ borderColor: 'rgba(139,92,246,0.15)' }}>
          <div className="flex gap-1 px-4 pt-4 min-w-max">
          {SUBCATEGORIES.map(s => (
            <button key={s.key} type="button" onClick={() => openTab(s.key)}
                className="px-4 py-2 text-sm font-semibold rounded-t-lg whitespace-nowrap"
              style={activeKey === s.key
                ? { background: 'linear-gradient(135deg,#7c3aed,#4f46e5)', color: '#fff' }
                : { color: '#a0a8d0', background: 'rgba(139,92,246,0.08)' }}>
              {s.label}
            </button>
          ))}
          </div>
        </div>

        <div className="px-4 pb-6">
          {activeKey === 'expenses'         && <ExpensesTab />}
          {activeKey === 'seller-ongoing'   && <CodTab mode="ongoing" />}
          {activeKey === 'cod-received'     && <CodTab mode="received" />}
          {activeKey === 'cod-pending'      && <CodTab mode="pending" />}
          {activeKey === 'general-payments' && <GeneralPaymentsTab />}
          {activeKey === 'marketing'        && <MarketingTab />}
        </div>
      </div>
    </DashboardLayout>
  )
}

