import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowRight, Eye, EyeOff, KeyRound, MessageSquare, Package,
  Shield, Smartphone, Star, Truck, UserRound,
} from 'lucide-react'
import toast from 'react-hot-toast'
import api from '@/utils/api'
import { normalizeLkMobile } from '@/utils/googleIdentity'
import { getCxToken, setCxToken } from '@/utils/customerAuth'

function resolveDashboardPath(nextStep) {
  return nextStep === 'profile_completion' ? '/customer?tab=profile' : '/customer'
}

const FEATURES = [
  {
    icon: Package,
    color: '#98CC40',
    glow: 'rgba(152,204,64,0.18)',
    title: 'Real-Time Order Tracking',
    desc: 'Follow every stage of your delivery from dispatch to doorstep.',
  },
  {
    icon: MessageSquare,
    color: '#38bdf8',
    glow: 'rgba(56,189,248,0.18)',
    title: 'Instant Complaint Resolution',
    desc: 'Raise concerns with photo evidence — resolved directly by the seller.',
  },
  {
    icon: Shield,
    color: '#a78bfa',
    glow: 'rgba(167,139,250,0.18)',
    title: 'Secure & Private',
    desc: 'Your delivery details and personal data stay protected at all times.',
  },
]

export default function CustomerLogin() {
  const navigate = useNavigate()
  const [mode, setMode] = useState('password')
  const [showPass, setShowPass] = useState(false)
  const [passwordForm, setPasswordForm] = useState({ login: '', password: '' })
  const [otpForm, setOtpForm] = useState({ mobile: '', otp: '' })
  const [sendingOtp, setSendingOtp] = useState(false)
  const [verifyingOtp, setVerifyingOtp] = useState(false)
  const [loggingIn, setLoggingIn] = useState(false)

  const isAuthenticated = useMemo(() => Boolean(getCxToken()), [])

  useEffect(() => {
    if (isAuthenticated) {
      navigate('/customer', { replace: true })
    }
  }, [isAuthenticated, navigate])

  const applyCustomerSession = (payload) => {
    const token = payload?.cx_token || ''
    if (!token) {
      toast.error('Invalid customer login response')
      return
    }
    setCxToken(token)
    navigate(resolveDashboardPath(payload?.next_step), { replace: true })
  }

  const loginWithPassword = async (e) => {
    e.preventDefault()
    if (!passwordForm.login.trim() || !passwordForm.password.trim()) {
      toast.error('Enter your mobile number and password')
      return
    }
    setLoggingIn(true)
    try {
      const res = await api.post('/public/cx/auth/login', {
        login: passwordForm.login.trim(),
        password: passwordForm.password,
      })
      toast.success('Welcome back!')
      applyCustomerSession(res.data)
    } catch (e) {
      toast.error(e.response?.data?.message || 'Login failed. Please check your credentials.')
    } finally {
      setLoggingIn(false)
    }
  }

  const sendOtp = async () => {
    if (!otpForm.mobile.trim()) {
      toast.error('Enter your mobile number first')
      return
    }
    setSendingOtp(true)
    try {
      await api.post('/public/cx/auth/mobile/send-otp', {
        mobile: normalizeLkMobile(otpForm.mobile.trim()),
      })
      toast.success('OTP sent — check your phone')
    } catch (e) {
      toast.error(e.response?.data?.message || 'Failed to send OTP')
    } finally {
      setSendingOtp(false)
    }
  }

  const loginWithOtp = async (e) => {
    e.preventDefault()
    if (!otpForm.mobile.trim() || otpForm.otp.trim().length !== 6) {
      toast.error('Enter your mobile number and the 6-digit OTP')
      return
    }
    setVerifyingOtp(true)
    try {
      const res = await api.post('/public/cx/auth/mobile/verify', {
        mobile: normalizeLkMobile(otpForm.mobile.trim()),
        otp: otpForm.otp.trim(),
      })
      toast.success('Verified! Taking you to your dashboard.')
      applyCustomerSession(res.data)
    } catch (e) {
      toast.error(e.response?.data?.message || 'OTP verification failed')
    } finally {
      setVerifyingOtp(false)
    }
  }

  return (
    <div
      className="min-h-screen flex items-center justify-center relative overflow-hidden px-4 py-10"
      style={{ background: 'var(--color-bg)' }}
    >
      {/* Background blobs */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -left-32 -top-32 h-[480px] w-[480px] rounded-full blur-[120px]"
          style={{ background: 'radial-gradient(circle, rgba(152,204,64,0.22) 0%, transparent 70%)' }} />
        <div className="absolute -bottom-24 -right-24 h-[400px] w-[400px] rounded-full blur-[100px]"
          style={{ background: 'radial-gradient(circle, rgba(56,189,248,0.18) 0%, transparent 70%)' }} />
        <div className="absolute bottom-1/3 left-1/3 h-[260px] w-[260px] rounded-full blur-[80px]"
          style={{ background: 'radial-gradient(circle, rgba(167,139,250,0.12) 0%, transparent 70%)' }} />
      </div>

      <div
        className="relative z-10 w-full max-w-5xl overflow-hidden rounded-[28px] shadow-[0_40px_120px_rgba(0,0,0,0.50)]"
        style={{ border: '1px solid var(--color-border)', background: 'var(--color-card)' }}
      >
        <div className="grid lg:grid-cols-[1.1fr_0.9fr]">

          {/* ── Left panel ── */}
          <section
            className="relative hidden overflow-hidden lg:flex lg:flex-col lg:justify-between p-10 text-white"
            style={{ background: 'linear-gradient(145deg, #0a1628 0%, #101D38 55%, #0d2040 100%)' }}
          >
            {/* Decorative orbs inside panel */}
            <div className="pointer-events-none absolute inset-0 overflow-hidden">
              <div className="absolute -right-12 -top-12 h-48 w-48 rounded-full blur-[60px]"
                style={{ background: 'rgba(152,204,64,0.15)' }} />
              <div className="absolute bottom-16 left-0 h-36 w-36 rounded-full blur-[50px]"
                style={{ background: 'rgba(56,189,248,0.12)' }} />
            </div>

            <div className="relative z-10">
              {/* Brand */}
              <div className="mb-8 flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl"
                  style={{ background: 'var(--gradient-primary)' }}>
                  <Truck size={20} className="text-white" />
                </div>
                <div>
                  <span className="block text-base font-bold tracking-wide text-white">CODShipX</span>
                  <span className="block text-[10px] font-semibold uppercase tracking-widest"
                    style={{ color: '#98CC40' }}>Customer Portal</span>
                </div>
              </div>

              <h1 className="text-3xl font-bold leading-tight text-white">
                Track, manage &<br />
                <span style={{
                  background: 'linear-gradient(90deg, #98CC40, #38bdf8)',
                  WebkitBackgroundClip: 'text',
                  WebkitTextFillColor: 'transparent',
                }}>resolve — in one place.</span>
              </h1>
              <p className="mt-4 max-w-xs text-sm leading-6" style={{ color: 'rgba(180,200,230,0.75)' }}>
                Sign in to your personal dashboard and stay on top of every order placed through a CODShipX seller.
              </p>

              {/* Rating badge */}
              <div className="mt-6 inline-flex items-center gap-2 rounded-full px-3 py-1.5"
                style={{ background: 'rgba(152,204,64,0.12)', border: '1px solid rgba(152,204,64,0.22)' }}>
                {[1,2,3,4,5].map((s) => (
                  <Star key={s} size={11} fill="#98CC40" className="text-lime-400" />
                ))}
                <span className="text-xs font-semibold" style={{ color: '#98CC40' }}>Trusted by thousands of buyers</span>
              </div>
            </div>

            {/* Feature cards */}
            <div className="relative z-10 mt-8 space-y-3">
              {FEATURES.map(({ icon: Icon, color, glow, title, desc }) => (
                <div
                  key={title}
                  className="flex items-start gap-3 rounded-2xl p-4"
                  style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.07)' }}
                >
                  <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                    style={{ background: glow, border: `1px solid ${color}33` }}>
                    <Icon size={16} style={{ color }} />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-white">{title}</p>
                    <p className="mt-0.5 text-xs leading-5" style={{ color: 'rgba(180,200,230,0.65)' }}>{desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* ── Right panel (login form) ── */}
          <section className="flex flex-col justify-center p-6 sm:p-8 lg:p-10">

            {/* Header */}
            <div className="mb-7">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.25em]"
                    style={{ color: 'var(--color-primary)' }}>Customer Access</p>
                  <h2 className="mt-1.5 text-2xl font-bold leading-tight"
                    style={{ color: 'var(--text-primary)' }}>Welcome back</h2>
                  <p className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>
                    Sign in to track orders and manage your deliveries.
                  </p>
                </div>
                <Link
                  to="/"
                  className="shrink-0 rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors"
                  style={{ border: '1px solid var(--color-border)', color: 'var(--text-secondary)', background: 'transparent' }}
                >
                  ← Home
                </Link>
              </div>
            </div>

            {/* Mode toggle */}
            <div
              className="mb-6 flex rounded-xl p-1"
              style={{ background: 'rgba(152,204,64,0.07)', border: '1px solid var(--color-border)' }}
            >
              {[
                { id: 'password', label: 'Password', icon: KeyRound },
                { id: 'otp', label: 'Mobile OTP', icon: Smartphone },
              ].map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setMode(id)}
                  className="flex flex-1 items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition-all"
                  style={
                    mode === id
                      ? { background: 'var(--gradient-primary)', color: '#fff', boxShadow: '0 2px 12px rgba(152,204,64,0.30)' }
                      : { color: 'var(--text-muted)' }
                  }
                >
                  <Icon size={14} />
                  {label}
                </button>
              ))}
            </div>

            {/* Password form */}
            {mode === 'password' ? (
              <form onSubmit={loginWithPassword} className="space-y-4">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide"
                    style={{ color: 'var(--text-secondary)' }}>Mobile Number</label>
                  <div className="relative">
                    <UserRound size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-muted)' }} />
                    <input
                      value={passwordForm.login}
                      onChange={(e) => setPasswordForm((prev) => ({ ...prev, login: e.target.value }))}
                      placeholder="07XXXXXXXX"
                      className="h-12 w-full rounded-xl pl-10 pr-4 text-sm outline-none transition-all focus:ring-2"
                      style={{
                        border: '1.5px solid var(--color-border)',
                        background: 'var(--color-bg)',
                        color: 'var(--text-primary)',
                        '--tw-ring-color': 'rgba(152,204,64,0.35)',
                      }}
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide"
                    style={{ color: 'var(--text-secondary)' }}>Password</label>
                  <div className="relative">
                    <KeyRound size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-muted)' }} />
                    <input
                      type={showPass ? 'text' : 'password'}
                      value={passwordForm.password}
                      onChange={(e) => setPasswordForm((prev) => ({ ...prev, password: e.target.value }))}
                      placeholder="Enter your password"
                      className="h-12 w-full rounded-xl pl-10 pr-12 text-sm outline-none transition-all focus:ring-2"
                      style={{
                        border: '1.5px solid var(--color-border)',
                        background: 'var(--color-bg)',
                        color: 'var(--text-primary)',
                        '--tw-ring-color': 'rgba(152,204,64,0.35)',
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPass((p) => !p)}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 transition-colors"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      {showPass ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loggingIn}
                  className="mt-2 flex h-12 w-full items-center justify-center gap-2 rounded-xl text-sm font-bold text-white transition-all disabled:opacity-60"
                  style={{ background: 'var(--gradient-primary)', boxShadow: '0 4px 20px rgba(152,204,64,0.30)' }}
                >
                  {loggingIn ? 'Signing in…' : <><span>Sign In</span><ArrowRight size={16} /></>}
                </button>
              </form>
            ) : (
              /* OTP form */
              <form onSubmit={loginWithOtp} className="space-y-4">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide"
                    style={{ color: 'var(--text-secondary)' }}>Mobile Number</label>
                  <div className="relative">
                    <Smartphone size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-muted)' }} />
                    <input
                      value={otpForm.mobile}
                      onChange={(e) => setOtpForm((prev) => ({ ...prev, mobile: e.target.value }))}
                      placeholder="07XXXXXXXX"
                      className="h-12 w-full rounded-xl pl-10 pr-4 text-sm outline-none transition-all focus:ring-2"
                      style={{
                        border: '1.5px solid var(--color-border)',
                        background: 'var(--color-bg)',
                        color: 'var(--text-primary)',
                        '--tw-ring-color': 'rgba(152,204,64,0.35)',
                      }}
                    />
                  </div>
                </div>

                <div className="flex gap-3">
                  <div className="flex-1">
                    <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide"
                      style={{ color: 'var(--text-secondary)' }}>One-Time Code</label>
                    <input
                      value={otpForm.otp}
                      onChange={(e) => setOtpForm((prev) => ({ ...prev, otp: e.target.value }))}
                      maxLength={6}
                      placeholder="6-digit OTP"
                      className="h-12 w-full rounded-xl px-4 text-sm outline-none transition-all focus:ring-2 tracking-[0.25em]"
                      style={{
                        border: '1.5px solid var(--color-border)',
                        background: 'var(--color-bg)',
                        color: 'var(--text-primary)',
                        '--tw-ring-color': 'rgba(152,204,64,0.35)',
                      }}
                    />
                  </div>
                  <div className="flex flex-col justify-end">
                    <button
                      type="button"
                      onClick={sendOtp}
                      disabled={sendingOtp}
                      className="h-12 rounded-xl px-4 text-sm font-semibold transition-all disabled:opacity-60"
                      style={{
                        border: '1.5px solid var(--color-border-strong)',
                        background: 'rgba(152,204,64,0.10)',
                        color: '#98CC40',
                      }}
                    >
                      {sendingOtp ? '…' : 'Send OTP'}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={verifyingOtp}
                  className="mt-2 flex h-12 w-full items-center justify-center gap-2 rounded-xl text-sm font-bold text-white transition-all disabled:opacity-60"
                  style={{ background: 'linear-gradient(135deg, #38bdf8 0%, #0ea5e9 100%)', boxShadow: '0 4px 20px rgba(56,189,248,0.28)' }}
                >
                  {verifyingOtp ? 'Verifying…' : <><span>Verify & Continue</span><ArrowRight size={16} /></>}
                </button>
              </form>
            )}

            {/* Info note */}
            <div
              className="mt-5 flex items-start gap-3 rounded-xl p-3.5 text-xs leading-5"
              style={{ background: 'rgba(56,189,248,0.07)', border: '1px solid rgba(56,189,248,0.18)', color: 'rgba(147,210,240,0.85)' }}
            >
              <Smartphone size={14} className="mt-0.5 shrink-0 text-sky-400" />
              <span>
                First time here? Use <strong>Mobile OTP</strong> to access your account instantly.
                You can set a password inside your dashboard anytime.
              </span>
            </div>

          </section>
        </div>
      </div>
    </div>
  )
}
