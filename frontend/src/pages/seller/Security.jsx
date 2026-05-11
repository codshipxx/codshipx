import { useState } from 'react'
import { useDispatch } from 'react-redux'
import { KeyRound, Lock, ShieldCheck } from 'lucide-react'
import toast from 'react-hot-toast'
import DashboardLayout from '@/components/layout/DashboardLayout'
import api from '@/utils/api'
import { setUser } from '@/store/slices/authSlice'
import FaceEnrollmentCard from '@/components/security/FaceEnrollmentCard'

export default function SellerSecurity() {
  const dispatch = useDispatch()
  const [loadingSet, setLoadingSet] = useState(false)
  const [loadingChange, setLoadingChange] = useState(false)
  const [setForm, setSetForm] = useState({ password: '', password_confirmation: '' })
  const [changeForm, setChangeForm] = useState({ old_password: '', new_password: '', new_password_confirmation: '' })

  const setPassword = async (e) => {
    e.preventDefault()
    if (!setForm.password || setForm.password.length < 8) {
      toast.error('New password must be at least 8 characters')
      return
    }
    if (setForm.password !== setForm.password_confirmation) {
      toast.error('Passwords do not match')
      return
    }

    setLoadingSet(true)
    try {
      const res = await api.post('/auth/password/set', setForm)
      dispatch(setUser(res.data.user))
      toast.success('Password created successfully')
      setSetForm({ password: '', password_confirmation: '' })
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to create password')
    } finally {
      setLoadingSet(false)
    }
  }

  const changePassword = async (e) => {
    e.preventDefault()
    if (!changeForm.old_password) {
      toast.error('Old password is required')
      return
    }
    if (!changeForm.new_password || changeForm.new_password.length < 8) {
      toast.error('New password must be at least 8 characters')
      return
    }
    if (changeForm.new_password !== changeForm.new_password_confirmation) {
      toast.error('Passwords do not match')
      return
    }

    setLoadingChange(true)
    try {
      const res = await api.post('/auth/password/change', {
        old_password: changeForm.old_password,
        new_password: changeForm.new_password,
        new_password_confirmation: changeForm.new_password_confirmation,
      })
      dispatch(setUser(res.data.user))
      toast.success('Password changed successfully')
      setChangeForm({ old_password: '', new_password: '', new_password_confirmation: '' })
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to change password')
    } finally {
      setLoadingChange(false)
    }
  }

  return (
    <DashboardLayout>
      <div className="max-w-4xl mx-auto">
        <div className="rounded-2xl p-5 mb-5" style={{ background: 'var(--color-card)', border: '1px solid var(--color-border)', boxShadow: 'var(--shadow-card)' }}>
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-xl flex items-center justify-center text-white" style={{ background: 'var(--gradient-primary)' }}>
              <ShieldCheck size={20} />
            </div>
            <div>
              <h1 className="text-xl font-bold" style={{ color: 'var(--text-primary)' }}>Password & Security</h1>
              <p className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>
                Create a login password for mobile + password sign-in, or change your existing password securely.
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <form onSubmit={setPassword} className="rounded-2xl p-5" style={{ background: 'var(--color-card)', border: '1px solid var(--color-border)', boxShadow: 'var(--shadow-card)' }}>
            <div className="flex items-center gap-2 mb-4">
              <KeyRound size={17} style={{ color: 'var(--color-primary)' }} />
              <h2 className="font-semibold" style={{ color: 'var(--text-primary)' }}>Create Password</h2>
            </div>
            <p className="text-xs mb-4" style={{ color: 'var(--text-muted)' }}>
              Use this if you signed up with Google and now want direct mobile + password login.
            </p>

            <label className="block text-sm mb-1.5" style={{ color: 'var(--text-secondary)' }}>New Password</label>
            <input
              type="password"
              value={setForm.password}
              onChange={(e) => setSetForm((prev) => ({ ...prev, password: e.target.value }))}
              className="w-full rounded-xl px-3 py-2.5 mb-3 outline-none"
              style={{ background: 'var(--header-input-bg)', border: '1px solid var(--color-border)', color: 'var(--text-primary)' }}
            />

            <label className="block text-sm mb-1.5" style={{ color: 'var(--text-secondary)' }}>Retype New Password</label>
            <input
              type="password"
              value={setForm.password_confirmation}
              onChange={(e) => setSetForm((prev) => ({ ...prev, password_confirmation: e.target.value }))}
              className="w-full rounded-xl px-3 py-2.5 mb-4 outline-none"
              style={{ background: 'var(--header-input-bg)', border: '1px solid var(--color-border)', color: 'var(--text-primary)' }}
            />

            <button
              type="submit"
              disabled={loadingSet}
              className="w-full rounded-xl py-2.5 text-sm font-semibold text-white"
              style={{ background: 'var(--gradient-primary)', boxShadow: 'var(--shadow-btn)' }}
            >
              {loadingSet ? 'Saving...' : 'Create Password'}
            </button>
          </form>

          <form onSubmit={changePassword} className="rounded-2xl p-5" style={{ background: 'var(--color-card)', border: '1px solid var(--color-border)', boxShadow: 'var(--shadow-card)' }}>
            <div className="flex items-center gap-2 mb-4">
              <Lock size={17} style={{ color: 'var(--color-primary)' }} />
              <h2 className="font-semibold" style={{ color: 'var(--text-primary)' }}>Change Password</h2>
            </div>
            <p className="text-xs mb-4" style={{ color: 'var(--text-muted)' }}>
              For regular password updates, enter old password and set a new password.
            </p>

            <label className="block text-sm mb-1.5" style={{ color: 'var(--text-secondary)' }}>Old Password</label>
            <input
              type="password"
              value={changeForm.old_password}
              onChange={(e) => setChangeForm((prev) => ({ ...prev, old_password: e.target.value }))}
              className="w-full rounded-xl px-3 py-2.5 mb-3 outline-none"
              style={{ background: 'var(--header-input-bg)', border: '1px solid var(--color-border)', color: 'var(--text-primary)' }}
            />

            <label className="block text-sm mb-1.5" style={{ color: 'var(--text-secondary)' }}>New Password</label>
            <input
              type="password"
              value={changeForm.new_password}
              onChange={(e) => setChangeForm((prev) => ({ ...prev, new_password: e.target.value }))}
              className="w-full rounded-xl px-3 py-2.5 mb-3 outline-none"
              style={{ background: 'var(--header-input-bg)', border: '1px solid var(--color-border)', color: 'var(--text-primary)' }}
            />

            <label className="block text-sm mb-1.5" style={{ color: 'var(--text-secondary)' }}>Retype New Password</label>
            <input
              type="password"
              value={changeForm.new_password_confirmation}
              onChange={(e) => setChangeForm((prev) => ({ ...prev, new_password_confirmation: e.target.value }))}
              className="w-full rounded-xl px-3 py-2.5 mb-4 outline-none"
              style={{ background: 'var(--header-input-bg)', border: '1px solid var(--color-border)', color: 'var(--text-primary)' }}
            />

            <button
              type="submit"
              disabled={loadingChange}
              className="w-full rounded-xl py-2.5 text-sm font-semibold text-white"
              style={{ background: 'linear-gradient(135deg, #1f3a66, #14284a)' }}
            >
              {loadingChange ? 'Updating...' : 'Change Password'}
            </button>
          </form>
        </div>

        <div className="mt-5">
          <FaceEnrollmentCard title="Seller Face Login" />
        </div>
      </div>
    </DashboardLayout>
  )
}
