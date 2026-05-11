import { useState, useEffect, useCallback } from 'react'
import { useLocation } from 'react-router-dom'
import { useDispatch, useSelector } from 'react-redux'
import { Plus, Edit2, Trash2, X, Building, Store, Users, Hash, CheckCircle, AlertTriangle } from 'lucide-react'
import toast from 'react-hot-toast'
import DashboardLayout from '@/components/layout/DashboardLayout'
import api from '@/services/api'
import { fetchMe } from '@/store/slices/authSlice'
import { setUser } from '@/store/slices/authSlice'

// ── Shared ───────────────────────────────────────────────────────
const inp = 'w-full rounded px-3 py-2 text-sm focus:outline-none'
const inpStyle = { background: 'rgba(139,92,246,0.08)', border: '1px solid rgba(139,92,246,0.2)', color: '#e8e4ff' }
const th = 'px-4 py-2 text-left text-xs font-semibold uppercase tracking-wider'
const td = 'px-4 py-2 text-sm'

const resolveImageUrl = (path) => {
  if (!path) return ''
  if (/^https?:\/\//i.test(path)) return path
  const apiBase = import.meta.env.VITE_API_URL || '/api'
  let origin = window.location.origin
  try {
    origin = new URL(apiBase, window.location.origin).origin
  } catch {
    origin = window.location.origin
  }
  return `${origin}${path.startsWith('/') ? path : `/${path}`}`
}

function Field({ label, children, required }) {
  return (
    <div>
      <label className="block text-xs mb-1" style={{ color: '#a0a8d0' }}>{label}{required && <span className="text-red-400 ml-0.5">*</span>}</label>
      {children}
    </div>
  )
}

// ════════════════════════════════════════════════════════════════
// TAB 1: Company Management
// ════════════════════════════════════════════════════════════════
function CompanyManagement() {
  const dispatch = useDispatch()
  const { user } = useSelector(s => s.auth)
  const [form, setForm] = useState({
    business_name: '',
    email: '',
    address: '',
    city: '',
    district: '',
  })
  const [logoFile, setLogoFile] = useState(null)
  const [saving, setSaving] = useState(false)
  const isLight = document.documentElement.dataset.theme === 'light'
  const panelBg = isLight ? '#ffffff' : '#141840'
  const panelBorder = isLight ? '1px solid #e5e7eb' : '1px solid rgba(139,92,246,0.18)'
  const mainText = isLight ? '#111111' : '#e8e4ff'
  const mutedText = isLight ? '#4b5563' : '#a0a8d0'
  const fieldStyle = isLight
    ? { background: '#ffffff', border: '1px solid #d1d5db', color: '#111111' }
    : inpStyle

  useEffect(() => {
    setForm({
      business_name: user?.business_name || '',
      email: user?.email || '',
      address: user?.address || '',
      city: user?.city || '',
      district: user?.district || '',
    })
  }, [user])

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }))

  const save = async (onlyLogo = false) => {
    setSaving(true)
    try {
      const fd = new FormData()

      if (!onlyLogo) {
        fd.append('business_name', form.business_name || '')
        fd.append('email', form.email || '')
        fd.append('address', form.address || '')
        fd.append('city', form.city || '')
        fd.append('district', form.district || '')
      }

      if (logoFile) {
        fd.append('logo', logoFile)
      } else if (onlyLogo) {
        toast.error('Please choose a logo image first')
        setSaving(false)
        return
      }

      const res = await api.post('/seller/company/profile', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })

      if (res?.data?.user) {
        dispatch(setUser(res.data.user))
      }
      await dispatch(fetchMe())
      setLogoFile(null)
      toast.success(onlyLogo ? 'Company logo updated' : 'Company profile updated')
    } catch (e) {
      toast.error(e?.response?.data?.message || 'Failed to update company profile')
    } finally {
      setSaving(false)
    }
  }

  const logoPreviewRaw = logoFile ? URL.createObjectURL(logoFile) : (user?.profile_photo || '')
  const logoPreview = resolveImageUrl(logoPreviewRaw)

  const rows = [
    ['Seller ID', user?.id || '—'],
    ['Client ID', user?.client_id || '—'],
    ['Business Name', form.business_name || '—'],
    ['Email', user?.email || '—'],
    ['Mobile Number', user?.mobile || '—'],
    ['Address', form.address || '—'],
    ['City', form.city || '—'],
    ['District', form.district || '—'],
    ['Status', user?.status || 'Active'],
    ['KYC Status', user?.kyc?.status || 'Pending'],
    ['Credits Balance', user?.credit?.balance ?? '—'],
  ]
  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      <div className="lg:col-span-2 rounded-xl overflow-hidden" style={{ background: panelBg, border: panelBorder }}>
        <table className="w-full">
          <tbody>
            {rows.map(([label, value]) => (
              <tr key={label} style={{ borderBottom: isLight ? '1px solid #e5e7eb' : '1px solid rgba(139,92,246,0.08)' }}>
                <td className="px-4 py-3 text-sm font-medium w-48" style={{ color: mutedText }}>{label}</td>
                <td className="px-4 py-3 text-sm" style={{ color: mainText }}>
                  {label === 'Status' ? (
                    <span className="px-2 py-0.5 rounded-full text-xs font-bold" style={{ background: 'rgba(16,185,129,0.15)', color: '#34d399' }}>{value}</span>
                  ) : label === 'KYC Status' ? (
                    <span className="px-2 py-0.5 rounded-full text-xs font-bold" style={{ background: value === 'approved' ? 'rgba(16,185,129,0.15)' : 'rgba(245,158,11,0.15)', color: value === 'approved' ? '#34d399' : '#fbbf24' }}>{value}</span>
                  ) : value}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="rounded-xl p-4" style={{ background: panelBg, border: panelBorder }}>
        <p className="text-sm font-semibold mb-3" style={{ color: isLight ? '#111111' : '#c4b5fd' }}>Company Logo</p>
        {(user?.id || user?.client_id) && (
          <div className="mb-3 rounded-lg" style={{ background: 'rgba(152,204,64,0.10)', border: '1px solid rgba(152,204,64,0.25)' }}>
            <div className="flex items-center justify-between gap-2 py-1.5 px-3">
              <span className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: '#98CC40' }}>Seller ID</span>
              <span className="text-sm font-bold font-mono" style={{ color: mainText }}>{user?.id || '—'}</span>
            </div>
            {user?.client_id && (
              <div className="flex items-center justify-between gap-2 py-1.5 px-3" style={{ borderTop: '1px solid rgba(152,204,64,0.25)' }}>
                <span className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: '#98CC40' }}>Client ID</span>
                <span className="text-sm font-bold font-mono" style={{ color: mainText }}>{user.client_id}</span>
              </div>
            )}
          </div>
        )}
        <div className="w-full aspect-video rounded-lg flex items-center justify-center mb-3" style={{ background: isLight ? '#f8fafc' : 'rgba(139,92,246,0.08)', border: isLight ? '1px dashed #d1d5db' : '1px dashed rgba(139,92,246,0.3)' }}>
          {logoPreview ? (
            <img src={logoPreview} alt="logo" className="max-h-32 object-contain" onError={(e) => { e.currentTarget.style.display = 'none' }} />
          ) : (
            <Building size={40} style={{ color: 'rgba(139,92,246,0.3)' }} />
          )}
        </div>
        <input
          id="company-logo-upload"
          type="file"
          accept=".png,.jpg,.jpeg,.webp"
          onChange={e => setLogoFile(e.target.files?.[0] || null)}
          className="hidden"
        />
        <div className="mb-3 flex items-center gap-2">
          <label
            htmlFor="company-logo-upload"
            className="px-3 py-1.5 rounded text-xs font-semibold cursor-pointer"
            style={{ background: '#98CC40', color: '#111111', border: '1px solid #7aaa30' }}
          >
            Upload Logo
          </label>
          <button
            type="button"
            onClick={() => save(true)}
            disabled={saving || !logoFile}
            className="px-3 py-1.5 rounded text-xs font-semibold disabled:opacity-50"
            style={{ background: '#98CC40', color: '#111111', border: '1px solid #7aaa30' }}
          >
            {saving ? 'Saving...' : 'Save Logo'}
          </button>
          <span className="text-xs truncate" style={{ color: mutedText }}>
            {logoFile ? logoFile.name : 'No file selected'}
          </span>
        </div>
        <div className="grid grid-cols-1 gap-2">
          <input value={form.business_name} onChange={e => set('business_name', e.target.value)} placeholder="Business Name" className={inp} style={fieldStyle} />
          <input value={form.email} onChange={e => set('email', e.target.value)} placeholder="Email" className={inp} style={fieldStyle} />
          <input value={form.address} onChange={e => set('address', e.target.value)} placeholder="Address" className={inp} style={fieldStyle} />
          <div className="grid grid-cols-2 gap-2">
            <input value={form.city} onChange={e => set('city', e.target.value)} placeholder="City" className={inp} style={fieldStyle} />
            <input value={form.district} onChange={e => set('district', e.target.value)} placeholder="District" className={inp} style={fieldStyle} />
          </div>
          <button
            onClick={save}
            disabled={saving}
            className="w-full px-4 py-2 rounded text-white text-sm font-bold disabled:opacity-50"
            style={{ background: 'linear-gradient(135deg,#10b981,#059669)' }}>
            {saving ? 'SAVING...' : 'SAVE COMPANY PROFILE'}
          </button>
        </div>
      </div>
    </div>
  )
}

