import { useState, useEffect } from 'react'
import { Link, useLocation } from 'react-router-dom'
import api from '@/services/api'
import DashboardLayout from '@/components/layout/DashboardLayout'
import toast from 'react-hot-toast'
import { Upload, Download, Edit, Save, X, ToggleLeft, ToggleRight } from 'lucide-react'

const TABS = [
  { label: 'Products Management', to: '/seller/inventory' },
  { label: 'GRN',                 to: '/seller/inventory/grn' },
  { label: 'Order Returns / Exchange', to: '/seller/inventory/returns' },
]

const empty = { item_code: '', name: '', description: '', selling_price: '', actual_price: '', quantity: '', active: true }

export default function Inventory() {
  const location = useLocation()
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(false)
  const [form, setForm] = useState(empty)
  const [editId, setEditId] = useState(null)
  const [saving, setSaving] = useState(false)

  const load = async () => {
    setLoading(true)
    try {
      const r = await api.get('/seller/products')
      setProducts(r.data.data || r.data)
    } catch (e) { toast.error('Failed to load products') }
    finally { setLoading(false) }
  }

  useEffect(() => { load() }, [])

  const setField = (k, v) => setForm(f => ({ ...f, [k]: v }))

  const save = async () => {
    if (!form.name) { toast.error('Name is required'); return }
    setSaving(true)
    try {
      if (editId) {
        await api.put(`/seller/products/${editId}`, form)
        toast.success('Product updated')
      } else {
        await api.post('/seller/products', form)
        toast.success('Product added')
      }
      setForm(empty); setEditId(null); load()
    } catch (e) {
      toast.error(e?.response?.data?.message || 'Failed')
    } finally { setSaving(false) }
  }

  const startEdit = (p) => {
    setEditId(p.id)
    setForm({ item_code: p.item_code || '', name: p.name || '', description: p.description || '',
      selling_price: p.selling_price || '', actual_price: p.actual_price || '',
      quantity: p.quantity || '', active: p.active ?? true })
  }

  const cancelEdit = () => { setEditId(null); setForm(empty) }

  const exportCSV = () => {
    const h = ['Item Code','Name','Description','Selling Price','Actual Price','Quantity','Status']
    const rows = products.map(p => [p.item_code, p.name, p.description, p.selling_price, p.actual_price, p.quantity, p.active ? 'Active' : 'Inactive'])
    const csv = [h, ...rows].map(r => r.map(c => `"${c ?? ''}"`).join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv' })
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'products.csv'; a.click()
  }

  const inp = 'bg-slate-800 border border-white/10 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-violet-500 w-full'
  const th = 'px-3 py-2 text-left text-[11px] font-semibold text-slate-400 uppercase tracking-wide whitespace-nowrap border-b border-white/5 bg-slate-900/40'
  const td = 'px-3 py-2 text-[11px] text-slate-300 whitespace-nowrap'

  return (
    <DashboardLayout>
    <div className="flex flex-col gap-4">
      {/* Sub-menu tabs */}
      <div className="flex gap-1 px-6 pt-6 border-b border-white/5">
        {TABS.map(t => (
          <Link key={t.to} to={t.to}
            className={`px-4 py-2 text-sm font-medium rounded-t-xl transition-colors ${
              location.pathname === t.to
                ? 'bg-violet-600 text-white'
                : 'text-slate-400 bg-white/5 hover:text-slate-200 hover:bg-white/10'
            }`}>
            {t.label}
          </Link>
        ))}
      </div>

      {/* Top action bar + Form */}
      <div className="px-6">
        <div className="flex items-center justify-between mb-4">
          <label className="flex items-center gap-2 px-4 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-xs font-medium cursor-pointer">
            <Upload size={13} /> UPLOAD
            <input type="file" accept=".xlsx,.csv" className="hidden" onChange={() => toast('Bulk upload coming soon')} />
          </label>
          <button onClick={exportCSV} className="flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-700 hover:bg-slate-600 text-white text-xs font-medium">
            <Download size={13} /> EXPORT
          </button>
        </div>

        {/* Inline form */}
        <div className="rounded-xl p-4 mb-4 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-7 gap-3 items-end"
             style={{ background: 'var(--color-card)', border: '1px solid rgba(255,255,255,0.05)' }}>
          <div>
            <label className="text-[10px] text-slate-400 mb-1 block">Item Code / Name</label>
            <input value={form.item_code} onChange={e => setField('item_code', e.target.value)} placeholder="Item Code" className={inp} />
          </div>
          <div>
            <label className="text-[10px] text-slate-400 mb-1 block">Name</label>
            <input value={form.name} onChange={e => setField('name', e.target.value)} placeholder="Product Name" className={inp} />
          </div>
          <div>
            <label className="text-[10px] text-slate-400 mb-1 block">Description / Warranty</label>
            <input value={form.description} onChange={e => setField('description', e.target.value)} placeholder="Description" className={inp} />
          </div>
          <div>
            <label className="text-[10px] text-slate-400 mb-1 block">Selling Price</label>
            <input type="number" value={form.selling_price} onChange={e => setField('selling_price', e.target.value)} placeholder="0.00" className={inp} />
          </div>
          <div>
            <label className="text-[10px] text-slate-400 mb-1 block">Actual Price</label>
            <input type="number" value={form.actual_price} onChange={e => setField('actual_price', e.target.value)} placeholder="0.00" className={inp} />
          </div>
          <div>
            <label className="text-[10px] text-slate-400 mb-1 block">Quantity</label>
            <input type="number" value={form.quantity} onChange={e => setField('quantity', e.target.value)} placeholder="0" className={inp} />
          </div>
          <div className="flex flex-col gap-2">
            <label className="text-[10px] text-slate-400 mb-1 block">Status</label>
            <div className="flex items-center gap-2">
              <button onClick={() => setField('active', !form.active)} className="flex items-center gap-1.5 text-sm">
                {form.active
                  ? <ToggleRight size={22} className="text-green-400" />
                  : <ToggleLeft size={22} className="text-slate-500" />}
                <span className={form.active ? 'text-green-400 text-xs' : 'text-slate-500 text-xs'}>
                  {form.active ? 'Active' : 'Inactive'}
                </span>
              </button>
            </div>
            <div className="flex gap-1">
              <button onClick={save} disabled={saving}
                className="flex-1 flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-xs font-medium disabled:opacity-50">
                <Save size={12} /> {saving ? '...' : 'SAVE'}
              </button>
              {editId && (
                <button onClick={cancelEdit} className="px-2 py-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-slate-300">
                  <X size={12} />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="px-6 pb-6">
        <div className="rounded-xl overflow-hidden" style={{ background: 'var(--color-card)', border: '1px solid rgba(255,255,255,0.05)' }}>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px]">
              <thead>
                <tr>
                  <th className={th}>Item Code / Name</th>
                  <th className={th}>Description / Warranty</th>
                  <th className={th}>Selling Price</th>
                  <th className={th}>Actual Price</th>
                  <th className={th}>Quantity</th>
                  <th className={th}>Status</th>
                  <th className={th}>Action</th>
                </tr>
              </thead>
              <tbody>
                {loading && <tr><td colSpan={7} className="text-center py-8 text-slate-500 text-sm">Loading...</td></tr>}
                {!loading && products.length === 0 && <tr><td colSpan={7} className="text-center py-8 text-slate-500 text-sm">No products found.</td></tr>}
                {!loading && products.map(p => (
                  <tr key={p.id} className="border-t border-white/5 hover:bg-white/[0.02] transition-colors">
                    <td className={td}>
                      <div className="font-medium text-white text-xs">{p.name}</div>
                      <div className="text-slate-500 text-[10px]">{p.item_code || '-'}</div>
                    </td>
                    <td className={td + ' max-w-[180px]'}><span className="block truncate">{p.description || '-'}</span></td>
                    <td className={td}>Rs {p.selling_price || '-'}</td>
                    <td className={td}>Rs {p.actual_price || '-'}</td>
                    <td className={td}>{p.quantity}</td>
                    <td className={td}>
                      <span className={`inline-block px-2 py-0.5 rounded border text-[10px] font-bold ${
                        p.active
                          ? 'bg-green-500/20 text-green-300 border-green-500/30'
                          : 'bg-slate-500/20 text-slate-400 border-slate-500/30'
                      }`}>
                        {p.active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className={td}>
                      <button onClick={() => startEdit(p)}
                        className="px-3 py-1 rounded bg-red-600 hover:bg-red-500 text-white text-[10px] font-bold">
                        EDIT
                      </button>
                    </td>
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
