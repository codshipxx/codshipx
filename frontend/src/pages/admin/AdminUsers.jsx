import { useEffect, useMemo, useState } from 'react'
import { useSelector } from 'react-redux'
import toast from 'react-hot-toast'
import DashboardLayout from '@/components/layout/DashboardLayout'
import api from '@/utils/api'

const FALLBACK_SELLER_ROLES = [
  {
    code: 'seller_admin',
    label: 'Seller Admin',
    permissions: [
      'Manage products (inventory)',
      'Add / manage stock',
      'Create & manage orders',
      'Buy & view credits',
      'Add team members',
      'View reports',
    ],
    limitations: [
      'Controlled by credits',
      'Controlled by risk system',
    ],
  },
  {
    code: 'seller_user',
    label: 'Seller User',
    permissions: [
      'Create orders',
      'Print waybills',
      'Track orders',
      'View inventory (limited)',
    ],
    limitations: [
      'Cannot manage inventory',
      'Cannot buy credits',
      'Cannot manage users',
    ],
  },
  {
    code: 'seller_viewer',
    label: 'Seller Viewer',
    permissions: [
      'View orders',
      'View reports',
    ],
    limitations: [
      'No actions',
    ],
  },
]

const emptyCreate = {
  name: '',
  username: '',
  mobile: '',
  email: '',
  admin_role: 'admin',
  password: '',
  password_confirmation: '',
}

const emptyReset = {
  new_password: '',
  new_password_confirmation: '',
}

const getApiErrorMessage = (error, fallback) => {
  const fieldErrors = error?.response?.data?.errors
  if (fieldErrors && typeof fieldErrors === 'object') {
    const firstError = Object.values(fieldErrors)[0]
    if (Array.isArray(firstError) && firstError[0]) {
      return firstError[0]
    }
  }

  return error?.response?.data?.message || fallback
}

