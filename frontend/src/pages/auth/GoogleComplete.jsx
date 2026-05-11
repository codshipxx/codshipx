import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useDispatch } from 'react-redux'
import { motion } from 'framer-motion'
import { Phone, Package, Building2, CheckCircle } from 'lucide-react'
import toast from 'react-hot-toast'
import { setUser } from '@/store/slices/authSlice'
import api from '@/utils/api'
import { normalizeLkMobile } from '@/utils/googleIdentity'

export default function GoogleComplete() {
  const location = useLocation()
  const navigate  = useNavigate()
  const dispatch  = useDispatch()
  const googleData = location.state || {}

  const [step, setStep]             = useState(1) // 1=mobile, 2=otp
  const [mobile, setMobile]         = useState('')
  const [businessName, setBusinessName] = useState('')
  const [otp, setOtp]               = useState('')
  const [sending, setSending]       = useState(false)
  const [completing, setCompleting] = useState(false)
  const [completeLocked, setCompleteLocked] = useState(false)

  if (!googleData.google_id) {
    navigate('/register')
    return null
  }

  const sendOtp = async () => {
    const normalizedMobile = normalizeLkMobile(mobile)
    if (!normalizedMobile.match(/^0[0-9]{9}$/)) {
      toast.error('Enter a valid Sri Lankan mobile number')
      return
    }
    setSending(true)
    try {
      const res = await api.post('/auth/google/send-otp', { mobile: normalizedMobile })
      setMobile(normalizedMobile)
      toast.success('OTP sent!')
      if (res.data.sms_driver_mode === 'log') {
        toast('SMS is in log mode — check server logs for OTP', { icon: 'ℹ️' })
      }
      setStep(2)
    } catch (e) {
      toast.error(e.response?.data?.message || 'Failed to send OTP')
    } finally { setSending(false) }
  }

  const complete = async () => {
    if (completing || completeLocked) return
    if (otp.length !== 6) { toast.error('Enter the 6-digit OTP'); return }
    const normalizedMobile = normalizeLkMobile(mobile)
    if (!normalizedMobile.match(/^0[0-9]{9}$/)) {
      toast.error('Enter a valid Sri Lankan mobile number')
      return
    }
    setCompleteLocked(true)
    setCompleting(true)
    try {
      const res = await api.post('/auth/google/complete', {
        google_id:     googleData.google_id,
        email:         googleData.email,
        name:          googleData.name,
        mobile:        normalizedMobile,
        business_name: businessName,
        otp,
      })
      if (!res.data?.token) {
        toast.error('Account created, but login token was not returned. Please login now.')
        navigate('/login')
        return
      }

      localStorage.setItem('auth_token', res.data.token)
      localStorage.setItem('auth_user', JSON.stringify(res.data.user))
      dispatch(setUser(res.data.user))
      toast.success('Account created! Welcome 🎉')
      navigate('/seller')
    } catch (e) {
      toast.error(e.response?.data?.message || 'Registration failed')
      setCompleteLocked(false)
    } finally { setCompleting(false) }
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4"
         style={{ background: 'var(--color-bg)' }}>
      <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md">

        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl mb-4"
               style={{ background: 'linear-gradient(135deg, #7c3aed, #06b6d4)' }}>
            <Package size={32} className="text-white" />
          </div>
          <h1 className="text-2xl font-bold text-white">Almost there!</h1>
          <p className="text-slate-400 text-sm mt-1">Verify your mobile to complete registration</p>
        </div>

        <div className="glass-card p-8">
          {/* Google profile preview */}
          <div className="flex items-center gap-3 p-3 rounded-xl mb-6"
               style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)' }}>
            {googleData.avatar && (
              <img src={googleData.avatar} alt="" className="w-10 h-10 rounded-full" />
            )}
            <div>
              <p className="text-white text-sm font-semibold">{googleData.name}</p>
              <p className="text-slate-400 text-xs">{googleData.email}</p>
            </div>
            <CheckCircle size={16} className="text-emerald-400 ml-auto flex-shrink-0" />
          </div>

          {step === 1 && (
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1.5">
                  Business Name <span className="text-slate-500">(optional)</span>
                </label>
                <div className="relative">
                  <Building2 size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                  <input value={businessName} onChange={e => setBusinessName(e.target.value)}
                    placeholder="My Shop LK" className="input-dark w-full pl-9 pr-4 py-2.5 text-sm" />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1.5">
                  Mobile Number <span className="text-rose-400">*</span>
                </label>
                <div className="flex">
                  <span className="flex items-center px-3 py-2.5 rounded-l-xl text-sm font-semibold text-slate-300"
                    style={{ background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.1)', borderRight: 'none' }}>
                    +94
                  </span>
                  <input
                    value={mobile.replace(/^0/, '')}
                    onChange={e => setMobile(normalizeLkMobile(e.target.value))}
                    placeholder="771234567"
                    maxLength={9}
                    className="input-dark flex-1 pl-3 pr-4 py-2.5 text-sm rounded-l-none"
                  />
                </div>
                <p className="text-slate-500 text-xs mt-1">We'll send a verification OTP to this number</p>
              </div>

              <button onClick={sendOtp} disabled={sending}
                className="btn-gradient w-full py-3 rounded-xl text-sm font-semibold relative z-10 disabled:opacity-50">
                {sending ? 'Sending OTP...' : 'Send Verification OTP'}
              </button>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div className="text-center mb-2">
                <p className="text-slate-300 text-sm">OTP sent to <span className="text-white font-semibold">{mobile}</span></p>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1.5">Enter 6-digit OTP</label>
                <input value={otp} onChange={e => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="000000" maxLength={6}
                  className="input-dark w-full px-4 py-3 text-center text-2xl font-bold tracking-widest" />
              </div>

              <button onClick={complete} disabled={completing || otp.length !== 6}
                className="btn-gradient w-full py-3 rounded-xl text-sm font-semibold relative z-10 disabled:opacity-50">
                {completing ? 'Creating account...' : 'Complete Registration'}
              </button>

              <button onClick={() => setStep(1)} className="w-full text-center text-xs text-slate-500 hover:text-slate-300">
                ← Change mobile number
              </button>
            </div>
          )}
        </div>
      </motion.div>
    </div>
  )
}
