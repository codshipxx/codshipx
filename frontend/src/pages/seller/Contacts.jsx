import { useState, useEffect, useCallback } from 'react'
import { Plus, Trash2, Edit2, Search, X } from 'lucide-react'
import toast from 'react-hot-toast'
import DashboardLayout from '@/components/layout/DashboardLayout'
import api from '@/services/api'

const empty = { contact_name: '', phone1: '', phone2: '', email: '', address: '', remarks: '' }

const inp = 'w-full rounded px-3 py-2 text-sm focus:outline-none'
const inpStyle = { background: 'rgba(139,92,246,0.08)', border: '1px solid rgba(139,92,246,0.2)', color: '#e8e4ff' }

function Modal({ title, form, setForm, onSave, onClose, saving }) {
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }))
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.6)' }}>
      <div className="w-full max-w-md rounded-2xl p-6" style={{ background: '#141840', border: '1px solid rgba(139,92,246,0.25)' }}>
        <div className="flex items-center justify-between mb-5">
          <h3 className="text-base font-bold" style={{ color: '#e8e4ff' }}>{title}</h3>
          <button onClick={onClose}><X size={18} style={{ color: '#a0a8d0' }} /></button>
        </div>
        <div className="space-y-3">
          <div>
            <label className="block text-xs mb-1" style={{ color: '#a0a8d0' }}>Contact Name *</label>
            <input value={form.contact_name} onChange={e => set('contact_name', e.target.value)} className={inp} style={inpStyle} placeholder="Contact Name" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs mb-1" style={{ color: '#a0a8d0' }}>Phone 1</label>
              <input value={form.phone1} onChange={e => set('phone1', e.target.value)} className={inp} style={inpStyle} placeholder="0771234567" />
            </div>
            <div>
              <label className="block text-xs mb-1" style={{ color: '#a0a8d0' }}>Phone 2</label>
              <input value={form.phone2} onChange={e => set('phone2', e.target.value)} className={inp} style={inpStyle} placeholder="0112345678" />
            </div>
          </div>
          <div>
            <label className="block text-xs mb-1" style={{ color: '#a0a8d0' }}>Email</label>
            <input type="email" value={form.email} onChange={e => set('email', e.target.value)} className={inp} style={inpStyle} placeholder="example@email.com" />
          </div>
          <div>
            <label className="block text-xs mb-1" style={{ color: '#a0a8d0' }}>Address</label>
            <input value={form.address} onChange={e => set('address', e.target.value)} className={inp} style={inpStyle} placeholder="Contact address" />
          </div>
          <div>
            <label className="block text-xs mb-1" style={{ color: '#a0a8d0' }}>Remarks</label>
            <input value={form.remarks} onChange={e => set('remarks', e.target.value)} className={inp} style={inpStyle} placeholder="Remarks" />
          </div>
        </div>
        <div className="flex gap-3 mt-5">
          <button onClick={onClose}
            className="flex-1 py-2 rounded text-sm font-semibold"
            style={{ background: 'rgba(139,92,246,0.10)', border: '1px solid rgba(139,92,246,0.25)', color: '#a0a8d0' }}>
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

