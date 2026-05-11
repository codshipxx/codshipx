import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useDispatch, useSelector } from 'react-redux'
import { useForm } from 'react-hook-form'
import { motion } from 'framer-motion'
import { Eye, EyeOff, Lock, Phone, Zap, ArrowRight, ScanFace } from 'lucide-react'
import toast from 'react-hot-toast'
import { loginUser, setUser } from '@/store/slices/authSlice'
import api from '@/utils/api'
import { openGooglePopup } from '@/utils/googleIdentity'

export default function Login() {
  const dispatch    = useDispatch()
  const navigate    = useNavigate()
  const { loading } = useSelector((s) => s.auth)
  const [showPass, setShowPass]     = useState(false)
  const [googleLoading, setGoogleLoading] = useState(false)
  const isLight = document.documentElement.dataset.theme === 'light'
  const brandLogo = isLight ? '/Symbol/public-logo-crisp.png' : '/logo.png'

  const { register, handleSubmit, formState: { errors } } = useForm()

  const onSubmit = async (data) => {
    const identifier = (data?.login || '').trim()
    const payload = {
      password: data.password,
      login: identifier,
      // Backward compatibility for older backend expecting only `mobile`
      mobile: identifier,
      username: identifier,
    }

    const result = await dispatch(loginUser(payload))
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

    openGooglePopup({
      clientId,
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
        } finally {
          setGoogleLoading(false)
        }
      },
    }).catch(() => {
      toast.error('Failed to open Google login popup')
      setGoogleLoading(false)
    })

    setTimeout(() => setGoogleLoading(false), 10000)
  }

  return (
    <div className="auth-page min-h-screen flex items-center justify-center relative overflow-hidden"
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
          <img src={brandLogo} alt="CODShipX" className="h-24 mx-auto mb-3 object-contain" />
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
              <label className="block text-sm font-medium text-slate-300 mb-2">Mobile Number or Username</label>
              <div className="relative flex">
                <input {...register('login', {
                  required: 'Mobile number or username is required',
                })} placeholder="07XXXXXXXX or username"
                  className="input-dark flex-1 px-4 py-3 text-sm" />
              </div>
              {errors.login && <p className="text-rose-400 text-xs mt-1">{errors.login.message}</p>}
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

            <motion.div
              animate={{ boxShadow: ['0 0 8px rgba(139,92,246,0.3)', '0 0 22px rgba(139,92,246,0.65)', '0 0 8px rgba(139,92,246,0.3)'] }}
              transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
              className="rounded-xl">
              <Link to="/login/face"
                className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-semibold relative overflow-hidden"
                style={isLight
                  ? { background: 'linear-gradient(135deg,#7c3aed,#a855f7)', color: '#fff', boxShadow: '0 4px 18px rgba(124,58,237,0.45)' }
                  : { background: 'rgba(139,92,246,0.2)', border: '1px solid rgba(167,139,250,0.5)', color: '#c4b5fd' }
                }>
                <ScanFace size={16} />
                Face Recognition Login
                <span className="ml-1 text-[10px] font-bold px-1.5 py-0.5 rounded-full"
                  style={{ background: isLight ? 'rgba(255,255,255,0.25)' : 'rgba(167,139,250,0.3)', color: isLight ? '#fff' : '#e9d5ff' }}>
                  BIOMETRIC
                </span>
              </Link>
            </motion.div>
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
