import { useState, useEffect, useCallback } from 'react'
import { Plus, Trash2, X } from 'lucide-react'
import toast from 'react-hot-toast'
import DashboardLayout from '@/components/layout/DashboardLayout'
import api from '@/services/api'

const emptyNote = { note: '', reminder_date: '', order_code: '' }
const inp = 'w-full rounded px-3 py-2 text-sm focus:outline-none'
const inpStyle = { background: 'rgba(139,92,246,0.08)', border: '1px solid rgba(139,92,246,0.2)', color: '#e8e4ff' }

function NoteModal({ title, form, setForm, onSave, onClose, saving }) {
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
            <label className="block text-xs mb-1" style={{ color: '#a0a8d0' }}>Note *</label>
            <textarea value={form.note} onChange={e => set('note', e.target.value)} rows={5}
              className={`${inp} resize-none`} style={inpStyle} placeholder="Write your note here..." />
          </div>
          <div>
            <label className="block text-xs mb-1" style={{ color: '#a0a8d0' }}>Reminder Date</label>
            <input type="date" value={form.reminder_date} onChange={e => set('reminder_date', e.target.value)}
              className={inp} style={inpStyle} />
          </div>
          {title.includes('Update') && (
            <div>
              <label className="block text-xs mb-1" style={{ color: '#a0a8d0' }}>Order Code</label>
              <input value={form.order_code} onChange={e => set('order_code', e.target.value)}
                className={inp} style={inpStyle} placeholder="Order code (optional)" />
            </div>
          )}
        </div>
        <div className="flex gap-3 mt-5">
          <button onClick={onClose}
            className="flex-1 py-2 rounded text-sm font-semibold"
            style={{ background: 'rgba(30,40,100,0.8)', border: '1px solid rgba(139,92,246,0.25)', color: '#a0a8d0' }}>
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

export default function Notes() {
  const [rows, setRows]       = useState([])
  const [total, setTotal]     = useState(0)
  const [loading, setLoading] = useState(false)
  const [saving, setSaving]   = useState(false)
  const [modal, setModal]     = useState(null)
  const [editing, setEditing] = useState(null)
  const [form, setForm]       = useState({ ...emptyNote })

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const r = await api.get('/seller/notes')
      setRows(r.data?.data || r.data || [])
      setTotal(r.data?.total || 0)
    } catch { toast.error('Failed to load notes') }
    finally { setLoading(false) }
  }, [])

  useEffect(() => { load() }, [load])

  const openCreate = () => { setForm({ ...emptyNote }); setEditing(null); setModal('create') }
  const openEdit = (row) => {
    setForm({ note: row.note, reminder_date: row.reminder_date || '', order_code: row.order_code || '' })
    setEditing(row); setModal('edit')
  }

  const save = async () => {
    if (!form.note.trim()) { toast.error('Note is required'); return }
    setSaving(true)
    try {
      if (modal === 'create') {
        await api.post('/seller/notes', form)
        toast.success('Note created')
      } else {
        await api.put(`/seller/notes/${editing.id}`, form)
        toast.success('Note updated')
      }
      setModal(null); load()
    } catch (e) { toast.error(e?.response?.data?.message || 'Failed') }
    finally { setSaving(false) }
  }

  const del = async (id) => {
    if (!confirm('Delete this note?')) return
    try { await api.delete(`/seller/notes/${id}`); toast.success('Deleted'); load() }
    catch { toast.error('Failed to delete') }
  }

  const th = 'px-4 py-2 text-left text-xs font-semibold uppercase tracking-wider'
  const td = 'px-4 py-2 text-sm'

  return (
    <DashboardLayout>
      {modal && (
        <NoteModal
          title={modal === 'create' ? 'Add Your Note' : 'Update Your Note'}
          form={form} setForm={setForm}
          onSave={save} onClose={() => setModal(null)} saving={saving}
        />
      )}

      <div className="flex items-center justify-between mb-4">
        <h1 className="text-lg font-bold" style={{ color: '#e8e4ff' }}>My Notes</h1>
        <button onClick={openCreate}
          className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-bold text-white"
          style={{ background: 'linear-gradient(135deg,#10b981,#059669)' }}>
          <Plus size={15} /> CREATE NOTE
        </button>
      </div>

      {total > 0 && (
        <p className="text-xs mb-3" style={{ color: '#a0a8d0' }}>Showing {rows.length} of {total} notes</p>
      )}

      <div className="rounded-xl overflow-hidden" style={{ background: '#141840', border: '1px solid rgba(139,92,246,0.18)' }}>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr style={{ borderBottom: '1px solid rgba(139,92,246,0.15)', background: 'rgba(124,58,237,0.05)' }}>
                {['Note', 'Reminder Date', 'Order Code', ''].map(h => (
                  <th key={h} className={th} style={{ color: '#7c3aed' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={4} className="text-center py-10 text-xs" style={{ color: '#6870a0' }}>Loading...</td></tr>
              ) : rows.length === 0 ? (
                <tr><td colSpan={4} className="text-center py-10 text-xs" style={{ color: '#6870a0' }}>No notes yet. Click CREATE NOTE to add one.</td></tr>
              ) : rows.map(row => (
                <tr key={row.id} style={{ borderBottom: '1px solid rgba(139,92,246,0.08)' }} className="hover:bg-[#1f2460] transition-colors">
                  <td className={td} style={{ color: '#e8e4ff', maxWidth: 480 }}>{row.note}</td>
                  <td className={td} style={{ color: row.reminder_date ? '#fbbf24' : '#6870a0', fontStyle: row.reminder_date ? 'normal' : 'italic' }}>
                    {row.reminder_date || '(not set)'}
                  </td>
                  <td className={td} style={{ color: '#a0a8d0' }}>{row.order_code || '—'}</td>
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
