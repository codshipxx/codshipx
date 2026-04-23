import { useState, useRef, useEffect } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Shield, RefreshCw, CheckCircle, Info, Mail, Phone } from 'lucide-react'
import toast from 'react-hot-toast'
import api from '@/utils/api'
import { useDispatch } from 'react-redux'
import { setUser } from '@/store/slices/authSlice'

function OtpInputs({ otp, setOtp, onComplete, loading }) {
  const inputRefs = useRef([])

  useEffect(() => { inputRefs.current[0]?.focus() }, [])

  const handleChange = (index, value) => {
    if (!/^\d*$/.test(value)) return
    const next = [...otp]
    next[index] = value.slice(-1)
    setOtp(next)
    if (value && index < 5) inputRefs.current[index + 1]?.focus()
    if (next.every(d => d !== '') && next.join('').length === 6) onComplete(next.join(''))
  }

  const handleKeyDown = (index, e) => {
    if (e.key === 'Backspace' && !otp[index] && index > 0) inputRefs.current[index - 1]?.focus()
  }

  const handlePaste = (e) => {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6)
    const next = [...pasted.padEnd(6, '').split('')]
    setOtp(next)
    if (pasted.length === 6) onComplete(pasted)
  }

  return (
    <div className="flex justify-center gap-2 mb-6" onPaste={handlePaste}>
      {otp.map((digit, i) => (
        <motion.input key={i} ref={el => (inputRefs.current[i] = el)}
          type="text" inputMode="numeric" maxLength={1} value={digit}
          onChange={e => handleChange(i, e.target.value)}
          onKeyDown={e => handleKeyDown(i, e)}
          disabled={loading}
          className="w-11 text-center text-xl font-bold rounded-xl border transition-all outline-none disabled:opacity-50"
          style={{
            background: digit ? 'rgba(124,58,237,0.15)' : 'rgba(255,255,255,0.04)',
            borderColor: digit ? '#7c3aed' : 'rgba(255,255,255,0.1)',
            color: '#e2e8f0', height: '52px',
          }}
          whileFocus={{ scale: 1.05 }}
          animate={digit ? { scale: [1, 1.08, 1] } : {}}
          transition={{ duration: 0.15 }}
        />
      ))}
    </div>
  )
}

