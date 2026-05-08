import { CheckCircle2, UserCircle2 } from 'lucide-react'
import api from '@/utils/api'

export default function ProfilePage({
  needsProfileCompletion,
  completeForm,
  onChangeForm,
  onSaveProfile,
  savingComplete,
  customer,
  onAvatarUpload,
  onAvatarRemove,
  avatarBusy,
}) {
  const apiOrigin = (() => {
    try {
      return new URL(api?.defaults?.baseURL || '/api', window.location.origin).origin
    } catch {
      return window.location.origin
    }
  })()

  const avatarUrl = customer?.avatar_url
    ? (/^https?:\/\//i.test(customer.avatar_url)
      ? customer.avatar_url
      : `${apiOrigin}${customer.avatar_url.startsWith('/') ? customer.avatar_url : `/${customer.avatar_url}`}`)
    : ''

  return (
    <div className="rounded-[28px] p-6 shadow-sm" style={{ border: '1px solid var(--color-border)', background: 'var(--color-card)' }}>
      <div className="flex items-center gap-2">
        <UserCircle2 size={18} />
        <h3 className="text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>Profile</h3>
      </div>

      {needsProfileCompletion ? (
        <p className="mt-3 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-800">
          Complete all required fields to unlock complaints.
        </p>
      ) : (
        <p className="mt-3 inline-flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-700">
          <CheckCircle2 size={16} /> Profile completed.
        </p>
      )}

      <div className="mt-5 grid gap-5 xl:grid-cols-[0.72fr_1.28fr]">
        <div className="rounded-[24px] p-5" style={{ border: '1px solid var(--color-border)', background: 'rgba(152,204,64,0.05)' }}>
          <p className="mb-3 text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>Avatar & Access</p>
          <div className="flex flex-col gap-4">
            <div className="h-24 w-24 overflow-hidden rounded-[24px]" style={{ border: '1px solid var(--color-border)', background: 'var(--color-bg)' }}>
            {avatarUrl ? (
              <img src={avatarUrl} alt="Customer avatar" className="h-full w-full object-cover" onError={(e) => { e.currentTarget.style.display = 'none' }} />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-xs" style={{ color: 'var(--text-muted)' }}>No photo</div>
            )}
            </div>

            <div className="flex flex-wrap gap-2">
              <label className="flex h-10 cursor-pointer items-center rounded-xl px-3 text-xs font-semibold" style={{ border: '1px solid var(--color-border)', background: 'rgba(152,204,64,0.08)', color: 'var(--text-primary)' }}>
                {avatarBusy ? 'Uploading...' : 'Upload Avatar'}
                <input type="file" accept="image/*" className="hidden" onChange={(e) => onAvatarUpload(e.target.files?.[0] || null)} />
              </label>
              <button type="button" onClick={onAvatarRemove} disabled={avatarBusy || !customer?.avatar_url} className="h-10 rounded-xl border border-rose-300 bg-rose-50 px-3 text-xs font-semibold text-rose-700 disabled:opacity-60">
                Remove Avatar
              </button>
            </div>

            <div className="rounded-2xl p-4 text-sm" style={{ border: '1px solid var(--color-border)', background: 'var(--color-bg)', color: 'var(--text-secondary)' }}>
              Set a password here so future customer sign-ins can work exactly like the seller login flow, without needing OTP every time.
            </div>
          </div>
        </div>

        <div className="rounded-[24px]" style={{ border: '1px solid var(--color-border)', background: 'var(--color-card)' }}>
          <div className="px-5 py-4" style={{ borderBottom: '1px solid var(--color-border)' }}>
            <p className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>Identity & Contact</p>
          </div>
          <div className="grid gap-3 p-5 md:grid-cols-2">
            <input value={completeForm.name} onChange={(e) => onChangeForm('name', e.target.value)} placeholder="Full Name" className="h-11 rounded-xl px-3 text-sm outline-none" style={{ border: '1px solid var(--color-border)', background: 'var(--color-bg)', color: 'var(--text-primary)' }} />
            <input value={completeForm.email} onChange={(e) => onChangeForm('email', e.target.value)} placeholder="Email" className="h-11 rounded-xl px-3 text-sm outline-none" style={{ border: '1px solid var(--color-border)', background: 'var(--color-bg)', color: 'var(--text-primary)' }} />
            <input type="date" value={completeForm.birthday} onChange={(e) => onChangeForm('birthday', e.target.value)} className="h-11 rounded-xl px-3 text-sm outline-none" style={{ border: '1px solid var(--color-border)', background: 'var(--color-bg)', color: 'var(--text-primary)' }} />
            <select value={completeForm.gender} onChange={(e) => onChangeForm('gender', e.target.value)} className="h-11 rounded-xl px-3 text-sm outline-none" style={{ border: '1px solid var(--color-border)', background: 'var(--color-bg)', color: 'var(--text-primary)' }}>
              <option value="">Gender</option>
              <option value="male">Male</option>
              <option value="female">Female</option>
              <option value="other">Other</option>
              <option value="prefer_not_to_say">Prefer not to say</option>
            </select>
            <input value={completeForm.address} onChange={(e) => onChangeForm('address', e.target.value)} placeholder="Address" className="h-11 rounded-xl px-3 text-sm outline-none md:col-span-2" style={{ border: '1px solid var(--color-border)', background: 'var(--color-bg)', color: 'var(--text-primary)' }} />
            <input value={completeForm.city} onChange={(e) => onChangeForm('city', e.target.value)} placeholder="City" className="h-11 rounded-xl px-3 text-sm outline-none" style={{ border: '1px solid var(--color-border)', background: 'var(--color-bg)', color: 'var(--text-primary)' }} />
            <input value={completeForm.district} onChange={(e) => onChangeForm('district', e.target.value)} placeholder="District" className="h-11 rounded-xl px-3 text-sm outline-none" style={{ border: '1px solid var(--color-border)', background: 'var(--color-bg)', color: 'var(--text-primary)' }} />
          </div>
        </div>

        <div className="rounded-[24px]" style={{ border: '1px solid var(--color-border)', background: 'var(--color-card)' }}>
          <div className="px-5 py-4" style={{ borderBottom: '1px solid var(--color-border)' }}>
            <p className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>Login Credentials</p>
          </div>
          <div className="grid gap-3 p-5 md:grid-cols-2">
            <input value={completeForm.username} onChange={(e) => onChangeForm('username', e.target.value)} placeholder="Username" className="h-11 rounded-xl px-3 text-sm outline-none md:col-span-2" style={{ border: '1px solid var(--color-border)', background: 'var(--color-bg)', color: 'var(--text-primary)' }} />
            <input type="password" value={completeForm.password} onChange={(e) => onChangeForm('password', e.target.value)} placeholder="New Password (optional)" className="h-11 rounded-xl px-3 text-sm outline-none" style={{ border: '1px solid var(--color-border)', background: 'var(--color-bg)', color: 'var(--text-primary)' }} />
            <input type="password" value={completeForm.password_confirmation} onChange={(e) => onChangeForm('password_confirmation', e.target.value)} placeholder="Confirm New Password" className="h-11 rounded-xl px-3 text-sm outline-none" style={{ border: '1px solid var(--color-border)', background: 'var(--color-bg)', color: 'var(--text-primary)' }} />
          </div>
        </div>
      </div>

      <button type="button" onClick={onSaveProfile} disabled={savingComplete} className="mt-5 h-11 rounded-2xl bg-emerald-700 px-5 text-sm font-bold text-white disabled:opacity-60">
        {savingComplete ? 'Saving...' : 'Save Profile'}
      </button>
    </div>
  )
}
