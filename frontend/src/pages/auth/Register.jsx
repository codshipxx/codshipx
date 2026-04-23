import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useDispatch } from 'react-redux'
import { useForm } from 'react-hook-form'
import { motion } from 'framer-motion'
import { Eye, EyeOff, Lock, Phone, User, Building2, CheckCircle, Package, Mail } from 'lucide-react'
import toast from 'react-hot-toast'
import { setUser } from '@/store/slices/authSlice'
import api from '@/utils/api'

export default function Register() {
  const navigate = useNavigate()
  const dispatch = useDispatch()
  const [loading, setLoading]           = useState(false)
  const [showPass, setShowPass]         = useState(false)
  const [showConf, setShowConf]         = useState(false)
  const [googleLoading, setGoogleLoading] = useState(false)

  const { register, handleSubmit, watch, formState: { errors } } = useForm()
  const password = watch('password')

  const onSubmit = async (data) => {
    setLoading(true)
    try {
      const res = await api.post('/auth/register', data)
      toast.success('OTP sent to your mobile number!')
      navigate('/verify-otp', {
        state: { mobile: data.mobile, purpose: 'registration', smsTestMode: res.data.sms_driver_mode === 'log' }
      })
    } catch (e) {
      const msg = e.response?.data?.message || e.response?.data?.errors
      toast.error(typeof msg === 'object' ? Object.values(msg).flat()[0] : msg || 'Registration failed')
    } finally { setLoading(false) }
  }

  const handleGoogleRegister = () => {
    const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID
    if (!clientId) { toast.error('Google login not configured'); return }
    setGoogleLoading(true)

    const doAuth = () => {
      window.google.accounts.id.initialize({
        client_id: clientId,
        ux_mode: 'popup',
        callback: async (response) => {
          try {
            const res = await api.post('/auth/google', { id_token: response.credential })
            if (res.data.action === 'login') {
              localStorage.setItem('auth_token', res.data.token)
              localStorage.setItem('auth_user', JSON.stringify(res.data.user))
              dispatch(setUser(res.data.user))
              toast.success('Welcome back!')
              navigate(res.data.user.role === 'admin' ? '/admin' : '/seller')
            } else if (res.data.action === 'register') {
              navigate('/google-complete', { state: res.data })
            }
          } catch (e) {
            toast.error(e.response?.data?.message || 'Google sign-up failed')
          } finally { setGoogleLoading(false) }
        },
      })
      const container = document.createElement('div')
      container.id = 'g-btn-container'
      container.style.cssText = 'position:fixed;top:-999px;left:-999px;'
      document.body.appendChild(container)
      window.google.accounts.id.renderButton(container, { type: 'standard', size: 'large' })
      setTimeout(() => {
        const btn = container.querySelector('div[role="button"]') || container.querySelector('button')
        if (btn) { btn.click() }
        else { window.google.accounts.id.prompt() }
        setTimeout(() => container.remove(), 5000)
      }, 200)
      setTimeout(() => setGoogleLoading(false), 10000)
    }

    if (window.google?.accounts?.id) {
      doAuth()
    } else {
      let s = document.getElementById('gsi-script')
      if (!s) {
        s = document.createElement('script')
        s.id = 'gsi-script'
        s.src = 'https://accounts.google.com/gsi/client'
        s.async = true
        document.head.appendChild(s)
      }
      s.onload = doAuth
      if (s.complete) doAuth()
    }
  }

  const features = [
    '20 approval bonus credits after KYC approval',
    'Auto waybill generation',
    'Live delivery tracking',
    'Seller performance scoring',
  ]

  return (
    <div className="min-h-screen flex relative overflow-hidden" style={{ background: 'var(--color-bg)' }}>
      {/* Left panel */}
      <motion.div initial={{ opacity: 0, x: -60 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.7 }}
        className="hidden lg:flex flex-col justify-center w-1/2 px-16 relative"
        style={{ background: 'linear-gradient(135deg, rgba(124,58,237,0.15) 0%, rgba(6,182,212,0.08) 100%)' }}>
        <div className="absolute inset-0 border-r border-white/5" />
        <div className="relative z-10">
          <div className="inline-flex items-center gap-2 mb-6">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center"
                 style={{ background: 'linear-gradient(135deg, #7c3aed, #06b6d4)' }}>
              <Package size={22} className="text-white" />
            </div>
            <span className="text-2xl font-bold font-display gradient-text">CODShipX</span>
          </div>
          <h2 className="text-4xl font-bold text-white leading-tight mb-4">
            Grow your<br/>
            <span className="gradient-text">COD Business</span><br/>
            in Sri Lanka
          </h2>
          <p className="text-slate-400 text-base mb-8">Join thousands of sellers using our smart logistics & CRM platform.</p>
          <div className="space-y-3">
            {features.map((f, i) => (
              <motion.div key={i} initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.3 + i * 0.1 }} className="flex items-center gap-3">
                <CheckCircle size={16} className="text-emerald-400 flex-shrink-0" />
                <span className="text-slate-300 text-sm">{f}</span>
              </motion.div>
            ))}
          </div>
        </div>
      </motion.div>

      {/* Right panel */}
      <div className="flex-1 flex items-center justify-center px-4 py-8">
        <motion.div initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }} className="w-full max-w-md">

          <div className="glass-card p-8">
            <h2 className="text-2xl font-bold text-white mb-1">Create Account</h2>
            <p className="text-slate-400 text-sm mb-6">Start your COD journey today — free</p>

            {/* Google Sign Up */}
            {import.meta.env.VITE_GOOGLE_CLIENT_ID && (
              <>
                <button onClick={handleGoogleRegister} disabled={googleLoading}
                  className="w-full flex items-center justify-center gap-3 py-2.5 rounded-xl text-sm font-semibold mb-4 transition-all hover:opacity-90 disabled:opacity-60"
                  style={{ background: '#fff', color: '#1f2937', border: '1px solid rgba(0,0,0,0.12)' }}>
                  <svg width="18" height="18" viewBox="0 0 48 48">
                    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>
                    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>
                    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>
                    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>
                  </svg>
                  {googleLoading ? 'Connecting...' : 'Sign up with Google'}
                </button>
                <div className="flex items-center gap-3 mb-4">
                  <div className="flex-1 h-px" style={{ background: 'rgba(255,255,255,0.1)' }} />
                  <span className="text-xs text-slate-500">or register with mobile</span>
                  <div className="flex-1 h-px" style={{ background: 'rgba(255,255,255,0.1)' }} />
                </div>
              </>
            )}

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1.5">Full Name</label>
                <div className="relative">
                  <User size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                  <input {...register('name', { required: 'Name is required', minLength: { value: 3, message: 'Min 3 characters' } })}
                    placeholder="Kasun Perera" className="input-dark w-full pl-9 pr-4 py-2.5 text-sm" />
                </div>
                {errors.name && <p className="text-rose-400 text-xs mt-1">{errors.name.message}</p>}
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1.5">
                  Business Name <span className="text-slate-500 font-normal">(optional)</span>
                </label>
                <div className="relative">
                  <Building2 size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                  <input {...register('business_name')} placeholder="My Shop LK"
                    className="input-dark w-full pl-9 pr-4 py-2.5 text-sm" />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1.5">Mobile Number</label>
                <div className="flex">
                  <span className="flex items-center px-3 py-2.5 rounded-l-xl text-sm font-semibold text-slate-300"
                    style={{ background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.1)', borderRight: 'none' }}>
                    +94
                  </span>
                  <input {...register('mobile', {
                    required: 'Mobile is required',
                    validate: (v) => /^0[0-9]{9}$/.test(v) || 'Enter 9 digits (e.g. 771234567)',
                    setValueAs: (v) => '0' + v.replace(/\D/g, '').slice(0, 9),
                  })} placeholder="771234567" maxLength={9}
                    className="input-dark flex-1 pl-3 pr-4 py-2.5 text-sm rounded-l-none" />
                </div>
                {errors.mobile && <p className="text-rose-400 text-xs mt-1">{errors.mobile.message}</p>}
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1.5">Email <span className="text-rose-400">*</span></label>
                <div className="relative">
                  <Mail size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                  <input {...register('email', {
                    required: 'Email is required',
                    pattern: { value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, message: 'Invalid email address' }
                  })} placeholder="you@example.com" className="input-dark w-full pl-9 pr-4 py-2.5 text-sm" />
                </div>
                {errors.email && <p className="text-rose-400 text-xs mt-1">{errors.email.message}</p>}
                <p className="text-slate-500 text-xs mt-1">You will verify this email after mobile OTP</p>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1.5">Password</label>
                <div className="relative">
                  <Lock size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                  <input {...register('password', { required: 'Password is required', minLength: { value: 8, message: 'Min 8 characters' } })}
                    type={showPass ? 'text' : 'password'} placeholder="Min 8 characters"
                    className="input-dark w-full pl-9 pr-10 py-2.5 text-sm" />
                  <button type="button" onClick={() => setShowPass(!showPass)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300">
                    {showPass ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
                {errors.password && <p className="text-rose-400 text-xs mt-1">{errors.password.message}</p>}
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1.5">Confirm Password</label>
                <div className="relative">
                  <Lock size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                  <input {...register('password_confirmation', {
                    required: 'Please confirm password',
                    validate: (v) => v === password || 'Passwords do not match'
                  })} type={showConf ? 'text' : 'password'} placeholder="Repeat password"
                    className="input-dark w-full pl-9 pr-10 py-2.5 text-sm" />
                  <button type="button" onClick={() => setShowConf(!showConf)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300">
                    {showConf ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
                {errors.password_confirmation && <p className="text-rose-400 text-xs mt-1">{errors.password_confirmation.message}</p>}
              </div>

              <div className="flex items-start gap-3">
                <input {...register('terms_accepted', { required: 'You must accept the terms' })}
                  type="checkbox" id="terms" className="mt-0.5 accent-violet-500 w-4 h-4" />
                <label htmlFor="terms" className="text-xs text-slate-400 leading-relaxed">
                  I agree to the <span className="text-violet-400 cursor-pointer">Terms of Service</span> and{' '}
                  <span className="text-violet-400 cursor-pointer">Privacy Policy</span>
                </label>
              </div>
              {errors.terms_accepted && <p className="text-rose-400 text-xs -mt-2">{errors.terms_accepted.message}</p>}

              <motion.button type="submit" disabled={loading}
                whileHover={{ scale: 1.01 }} whileTap={{ scale: 0.99 }}
                className="btn-gradient w-full py-3 px-6 rounded-xl flex items-center justify-center gap-2 text-sm font-semibold relative z-10 mt-2">
                {loading
                  ? <span className="flex items-center gap-2"><div className="spinner" /> Sending OTP...</span>
                  : 'Create Account & Get OTP'}
              </motion.button>
            </form>

            <p className="text-center text-slate-400 text-sm mt-4">
              Already have an account?{' '}
              <Link to="/login" className="text-violet-400 hover:text-violet-300 font-medium">Sign in</Link>
            </p>
          </div>
        </motion.div>
      </div>
    </div>
  )
}