// ════════════════════════════════════════════════════════════════
// TAB 2: Stores Management
// ════════════════════════════════════════════════════════════════
const emptyStore = { store_name: '', contact_first_name: '', contact_last_name: '', email: '', mobile: '', return_address: '', status: 'Active', start_order_number: '' }

function StoreModal({ title, form, setForm, onSave, onClose, saving }) {
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }))
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.65)' }}>
      <div className="w-full max-w-2xl rounded-2xl p-6" style={{ background: '#141840', border: '1px solid rgba(139,92,246,0.25)' }}>
        <div className="flex items-center justify-between mb-5">
          <h3 className="text-base font-bold" style={{ color: '#e8e4ff' }}>{title}</h3>
          <button onClick={onClose}><X size={18} style={{ color: '#a0a8d0' }} /></button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <Field label="Store Name" required>
            <input value={form.store_name} onChange={e => set('store_name', e.target.value)} className={inp} style={inpStyle} placeholder="Store Name" />
          </Field>
          <Field label="Contact Person First Name">
            <input value={form.contact_first_name} onChange={e => set('contact_first_name', e.target.value)} className={inp} style={inpStyle} />
          </Field>
          <Field label="Contact Person Last Name">
            <input value={form.contact_last_name} onChange={e => set('contact_last_name', e.target.value)} className={inp} style={inpStyle} />
          </Field>
          <Field label="Email">
            <input type="email" value={form.email} onChange={e => set('email', e.target.value)} className={inp} style={inpStyle} />
          </Field>
          <Field label="Mobile Number">
            <div className="flex">
              <span className="px-2 py-2 rounded-l text-sm" style={{ background: 'rgba(139,92,246,0.15)', color: '#a0a8d0', border: '1px solid rgba(139,92,246,0.2)', borderRight: 'none' }}>0</span>
              <input value={form.mobile} onChange={e => set('mobile', e.target.value)} className="flex-1 rounded-r px-3 py-2 text-sm focus:outline-none" style={{ ...inpStyle, borderLeft: 'none' }} />
            </div>
          </Field>
          <Field label="Return Address">
            <input value={form.return_address} onChange={e => set('return_address', e.target.value)} className={inp} style={inpStyle} />
          </Field>
          <Field label="Status">
            <select value={form.status} onChange={e => set('status', e.target.value)} className={inp} style={inpStyle}>
              <option>Active</option>
              <option>Inactive</option>
            </select>
          </Field>
          <Field label="Start Order Number">
            <input value={form.start_order_number} onChange={e => set('start_order_number', e.target.value)} className={inp} style={inpStyle} placeholder="e.g. OPW1000" />
          </Field>
        </div>
        <div className="flex gap-3 mt-5">
          <button onClick={onClose} className="flex-1 py-2 rounded text-sm font-semibold" style={{ background: 'rgba(30,40,100,0.8)', border: '1px solid rgba(139,92,246,0.25)', color: '#a0a8d0' }}>BACK</button>
          <button onClick={onSave} disabled={saving} className="flex-1 py-2 rounded text-sm font-bold text-white disabled:opacity-50" style={{ background: 'linear-gradient(135deg,#10b981,#059669)' }}>{saving ? 'SAVING...' : 'SAVE'}</button>
        </div>
      </div>
    </div>
  )
}