export default function AdminUsers() {
  const { user } = useSelector((s) => s.auth)
  const isSuperAdmin = (user?.admin_role || 'super_admin') === 'super_admin'
  const [loading, setLoading] = useState(false)
  const [rows, setRows] = useState([])
  const [roles, setRoles] = useState([])
  const [sellerRoles, setSellerRoles] = useState([])
  const [q, setQ] = useState('')
  const [createForm, setCreateForm] = useState(emptyCreate)
  const [creating, setCreating] = useState(false)
  const [resetTarget, setResetTarget] = useState(null)
  const [resetForm, setResetForm] = useState(emptyReset)
  const [resetting, setResetting] = useState(false)

  const roleLabel = useMemo(() => {
    const map = {}
    roles.forEach((r) => { map[r.code] = r.label })
    return map
  }, [roles])

  const fetchAll = async (search = '') => {
    setLoading(true)
    try {
      const [rolesRes, sellerRolesRes, usersRes] = await Promise.allSettled([
        api.get('/admin/admin-roles'),
        api.get('/admin/seller-roles'),
        api.get('/admin/admin-users', { params: { q: search } }),
      ])

      if (rolesRes.status !== 'fulfilled' || usersRes.status !== 'fulfilled') {
        throw new Error('Failed to load admin role management data')
      }

      setRoles(rolesRes.value.data?.roles || [])
      setRows(usersRes.value.data?.data || [])

      if (sellerRolesRes.status === 'fulfilled') {
        setSellerRoles(sellerRolesRes.value.data?.roles || FALLBACK_SELLER_ROLES)
      } else {
        setSellerRoles(FALLBACK_SELLER_ROLES)
      }
    } catch {
      toast.error('Failed to load admin users')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (!isSuperAdmin) return
    fetchAll()
  }, [isSuperAdmin])

  const onCreate = async (e) => {
    e.preventDefault()
    setCreating(true)
    try {
      await api.post('/admin/admin-users', createForm)
      toast.success('Admin user created')
      setCreateForm(emptyCreate)
      fetchAll(q)
    } catch (e2) {
      toast.error(getApiErrorMessage(e2, 'Failed to create admin user'))
    } finally {
      setCreating(false)
    }
  }

  const onChangeStatus = async (id, status) => {
    try {
      await api.patch(`/admin/admin-users/${id}`, { status })
      toast.success('Status updated')
      fetchAll(q)
    } catch {
      toast.error('Failed to update status')
    }
  }

  const onChangeRole = async (id, admin_role) => {
    try {
      await api.patch(`/admin/admin-users/${id}`, { admin_role })
      toast.success('Role updated')
      fetchAll(q)
    } catch (e2) {
      toast.error(getApiErrorMessage(e2, 'Failed to update role'))
    }
  }

  const submitReset = async (e) => {
    e.preventDefault()
    if (!resetTarget) return
    setResetting(true)
    try {
      await api.post(`/admin/admin-users/${resetTarget.id}/reset-password`, resetForm)
      toast.success('Password reset and ready to share securely')
      setResetTarget(null)
      setResetForm(emptyReset)
    } catch (e2) {
      toast.error(getApiErrorMessage(e2, 'Failed to reset password'))
    } finally {
      setResetting(false)
    }
  }

  if (!isSuperAdmin) {
    return (
      <DashboardLayout isAdmin>
        <div id="dash-content" className="rounded-xl p-5" style={{ border: '1px solid var(--color-border)', background: 'var(--color-card)' }}>
          <h1 className="text-xl font-bold">Admin Role Management</h1>
          <p className="mt-2 text-sm">Only Super Admin can manage admin users.</p>
        </div>
      </DashboardLayout>
    )
  }

  return (
    <DashboardLayout isAdmin>
      <div className="space-y-5" id="dash-content">
        <div className="rounded-xl p-4" style={{ border: '1px solid var(--color-border)', background: 'var(--color-card)' }}>
          <h1 className="text-xl font-bold">Admin Role Management</h1>
          <p className="text-sm opacity-80 mt-1">Super Admin can create and control all admin accounts.</p>
        </div>

        <form onSubmit={onCreate} className="rounded-xl p-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3" style={{ border: '1px solid var(--color-border)', background: 'var(--color-card)' }}>
          <input value={createForm.name} onChange={(e) => setCreateForm((s) => ({ ...s, name: e.target.value }))} placeholder="Full Name" required className="rounded-lg px-3 py-2 border" />
          <input value={createForm.username} onChange={(e) => setCreateForm((s) => ({ ...s, username: e.target.value }))} placeholder="Username" required className="rounded-lg px-3 py-2 border" />
          <input value={createForm.mobile} onChange={(e) => setCreateForm((s) => ({ ...s, mobile: e.target.value }))} placeholder="Mobile (07XXXXXXXX)" required className="rounded-lg px-3 py-2 border" />
          <input value={createForm.email} onChange={(e) => setCreateForm((s) => ({ ...s, email: e.target.value }))} placeholder="Email (optional)" className="rounded-lg px-3 py-2 border" />
          <select value={createForm.admin_role} onChange={(e) => setCreateForm((s) => ({ ...s, admin_role: e.target.value }))} className="rounded-lg px-3 py-2 border">
            {roles.map((r) => <option key={r.code} value={r.code}>{r.label}</option>)}
          </select>
          <input type="password" value={createForm.password} onChange={(e) => setCreateForm((s) => ({ ...s, password: e.target.value }))} placeholder="Password" required className="rounded-lg px-3 py-2 border" />
          <input type="password" value={createForm.password_confirmation} onChange={(e) => setCreateForm((s) => ({ ...s, password_confirmation: e.target.value }))} placeholder="Confirm Password" required className="rounded-lg px-3 py-2 border" />
          <button disabled={creating} className="rounded-lg px-4 py-2 font-semibold" style={{ background: '#98CC40', color: '#111111', border: '1px solid #7aaa30' }}>
            {creating ? 'Creating...' : 'Create Admin User'}
          </button>
        </form>

        <div className="rounded-xl p-4" style={{ border: '1px solid var(--color-border)', background: 'var(--color-card)' }}>
          <h2 className="text-lg font-bold">Role Matrix</h2>
          <p className="text-sm opacity-80 mt-1">Admin Operations and Seller-side role permissions/limitations.</p>

          <div className="mt-4 grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="rounded-lg p-3" style={{ border: '1px solid var(--color-border)' }}>
              <h3 className="text-base font-semibold">Admin Roles</h3>
              <div className="mt-3 space-y-3">
                {roles.map((role) => (
                  <div key={role.code} className="rounded-md p-3" style={{ border: '1px solid var(--color-border)' }}>
                    <p className="font-semibold">{role.label}</p>
                    <p className="text-xs mt-1 opacity-80">Permissions:</p>
                    <ul className="text-xs mt-1 list-disc list-inside opacity-80">
                      {(role.permissions || []).map((permission) => (
                        <li key={`${role.code}-perm-${permission}`}>{permission}</li>
                      ))}
                    </ul>
                    {!!(role.limitations || []).length && (
                      <>
                        <p className="text-xs mt-2 opacity-80">Limitations:</p>
                        <ul className="text-xs mt-1 list-disc list-inside opacity-80">
                          {(role.limitations || []).map((limitation) => (
                            <li key={`${role.code}-limit-${limitation}`}>{limitation}</li>
                          ))}
                        </ul>
                      </>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-lg p-3" style={{ border: '1px solid var(--color-border)' }}>
              <h3 className="text-base font-semibold">Seller Side Roles</h3>
              <div className="mt-3 space-y-3">
                {sellerRoles.map((role) => (
                  <div key={role.code} className="rounded-md p-3" style={{ border: '1px solid var(--color-border)' }}>
                    <p className="font-semibold">{role.label}</p>
                    <p className="text-xs mt-1 opacity-80">Permissions:</p>
                    <ul className="text-xs mt-1 list-disc list-inside opacity-80">
                      {(role.permissions || []).map((permission) => (
                        <li key={`${role.code}-perm-${permission}`}>{permission}</li>
                      ))}
                    </ul>
                    {!!(role.limitations || []).length && (
                      <>
                        <p className="text-xs mt-2 opacity-80">Limitations:</p>
                        <ul className="text-xs mt-1 list-disc list-inside opacity-80">
                          {(role.limitations || []).map((limitation) => (
                            <li key={`${role.code}-limit-${limitation}`}>{limitation}</li>
                          ))}
                        </ul>
                      </>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="rounded-xl p-4" style={{ border: '1px solid var(--color-border)', background: 'var(--color-card)' }}>
          <div className="flex items-center gap-2 mb-3">
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search admin users" className="rounded-lg px-3 py-2 border w-full max-w-sm" />
            <button onClick={() => fetchAll(q)} className="rounded-lg px-4 py-2 font-semibold" style={{ background: '#98CC40', color: '#111111', border: '1px solid #7aaa30' }}>Search</button>
          </div>

          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead>
                <tr>
                  <th className="text-left px-2 py-2 border">Name</th>
                  <th className="text-left px-2 py-2 border">Username</th>
                  <th className="text-left px-2 py-2 border">Mobile</th>
                  <th className="text-left px-2 py-2 border">Role</th>
                  <th className="text-left px-2 py-2 border">Status</th>
                  <th className="text-left px-2 py-2 border">Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={6} className="px-2 py-3 border">Loading...</td></tr>
                ) : rows.length === 0 ? (
                  <tr><td colSpan={6} className="px-2 py-3 border">No admin users found.</td></tr>
                ) : rows.map((row) => (
                  <tr key={row.id}>
                    <td className="px-2 py-2 border">{row.name}</td>
                    <td className="px-2 py-2 border">{row.username || '-'}</td>
                    <td className="px-2 py-2 border">{row.mobile}</td>
                    <td className="px-2 py-2 border">
                      <select value={row.admin_role || 'super_admin'} onChange={(e) => onChangeRole(row.id, e.target.value)} className="rounded px-2 py-1 border">
                        {roles.map((r) => <option key={r.code} value={r.code}>{roleLabel[r.code] || r.code}</option>)}
                      </select>
                    </td>
                    <td className="px-2 py-2 border">
                      <select value={row.status} onChange={(e) => onChangeStatus(row.id, e.target.value)} className="rounded px-2 py-1 border">
                        <option value="active">active</option>
                        <option value="suspended">suspended</option>
                        <option value="banned">banned</option>
                      </select>
                    </td>
                    <td className="px-2 py-2 border">
                      <button onClick={() => setResetTarget(row)} className="rounded px-3 py-1 font-semibold" style={{ background: '#98CC40', color: '#111111', border: '1px solid #7aaa30' }}>Reset Password</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {resetTarget && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.45)' }}>
            <form onSubmit={submitReset} className="w-full max-w-md rounded-xl p-4" style={{ background: '#ffffff', border: '1px solid #111111' }}>
              <h3 className="text-lg font-bold">Reset password: {resetTarget.username || resetTarget.name}</h3>
              <div className="mt-3 space-y-2">
                <input type="password" value={resetForm.new_password} onChange={(e) => setResetForm((s) => ({ ...s, new_password: e.target.value }))} placeholder="New password" required className="w-full rounded-lg px-3 py-2 border" />
                <input type="password" value={resetForm.new_password_confirmation} onChange={(e) => setResetForm((s) => ({ ...s, new_password_confirmation: e.target.value }))} placeholder="Confirm new password" required className="w-full rounded-lg px-3 py-2 border" />
              </div>
              <div className="mt-4 flex justify-end gap-2">
                <button type="button" onClick={() => setResetTarget(null)} className="rounded px-4 py-2 border">Cancel</button>
                <button disabled={resetting} className="rounded px-4 py-2 font-semibold" style={{ background: '#98CC40', color: '#111111', border: '1px solid #7aaa30' }}>
                  {resetting ? 'Resetting...' : 'Confirm Reset'}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </DashboardLayout>
  )
}
