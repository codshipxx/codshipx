import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Camera, CheckCircle2, MapPin, AlertTriangle, Loader } from 'lucide-react'

// Use plain fetch — NO auth interceptors so mobile users are never redirected to /login
const API_BASE = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '')

async function publicGet(path) {
  const res = await fetch(`${API_BASE}${path}`, { headers: { Accept: 'application/json' } })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.message || `Request failed (${res.status})`)
  return data
}

async function publicPost(path, body) {
  const res = await fetch(`${API_BASE}${path}`, {
    method: 'POST',
    body,
    headers: { Accept: 'application/json' },
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.message || `Upload failed (${res.status})`)
  return data
}

async function resolveAddress(lat, lng) {
  try {
    const res = await fetch(`https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json`)
    const data = await res.json()
    return data?.display_name || `${lat.toFixed(6)}, ${lng.toFixed(6)}`
  } catch {
    return `${lat.toFixed(6)}, ${lng.toFixed(6)}`
  }
}

export default function MobileSelfieCapture() {
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token') || ''

  // token validation state
  const [tokenStatus, setTokenStatus] = useState('validating') // validating | valid | invalid
  const [tokenError, setTokenError] = useState('')

  // capture flow state
  const [step, setStep] = useState('idle') // idle | starting | camera | uploading | done
  const [error, setError] = useState('')
  const [locationText, setLocationText] = useState('')

  const videoRef = useRef(null)
  const canvasRef = useRef(null)
  const streamRef = useRef(null)
  const geoRef = useRef(null)

  // Auto-validate token silently on mount — no user gesture needed
  useEffect(() => {
    if (!token) {
      setTokenStatus('invalid')
      setTokenError('No capture token found. Please scan the QR code again.')
      return
    }
    publicGet(`/public/kyc/mobile-selfie/session/${encodeURIComponent(token)}`)
      .then(() => setTokenStatus('valid'))
      .catch((e) => {
        setTokenStatus('invalid')
        setTokenError(e.message || 'This QR session has expired or is invalid. Please generate a new QR from desktop.')
      })
  }, [token])

  const stopStream = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop())
    streamRef.current = null
  }

  const openCameraFlow = async () => {
    setError('')
    setStep('starting')
    try {
      // 1. Get GPS location
      const pos = await new Promise((resolve, reject) =>
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: true,
          timeout: 20000,
          maximumAge: 0,
        })
      )
      const { latitude, longitude } = pos.coords
      const address = await resolveAddress(latitude, longitude)
      geoRef.current = { lat: latitude, lng: longitude, address }
      setLocationText(address)

      // 2. Open camera
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false })
      streamRef.current = stream
      setStep('camera')
      // attach stream after DOM updates
      setTimeout(() => {
        if (videoRef.current) videoRef.current.srcObject = stream
      }, 50)
    } catch (e) {
      setStep('idle')
      if (e.code === 1 || e.name === 'NotAllowedError') {
        setError('Camera or location permission denied. Please allow both in your browser settings and try again.')
      } else if (e.code === 2 || e.name === 'PositionError') {
        setError('GPS location unavailable. Please enable location services and try again.')
      } else {
        setError(e.message || 'Unable to access camera or GPS. Please allow permissions and try again.')
      }
    }
  }

  const captureAndUpload = async () => {
    if (!videoRef.current || !canvasRef.current || !geoRef.current) {
      setError('Camera or location not ready. Please try again.')
      return
    }
    setError('')
    setStep('uploading')
    try {
      const video = videoRef.current
      const canvas = canvasRef.current
      canvas.width = video.videoWidth
      canvas.height = video.videoHeight
      canvas.getContext('2d').drawImage(video, 0, 0)

      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.92))
      if (!blob) throw new Error('Failed to capture selfie image.')

      const form = new FormData()
      form.append('token', token)
      form.append('selfie_photo', new File([blob], 'selfie.jpg', { type: 'image/jpeg' }))
      form.append('selfie_latitude', geoRef.current.lat)
      form.append('selfie_longitude', geoRef.current.lng)
      form.append('selfie_location_address', geoRef.current.address)

      await publicPost('/public/kyc/mobile-selfie/submit', form)

      stopStream()
      setStep('done')
    } catch (e) {
      setStep('camera')
      setError(e.message || 'Upload failed. Please try again.')
    }
  }

  // ── Render ──────────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen flex items-start justify-center px-4 py-8"
         style={{ background: '#07101f', color: '#e8f4ff' }}>
      <div className="w-full max-w-sm rounded-2xl p-5 shadow-xl"
           style={{ background: '#0d1830', border: '1px solid rgba(152,204,64,0.18)' }}>

        {/* Header */}
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0"
               style={{ background: 'rgba(152,204,64,0.15)' }}>
            <Camera size={20} style={{ color: '#98CC40' }} />
          </div>
          <div>
            <h1 className="text-lg font-bold leading-tight">Selfie Capture</h1>
            <p className="text-xs" style={{ color: '#90aac8' }}>KYC Identity Verification</p>
          </div>
        </div>

        {/* ── Token validating ── */}
        {tokenStatus === 'validating' && (
          <div className="flex items-center gap-2 py-6 justify-center text-sm" style={{ color: '#90aac8' }}>
            <Loader size={16} className="animate-spin" /> Verifying session…
          </div>
        )}

        {/* ── Token invalid ── */}
        {tokenStatus === 'invalid' && (
          <div className="rounded-xl p-4 text-sm" style={{ background: 'rgba(244,63,94,0.12)', color: '#fca5a5' }}>
            <div className="flex items-start gap-2">
              <AlertTriangle size={16} className="mt-0.5 flex-shrink-0" />
              <div>
                <p className="font-semibold mb-1">Session Invalid</p>
                <p>{tokenError}</p>
              </div>
            </div>
          </div>
        )}

        {/* ── Token valid — idle / starting ── */}
        {tokenStatus === 'valid' && (step === 'idle' || step === 'starting') && (
          <>
            <div className="rounded-xl p-3 mb-4 text-xs" style={{ background: 'rgba(152,204,64,0.08)', border: '1px solid rgba(152,204,64,0.2)' }}>
              <p className="font-semibold mb-1" style={{ color: '#98CC40' }}>Instructions</p>
              <ol className="list-decimal list-inside space-y-1" style={{ color: '#90aac8' }}>
                <li>Tap the button below</li>
                <li>Allow <strong>Camera</strong> and <strong>Location</strong> permissions</li>
                <li>Hold your ID card and take a selfie</li>
                <li>Tap <strong>Capture &amp; Upload</strong></li>
                <li>Return to desktop to continue</li>
              </ol>
            </div>

            {error && (
              <div className="rounded-lg p-2.5 mb-3 text-sm" style={{ background: 'rgba(244,63,94,0.12)', color: '#fca5a5' }}>
                <span className="inline-flex items-center gap-1"><AlertTriangle size={14} /> {error}</span>
              </div>
            )}

            <button
              type="button"
              onClick={openCameraFlow}
              disabled={step === 'starting'}
              className="w-full rounded-xl px-4 py-3 text-sm font-semibold text-white disabled:opacity-60"
              style={{ background: 'linear-gradient(135deg, #7c3aed, #06b6d4)' }}
            >
              {step === 'starting'
                ? <span className="inline-flex items-center gap-2"><Loader size={14} className="animate-spin" /> Opening camera…</span>
                : <span className="inline-flex items-center gap-2"><Camera size={16} /> Open Camera &amp; Allow Location</span>
              }
            </button>
          </>
        )}

        {/* ── Camera open ── */}
        {tokenStatus === 'valid' && step === 'camera' && (
          <div>
            {locationText && (
              <p className="inline-flex items-center gap-1 text-xs mb-3" style={{ color: '#90aac8' }}>
                <MapPin size={11} /> {locationText.slice(0, 80)}{locationText.length > 80 ? '…' : ''}
              </p>
            )}
            {error && (
              <div className="rounded-lg p-2.5 mb-3 text-sm" style={{ background: 'rgba(244,63,94,0.12)', color: '#fca5a5' }}>
                <span className="inline-flex items-center gap-1"><AlertTriangle size={14} /> {error}</span>
              </div>
            )}
            <div className="overflow-hidden rounded-xl mb-3" style={{ background: '#000' }}>
              <video ref={videoRef} autoPlay playsInline muted className="w-full"
                     style={{ maxHeight: 380, objectFit: 'cover' }} />
            </div>
            <canvas ref={canvasRef} className="hidden" />
            <button
              type="button"
              onClick={captureAndUpload}
              className="w-full rounded-xl px-4 py-3 text-sm font-semibold text-white"
              style={{ background: 'linear-gradient(135deg, #16a34a, #059669)' }}
            >
              <span className="inline-flex items-center gap-2"><Camera size={16} /> Capture &amp; Upload</span>
            </button>
          </div>
        )}

        {/* ── Uploading ── */}
        {tokenStatus === 'valid' && step === 'uploading' && (
          <div className="flex flex-col items-center py-8 gap-3">
            <Loader size={32} className="animate-spin" style={{ color: '#98CC40' }} />
            <p className="text-sm" style={{ color: '#90aac8' }}>Uploading selfie with GPS…</p>
          </div>
        )}

        {/* ── Done ── */}
        {tokenStatus === 'valid' && step === 'done' && (
          <div className="rounded-xl p-5 text-center" style={{ background: 'rgba(16,185,129,0.1)', border: '1px solid rgba(16,185,129,0.25)' }}>
            <CheckCircle2 size={40} className="mx-auto mb-3" style={{ color: '#34d399' }} />
            <p className="text-base font-bold text-white mb-1">Selfie Uploaded!</p>
            <p className="text-sm" style={{ color: '#90aac8' }}>
              Your selfie and GPS location have been saved.
            </p>
            <p className="mt-3 text-xs font-semibold px-3 py-2 rounded-lg inline-block"
               style={{ background: 'rgba(152,204,64,0.12)', color: '#98CC40' }}>
              Return to desktop to continue KYC submission
            </p>
          </div>
        )}
      </div>
    </div>
  )
}
