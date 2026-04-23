import { useState, useEffect, useCallback } from 'react'
import { useParams, useNavigate, Link, useLocation } from 'react-router-dom'
import api from '@/services/api'
import DashboardLayout from '@/components/layout/DashboardLayout'
import toast from 'react-hot-toast'
import { Trash2, Pencil, Download, Plus, X, Check } from 'lucide-react'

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
// COD PAYMENTS (Received / Pending)
// ════════════════════════════════════════════════════════════════
function CodTab({ mode }) {
  const [rows, setRows]   = useState([])
  const [loading, setLoading] = useState(false)
  const [perPage, setPerPage] = useState(25)
  const [page, setPage]   = useState(1)
  const [total, setTotal] = useState(0)

  const load = useCallback(async () => {
    setLoading(true)
    const endpoint = mode === 'received' ? '/seller/finance/cod-received' : '/seller/finance/cod-pending'
    try {
      const r = await api.get(endpoint, { params: { page, per_page: perPage } })
      const d = r.data
      setRows(d.data || d || [])
      setTotal(d.total || (d.data || d || []).length)
    } catch { toast.error('Failed to load COD data') }
    finally { setLoading(false) }
  }, [mode, page, perPage])

  useEffect(() => { load() }, [load])

  const togglePaid = async (row) => {
    const endpoint = row.payment_status === 'paid'
      ? `/seller/finance/cod/${row.id}/unpaid`
      : `/seller/finance/cod/${row.id}/paid`
    try { await api.patch(endpoint); toast.success('Updated'); load() }
    catch { toast.error('Failed') }
  }

  const exportData = () => {
    csvExport(
      ['Waybill ID','Order Number','Customer','Address','Phone 1','Phone 2','COD Amount','Del Charge','Deliver','Status'],
      rows.map(r => [r.waybill_number, r.order_number || r.id, r.customer_name, r.customer_address, r.customer_phone, r.customer_phone_2, r.cod_amount, r.delivery_charge, r.deliver_name, r.payment_status]),
      `cod_${mode}_${Date.now()}.csv`
    )
  }

  const totalCod = rows.reduce((s, r) => s + parseFloat(r.cod_amount || 0), 0)

  return (
    <div className="rounded-xl overflow-hidden" style={formCard}>
      <div className="px-4 py-3 border-b flex flex-wrap items-center gap-3" style={{ borderColor: 'rgba(139,92,246,0.15)' }}>
        <span className="text-sm font-semibold" style={{ color: '#e8e4ff' }}>
          {mode === 'received' ? 'COD Payments Received' : 'COD Payments Pending'}
        </span>
        <div className="ml-auto flex items-center gap-3">
          <span className="text-xs font-bold px-3 py-1 rounded-full"
            style={{ background: mode === 'received' ? 'rgba(16,185,129,0.15)' : 'rgba(239,68,68,0.15)', color: mode === 'received' ? '#34d399' : '#f87171' }}>
            Total: Rs {totalCod.toLocaleString(undefined,{minimumFractionDigits:2})}
          </span>
          <div className="flex items-center gap-1 text-xs" style={{ color: '#a0a8d0' }}>
            Per Page:
            <select value={perPage} onChange={e=>{setPerPage(Number(e.target.value));setPage(1)}} className="ml-1 rounded px-2 py-1 text-xs">
              {[10,25,50,100].map(n=><option key={n}>{n}</option>)}
            </select>
          </div>
          <button onClick={exportData} className="flex items-center gap-1 px-2 py-1 rounded text-xs"
            style={{ background: 'rgba(16,185,129,0.12)', color: '#34d399' }}>
            <Download size={11} /> Export
          </button>
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr>
              {['Paid Date','Waybill ID','Order #','Customer','Address','Phone 1','Phone 2','COD Amt','Del Charge','Deliver','Status','Action'].map(h => (
                <th key={h} className={th} style={{ color: '#7c3aed', borderColor: 'rgba(139,92,246,0.15)', background: 'rgba(124,58,237,0.05)' }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? <tr><td colSpan={12} className="text-center py-8 text-xs" style={{ color: '#6870a0' }}>Loading...</td></tr>
            : rows.length === 0 ? <tr><td colSpan={12} className="text-center py-8 text-xs" style={{ color: '#6870a0' }}>No records found.</td></tr>
            : rows.map((r) => (
              <tr key={r.id} style={{ borderBottom: '1px solid rgba(139,92,246,0.08)' }} className="hover:bg-[#1f2460] transition-colors">
                <td className={td} style={{ color: '#a0a8d0' }}>{r.updated_at?.slice(0,10) || '—'}</td>
                <td className={td} style={{ color: '#c4b5fd' }}>{r.waybill_number}</td>
                <td className={td} style={{ color: '#e8e4ff' }}>{r.order_number || `#${r.id}`}</td>
                <td className={td} style={{ color: '#e8e4ff' }}>{r.customer_name}</td>
                <td className={td} style={{ color: '#a0a8d0' }}>{r.customer_address || '—'}</td>
                <td className={td} style={{ color: '#a0a8d0' }}>{r.customer_phone}</td>
                <td className={td} style={{ color: '#a0a8d0' }}>{r.customer_phone_2 || '—'}</td>
                <td className={td} style={{ color: '#34d399', fontWeight: 600 }}>Rs {parseFloat(r.cod_amount||0).toLocaleString()}</td>
                <td className={td} style={{ color: '#a0a8d0' }}>{r.delivery_charge || '—'}</td>
                <td className={td} style={{ color: '#e8e4ff' }}>{r.deliver_name || '—'}</td>
                <td className={td}>
                  <span className="px-2 py-0.5 rounded-full text-xs font-bold"
                    style={r.payment_status === 'paid'
                      ? { background: 'rgba(16,185,129,0.15)', color: '#34d399' }
                      : { background: 'rgba(239,68,68,0.15)', color: '#f87171' }}>
                    {r.payment_status || 'unpaid'}
                  </span>
                </td>
                <td className={td}>
                  <button onClick={() => togglePaid(r)}
                    className="flex items-center gap-1 px-2 py-1 rounded text-xs font-bold"
                    style={r.payment_status === 'paid'
                      ? { background: 'rgba(239,68,68,0.15)', color: '#f87171' }
                      : { background: 'rgba(16,185,129,0.15)', color: '#34d399' }}>
                    {r.payment_status === 'paid' ? <><X size={10} /> NOT PAID</> : <><Check size={10} /> PAID</>}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {/* Pagination */}
      {total > perPage && (
        <div className="px-4 py-3 flex items-center justify-between border-t" style={{ borderColor: 'rgba(139,92,246,0.15)' }}>
          <span className="text-xs" style={{ color: '#6870a0' }}>Showing {((page-1)*perPage)+1}–{Math.min(page*perPage, total)} of {total}</span>
          <div className="flex gap-2">
            <button disabled={page===1} onClick={() => setPage(p=>p-1)}
              className="px-3 py-1 rounded text-xs disabled:opacity-40"
              style={{ background: 'rgba(124,58,237,0.15)', color: '#c4b5fd' }}>Prev</button>
            <button disabled={page*perPage>=total} onClick={() => setPage(p=>p+1)}
              className="px-3 py-1 rounded text-xs disabled:opacity-40"
              style={{ background: 'rgba(124,58,237,0.15)', color: '#c4b5fd' }}>Next</button>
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
  const navigate  = useNavigate()

  // Derive active tab from URL
  const activeKey = SUBCATEGORIES.find(s => location.pathname.endsWith(`/finance/${s.key}`))?.key
    || location.pathname.split('/').pop()
    || 'expenses'

  const validKey = SUBCATEGORIES.some(s => s.key === activeKey) ? activeKey : 'expenses'

  return (
    <DashboardLayout>
      <div className="flex flex-col gap-4">
        {/* Sub-nav tabs */}
        <div className="overflow-x-auto border-b" style={{ borderColor: 'rgba(139,92,246,0.15)' }}>
          <div className="flex gap-1 px-4 pt-4 min-w-max">
          {SUBCATEGORIES.map(s => (
            <Link key={s.key} to={`/seller/finance/${s.key}`}
              className="px-4 py-2 text-xs font-semibold rounded-t-lg transition-colors whitespace-nowrap"
              style={validKey === s.key
                ? { background: 'linear-gradient(135deg,#7c3aed,#4f46e5)', color: '#fff' }
                : { color: '#a0a8d0', background: 'rgba(139,92,246,0.08)' }}>
              {s.label}
            </Link>
          ))}
          </div>
        </div>

        <div className="px-4 pb-6">
          {validKey === 'expenses'         && <ExpensesTab />}
          {validKey === 'cod-received'     && <CodTab mode="received" />}
          {validKey === 'cod-pending'      && <CodTab mode="pending" />}
          {validKey === 'general-payments' && <GeneralPaymentsTab />}
          {validKey === 'marketing'        && <MarketingTab />}
        </div>
      </div>
    </DashboardLayout>
  )
}

