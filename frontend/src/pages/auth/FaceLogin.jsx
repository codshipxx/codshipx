import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useDispatch } from 'react-redux'
import { Camera, CameraOff, Copy, QrCode, ScanFace, Smartphone } from 'lucide-react'
import toast from 'react-hot-toast'
import api from '@/utils/api'
import { setUser } from '@/store/slices/authSlice'
import { closeMediaStream, ensureFaceModelsLoaded, extractDescriptorFromVideo, openUserCamera } from '@/utils/faceAuth'

export default function FaceLogin() {
  const dispatch = useDispatch()
  const navigate = useNavigate()
  const [login, setLogin] = useState('')
  const [loading, setLoading] = useState(false)
  const [cameraLoading, setCameraLoading] = useState(false)
  const [cameraOn, setCameraOn] = useState(false)
  const [modelsReady, setModelsReady] = useState(false)
  const [remoteSession, setRemoteSession] = useState(null)
  const [creatingRemoteSession, setCreatingRemoteSession] = useState(false)
  const videoRef = useRef(null)
  const streamRef = useRef(null)
  const pollTimerRef = useRef(null)

  useEffect(() => {
    let alive = true
    ensureFaceModelsLoaded()
      .then(() => { if (alive) setModelsReady(true) })
      .catch(() => {
        toast.error('Face models not loaded. Check /face-models files on server.')
      })

    return () => {
      if (pollTimerRef.current) clearInterval(pollTimerRef.current)
      closeMediaStream(streamRef.current)
      streamRef.current = null
      alive = false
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
    if (videoRef.current) {
      videoRef.current.srcObject = null
    }
    setCameraOn(false)
  }

  const submitFaceLogin = async () => {
    const identifier = login.trim()
    if (!identifier) {
      toast.error('Enter mobile number or username first')
      return
    }
    if (!cameraOn) {
      toast.error('Start camera first')
      return
    }

    setLoading(true)
    try {
      const challengeRes = await api.post('/auth/face/challenge')
      const descriptor = await extractDescriptorFromVideo(videoRef.current)
      if (!descriptor) {
        toast.error('No clear face detected. Keep your face centered and try again.')
        return
      }

      const res = await api.post('/auth/face/login', {
        login: identifier,
        mobile: identifier,
        username: identifier,
        descriptor,
        challenge_token: challengeRes.data.challenge_token,
      })

      localStorage.setItem('auth_token', res.data.token)
      localStorage.setItem('auth_user', JSON.stringify(res.data.user))
      dispatch(setUser(res.data.user))
      toast.success('Face login successful')
      navigate(res.data.user.role === 'admin' ? '/admin' : '/seller')
    } catch (e) {
      toast.error(e?.response?.data?.message || 'Face login failed')
    } finally {
      setLoading(false)
    }
  }

  const pollRemoteSession = (sessionToken) => {
    if (pollTimerRef.current) clearInterval(pollTimerRef.current)

    pollTimerRef.current = setInterval(async () => {
      try {
        const r = await api.get(`/auth/face/remote/session/${sessionToken}`)
        if (!r?.data?.approved) return

        if (pollTimerRef.current) clearInterval(pollTimerRef.current)

        if (r.data.token && r.data.user) {
          localStorage.setItem('auth_token', r.data.token)
          localStorage.setItem('auth_user', JSON.stringify(r.data.user))
          dispatch(setUser(r.data.user))
          toast.success('Mobile face verification completed')
          navigate(r.data.user.role === 'admin' ? '/admin' : '/seller')
        }
      } catch (e) {
        if (e?.response?.status === 404) {
          if (pollTimerRef.current) clearInterval(pollTimerRef.current)
          setRemoteSession(null)
          toast.error('QR session expired. Generate a new one.')
        }
      }
    }, 2000)
  }

  const createMobileSession = async () => {
    const identifier = login.trim()
    if (!identifier) {
      toast.error('Enter mobile number or username first')
      return
    }

    setCreatingRemoteSession(true)
    try {
      const res = await api.post('/auth/face/remote/session', { login: identifier })
      const session = {
        token: res.data.session_token,
        mobileUrl: res.data.mobile_url,
        expiresIn: res.data.expires_in,
      }
      setRemoteSession(session)
      pollRemoteSession(session.token)
      toast.success('QR session generated. Scan from mobile.')
    } catch (e) {
      toast.error(e?.response?.data?.message || 'Failed to create mobile face session')
    } finally {
      setCreatingRemoteSession(false)
    }
  }

  const copyMobileLink = async () => {
    if (!remoteSession?.mobileUrl) return
    try {
      await navigator.clipboard.writeText(remoteSession.mobileUrl)
      toast.success('Login link copied')
    } catch {
      toast.error('Unable to copy link')
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4" style={{ background: 'var(--color-bg)' }}>
      <div className="w-full max-w-xl glass-card p-6">
        <div className="flex items-center gap-2 mb-2">
          <ScanFace size={20} className="text-cyan-400" />
          <h1 className="text-xl font-bold text-white">Face Login</h1>
        </div>
        <p className="text-sm text-slate-400 mb-5">
          For Super Admin and Seller Admin accounts only.
        </p>

        <label className="block text-sm font-medium text-slate-300 mb-2">Mobile Number or Username</label>
        <input
          value={login}
          onChange={(e) => setLogin(e.target.value)}
          placeholder="07XXXXXXXX or username"
          className="input-dark w-full px-4 py-3 text-sm mb-4"
        />

        <div className="rounded-xl overflow-hidden mb-4" style={{ border: '1px solid rgba(255,255,255,0.12)' }}>
          <video ref={videoRef} muted playsInline className="w-full max-h-80 object-cover" />
        </div>

        <div className="flex flex-wrap gap-2 mb-4">
          {!cameraOn ? (
            <button onClick={startCamera} disabled={cameraLoading || !modelsReady}
              className="px-3 py-2 rounded-lg text-sm font-semibold text-white disabled:opacity-50 flex items-center gap-2"
              style={{ background: 'linear-gradient(135deg,#0ea5e9,#0284c7)' }}>
              <Camera size={14} /> {cameraLoading ? 'Starting...' : 'Start Camera'}
            </button>
          ) : (
            <button onClick={stopCamera}
              className="px-3 py-2 rounded-lg text-sm font-semibold text-white flex items-center gap-2"
              style={{ background: 'linear-gradient(135deg,#334155,#1e293b)' }}>
              <CameraOff size={14} /> Stop Camera
            </button>
          )}

          <button onClick={submitFaceLogin} disabled={loading || !cameraOn}
            className="px-3 py-2 rounded-lg text-sm font-semibold text-white disabled:opacity-50"
            style={{ background: 'linear-gradient(135deg,#10b981,#059669)' }}>
            {loading ? 'Verifying...' : 'Login with Face'}
          </button>

          <button onClick={createMobileSession} disabled={creatingRemoteSession || !modelsReady}
            className="px-3 py-2 rounded-lg text-sm font-semibold text-white disabled:opacity-50 flex items-center gap-2"
            style={{ background: 'linear-gradient(135deg,#8b5cf6,#6d28d9)' }}>
            <Smartphone size={14} /> {creatingRemoteSession ? 'Generating...' : 'Use Mobile Camera (QR)'}
          </button>
        </div>

        {remoteSession?.mobileUrl && (
          <div className="rounded-xl p-3 mb-4" style={{ border: '1px solid rgba(255,255,255,0.12)', background: 'rgba(15,23,42,0.5)' }}>
            <div className="flex items-center gap-2 mb-2 text-sm font-semibold text-slate-200">
              <QrCode size={16} /> Scan QR or open link on mobile
            </div>
            <div className="grid gap-3 md:grid-cols-[140px_1fr] items-center">
              <img
                src={`https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(remoteSession.mobileUrl)}`}
                alt="Face login QR"
                className="w-[140px] h-[140px] rounded bg-white p-1"
              />
              <div>
                <p className="text-xs text-slate-400 break-all mb-2">{remoteSession.mobileUrl}</p>
                <button
                  onClick={copyMobileLink}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold text-white inline-flex items-center gap-1"
                  style={{ background: 'linear-gradient(135deg,#334155,#1e293b)' }}
                >
                  <Copy size={12} /> Copy Link
                </button>
                <p className="text-xs text-slate-500 mt-2">After face verification on mobile, this screen logs in automatically.</p>
              </div>
            </div>
          </div>
        )}

        <div className="text-xs text-slate-500 mb-3">
          Note: download and place required model files under /public/face-models.
        </div>

        <div className="text-sm text-slate-300">
          Prefer password/Google? <Link to="/login" className="text-cyan-400 hover:text-cyan-300">Go back to standard login</Link>
        </div>
      </div>
    </div>
  )
}