export default function Contacts() {
  const [rows, setRows]       = useState([])
  const [total, setTotal]     = useState(0)
  const [loading, setLoading] = useState(false)
  const [saving, setSaving]   = useState(false)
  const [modal, setModal]     = useState(null)   // null | 'create' | 'edit'
  const [editing, setEditing] = useState(null)
  const [form, setForm]       = useState({ ...empty })
  const [filters, setFilters] = useState({ contact_name: '', phone1: '', phone2: '', email: '', remarks: '' })

  const load = useCallback(async (f = filters) => {
    setLoading(true)
    try {
      const r = await api.get('/seller/contacts', { params: f })
      setRows(r.data?.data || r.data || [])
      setTotal(r.data?.total || 0)
    } catch { toast.error('Failed to load contacts') }
    finally { setLoading(false) }
  }, [filters])

  useEffect(() => { load() }, [])

  const openCreate = () => { setForm({ ...empty }); setEditing(null); setModal('create') }
  const openEdit = (row) => { setForm({ contact_name: row.contact_name, phone1: row.phone1||'', phone2: row.phone2||'', email: row.email||'', address: row.address||'', remarks: row.remarks||'' }); setEditing(row); setModal('edit') }

  const save = async () => {
    if (!form.contact_name.trim()) { toast.error('Contact name is required'); return }
    setSaving(true)
    try {
      if (modal === 'create') {
        await api.post('/seller/contacts', form)
        toast.success('Contact created')
      } else {
        await api.put(`/seller/contacts/${editing.id}`, form)
        toast.success('Contact updated')
      }
      setModal(null); load()
    } catch (e) { toast.error(e?.response?.data?.message || 'Failed') }
    finally { setSaving(false) }
  }

  const del = async (id) => {
    if (!confirm('Delete this contact?')) return
    try { await api.delete(`/seller/contacts/${id}`); toast.success('Deleted'); load() }
    catch { toast.error('Failed to delete') }
  }

  const search = () => load(filters)

  const th = 'px-4 py-2 text-left text-xs font-semibold uppercase tracking-wider'
  const td = 'px-4 py-2 text-sm'

  return (
    <DashboardLayout>
      {modal && (
        <Modal
          title={modal === 'create' ? 'Add Your Contact' : 'Update Your Contact'}
          form={form} setForm={setForm}
          onSave={save} onClose={() => setModal(null)} saving={saving}
        />
      )}

      <div className="flex items-center justify-between mb-4">
        <h1 className="text-lg font-bold" style={{ color: '#e8e4ff' }}>My Contacts</h1>
        <button onClick={openCreate}
          className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-bold text-white"
          style={{ background: 'linear-gradient(135deg,#10b981,#059669)' }}>
          <Plus size={15} /> CREATE CONTACT
        </button>
      </div>

      {/* Search filters */}
      <div className="rounded-xl p-4 mb-4" style={{ background: '#141840', border: '1px solid rgba(139,92,246,0.18)' }}>
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3 items-end">
          {[
            { key: 'contact_name', label: 'Contact Name' },
            { key: 'phone1',       label: 'Contact Phone 1' },
            { key: 'phone2',       label: 'Contact Phone 2' },
            { key: 'email',        label: 'Contact Email' },
            { key: 'remarks',      label: 'Remarks' },
          ].map(({ key, label }) => (
            <div key={key}>
              <label className="block text-xs mb-1" style={{ color: '#a0a8d0' }}>{label}</label>
              <input value={filters[key]} onChange={e => setFilters(f => ({ ...f, [key]: e.target.value }))}
                className={inp} style={inpStyle} placeholder={label} />
            </div>
          ))}
        </div>
        <div className="flex justify-end mt-3">
          <button onClick={search}
            className="flex items-center gap-2 px-5 py-2 rounded text-sm font-bold text-white"
            style={{ background: 'var(--gradient-primary)' }}>
            <Search size={14} /> SEARCH
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="rounded-xl overflow-hidden" style={{ background: '#141840', border: '1px solid rgba(139,92,246,0.18)' }}>
        {total > 0 && (
          <div className="px-4 py-2 text-xs" style={{ color: '#a0a8d0', borderBottom: '1px solid rgba(139,92,246,0.10)' }}>
            Showing {rows.length} of {total} contacts
          </div>
        )}
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr style={{ borderBottom: '1px solid rgba(139,92,246,0.15)', background: 'rgba(124,58,237,0.05)' }}>
                {['Contact Name', 'Contact Phone 1', 'Contact Phone 2', 'Contact Email', 'Contact Address', 'Remarks', ''].map(h => (
                  <th key={h} className={th} style={{ color: '#7c3aed' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={7} className="text-center py-10 text-xs" style={{ color: '#6870a0' }}>Loading...</td></tr>
              ) : rows.length === 0 ? (
                <tr><td colSpan={7} className="text-center py-10 text-xs" style={{ color: '#6870a0' }}>No contacts found. Click CREATE CONTACT to add one.</td></tr>
              ) : rows.map(row => (
                <tr key={row.id} style={{ borderBottom: '1px solid rgba(139,92,246,0.08)' }} className="hover:bg-[#1f2460] transition-colors">
                  <td className={td} style={{ color: '#e8e4ff', fontWeight: 500 }}>{row.contact_name}</td>
                  <td className={td} style={{ color: '#a0a8d0' }}>{row.phone1 || '—'}</td>
                  <td className={td} style={{ color: '#a0a8d0' }}>{row.phone2 || '—'}</td>
                  <td className={td} style={{ color: '#a0a8d0' }}>{row.email || '—'}</td>
                  <td className={td} style={{ color: '#a0a8d0' }}>{row.address || '—'}</td>
                  <td className={td} style={{ color: '#a0a8d0' }}>{row.remarks || '—'}</td>
                  <td className={td}>
                    <div className="flex items-center gap-2">
                      <button onClick={() => openEdit(row)}
                        className="px-3 py-1 rounded text-xs font-bold text-white"
                        style={{ background: 'linear-gradient(135deg,#3b82f6,#2563eb)' }}>
                        UPDATE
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
