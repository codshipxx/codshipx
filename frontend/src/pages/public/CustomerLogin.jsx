import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, Eye, EyeOff, KeyRound, Smartphone, UserRound } from 'lucide-react'
import toast from 'react-hot-toast'
import api from '@/utils/api'
import { normalizeLkMobile } from '@/utils/googleIdentity'
import { getCxToken, setCxToken } from '@/utils/customerAuth'

function resolveDashboardPath(nextStep) {
  return nextStep === 'profile_completion' ? '/customer?tab=profile' : '/customer'
}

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
      toast.error('Enter your mobile number or username and password')
      return
    }

    setLoggingIn(true)
    try {
      const res = await api.post('/public/cx/auth/login', {
        login: passwordForm.login.trim(),
        password: passwordForm.password,
      })

      toast.success('Customer login successful')
      applyCustomerSession(res.data)
    } catch (e) {
      toast.error(e.response?.data?.message || 'Customer login failed')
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
      toast.success('OTP sent to your mobile number')
    } catch (e) {
      toast.error(e.response?.data?.message || 'Failed to send OTP')
    } finally {
      setSendingOtp(false)
    }
  }

  const loginWithOtp = async (e) => {
    e.preventDefault()

    if (!otpForm.mobile.trim() || otpForm.otp.trim().length !== 6) {
      toast.error('Enter your mobile number and 6-digit OTP')
      return
    }

    setVerifyingOtp(true)
    try {
      const res = await api.post('/public/cx/auth/mobile/verify', {
        mobile: normalizeLkMobile(otpForm.mobile.trim()),
        otp: otpForm.otp.trim(),
      })

      toast.success(res.data?.next_step === 'profile_completion'
        ? 'Login successful. Complete your profile to finish setup.'
        : 'OTP verified successfully')
      applyCustomerSession(res.data)
    } catch (e) {
      toast.error(e.response?.data?.message || 'OTP verification failed')
    } finally {
      setVerifyingOtp(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center relative overflow-hidden px-4 py-10" style={{ background: 'linear-gradient(135deg, #031525 0%, #0a2742 45%, #123f3a 100%)' }}>
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute -top-20 -left-16 h-72 w-72 rounded-full blur-3xl opacity-30" style={{ background: 'rgba(132, 204, 22, 0.30)' }} />
        <div className="absolute bottom-0 right-0 h-80 w-80 rounded-full blur-3xl opacity-20" style={{ background: 'rgba(56, 189, 248, 0.28)' }} />
      </div>

      <div className="relative z-10 w-full max-w-5xl overflow-hidden rounded-[32px] border border-white/10 bg-white/95 shadow-[0_40px_120px_rgba(0,0,0,0.35)] backdrop-blur">
        <div className="grid lg:grid-cols-[1.05fr_0.95fr]">
          <section className="hidden lg:flex flex-col justify-between p-10 text-white" style={{ background: 'linear-gradient(160deg, #0b2038 0%, #133d67 52%, #14532d 100%)' }}>
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.3em] text-lime-300">Customer Access</p>
              <h1 className="mt-4 text-4xl font-bold leading-tight">A proper customer login flow, separate from public registration noise.</h1>
              <p className="mt-4 max-w-md text-sm leading-6 text-slate-200/90">
                Sign in with password like the seller portal, or use a one-time mobile OTP for first-time access. Profile completion happens inside the dashboard, not before it.
              </p>
            </div>

            <div className="grid gap-4">
              {[
                'Dedicated customer login page',
                'Password and OTP access in one place',
                'Profile completion inside the dashboard',
              ].map((item) => (
                <div key={item} className="rounded-2xl border border-white/10 bg-white/10 px-4 py-3 text-sm text-slate-100">
                  {item}
                </div>
              ))}
            </div>
          </section>

          <section className="p-6 sm:p-8 lg:p-10">
            <div className="mb-8 flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-emerald-700">CODShipX Customer Portal</p>
                <h2 className="mt-1 text-3xl font-bold text-slate-900">Customer Login</h2>
                <p className="mt-2 text-sm text-slate-600">Use the same sign-in pattern as the seller dashboard, with OTP fallback when needed.</p>
              </div>
              <Link to="/" className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50">
                Back Home
              </Link>
            </div>

            <div className="grid grid-cols-2 gap-2 rounded-2xl bg-slate-100 p-1.5">
              <button
                type="button"
                onClick={() => setMode('password')}
                className={`rounded-xl px-4 py-3 text-sm font-semibold transition ${mode === 'password' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'}`}
              >
                Password Login
              </button>
              <button
                type="button"
                onClick={() => setMode('otp')}
                className={`rounded-xl px-4 py-3 text-sm font-semibold transition ${mode === 'otp' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'}`}
              >
                Mobile OTP
              </button>
            </div>

            {mode === 'password' ? (
              <form onSubmit={loginWithPassword} className="mt-6 space-y-5">
                <div>
                  <label className="mb-2 block text-sm font-medium text-slate-700">Mobile Number or Username</label>
                  <div className="relative">
                    <UserRound size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      value={passwordForm.login}
                      onChange={(e) => setPasswordForm((prev) => ({ ...prev, login: e.target.value }))}
                      placeholder="07XXXXXXXX or username"
                      className="h-12 w-full rounded-2xl border border-slate-300 pl-10 pr-4 text-sm outline-none transition focus:border-emerald-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium text-slate-700">Password</label>
                  <div className="relative">
                    <KeyRound size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type={showPass ? 'text' : 'password'}
                      value={passwordForm.password}
                      onChange={(e) => setPasswordForm((prev) => ({ ...prev, password: e.target.value }))}
                      placeholder="Enter your password"
                      className="h-12 w-full rounded-2xl border border-slate-300 pl-10 pr-12 text-sm outline-none transition focus:border-emerald-500"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPass((prev) => !prev)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                    >
                      {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loggingIn}
                  className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl text-sm font-semibold text-white transition disabled:opacity-60"
                  style={{ background: 'linear-gradient(135deg, #14532d, #0f766e)' }}
                >
                  {loggingIn ? 'Signing in...' : <>Sign In <ArrowRight size={16} /></>}
                </button>
              </form>
            ) : (
              <form onSubmit={loginWithOtp} className="mt-6 space-y-5">
                <div>
                  <label className="mb-2 block text-sm font-medium text-slate-700">Mobile Number</label>
                  <div className="relative">
                    <Smartphone size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      value={otpForm.mobile}
                      onChange={(e) => setOtpForm((prev) => ({ ...prev, mobile: e.target.value }))}
                      placeholder="07XXXXXXXX"
                      className="h-12 w-full rounded-2xl border border-slate-300 pl-10 pr-4 text-sm outline-none transition focus:border-emerald-500"
                    />
                  </div>
                </div>

                <div className="flex gap-3">
                  <div className="flex-1">
                    <label className="mb-2 block text-sm font-medium text-slate-700">OTP</label>
                    <input
                      value={otpForm.otp}
                      onChange={(e) => setOtpForm((prev) => ({ ...prev, otp: e.target.value }))}
                      maxLength={6}
                      placeholder="6-digit code"
                      className="h-12 w-full rounded-2xl border border-slate-300 px-4 text-sm outline-none transition focus:border-emerald-500"
                    />
                  </div>
                  <div className="self-end">
                    <button
                      type="button"
                      onClick={sendOtp}
                      disabled={sendingOtp}
                      className="h-12 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 text-sm font-semibold text-emerald-800 transition hover:bg-emerald-100 disabled:opacity-60"
                    >
                      {sendingOtp ? 'Sending...' : 'Send OTP'}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={verifyingOtp}
                  className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl text-sm font-semibold text-white transition disabled:opacity-60"
                  style={{ background: 'linear-gradient(135deg, #1d4ed8, #0f766e)' }}
                >
                  {verifyingOtp ? 'Verifying OTP...' : <>Continue with OTP <ArrowRight size={16} /></>}
                </button>
              </form>
            )}

            <div className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
              First-time customers can use mobile OTP. If your profile is incomplete, the dashboard will take you directly to the profile section.
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}
