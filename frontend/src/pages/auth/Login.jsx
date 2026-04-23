import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useDispatch, useSelector } from 'react-redux'
import { useForm } from 'react-hook-form'
import { motion } from 'framer-motion'
import { Eye, EyeOff, Lock, Phone, Zap, ArrowRight, Package } from 'lucide-react'
import toast from 'react-hot-toast'
import { loginUser, setUser } from '@/store/slices/authSlice'
import api from '@/utils/api'

export default function Login() {
  const dispatch    = useDispatch()
  const navigate    = useNavigate()
  const { loading } = useSelector((s) => s.auth)
  const [showPass, setShowPass]     = useState(false)
  const [googleLoading, setGoogleLoading] = useState(false)

  const { register, handleSubmit, formState: { errors } } = useForm()

  const onSubmit = async (data) => {
    const result = await dispatch(loginUser(data))
    if (loginUser.fulfilled.match(result)) {
      toast.success('Welcome back! 🎉')
      navigate(result.payload.user.role === 'admin' ? '/admin' : '/seller')
    } else {
      toast.error(result.payload || 'Login failed')
    }
  }

  const handleGoogleLogin = () => {
    const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID
    if (!clientId) { toast.error('Google login not configured'); return }
    setGoogleLoading(true)

    const doAuth = () => {
      const client = window.google.accounts.oauth2.initTokenClient({
        client_id: clientId,
        scope: 'openid email profile',
        callback: () => {},
      })
      // Use id flow instead — open popup via renderButton trick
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
            toast.error(e.response?.data?.message || 'Google login failed')
          } finally { setGoogleLoading(false) }
        },
      })
      // Render hidden button and auto-click it to open popup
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

  return (
    <div className="min-h-screen flex items-center justify-center relative overflow-hidden"
         style={{ background: 'var(--color-bg)' }}>
      <div className="absolute inset-0 overflow-hidden">
        <motion.div className="absolute w-96 h-96 rounded-full opacity-20"
          style={{ background: 'radial-gradient(circle, #7c3aed, transparent)', top: '-100px', left: '-100px' }}
          animate={{ x: [0, 60, 0], y: [0, 40, 0] }}
          transition={{ duration: 15, repeat: Infinity, ease: 'easeInOut' }} />
        <motion.div className="absolute w-80 h-80 rounded-full opacity-15"
          style={{ background: 'radial-gradient(circle, #06b6d4, transparent)', bottom: '-80px', right: '-80px' }}
          animate={{ x: [0, -50, 0], y: [0, -30, 0] }}
          transition={{ duration: 20, repeat: Infinity, ease: 'easeInOut' }} />
      </div>

      <motion.div initial={{ opacity: 0, y: 40, scale: 0.95 }} animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-10 w-full max-w-md px-4">

        <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }} className="text-center mb-8">
          <motion.div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl mb-4"
            style={{ background: 'linear-gradient(135deg, #7c3aed, #06b6d4)' }}
            animate={{ rotate: [0, 5, -5, 0] }}
            transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}>
            <Package size={32} className="text-white" />
          </motion.div>
          <h1 className="text-3xl font-bold font-display gradient-text-animated">CODShipX</h1>
          <p className="text-slate-400 text-sm mt-1">COD Logistics Platform</p>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }} className="glass-card p-8">
          <h2 className="text-2xl font-bold text-white mb-1">Welcome back</h2>
          <p className="text-slate-400 text-sm mb-6">Sign in to your seller dashboard</p>

          {/* Google Sign In */}
          {import.meta.env.VITE_GOOGLE_CLIENT_ID && (
            <>
              <button onClick={handleGoogleLogin} disabled={googleLoading}
                className="w-full flex items-center justify-center gap-3 py-2.5 rounded-xl text-sm font-semibold mb-4 transition-all hover:opacity-90 disabled:opacity-60"
                style={{ background: '#fff', color: '#1f2937', border: '1px solid rgba(0,0,0,0.12)' }}>
                <svg width="18" height="18" viewBox="0 0 48 48">
                  <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>
                  <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>
                  <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>
                  <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>
                </svg>
                {googleLoading ? 'Connecting...' : 'Continue with Google'}
              </button>
              <div className="flex items-center gap-3 mb-4">
                <div className="flex-1 h-px" style={{ background: 'rgba(255,255,255,0.1)' }} />
                <span className="text-xs text-slate-500">or sign in with mobile</span>
                <div className="flex-1 h-px" style={{ background: 'rgba(255,255,255,0.1)' }} />
              </div>
            </>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">Mobile Number</label>
              <div className="relative flex">
                <span className="flex items-center px-3 py-3 rounded-l-xl text-sm font-semibold text-slate-300"
                  style={{ background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.1)', borderRight: 'none' }}>
                  +94
                </span>
                <input {...register('mobile', {
                  required: 'Mobile number is required',
                  validate: (v) => /^0[0-9]{9}$/.test(v) || 'Enter 9 digits after +94',
                  setValueAs: (v) => {
                    const digits = v.replace(/\D/g, '')
                    if (digits.startsWith('0') && digits.length === 10) return digits
                    return '0' + digits.slice(0, 9)
                  },
                })} placeholder="711000000" maxLength={9}
                  className="input-dark flex-1 pl-3 pr-4 py-3 text-sm rounded-l-none" />
              </div>
              {errors.mobile && <p className="text-rose-400 text-xs mt-1">{errors.mobile.message}</p>}
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">Password</label>
              <div className="relative">
                <Lock size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                <input {...register('password', { required: 'Password is required' })}
                  type={showPass ? 'text' : 'password'} placeholder="••••••••"
                  className="input-dark w-full pl-10 pr-10 py-3 text-sm" />
                <button type="button" onClick={() => setShowPass(!showPass)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300">
                  {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              {errors.password && <p className="text-rose-400 text-xs mt-1">{errors.password.message}</p>}
              <div className="mt-2 text-right">
                <Link to="/forgot-password" className="text-xs text-cyan-400 hover:text-cyan-300">Forgot password?</Link>
              </div>
            </div>

            <motion.button type="submit" disabled={loading}
              whileHover={{ scale: 1.01 }} whileTap={{ scale: 0.99 }}
              className="btn-gradient w-full py-3 px-6 rounded-xl flex items-center justify-center gap-2 text-sm font-semibold relative z-10">
              {loading
                ? <span className="flex items-center gap-2"><div className="spinner" /> Signing in...</span>
                : <span className="flex items-center gap-2">Sign In <ArrowRight size={16} /></span>}
            </motion.button>
          </form>

          <div className="mt-6 text-center">
            <p className="text-slate-400 text-sm">
              Don't have an account?{' '}
              <Link to="/register" className="text-violet-400 hover:text-violet-300 font-medium">Create one free</Link>
            </p>
          </div>
        </motion.div>

        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.4 }}
          className="mt-6 flex items-center justify-center gap-6 text-xs text-slate-500">
          {['COD Management', 'Live Tracking', 'Auto Waybill'].map((f, i) => (
            <span key={i} className="flex items-center gap-1">
              <Zap size={10} className="text-violet-400" /> {f}
            </span>
          ))}
        </motion.div>
      </motion.div>
    </div>
  )
}