function StoresManagement() {
  const [rows, setRows]     = useState([])
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [modal, setModal]   = useState(null)
  const [editing, setEditing] = useState(null)
  const [form, setForm]     = useState({ ...emptyStore })

  const load = useCallback(async () => {
    setLoading(true)
    try { const r = await api.get('/seller/stores'); setRows(r.data || []) }
    catch { toast.error('Failed to load stores') }
    finally { setLoading(false) }
  }, [])

  useEffect(() => { load() }, [load])

  const openCreate = () => { setForm({ ...emptyStore }); setEditing(null); setModal('create') }
  const openEdit = (row) => { setForm({ store_name: row.store_name, contact_first_name: row.contact_first_name||'', contact_last_name: row.contact_last_name||'', email: row.email||'', mobile: row.mobile||'', return_address: row.return_address||'', status: row.status||'Active', start_order_number: row.start_order_number||'' }); setEditing(row); setModal('edit') }

  const save = async () => {
    if (!form.store_name.trim()) { toast.error('Store name is required'); return }
    setSaving(true)
    try {
      if (modal === 'create') { await api.post('/seller/stores', form); toast.success('Store created') }
      else { await api.put(`/seller/stores/${editing.id}`, form); toast.success('Store updated') }
      setModal(null); load()
    } catch (e) { toast.error(e?.response?.data?.message || 'Failed') }
    finally { setSaving(false) }
  }

  return (
    <>
      {modal && <StoreModal title={modal === 'create' ? 'Add New Store' : 'Update Store'} form={form} setForm={setForm} onSave={save} onClose={() => setModal(null)} saving={saving} />}
      <div className="flex items-center justify-between mb-4">
        <p className="text-sm" style={{ color: '#a0a8d0' }}>Showing {rows.length} stores</p>
        <button onClick={openCreate} className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-bold text-white" style={{ background: 'var(--gradient-primary)' }}>
          <Plus size={14} /> CREATE STORE
        </button>
      </div>
      <div className="rounded-xl overflow-hidden" style={{ background: '#141840', border: '1px solid rgba(139,92,246,0.18)' }}>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr style={{ borderBottom: '1px solid rgba(139,92,246,0.15)', background: 'rgba(124,58,237,0.05)' }}>
                {['Store Name', 'Contact First Name', 'Contact Last Name', 'Email', 'Contact Number', 'Status', ''].map(h => (
                  <th key={h} className={th} style={{ color: '#7c3aed' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? <tr><td colSpan={7} className="text-center py-10 text-xs" style={{ color: '#6870a0' }}>Loading...</td></tr>
              : rows.length === 0 ? <tr><td colSpan={7} className="text-center py-10 text-xs" style={{ color: '#6870a0' }}>No stores yet. Click CREATE STORE to add one.</td></tr>
              : rows.map(row => (
                <tr key={row.id} style={{ borderBottom: '1px solid rgba(139,92,246,0.08)' }} className="hover:bg-[#1f2460] transition-colors">
                  <td className={td} style={{ color: '#e8e4ff', fontWeight: 500 }}>{row.store_name}</td>
                  <td className={td} style={{ color: '#a0a8d0' }}>{row.contact_first_name || '—'}</td>
                  <td className={td} style={{ color: '#a0a8d0' }}>{row.contact_last_name || '—'}</td>
                  <td className={td} style={{ color: '#a0a8d0' }}>{row.email || '—'}</td>
                  <td className={td} style={{ color: '#a0a8d0' }}>{row.mobile || '—'}</td>
                  <td className={td}>
                    <span className="px-2 py-0.5 rounded-full text-xs font-bold" style={{ background: row.status === 'Active' ? 'rgba(16,185,129,0.15)' : 'rgba(100,116,139,0.15)', color: row.status === 'Active' ? '#34d399' : '#94a3b8' }}>{row.status}</span>
                  </td>
                  <td className={td}>
                    <button onClick={() => openEdit(row)} className="text-blue-400 hover:text-blue-300"><Edit2 size={14} /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  )
}

// ════════════════════════════════════════════════════════════════
// TAB 3: User Management
// ════════════════════════════════════════════════════════════════
const emptyUser = { username: '', first_name: '', last_name: '', email: '', password: '', repeat_password: '', role: 'seller_user', status: 'Active', store_ids: [] }

const SELLER_USER_ROLE_OPTIONS = [
  { value: 'seller_admin', label: 'Seller Admin' },
  { value: 'seller_user', label: 'Seller User' },
  { value: 'seller_viewer', label: 'Seller Viewer' },
]

const normalizeSellerUserRole = (role) => {
  switch (String(role || '').toUpperCase()) {
    case 'ADMIN':
    case 'SELLER_ADMIN':
      return 'seller_admin'
    case 'SELLER_VIEWER':
      return 'seller_viewer'
    default:
      return 'seller_user'
  }
}

const sellerUserRoleLabel = (role) => SELLER_USER_ROLE_OPTIONS.find((option) => option.value === normalizeSellerUserRole(role))?.label || 'Seller User'

function UserModal({ title, form, setForm, stores, onSave, onClose, saving, isEdit, isLight }) {
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }))
  const toggleStore = (id) => {
    setForm(f => ({
      ...f,
      store_ids: f.store_ids.includes(id) ? f.store_ids.filter(s => s !== id) : [...f.store_ids, id],
    }))
  }
  const lightInp = 'w-full rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-400'
  const lightInpStyle = isLight
    ? { background: '#f9fafb', border: '1px solid #d1d5db', color: '#111827' }
    : { background: 'rgba(139,92,246,0.08)', border: '1px solid rgba(139,92,246,0.25)', color: '#e8e4ff' }
  const lightLabel = { color: isLight ? '#374151' : '#a0a8d0', fontWeight: 600 }
  const cardBg = isLight ? '#ffffff' : '#141840'
  const cardBorder = isLight ? '1px solid #e5e7eb' : '1px solid rgba(139,92,246,0.25)'
  const headerBg = isLight ? '#f8fafc' : 'rgba(124,58,237,0.12)'
  const headerBorder = isLight ? '1px solid #e5e7eb' : '1px solid rgba(139,92,246,0.22)'
  const titleColor = isLight ? '#111827' : '#e8e4ff'
  const subtleText = isLight ? '#6b7280' : '#a0a8d0'
  const rowBg = isLight ? '#f8fafc' : 'rgba(124,58,237,0.08)'
  const rowBorder = isLight ? '1px solid #e5e7eb' : '1px solid rgba(139,92,246,0.22)'
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.5)' }}>
      <div className="w-full max-w-2xl rounded-2xl shadow-2xl overflow-hidden" style={{ background: cardBg, border: cardBorder }}>
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4" style={{ background: headerBg, borderBottom: headerBorder }}>
          <h3 className="text-base font-bold" style={{ color: titleColor }}>{title}</h3>
          <button onClick={onClose} className="rounded-full p-1 hover:bg-gray-100">
            <X size={18} style={{ color: subtleText }} />
          </button>
        </div>

        <div className="px-6 py-5">
          {/* Row 1: Username | First Name | Last Name */}
          <div className="grid grid-cols-4 gap-3 mb-3">
            <div className="col-span-2">
              <label className="block text-xs font-semibold mb-1" style={lightLabel}>Username <span className="text-red-500">*</span></label>
              <input value={form.username} onChange={e => set('username', e.target.value)} className={lightInp} style={lightInpStyle} readOnly={isEdit} placeholder="Enter username" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1" style={lightLabel}>First Name</label>
              <input value={form.first_name} onChange={e => set('first_name', e.target.value)} className={lightInp} style={lightInpStyle} placeholder="First name" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1" style={lightLabel}>Last Name</label>
              <input value={form.last_name} onChange={e => set('last_name', e.target.value)} className={lightInp} style={lightInpStyle} placeholder="Last name" />
            </div>
          </div>

          {/* Row 2: Email | Role | Status */}
          <div className="grid grid-cols-4 gap-3 mb-3">
            <div className="col-span-2">
              <label className="block text-xs font-semibold mb-1" style={lightLabel}>Email</label>
              <input type="email" value={form.email} onChange={e => set('email', e.target.value)} className={lightInp} style={lightInpStyle} placeholder="Email address" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1" style={lightLabel}>Role</label>
              <select value={form.role} onChange={e => set('role', e.target.value)} className={lightInp} style={lightInpStyle}>
                {SELLER_USER_ROLE_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1" style={lightLabel}>Status</label>
              <select value={form.status} onChange={e => set('status', e.target.value)} className={lightInp} style={lightInpStyle}>
                <option>Active</option>
                <option>Inactive</option>
              </select>
            </div>
          </div>

          {/* Row 3: Password | Repeat Password */}
          <div className="grid grid-cols-2 gap-3 mb-4">
            <div>
              <label className="block text-xs font-semibold mb-1" style={lightLabel}>
                {isEdit ? 'Password (leave blank to keep)' : 'Password *'}
              </label>
              <input type="password" value={form.password} onChange={e => set('password', e.target.value)} className={lightInp} style={lightInpStyle} placeholder="Min 6 characters" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1" style={lightLabel}>Repeat Password</label>
              <input type="password" value={form.repeat_password} onChange={e => set('repeat_password', e.target.value)} className={lightInp} style={lightInpStyle} placeholder="••••••••" />
            </div>
          </div>

          {/* Assign Stores */}
          {stores.length > 0 && (
            <div className="mb-4">
              <p className="text-xs font-semibold mb-2" style={{ color: '#374151' }}>Assign Stores</p>
              <div className="rounded-lg overflow-hidden" style={{ border: '1px solid #e5e7eb' }}>
                <table className="w-full">
                  <thead>
                    <tr style={{ background: rowBg, borderBottom: rowBorder }}>
                      <th className="px-3 py-2 text-xs font-semibold text-left" style={{ color: lightLabel.color }}>ID</th>
                      <th className="px-3 py-2 text-xs font-semibold text-left" style={{ color: lightLabel.color }}>Store Name</th>
                      <th className="px-3 py-2 text-xs font-semibold text-left" style={{ color: lightLabel.color }}>Email</th>
                      <th className="px-3 py-2 text-xs font-semibold text-left" style={{ color: lightLabel.color }}>Contact</th>
                      <th className="px-3 py-2 text-xs font-semibold text-left" style={{ color: lightLabel.color }}>Status</th>
                      <th className="px-3 py-2 w-8"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {stores.map(s => (
                      <tr key={s.id} style={{ borderBottom: rowBorder }}>
                        <td className="px-3 py-2 text-xs" style={{ color: subtleText }}>{s.id}</td>
                        <td className="px-3 py-2 text-xs font-medium" style={{ color: titleColor }}>{s.store_name}</td>
                        <td className="px-3 py-2 text-xs" style={{ color: subtleText }}>{s.email || '—'}</td>
                        <td className="px-3 py-2 text-xs" style={{ color: subtleText }}>{s.mobile || '—'}</td>
                        <td className="px-3 py-2 text-xs">
                          <span className="px-2 py-0.5 rounded-full text-xs font-semibold" style={{ background: isLight ? '#d1fae5' : 'rgba(16,185,129,0.15)', color: isLight ? '#065f46' : '#34d399' }}>{s.status}</span>
                        </td>
                        <td className="px-3 py-2">
                          <input type="checkbox" checked={form.store_ids.includes(s.id)} onChange={() => toggleStore(s.id)}
                            className="w-4 h-4 accent-green-500" />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Footer Buttons */}
        <div className="flex gap-3 px-6 py-4" style={{ background: headerBg, borderTop: headerBorder }}>
          <button onClick={onClose} className="flex-1 py-2 rounded-lg text-sm font-semibold" style={{ background: isLight ? '#ffffff' : 'rgba(30,40,100,0.8)', border: isLight ? '1px solid #d1d5db' : '1px solid rgba(139,92,246,0.25)', color: isLight ? '#374151' : '#a0a8d0' }}>CLOSE</button>
          <button onClick={onSave} disabled={saving} className="flex-1 py-2 rounded-lg text-sm font-bold text-white disabled:opacity-50" style={{ background: 'linear-gradient(135deg,#10b981,#059669)' }}>{saving ? 'SAVING...' : isEdit ? 'SAVE CHANGES' : 'CREATE USER'}</button>
        </div>
      </div>
    </div>
  )
}

function UserManagement() {
  const isLight = document.documentElement.dataset.theme === 'light'
  const [rows, setRows]     = useState([])
  const [stores, setStores] = useState([])
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [modal, setModal]   = useState(null)
  const [editing, setEditing] = useState(null)
  const [form, setForm]     = useState({ ...emptyUser })

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [u, s] = await Promise.all([api.get('/seller/store-users'), api.get('/seller/stores')])
      setRows(u.data || [])
      setStores(s.data || [])
    } catch { toast.error('Failed to load') }
    finally { setLoading(false) }
  }, [])

  useEffect(() => { load() }, [load])

  const openCreate = () => { setForm({ ...emptyUser }); setEditing(null); setModal('create') }
  const openEdit = (row) => {
    let ids = []
    try { ids = typeof row.store_ids === 'string' ? JSON.parse(row.store_ids) : (row.store_ids || []) } catch {}
    setForm({ username: row.username, first_name: row.first_name||'', last_name: row.last_name||'', email: row.email||'', password: '', repeat_password: '', role: normalizeSellerUserRole(row.role), status: row.status||'Active', store_ids: ids })
    setEditing(row); setModal('edit')
  }

  const save = async () => {
    if (!form.username.trim()) { toast.error('Username is required'); return }
    if (modal === 'create' && !form.password) { toast.error('Password is required'); return }
    if (modal === 'create' && form.password.length < 6) { toast.error('Password must be at least 6 characters'); return }
    if (modal === 'edit' && form.password && form.password.length < 6) { toast.error('Password must be at least 6 characters'); return }
    if (form.password && form.password !== form.repeat_password) { toast.error('Passwords do not match'); return }
    setSaving(true)
    try {
      const payload = { ...form }; delete payload.repeat_password
      if (modal === 'create') { await api.post('/seller/store-users', payload); toast.success('User created') }
      else { await api.put(`/seller/store-users/${editing.id}`, payload); toast.success('User updated') }
      setModal(null); load()
    } catch (e) { toast.error(e?.response?.data?.message || Object.values(e?.response?.data?.errors || {})[0]?.[0] || 'Failed') }
    finally { setSaving(false) }
  }

  const del = async (id) => {
    if (!confirm('Delete this user?')) return
    try { await api.delete(`/seller/store-users/${id}`); toast.success('Deleted'); load() }
    catch { toast.error('Failed') }
  }

  const storeNames = (row) => {
    try {
      const ids = typeof row.store_ids === 'string' ? JSON.parse(row.store_ids) : (row.store_ids || [])
      return ids.map(id => stores.find(s => s.id === id)?.store_name || id).join(', ') || '—'
    } catch { return '—' }
  }

  return (
    <>
      {modal && <UserModal title={modal === 'create' ? 'Create User' : 'Update User'} form={form} setForm={setForm} stores={stores} onSave={save} onClose={() => setModal(null)} saving={saving} isEdit={modal === 'edit'} isLight={isLight} />}
      <div className="flex items-center justify-between mb-4">
        <p className="text-sm" style={{ color: '#a0a8d0' }}>Showing {rows.length} users</p>
        <button onClick={openCreate} className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-bold text-white" style={{ background: 'var(--gradient-primary)' }}>
          <Plus size={14} /> CREATE USER
        </button>
      </div>
      <div className="rounded-xl overflow-hidden" style={{ background: '#141840', border: '1px solid rgba(139,92,246,0.18)' }}>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr style={{ borderBottom: '1px solid rgba(139,92,246,0.15)', background: 'rgba(124,58,237,0.05)' }}>
                {['#', 'Username', 'Role', 'First Name', 'Last Name', 'Assigned Store', 'Status', ''].map(h => (
                  <th key={h} className={th} style={{ color: '#7c3aed' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? <tr><td colSpan={8} className="text-center py-10 text-xs" style={{ color: '#6870a0' }}>Loading...</td></tr>
              : rows.length === 0 ? <tr><td colSpan={8} className="text-center py-10 text-xs" style={{ color: '#6870a0' }}>No users yet.</td></tr>
              : rows.map((row, i) => (
                <tr key={row.id} style={{ borderBottom: '1px solid rgba(139,92,246,0.08)' }} className="hover:bg-[#1f2460] transition-colors">
                  <td className={td} style={{ color: '#a0a8d0' }}>{i+1}</td>
                  <td className={td} style={{ color: '#e8e4ff', fontWeight: 500 }}>{row.username}</td>
                  <td className={td}>
                    <span className="px-2 py-0.5 rounded text-xs font-bold" style={{ background: normalizeSellerUserRole(row.role) === 'seller_admin' ? 'rgba(239,68,68,0.15)' : normalizeSellerUserRole(row.role) === 'seller_viewer' ? 'rgba(100,116,139,0.15)' : 'rgba(59,130,246,0.15)', color: normalizeSellerUserRole(row.role) === 'seller_admin' ? '#f87171' : normalizeSellerUserRole(row.role) === 'seller_viewer' ? '#cbd5e1' : '#60a5fa' }}>{sellerUserRoleLabel(row.role)}</span>
                  </td>
                  <td className={td} style={{ color: '#a0a8d0' }}>{row.first_name || '—'}</td>
                  <td className={td} style={{ color: '#a0a8d0' }}>{row.last_name || '—'}</td>
                  <td className={td} style={{ color: '#a0a8d0', maxWidth: 180 }}>{storeNames(row)}</td>
                  <td className={td}>
                    <span className="px-2 py-0.5 rounded-full text-xs font-bold" style={{ background: row.status === 'Active' ? 'rgba(16,185,129,0.15)' : 'rgba(100,116,139,0.15)', color: row.status === 'Active' ? '#34d399' : '#94a3b8' }}>{row.status}</span>
                  </td>
                  <td className={td}>
                    <div className="flex gap-2">
                      <button onClick={() => openEdit(row)} className="text-blue-400 hover:text-blue-300"><Edit2 size={14} /></button>
                      <button onClick={() => del(row.id)} className="text-red-400 hover:text-red-300"><Trash2 size={14} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  )
}

// ════════════════════════════════════════════════════════════════
// TAB 4: Set Waybill Range
// ════════════════════════════════════════════════════════════════
const emptyRange = { store_id: '', deliver_company: '', waybill_start: '', waybill_end: '', status: 'Active' }

function WaybillRangeModal({ title, form, setForm, stores, courierOptions, onSave, onClose, saving }) {
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }))
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.65)' }}>
      <div className="w-full max-w-xl rounded-2xl p-6" style={{ background: '#141840', border: '1px solid rgba(139,92,246,0.25)' }}>
        <div className="flex items-center justify-between mb-5">
          <h3 className="text-base font-bold" style={{ color: '#e8e4ff' }}>{title}</h3>
          <button onClick={onClose}><X size={18} style={{ color: '#a0a8d0' }} /></button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-4">
          <Field label="Deliver Company" required>
            <select value={form.deliver_company} onChange={e => set('deliver_company', e.target.value)} className={inp} style={inpStyle}>
              <option value="">Select Courier</option>
              {courierOptions.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </Field>
          <Field label="Store">
            <select value={form.store_id} onChange={e => set('store_id', e.target.value)} className={inp} style={inpStyle}>
              <option value="">All Stores</option>
              {stores.map(s => <option key={s.id} value={s.id}>{s.store_name}</option>)}
            </select>
          </Field>
          <Field label="Waybill Range Start" required>
            <input value={form.waybill_start} onChange={e => set('waybill_start', e.target.value)} className={inp} style={inpStyle} placeholder="e.g. 1000" />
          </Field>
          <Field label="Waybill Range End" required>
            <input value={form.waybill_end} onChange={e => set('waybill_end', e.target.value)} className={inp} style={inpStyle} placeholder="e.g. 100000" />
          </Field>
          <Field label="Status">
            <select value={form.status} onChange={e => set('status', e.target.value)} className={inp} style={inpStyle}>
              <option>Active</option>
              <option>Inactive</option>
            </select>
          </Field>
        </div>
        <div className="flex gap-3">
          <button onClick={onClose} className="flex-1 py-2 rounded text-sm font-semibold" style={{ background: 'rgba(30,40,100,0.8)', border: '1px solid rgba(139,92,246,0.25)', color: '#a0a8d0' }}>BACK</button>
          <button onClick={onSave} disabled={saving} className="flex-1 py-2 rounded text-sm font-bold text-white disabled:opacity-50" style={{ background: 'linear-gradient(135deg,#10b981,#059669)' }}>{saving ? 'SAVING...' : 'SAVE'}</button>
        </div>
      </div>
    </div>
  )
}

function WaybillRanges() {
  const [rows, setRows]     = useState([])
  const [stores, setStores] = useState([])
  const [courierOptions, setCourierOptions] = useState([])
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [modal, setModal]   = useState(null)
  const [editing, setEditing] = useState(null)
  const [form, setForm]     = useState({ ...emptyRange })
  const [filters, setFilters] = useState({ deliver_company: '', store_id: '', status: '' })

  const load = useCallback(async (f = filters) => {
    setLoading(true)
    try {
      const [r, s] = await Promise.all([api.get('/seller/waybill-ranges', { params: f }), api.get('/seller/stores')])
      setRows(r.data || []); setStores(s.data || [])
    } catch { toast.error('Failed to load') }
    finally { setLoading(false) }
  }, [filters])

  useEffect(() => { load() }, [load])

  useEffect(() => {
    api.get('/seller/waybill-ranges/couriers')
      .then((response) => {
        const dynamic = Array.isArray(response.data) ? response.data : []
        setCourierOptions(Array.from(new Set(dynamic.filter(Boolean))).sort((a, b) => a.localeCompare(b)))
      })
      .catch(() => {})
  }, [])

  const openCreate = () => { setForm({ ...emptyRange }); setEditing(null); setModal('create') }
  const openEdit = (row) => { setForm({ store_id: row.store_id||'', deliver_company: row.deliver_company, waybill_start: row.waybill_start, waybill_end: row.waybill_end, status: row.status }); setEditing(row); setModal('edit') }

  const save = async () => {
    if (!form.deliver_company) { toast.error('Deliver company is required'); return }
    if (!form.waybill_start || !form.waybill_end) { toast.error('Waybill range is required'); return }
    setSaving(true)
    try {
      if (modal === 'create') { await api.post('/seller/waybill-ranges', form); toast.success('Waybill range created') }
      else { await api.put(`/seller/waybill-ranges/${editing.id}`, form); toast.success('Updated') }
      setModal(null); load()
    } catch (e) { toast.error(e?.response?.data?.message || 'Failed') }
    finally { setSaving(false) }
  }

  const del = async (id) => {
    if (!confirm('Delete this waybill range?')) return
    try { await api.delete(`/seller/waybill-ranges/${id}`); toast.success('Deleted'); load() }
    catch { toast.error('Failed') }
  }

  return (
    <>
      {modal && <WaybillRangeModal title={modal === 'create' ? 'Create Deliver Waybill Range' : 'Update Waybill Range'} form={form} setForm={setForm} stores={stores} courierOptions={courierOptions} onSave={save} onClose={() => setModal(null)} saving={saving} />}
      <div className="flex items-center justify-between mb-4">
        <div className="flex gap-3 flex-wrap">
          <select value={filters.deliver_company} onChange={e => setFilters(f => ({ ...f, deliver_company: e.target.value }))}
            className="rounded px-3 py-1.5 text-xs focus:outline-none" style={{ ...inpStyle, minWidth: 160 }}>
            <option value="">Select All Delivery Services</option>
            {courierOptions.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
          <select value={filters.store_id} onChange={e => setFilters(f => ({ ...f, store_id: e.target.value }))}
            className="rounded px-3 py-1.5 text-xs focus:outline-none" style={{ ...inpStyle, minWidth: 140 }}>
            <option value="">All Stores</option>
            {stores.map(s => <option key={s.id} value={s.id}>{s.store_name}</option>)}
          </select>
          <select value={filters.status} onChange={e => setFilters(f => ({ ...f, status: e.target.value }))}
            className="rounded px-3 py-1.5 text-xs focus:outline-none" style={{ ...inpStyle, minWidth: 100 }}>
            <option value="">All Status</option>
            <option>Active</option>
            <option>Inactive</option>
          </select>
          <button onClick={() => load(filters)} className="px-3 py-1.5 rounded text-xs font-bold text-white" style={{ background: 'var(--gradient-primary)' }}>Filter</button>
        </div>
        <button onClick={openCreate} className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-bold text-white" style={{ background: 'var(--gradient-primary)' }}>
          <Plus size={14} /> CREATE WAYBILL RANGE
        </button>
      </div>
      <div className="rounded-xl overflow-hidden" style={{ background: '#141840', border: '1px solid rgba(139,92,246,0.18)' }}>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr style={{ borderBottom: '1px solid rgba(139,92,246,0.15)', background: 'rgba(124,58,237,0.05)' }}>
                {['#', 'Deliver Company', 'Store', 'Created Date', 'Waybill Range Start', 'Waybill Range End', 'Status', ''].map(h => (
                  <th key={h} className={th} style={{ color: '#7c3aed' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? <tr><td colSpan={8} className="text-center py-10 text-xs" style={{ color: '#6870a0' }}>Loading...</td></tr>
              : rows.length === 0 ? <tr><td colSpan={8} className="text-center py-10 text-xs" style={{ color: '#6870a0' }}>No waybill ranges yet.</td></tr>
              : rows.map((row, i) => (
                <tr key={row.id} style={{ borderBottom: '1px solid rgba(139,92,246,0.08)' }} className="hover:bg-[#1f2460] transition-colors">
                  <td className={td} style={{ color: '#a0a8d0' }}>{i+1}</td>
                  <td className={td} style={{ color: '#e8e4ff' }}>{row.deliver_company}</td>
                  <td className={td} style={{ color: '#a0a8d0' }}>{row.store_name || '—'}</td>
                  <td className={td} style={{ color: '#a0a8d0' }}>{row.created_at?.slice(0,10)}</td>
                  <td className={td} style={{ color: '#a0a8d0' }}>{row.waybill_start}</td>
                  <td className={td} style={{ color: '#a0a8d0' }}>{row.waybill_end}</td>
                  <td className={td}>
                    <span className="px-2 py-0.5 rounded-full text-xs font-bold" style={{ background: row.status === 'Active' ? 'rgba(16,185,129,0.15)' : 'rgba(100,116,139,0.15)', color: row.status === 'Active' ? '#34d399' : '#94a3b8' }}>{row.status}</span>
                  </td>
                  <td className={td}>
                    <div className="flex gap-2">
                      <button onClick={() => openEdit(row)} className="text-blue-400 hover:text-blue-300"><Edit2 size={14} /></button>
                      <button onClick={() => del(row.id)} className="text-red-400 hover:text-red-300"><Trash2 size={14} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  )
}

// ════════════════════════════════════════════════════════════════
// TAB 5: SMS Gateway
// ════════════════════════════════════════════════════════════════
const DRIVERS = [
  { value: 'fitsms',   label: 'FitSMS (Sri Lanka)' },
  { value: 'vonage',   label: 'Vonage' },
  { value: 'dialog',   label: 'Dialog LK' },
  { value: 'textbelt', label: 'Textbelt' },
  { value: 'log',      label: 'Log only (testing)' },
]

const DRIVER_FIELDS = {
  fitsms:   [{ key: 'api_token', label: 'API Token', type: 'password' }, { key: 'sender_id', label: 'Sender ID', type: 'text' }],
  vonage:   [{ key: 'api_key', label: 'API Key', type: 'text' }, { key: 'api_secret', label: 'API Secret', type: 'password' }, { key: 'sender_id', label: 'Sender Name', type: 'text' }],
  dialog:   [{ key: 'api_key', label: 'API Key', type: 'password' }, { key: 'sender_id', label: 'Sender ID', type: 'text' }],
  textbelt: [{ key: 'api_token', label: 'API Key', type: 'password' }],
  log:      [],
}

function SmsGateway() {
  const [gateway, setGateway]   = useState(null)
  const [loading, setLoading]   = useState(true)
  const [saving, setSaving]     = useState(false)
  const [testing, setTesting]   = useState(false)
  const [form, setForm]         = useState({ driver: 'fitsms', api_token: '', sender_id: '', api_key: '', api_secret: '', is_active: true })

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const r = await api.get('/seller/sms-gateway')
      if (r.data) {
        setGateway(r.data)
        setForm(f => ({ ...f, driver: r.data.driver, sender_id: r.data.sender_id || '', is_active: r.data.is_active }))
      }
    } catch { /* no gateway yet */ }
    finally { setLoading(false) }
  }, [])

  useEffect(() => { load() }, [load])

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }))

  const save = async () => {
    if (!form.driver) { toast.error('Select a driver'); return }
    setSaving(true)
    try {
      const r = await api.post('/seller/sms-gateway', form)
      setGateway(r.data)
      toast.success('SMS gateway saved')
      // Clear sensitive fields from form state after save
      setForm(f => ({ ...f, api_token: '', api_key: '', api_secret: '' }))
    } catch (e) { toast.error(e?.response?.data?.message || 'Failed') }
    finally { setSaving(false) }
  }

  const testGateway = async () => {
    setTesting(true)
    try {
      const r = await api.post('/seller/sms-gateway/test')
      toast.success(r.data.message)
    } catch (e) { toast.error(e?.response?.data?.message || 'Test failed') }
    finally { setTesting(false) }
  }

  const remove = async () => {
    if (!confirm('Remove SMS gateway configuration?')) return
    try {
      await api.delete('/seller/sms-gateway')
      setGateway(null)
      setForm({ driver: 'fitsms', api_token: '', sender_id: '', api_key: '', api_secret: '', is_active: true })
      toast.success('Gateway removed')
    } catch { toast.error('Failed') }
  }

  const fields = DRIVER_FIELDS[form.driver] || []

  return (
    <div className="max-w-2xl">
      {/* Info banner */}
      <div className="rounded-xl p-4 mb-5" style={{ background: 'rgba(139,92,246,0.08)', border: '1px solid rgba(139,92,246,0.2)' }}>
        <p className="text-sm font-semibold mb-1" style={{ color: '#c4b5fd' }}>How it works</p>
        <ul className="text-xs space-y-1" style={{ color: '#a0a8d0' }}>
          <li>• Platform SMS (OTP, login) always uses the admin gateway from server config</li>
          <li>• CX order status notifications (dispatch, delivery, etc.) use <strong style={{ color: '#e8e4ff' }}>your own SMS gateway</strong></li>
          <li>• If you skip this, customers will NOT receive order status SMS updates</li>
          <li>• You can add or update this at any time</li>
        </ul>
      </div>

      {/* Current status */}
      {gateway && (
        <div className="rounded-xl p-3 mb-4 flex items-center justify-between" style={{ background: gateway.is_active ? 'rgba(16,185,129,0.10)' : 'rgba(100,116,139,0.10)', border: `1px solid ${gateway.is_active ? 'rgba(16,185,129,0.25)' : 'rgba(100,116,139,0.25)'}` }}>
          <div className="flex items-center gap-2">
            {gateway.is_active ? <CheckCircle size={16} style={{ color: '#34d399' }} /> : <AlertTriangle size={16} style={{ color: '#94a3b8' }} />}
            <div>
              <p className="text-sm font-semibold" style={{ color: '#e8e4ff' }}>
                {DRIVERS.find(d => d.value === gateway.driver)?.label || gateway.driver}
              </p>
              <p className="text-xs" style={{ color: '#a0a8d0' }}>
                {gateway.sender_id ? `Sender: ${gateway.sender_id} · ` : ''}
                {gateway.has_credentials ? 'Credentials saved' : 'No credentials'} · {gateway.is_active ? 'Active' : 'Inactive'}
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <button onClick={testGateway} disabled={testing || !gateway.has_credentials}
              className="px-3 py-1.5 rounded text-xs font-bold disabled:opacity-40"
              style={{ background: 'rgba(139,92,246,0.15)', color: '#c4b5fd', border: '1px solid rgba(139,92,246,0.3)' }}>
              {testing ? 'Sending...' : 'Test SMS'}
            </button>
            <button onClick={remove} className="px-3 py-1.5 rounded text-xs font-bold"
              style={{ background: 'rgba(239,68,68,0.10)', color: '#f87171', border: '1px solid rgba(239,68,68,0.25)' }}>
              Remove
            </button>
          </div>
        </div>
      )}

      {/* Form */}
      <div className="rounded-xl p-5" style={{ background: '#141840', border: '1px solid rgba(139,92,246,0.18)' }}>
        <p className="text-sm font-semibold mb-4" style={{ color: '#e8e4ff' }}>{gateway ? 'Update SMS Gateway' : 'Configure SMS Gateway'}</p>

        <div className="space-y-3">
          <Field label="SMS Driver" required>
            <select value={form.driver} onChange={e => set('driver', e.target.value)} className={inp} style={inpStyle}>
              {DRIVERS.map(d => <option key={d.value} value={d.value}>{d.label}</option>)}
            </select>
          </Field>

          {fields.map(field => (
            <Field key={field.key} label={field.label}>
              <input
                type={field.type}
                value={form[field.key] || ''}
                onChange={e => set(field.key, e.target.value)}
                className={inp}
                style={inpStyle}
                placeholder={gateway?.has_credentials ? '(leave blank to keep existing)' : ''}
              />
            </Field>
          ))}

          <Field label="Status">
            <select value={form.is_active ? 'true' : 'false'} onChange={e => set('is_active', e.target.value === 'true')} className={inp} style={inpStyle}>
              <option value="true">Active</option>
              <option value="false">Inactive</option>
            </select>
          </Field>
        </div>

        <div className="flex gap-3 mt-5">
          <button onClick={save} disabled={saving}
            className="flex-1 py-2 rounded text-sm font-bold text-white disabled:opacity-50"
            style={{ background: 'linear-gradient(135deg,#10b981,#059669)' }}>
            {saving ? 'SAVING...' : gateway ? 'UPDATE GATEWAY' : 'SAVE GATEWAY'}
          </button>
        </div>

        {form.driver !== 'log' && (
          <p className="text-xs mt-3 text-center" style={{ color: '#6870a0' }}>
            Credentials are encrypted and stored securely. Use Test SMS to verify after saving.
          </p>
        )}
      </div>
    </div>
  )
}

// ════════════════════════════════════════════════════════════════
// MAIN MyCompany component
// ════════════════════════════════════════════════════════════════
const TABS = [
  { key: 'company',  label: 'Company Management', icon: Building },
  { key: 'stores',   label: 'Stores Management',  icon: Store },
  { key: 'users',    label: 'User Management',    icon: Users },
  { key: 'waybill',  label: 'Set Waybill Range',  icon: Hash },
]

export default function MyCompany() {
  const location = useLocation()
  const isLight = document.documentElement.dataset.theme === 'light'
  const deriveTabKey = useCallback((pathname) => {
    const last = pathname.split('/').pop()
    return TABS.some(t => t.key === last) ? last : 'company'
  }, [])
  const [activeKey, setActiveKey] = useState(() => deriveTabKey(location.pathname))

  useEffect(() => {
    setActiveKey(deriveTabKey(location.pathname))
  }, [deriveTabKey, location.pathname])

  return (
    <DashboardLayout>
      <div className="my-company-page flex flex-col gap-4">
        <h1 className="text-lg font-bold" style={{ color: isLight ? '#111111' : '#e8e4ff' }}>My Company</h1>

        {/* Sub-nav tabs */}
        <div className="flex gap-1 overflow-x-auto pb-1" style={{ borderBottom: isLight ? '1px solid #e5e7eb' : '1px solid rgba(139,92,246,0.15)' }}>
          {TABS.map(tab => {
            const active = activeKey === tab.key
            return (
              <button key={tab.key}
                type="button"
                onClick={() => setActiveKey(tab.key)}
                className="flex items-center gap-2 px-4 py-2.5 rounded-t-lg text-sm font-medium whitespace-nowrap"
                style={{
                  background: active ? 'var(--sidebar-active-bg)' : 'transparent',
                  color: active ? 'var(--sidebar-text-active)' : 'var(--sidebar-text)',
                  borderBottom: active ? '2px solid var(--color-primary)' : '2px solid transparent',
                }}>
                <tab.icon size={14} />
                {tab.label}
              </button>
            )
          })}
        </div>

        {/* Tab content */}
        <div>
          {activeKey === 'company' && <CompanyManagement />}
          {activeKey === 'stores'  && <StoresManagement />}
          {activeKey === 'users'   && <UserManagement />}
          {activeKey === 'waybill' && <WaybillRanges />}
        </div>
      </div>
    </DashboardLayout>
  )
}
