import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useDispatch } from 'react-redux'
import { useForm } from 'react-hook-form'
import { motion } from 'framer-motion'
import { ArrowLeft, Info, KeyRound, Lock, Phone, RefreshCw, Shield } from 'lucide-react'
import toast from 'react-hot-toast'
import api from '@/utils/api'
import { setUser } from '@/store/slices/authSlice'

const EMPTY_OTP = ['', '', '', '', '', '']

export default function ForgotPassword() {
  const navigate = useNavigate()
  const dispatch = useDispatch()
  const [step, setStep] = useState(1)
  const [loading, setLoading] = useState(false)
  const [resending, setResending] = useState(false)
  const [mobile, setMobile] = useState('')
  const [smsTestMode, setSmsTestMode] = useState(false)
  const [countdown, setCountdown] = useState(0)
  const [otp, setOtp] = useState(EMPTY_OTP)

  const {
    register,
    handleSubmit,
    watch,
    setError,
    formState: { errors },
  } = useForm({
    defaultValues: {
      mobile: '',
      otp: '',
      password: '',
      password_confirmation: '',
    },
  })

  const nextTick = () => {
    if (typeof window === 'undefined') return
    window.clearInterval(window.__forgotPasswordTimer)
    window.__forgotPasswordTimer = window.setInterval(() => {
      setCountdown((value) => {
        if (value <= 1) {
          window.clearInterval(window.__forgotPasswordTimer)
          return 0
        }
        return value - 1
      })
    }, 1000)
  }

  const requestOtp = async (values) => {
    setLoading(true)
    try {
      const res = await api.post('/auth/password/send-otp', { mobile: values.mobile })
      setMobile(values.mobile)
      setSmsTestMode(res.data.sms_driver_mode === 'log')
      setStep(2)
      setCountdown(60)
      setOtp(EMPTY_OTP)
      nextTick()
      toast.success('Password reset OTP sent')
    } catch (error) {
      const message = error.response?.data?.message || 'Failed to send OTP'
      setError('mobile', { type: 'server', message })
      toast.error(message)
    } finally {
      setLoading(false)
    }
  }

  const resendOtp = async () => {
    if (countdown > 0 || resending || !mobile) return
    setResending(true)
    try {
      const res = await api.post('/auth/password/send-otp', { mobile })
      setSmsTestMode(res.data.sms_driver_mode === 'log')
      setCountdown(60)
      setOtp(EMPTY_OTP)
      nextTick()
      toast.success('New OTP sent')
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to resend OTP')
    } finally {
      setResending(false)
    }
  }

  const updateOtpDigit = (index, value) => {
    if (!/^\d*$/.test(value)) return
    const digits = [...otp]
    digits[index] = value.slice(-1)
    setOtp(digits)
  }

  const submitReset = async (values) => {
    const code = otp.join('')
    if (code.length !== 6) {
      toast.error('Enter the 6-digit OTP')
      return
    }

    setLoading(true)
    try {
      const res = await api.post('/auth/password/reset', {
        mobile,
        otp: code,
        password: values.password,
        password_confirmation: values.password_confirmation,
      })
      localStorage.setItem('auth_token', res.data.token)
      localStorage.setItem('auth_user', JSON.stringify(res.data.user))
      dispatch(setUser(res.data.user))
      toast.success('Password updated successfully')
      navigate(res.data.user?.role === 'admin' ? '/admin' : '/seller')
    } catch (error) {
      toast.error(error.response?.data?.message || 'Password reset failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center relative overflow-hidden" style={{ background: 'var(--color-bg)' }}>
      <div className="absolute inset-0 overflow-hidden">
        <motion.div
          className="absolute w-96 h-96 rounded-full opacity-20"
          style={{ background: 'radial-gradient(circle, #06b6d4, transparent)', top: '-110px', right: '-80px' }}
          animate={{ x: [0, -30, 0], y: [0, 25, 0] }}
          transition={{ duration: 15, repeat: Infinity, ease: 'easeInOut' }}
        />
        <motion.div
          className="absolute w-72 h-72 rounded-full opacity-15"
          style={{ background: 'radial-gradient(circle, #7c3aed, transparent)', bottom: '-80px', left: '-80px' }}
          animate={{ x: [0, 20, 0], y: [0, -35, 0] }}
          transition={{ duration: 18, repeat: Infinity, ease: 'easeInOut' }}
        />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45 }}
        className="relative z-10 w-full max-w-md px-4"
      >
        <div className="glass-card p-8">
          <Link to="/login" className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-white transition-colors mb-5">
            <ArrowLeft size={15} /> Back to login
          </Link>

          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl mb-5"
            style={{ background: 'linear-gradient(135deg, #7c3aed, #06b6d4)' }}>
            {step === 1 ? <KeyRound size={26} className="text-white" /> : <Shield size={26} className="text-white" />}
          </div>

          <h1 className="text-2xl font-bold text-white mb-1">Forgot password</h1>
          <p className="text-slate-400 text-sm mb-6">
            {step === 1 ? 'Enter your mobile number to receive an SMS OTP.' : `Verify ${mobile} and choose a new password.`}
          </p>

          {step === 1 && (
            <form onSubmit={handleSubmit(requestOtp)} className="space-y-5">
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">Mobile Number</label>
                <div className="relative">
                  <Phone size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                  <input
                    {...register('mobile', {
                      required: 'Mobile number is required',
                      pattern: { value: /^(\+94|0)[0-9]{9}$/, message: 'Invalid Sri Lankan mobile number' },
                    })}
                    placeholder="+94771234567"
                    className="input-dark w-full pl-10 pr-4 py-3 text-sm"
                  />
                </div>
                {errors.mobile && <p className="text-rose-400 text-xs mt-1">{errors.mobile.message}</p>}
              </div>

              <motion.button
                type="submit"
                disabled={loading}
                whileHover={{ scale: 1.01 }}
                whileTap={{ scale: 0.99 }}
                className="btn-gradient w-full py-3 px-6 rounded-xl text-sm font-semibold relative z-10"
              >
                {loading ? 'Sending OTP...' : 'Send Reset OTP'}
              </motion.button>
            </form>
          )}

          {step === 2 && (
            <form onSubmit={handleSubmit(submitReset)} className="space-y-5">
              {smsTestMode && (
                <div className="text-left rounded-xl p-3 flex items-start gap-2"
                  style={{ background: 'rgba(59,130,246,0.10)', border: '1px solid rgba(59,130,246,0.25)' }}>
                  <Info size={15} className="text-blue-400 flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="text-blue-300 text-xs font-semibold">SMS Test Mode Active</p>
                    <p className="text-blue-200/70 text-xs mt-0.5">Check the server log for the OTP if SMS delivery is disabled.</p>
                  </div>
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">OTP Code</label>
                <div className="flex justify-center gap-2">
                  {otp.map((digit, index) => (
                    <input
                      key={index}
                      type="text"
                      inputMode="numeric"
                      maxLength={1}
                      value={digit}
                      onChange={(event) => updateOtpDigit(index, event.target.value)}
                      className="w-11 h-12 text-center text-lg font-bold rounded-xl border outline-none"
                      style={{
                        background: digit ? 'rgba(124,58,237,0.15)' : 'rgba(255,255,255,0.04)',
                        borderColor: digit ? '#7c3aed' : 'rgba(255,255,255,0.1)',
                        color: '#e2e8f0',
                      }}
                    />
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">New Password</label>
                <div className="relative">
                  <Lock size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                  <input
                    {...register('password', {
                      required: 'New password is required',
                      minLength: { value: 8, message: 'Password must be at least 8 characters' },
                    })}
                    type="password"
                    placeholder="Enter a new password"
                    className="input-dark w-full pl-10 pr-4 py-3 text-sm"
                  />
                </div>
                {errors.password && <p className="text-rose-400 text-xs mt-1">{errors.password.message}</p>}
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">Confirm New Password</label>
                <div className="relative">
                  <Lock size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                  <input
                    {...register('password_confirmation', {
                      required: 'Please confirm the new password',
                      validate: (value) => value === watch('password') || 'Passwords do not match',
                    })}
                    type="password"
                    placeholder="Repeat the new password"
                    className="input-dark w-full pl-10 pr-4 py-3 text-sm"
                  />
                </div>
                {errors.password_confirmation && <p className="text-rose-400 text-xs mt-1">{errors.password_confirmation.message}</p>}
              </div>

              <div className="flex items-center justify-between gap-3 text-sm">
                <button type="button" onClick={resendOtp} disabled={countdown > 0 || resending} className={`inline-flex items-center gap-1 ${countdown > 0 ? 'text-slate-500' : 'text-cyan-400 hover:text-cyan-300'}`}>
                  <RefreshCw size={14} />
                  {resending ? 'Sending...' : countdown > 0 ? `Resend in ${countdown}s` : 'Resend OTP'}
                </button>
                <button type="button" onClick={() => setStep(1)} className="text-slate-400 hover:text-white">Change mobile</button>
              </div>

              <motion.button
                type="submit"
                disabled={loading}
                whileHover={{ scale: 1.01 }}
                whileTap={{ scale: 0.99 }}
                className="btn-gradient w-full py-3 px-6 rounded-xl text-sm font-semibold relative z-10"
              >
                {loading ? 'Updating password...' : 'Verify OTP & Set New Password'}
              </motion.button>
            </form>
          )}
        </div>
      </motion.div>
    </div>
  )
}
