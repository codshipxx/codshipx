import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useDispatch } from 'react-redux'
import { Camera, CameraOff, Smartphone } from 'lucide-react'
import toast from 'react-hot-toast'
import api from '@/utils/api'
import { setUser } from '@/store/slices/authSlice'
import { closeMediaStream, ensureFaceModelsLoaded, extractDescriptorFromVideo, openUserCamera } from '@/utils/faceAuth'

export default function FaceMobileLogin() {
  const dispatch = useDispatch()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const sessionToken = params.get('t') || ''

  const [modelsReady, setModelsReady] = useState(false)
  const [cameraLoading, setCameraLoading] = useState(false)
  const [cameraOn, setCameraOn] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const videoRef = useRef(null)
  const streamRef = useRef(null)

  useEffect(() => {
    let alive = true
    ensureFaceModelsLoaded()
      .then(() => { if (alive) setModelsReady(true) })
      .catch(() => toast.error('Face models not loaded on this device'))

    return () => {
      alive = false
      closeMediaStream(streamRef.current)
      streamRef.current = null
    }
  }, [])

  const startCamera = async () => {
    setCameraLoading(true)
    try {
      const stream = await openUserCamera()
      streamRef.current = stream
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        await videoRef.current.play()
      }
      setCameraOn(true)
    } catch {
      toast.error('Camera permission denied or camera unavailable')
    } finally {
      setCameraLoading(false)
    }
  }

  const stopCamera = () => {
    closeMediaStream(streamRef.current)
    streamRef.current = null
    if (videoRef.current) videoRef.current.srcObject = null
    setCameraOn(false)
  }

  const verifyAndLogin = async () => {
    if (!sessionToken) {
      toast.error('Invalid or missing login session token')
      return
    }
    if (!cameraOn) {
      toast.error('Start camera first')
      return
    }

    setSubmitting(true)
    try {
      const descriptor = await extractDescriptorFromVideo(videoRef.current)
      if (!descriptor) {
        toast.error('No clear face detected. Keep your face centered and retry.')
        return
      }

      const res = await api.post('/auth/face/remote/verify', {
        session_token: sessionToken,
        descriptor,
      })

      localStorage.setItem('auth_token', res.data.token)
      localStorage.setItem('auth_user', JSON.stringify(res.data.user))
      dispatch(setUser(res.data.user))
      toast.success('Face verified. Logging in...')
      navigate(res.data.user.role === 'admin' ? '/admin' : '/seller')
    } catch (e) {
      toast.error(e?.response?.data?.message || 'Face verification failed')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4" style={{ background: 'var(--color-bg)' }}>
      <div className="w-full max-w-md glass-card p-5">
        <div className="flex items-center gap-2 mb-2">
          <Smartphone size={20} className="text-cyan-400" />
          <h1 className="text-lg font-bold text-white">Mobile Face Login</h1>
        </div>
        <p className="text-sm text-slate-400 mb-4">Scan your face on this phone to complete desktop login in real-time.</p>

        {!sessionToken && (
          <div className="text-sm text-rose-300 mb-4">Missing token in link. Please re-open from desktop QR or copied link.</div>
        )}

        <div className="rounded-xl overflow-hidden mb-4" style={{ border: '1px solid rgba(255,255,255,0.12)' }}>
          <video ref={videoRef} muted playsInline className="w-full max-h-80 object-cover" />
        </div>

        <div className="flex flex-wrap gap-2 mb-3">
          {!cameraOn ? (
            <button
              onClick={startCamera}
              disabled={cameraLoading || !modelsReady || !sessionToken}
              className="px-3 py-2 rounded-lg text-sm font-semibold text-white disabled:opacity-50 inline-flex items-center gap-2"
              style={{ background: 'linear-gradient(135deg,#0ea5e9,#0284c7)' }}
            >
              <Camera size={14} /> {cameraLoading ? 'Starting...' : 'Start Camera'}
            </button>
          ) : (
            <button
              onClick={stopCamera}
              className="px-3 py-2 rounded-lg text-sm font-semibold text-white inline-flex items-center gap-2"
              style={{ background: 'linear-gradient(135deg,#334155,#1e293b)' }}
            >
              <CameraOff size={14} /> Stop Camera
            </button>
          )}

          <button
            onClick={verifyAndLogin}
            disabled={submitting || !cameraOn || !sessionToken}
            className="px-3 py-2 rounded-lg text-sm font-semibold text-white disabled:opacity-50"
            style={{ background: 'linear-gradient(135deg,#10b981,#059669)' }}
          >
            {submitting ? 'Verifying...' : 'Verify Face & Login'}
          </button>
        </div>

        <p className="text-xs text-slate-500">Desktop session waits automatically; once verified, both desktop and mobile log in.</p>
        <div className="text-sm text-slate-300 mt-3">
          Need normal login? <Link to="/login" className="text-cyan-400 hover:text-cyan-300">Back to Login</Link>
        </div>
      </div>
    </div>
  )
}