export default function OTPVerification() {
  const navigate  = useNavigate()
  const location  = useLocation()
  const dispatch  = useDispatch()

  const mobile      = location.state?.mobile || ''
  const purpose     = location.state?.purpose || 'registration'
  const smsTestMode = location.state?.smsTestMode ?? false

  // Email verification step (after mobile OTP)
  const [step, setStep]           = useState('mobile') // 'mobile' | 'email' | 'done'
  const [emailTarget, setEmailTarget] = useState('')
  const [authToken, setAuthToken] = useState('')

  const [otp, setOtp]         = useState(['', '', '', '', '', ''])
  const [loading, setLoading] = useState(false)
  const [resending, setResending] = useState(false)
  const [countdown, setCountdown] = useState(60)
  const [success, setSuccess] = useState(false)

  useEffect(() => {
    const timer = setInterval(() => setCountdown(c => c > 0 ? c - 1 : 0), 1000)
    return () => clearInterval(timer)
  }, [])

  const resetOtp = () => setOtp(['', '', '', '', '', ''])

  // Step 1: verify mobile OTP
  const submitMobileOtp = async (code) => {
    if (loading) return
    setLoading(true)
    try {
      const endpoint = purpose === 'registration' ? '/auth/register/verify' : '/auth/login/verify-otp'
      const res = await api.post(endpoint, { mobile, otp: code })

      if (res.data.next_step === 'email_verification') {
        // Save token for email verification call
        localStorage.setItem('auth_token', res.data.token)
        localStorage.setItem('auth_user', JSON.stringify(res.data.user))
        dispatch(setUser(res.data.user))
        setAuthToken(res.data.token)
        setEmailTarget(res.data.email)
        setStep('email')
        resetOtp()
        setCountdown(60)
        toast.success('Mobile verified! Now verify your email.')
      } else {
        // No email step — done
        if (res.data.token) {
          localStorage.setItem('auth_token', res.data.token)
          localStorage.setItem('auth_user', JSON.stringify(res.data.user))
          dispatch(setUser(res.data.user))
        }
        setSuccess(true)
        toast.success('Verified successfully! 🎉')
        setTimeout(() => navigate(res.data.user?.role === 'admin' ? '/admin' : '/seller'), 1200)
      }
    } catch (e) {
      toast.error(e.response?.data?.message || 'Invalid OTP')
      resetOtp()
    } finally { setLoading(false) }
  }

  // Step 2: verify email OTP
  const submitEmailOtp = async (code) => {
    if (loading) return
    setLoading(true)
    try {
      const res = await api.post('/auth/register/verify-email', { email: emailTarget, otp: code })
      const updatedUser = res.data.user
      localStorage.setItem('auth_user', JSON.stringify(updatedUser))
      dispatch(setUser(updatedUser))
      setSuccess(true)
      toast.success('Email verified! Welcome to CODShipX 🎉')
      setTimeout(() => navigate('/seller'), 1200)
    } catch (e) {
      toast.error(e.response?.data?.message || 'Invalid email OTP')
      resetOtp()
    } finally { setLoading(false) }
  }

  const resendOtp = async () => {
    if (countdown > 0 || resending) return
    setResending(true)
    try {
      if (step === 'email') {
        await api.post('/auth/register/resend-email')
        toast.success('Email OTP resent!')
      } else {
        await api.post('/auth/register', { mobile, _resend: true })
        toast.success('New OTP sent!')
      }
      setCountdown(60)
      resetOtp()
    } catch { toast.error('Failed to resend OTP') }
    finally { setResending(false) }
  }

  const isEmail = step === 'email'
  const target  = isEmail ? emailTarget : mobile

  return (
    <div className="min-h-screen flex items-center justify-center relative overflow-hidden"
         style={{ background: 'var(--color-bg)' }}>
      <div className="absolute inset-0">
        <motion.div className="absolute w-80 h-80 rounded-full opacity-20"
          style={{ background: 'radial-gradient(circle, #7c3aed, transparent)', top: '-60px', left: '-60px' }}
          animate={{ scale: [1, 1.1, 1] }} transition={{ duration: 6, repeat: Infinity }} />
        <motion.div className="absolute w-64 h-64 rounded-full opacity-15"
          style={{ background: 'radial-gradient(circle, #06b6d4, transparent)', bottom: '-40px', right: '-40px' }}
          animate={{ scale: [1, 1.15, 1] }} transition={{ duration: 8, repeat: Infinity, delay: 2 }} />
      </div>

      <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-10 w-full max-w-sm px-4">
        <div className="glass-card p-8 text-center">

          {/* Icon */}
          <motion.div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl mb-5 mx-auto"
            style={{ background: success ? 'linear-gradient(135deg,#10b981,#06b6d4)' : isEmail ? 'linear-gradient(135deg,#0891b2,#06b6d4)' : 'linear-gradient(135deg,#7c3aed,#06b6d4)' }}
            animate={success ? { scale: [1, 1.2, 1] } : { rotate: [0, 5, -5, 0] }}
            transition={{ duration: success ? 0.5 : 4, repeat: success ? 0 : Infinity }}>
            {success ? <CheckCircle size={30} className="text-white" />
              : isEmail ? <Mail size={30} className="text-white" />
              : <Phone size={30} className="text-white" />}
          </motion.div>

          {/* Step indicator for registration */}
          {purpose === 'registration' && !success && (
            <div className="flex items-center justify-center gap-2 mb-4">
              <div className="flex items-center gap-1.5">
                <div className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold"
                  style={{ background: step === 'mobile' ? 'linear-gradient(135deg,#7c3aed,#4f46e5)' : 'rgba(16,185,129,0.8)', color: '#fff' }}>
                  {step === 'mobile' ? '1' : '✓'}
                </div>
                <span className="text-xs" style={{ color: step === 'mobile' ? '#c4b5fd' : '#34d399' }}>Mobile</span>
              </div>
              <div className="w-8 h-px" style={{ background: 'rgba(255,255,255,0.15)' }} />
              <div className="flex items-center gap-1.5">
                <div className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold"
                  style={{ background: isEmail ? 'linear-gradient(135deg,#0891b2,#06b6d4)' : 'rgba(255,255,255,0.1)', color: '#fff' }}>
                  2
                </div>
                <span className="text-xs" style={{ color: isEmail ? '#38bdf8' : '#6b7280' }}>Email</span>
              </div>
            </div>
          )}

          <h2 className="text-2xl font-bold text-white mb-1">
            {success ? 'Verified!' : isEmail ? 'Verify Email' : 'Enter OTP'}
          </h2>
          <p className="text-slate-400 text-sm mb-2">
            {success ? 'Redirecting to your dashboard...'
              : isEmail ? 'We sent a 6-digit code to your email'
              : 'We sent a 6-digit code to'}
          </p>
          {!success && (
            <p className="font-semibold text-sm mb-4" style={{ color: isEmail ? '#38bdf8' : '#a78bfa' }}>
              {target}
            </p>
          )}

          {/* SMS Test Mode Banner */}
          {!success && !isEmail && smsTestMode && (
            <div className="text-left rounded-xl p-3 mb-4 flex items-start gap-2"
              style={{ background: 'rgba(59,130,246,0.10)', border: '1px solid rgba(59,130,246,0.25)' }}>
              <Info size={15} className="text-blue-400 flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-blue-300 text-xs font-semibold">SMS Test Mode Active</p>
                <p className="text-blue-200/70 text-xs mt-0.5">
                  Check <code className="bg-black/20 px-1 rounded">storage/logs/laravel.log</code> for your OTP.
                </p>
              </div>
            </div>
          )}

          {!success && (
            <>
              <OtpInputs otp={otp} setOtp={setOtp}
                onComplete={isEmail ? submitEmailOtp : submitMobileOtp}
                loading={loading} />

              {loading && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                  className="flex items-center justify-center gap-2 mb-4 text-sm"
                  style={{ color: isEmail ? '#38bdf8' : '#a78bfa' }}>
                  <div className="spinner" /> Verifying...
                </motion.div>
              )}

              <p className="text-slate-400 text-sm">
                Didn't receive the code?{' '}
                <button onClick={resendOtp} disabled={countdown > 0 || resending}
                  className={`font-medium transition-colors ${countdown > 0 ? 'text-slate-500 cursor-not-allowed' : 'text-violet-400 hover:text-violet-300 cursor-pointer'}`}>
                  {resending ? 'Sending...' : countdown > 0 ? `Resend in ${countdown}s` : (
                    <span className="inline-flex items-center gap-1"><RefreshCw size={13} /> Resend OTP</span>
                  )}
                </button>
              </p>
            </>
          )}

          {success && (
            <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }}
              className="w-8 h-8 rounded-full mx-auto mt-4"
              style={{ background: 'linear-gradient(135deg,#10b981,#06b6d4)' }}>
              <div className="spinner mx-auto" style={{ borderTopColor: 'white' }} />
            </motion.div>
          )}
        </div>
      </motion.div>
    </div>
  )
}
