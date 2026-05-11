import { useState, useEffect } from 'react'
import { Link, useLocation } from 'react-router-dom'
import api from '@/services/api'
import DashboardLayout from '@/components/layout/DashboardLayout'
import toast from 'react-hot-toast'
import { Trash2, Download, Truck } from 'lucide-react'

const TABS = [
  { label: 'Products Management', to: '/seller/inventory' },
  { label: 'GRN',                 to: '/seller/inventory/grn' },
  { label: 'Order Returns / Exchange', to: '/seller/inventory/returns' },
]

const tabStyle = (isActive, label) => {
  if (!isActive) {
    return { color: '#a0a8d0', background: 'rgba(139,92,246,0.08)' }
  }

  if (label === 'GRN') {
    return { background: 'linear-gradient(135deg,#312e81,#5b21b6)', color: '#ffffff' }
  }

  return { background: 'linear-gradient(135deg,#7c3aed,#4f46e5)', color: '#ffffff' }
}

const emptyForm = {
  product_id: '', grn_date: new Date().toISOString().slice(0,10),
  selling_value: '', actual_value: '', quantity: '', description: '',
}

export default function GRN() {
  const location = useLocation()
  const [products, setProducts] = useState([])
  const [grns, setGrns]         = useState([])
  const [todayGrns, setTodayGrns] = useState([])
  const [loading, setLoading]   = useState(false)
  const [form, setForm]         = useState(emptyForm)
  const [saving, setSaving]     = useState(false)
  const [selectedProduct, setSelectedProduct] = useState(null)

  const load = async () => {
    setLoading(true)
    try {
      const [pRes, gRes, tRes] = await Promise.all([
        api.get('/seller/products'),
        api.get('/seller/grns'),
        api.get('/seller/grn/today'),
      ])
      setProducts(pRes.data?.data || pRes.data || [])
      setGrns(gRes.data?.data || gRes.data || [])
      setTodayGrns(Array.isArray(tRes.data) ? tRes.data : tRes.data?.data || [])
    } catch { toast.error('Failed to load data') }
    finally { setLoading(false) }
  }

  useEffect(() => { load() }, [])

  const setField = (k, v) => setForm(f => ({ ...f, [k]: v }))

  const handleProductChange = (pid) => {
    setField('product_id', pid)
    const p = products.find(x => String(x.id) === String(pid))
    setSelectedProduct(p || null)
    if (p) {
      setField('selling_value', p.selling_price ?? p.price ?? '')
      setField('actual_value', p.actual_price ?? p.cost_price ?? '')
    }
  }

  const save = async () => {
    if (!form.product_id) { toast.error('Please select an item'); return }
    if (!form.quantity)   { toast.error('Quantity required'); return }
    setSaving(true)
    try {
      await api.post('/seller/grn', form)
      toast.success('GRN saved')
      setForm(emptyForm); setSelectedProduct(null); load()
    } catch (e) { toast.error(e?.response?.data?.message || 'Failed') }
    finally { setSaving(false) }
  }

  const del = async (id) => {
    if (!confirm('Delete this GRN record?')) return
    try { await api.delete(`/seller/grn/${id}`); toast.success('Deleted'); load() }
    catch { toast.error('Failed to delete') }
  }

  const exportCSV = () => {
    const headers = ['#','GRN Code','Item Code','GRN Date','Selling Value','Actual Value','Quantity','Description']
    const rows = grns.map((g,i) => [i+1, g.grn_code||`GRN-${g.id}`, g.product?.name||g.item_code, g.grn_date, g.selling_value, g.actual_value, g.quantity, g.description])
    const csv = [headers,...rows].map(r => r.map(c=>`"${c??''}"`).join(',')).join('\n')
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([csv],{type:'text/csv'}))
    a.download = `grn_${Date.now()}.csv`; a.click()
  }

  const inp = 'w-full rounded px-3 py-2 text-sm focus:outline-none'
  const th  = 'px-3 py-2 text-left text-xs font-semibold whitespace-nowrap border-b'
  const td  = 'px-3 py-2 text-xs whitespace-nowrap'

  return (
    <DashboardLayout>
      <div className="flex flex-col gap-4">
        {/* Sub-menu tabs */}
        <div className="flex gap-1 px-6 pt-4 border-b" style={{ borderColor: 'rgba(139,92,246,0.15)' }}>
          {TABS.map(t => (
            <Link key={t.to} to={t.to}
              className="px-4 py-2 text-sm font-medium rounded-t-lg"
              style={tabStyle(location.pathname === t.to, t.label)}>
              {t.label}
            </Link>
          ))}
        </div>

        <div className="px-4 pb-6">
          {/* Add GRN Form */}
          <div className="rounded-xl p-4 mb-4" style={{ background: 'var(--color-card)', border: '1px solid rgba(139,92,246,0.18)' }}>
            <h3 className="text-sm font-semibold mb-3 flex items-center gap-2" style={{ color: '#e8e4ff' }}>
              <Truck size={15} style={{ color: '#a78bfa' }} /> Add New GRN
            </h3>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-7 gap-3 items-end">
              <div className="lg:col-span-2">
                <label className="block text-xs mb-1" style={{ color: '#a0a8d0' }}>Item Code *</label>
                <select value={form.product_id} onChange={e => handleProductChange(e.target.value)} className={inp}>
                  <option value="">Select a Product...</option>
                  {products.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs mb-1" style={{ color: '#a0a8d0' }}>GRN Date *</label>
                <input type="date" value={form.grn_date} onChange={e => setField('grn_date', e.target.value)} className={inp} />
              </div>
              <div>
                <label className="block text-xs mb-1" style={{ color: '#a0a8d0' }}>Selling Value</label>
                <input type="number" value={form.selling_value} onChange={e => setField('selling_value', e.target.value)} placeholder="0.00" className={inp} />
              </div>
              <div>
                <label className="block text-xs mb-1" style={{ color: '#a0a8d0' }}>Actual Value</label>
                <input type="number" value={form.actual_value} onChange={e => setField('actual_value', e.target.value)} placeholder="0.00" className={inp} />
              </div>
              <div>
                <label className="block text-xs mb-1" style={{ color: '#a0a8d0' }}>Quantity *</label>
                <input type="number" value={form.quantity} onChange={e => setField('quantity', e.target.value)} placeholder="0" className={inp} />
              </div>
              <div>
                <label className="block text-xs mb-1" style={{ color: '#a0a8d0' }}>Description</label>
                <input value={form.description} onChange={e => setField('description', e.target.value)} placeholder="Description" className={inp} />
              </div>
              <div className="flex items-end">
                <button onClick={save} disabled={saving}
                  className="w-full px-4 py-2 rounded text-white text-sm font-bold disabled:opacity-50 transition-all"
                  style={{ background: 'linear-gradient(135deg,#10b981,#059669)' }}>
                  {saving ? 'SAVING...' : 'SAVE'}
                </button>
              </div>
            </div>
          </div>

          {/* Two-panel layout */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Left: Available Quantity */}
            <div className="rounded-xl overflow-hidden" style={{ background: 'var(--color-card)', border: '2px solid rgba(245,158,11,0.35)' }}>
              <div className="px-4 py-3 border-b flex items-center gap-2"
                style={{ borderColor: 'rgba(245,158,11,0.20)', background: 'rgba(245,158,11,0.06)' }}>
                <Truck size={14} style={{ color: '#fbbf24' }} />
                <span className="text-sm font-semibold" style={{ color: '#fbbf24' }}>
                  Available Quantity in Selected Item
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr>
                      {['Item Name','Description','Selling Price','Actual Value','Quantity'].map(h => (
                        <th key={h} className={th} style={{ color: '#7c3aed', borderColor: 'rgba(139,92,246,0.15)', background: 'rgba(124,58,237,0.06)' }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {selectedProduct ? (
                      <tr style={{ borderBottom: '1px solid rgba(139,92,246,0.10)' }}>
                        <td className={td} style={{ color: '#e8e4ff' }}>{selectedProduct.name}</td>
                        <td className={td} style={{ color: '#a0a8d0' }}>{selectedProduct.description || '—'}</td>
                        <td className={td} style={{ color: '#e8e4ff' }}>{selectedProduct.selling_price ?? selectedProduct.price ?? '—'}</td>
                        <td className={td} style={{ color: '#e8e4ff' }}>{selectedProduct.actual_price ?? '—'}</td>
                        <td className={td}>
                          <span className="px-2 py-0.5 rounded-full text-xs font-bold"
                            style={{ background: 'rgba(16,185,129,0.15)', color: '#34d399' }}>
                            {selectedProduct.quantity ?? 0}
                          </span>
                        </td>
                      </tr>
                    ) : (
                      <tr><td colSpan={5} className="text-center py-8 text-xs" style={{ color: '#6870a0' }}>
                        Select a product to see available quantity
                      </td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Right: Today GRN */}
            <div className="rounded-xl overflow-hidden" style={{ background: 'var(--color-card)', border: '2px solid rgba(79,70,229,0.30)' }}>
              <div className="px-4 py-3 border-b flex items-center justify-between"
                style={{ borderColor: 'rgba(79,70,229,0.15)', background: 'rgba(79,70,229,0.06)' }}>
                <div className="flex items-center gap-2">
                  <Truck size={14} style={{ color: '#818cf8' }} />
                  <span className="text-sm font-semibold" style={{ color: '#818cf8' }}>Today GRN</span>
                </div>
                <button onClick={exportCSV}
                  className="flex items-center gap-1 px-2 py-1 rounded text-xs font-medium"
                  style={{ background: 'rgba(16,185,129,0.12)', color: '#34d399' }}>
                  <Download size={11} /> Export
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr>
                      {['#','GRN Code','Item Code','GRN Date','Selling Value','Actual Value','Quantity','Description'].map(h => (
                        <th key={h} className={th} style={{ color: '#7c3aed', borderColor: 'rgba(139,92,246,0.15)', background: 'rgba(124,58,237,0.06)' }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {loading ? (
                      <tr><td colSpan={8} className="text-center py-6 text-xs" style={{ color: '#6870a0' }}>Loading...</td></tr>
                    ) : todayGrns.length === 0 ? (
                      <tr><td colSpan={8} className="text-center py-6 text-xs" style={{ color: '#6870a0' }}>No GRNs today.</td></tr>
                    ) : todayGrns.map((g, i) => (
                      <tr key={g.id} style={{ borderBottom: '1px solid rgba(139,92,246,0.08)' }} className="hover:bg-[#1f2460] transition-colors">
                        <td className={td} style={{ color: '#a0a8d0' }}>{i+1}</td>
                        <td className={td} style={{ color: '#c4b5fd' }}>{g.grn_code || `GRN-${g.id}`}</td>
                        <td className={td} style={{ color: '#e8e4ff' }}>{g.product?.name || g.item_code}</td>
                        <td className={td} style={{ color: '#a0a8d0' }}>{g.grn_date?.slice(0,10)}</td>
                        <td className={td} style={{ color: '#e8e4ff' }}>{g.selling_value}</td>
                        <td className={td} style={{ color: '#e8e4ff' }}>{g.actual_value}</td>
                        <td className={td} style={{ color: '#34d399' }}>{g.quantity}</td>
                        <td className={td} style={{ color: '#a0a8d0' }}>{g.description || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* All GRN History */}
          <div className="mt-4 rounded-xl overflow-hidden" style={{ background: 'var(--color-card)', border: '1px solid rgba(139,92,246,0.18)' }}>
            <div className="px-4 py-3 border-b" style={{ borderColor: 'rgba(139,92,246,0.15)' }}>
              <span className="text-sm font-semibold" style={{ color: '#e8e4ff' }}>All GRN History</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr>
                    {['#','Item Name','GRN Date','Selling Value','Actual Value','Quantity','Description','Actions'].map(h => (
                      <th key={h} className={th} style={{ color: '#7c3aed', borderColor: 'rgba(139,92,246,0.15)', background: 'rgba(124,58,237,0.06)' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr><td colSpan={8} className="text-center py-8 text-xs" style={{ color: '#6870a0' }}>Loading...</td></tr>
                  ) : grns.length === 0 ? (
                    <tr><td colSpan={8} className="text-center py-8 text-xs" style={{ color: '#6870a0' }}>No GRN records yet.</td></tr>
                  ) : grns.map((g, i) => (
                    <tr key={g.id} style={{ borderBottom: '1px solid rgba(139,92,246,0.08)' }} className="hover:bg-[#1f2460] transition-colors">
                      <td className={td} style={{ color: '#a0a8d0' }}>{i+1}</td>
                      <td className={td} style={{ color: '#e8e4ff' }}>{g.product?.name || g.item_code}</td>
                      <td className={td} style={{ color: '#a0a8d0' }}>{g.grn_date?.slice(0,10)}</td>
                      <td className={td} style={{ color: '#e8e4ff' }}>{g.selling_value}</td>
                      <td className={td} style={{ color: '#e8e4ff' }}>{g.actual_value}</td>
                      <td className={td}>
                        <span className="px-2 py-0.5 rounded-full text-xs font-bold"
                          style={{ background: 'rgba(16,185,129,0.15)', color: '#34d399' }}>
                          {g.quantity}
                        </span>
                      </td>
                      <td className={td} style={{ color: '#a0a8d0' }}>{g.description || '—'}</td>
                      <td className={td}>
                        <button onClick={() => del(g.id)} className="p-1 rounded transition-colors" style={{ color: '#fb7185' }}>
                          <Trash2 size={13} />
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
