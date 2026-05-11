import { useEffect, useRef, useState } from 'react'
import { Camera, CameraOff, ShieldCheck, Trash2 } from 'lucide-react'
import toast from 'react-hot-toast'
import api from '@/utils/api'
import { closeMediaStream, extractDescriptorFromVideo, openUserCamera } from '@/utils/faceAuth'

export default function FaceEnrollmentCard({ title = 'Face Login Security' }) {
  const [loadingStatus, setLoadingStatus] = useState(true)
  const [status, setStatus] = useState(null)
  const [cameraOn, setCameraOn] = useState(false)
  const [cameraLoading, setCameraLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const videoRef = useRef(null)
  const streamRef = useRef(null)

  const loadStatus = async () => {
    setLoadingStatus(true)
    try {
      const res = await api.get('/auth/face/status')
      setStatus(res.data)
    } catch (e) {
      toast.error(e?.response?.data?.message || 'Failed to load face login status')
    } finally {
      setLoadingStatus(false)
    }
  }

  useEffect(() => {
    loadStatus()
    return () => {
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
      toast.error('Unable to access camera. Check browser camera permission.')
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

  const enrollFace = async () => {
    if (!cameraOn) {
      toast.error('Start camera first')
      return
    }

    setSaving(true)
    try {
      const descriptor = await extractDescriptorFromVideo(videoRef.current)
      if (!descriptor) {
        toast.error('No clear face detected. Keep your face centered and try again.')
        return
      }

      await api.post('/auth/face/enroll', { descriptor })
      toast.success('Face enrolled successfully')
      await loadStatus()
    } catch (e) {
      toast.error(e?.response?.data?.message || 'Face enrollment failed')
    } finally {
      setSaving(false)
    }
  }

  const removeFace = async () => {
    if (!confirm('Remove face login for this account?')) return
    setSaving(true)
    try {
      await api.delete('/auth/face/enroll')
      toast.success('Face profile removed')
      await loadStatus()
    } catch (e) {
      toast.error(e?.response?.data?.message || 'Failed to remove face profile')
    } finally {
      setSaving(false)
    }
  }

  if (loadingStatus) {
    return (
      <div className="rounded-2xl p-5" style={{ background: 'var(--color-card)', border: '1px solid var(--color-border)', boxShadow: 'var(--shadow-card)' }}>
        <p style={{ color: 'var(--text-secondary)' }}>Loading face security...</p>
      </div>
    )
  }

  const roleAllowed = Boolean(status?.role_allowed)
  const enrolled = Boolean(status?.face_login_enabled)

  return (
    <div className="rounded-2xl p-5" style={{ background: 'var(--color-card)', border: '1px solid var(--color-border)', boxShadow: 'var(--shadow-card)' }}>
      <div className="flex items-center gap-2 mb-3">
        <ShieldCheck size={17} style={{ color: 'var(--color-primary)' }} />
        <h2 className="font-semibold" style={{ color: 'var(--text-primary)' }}>{title}</h2>
      </div>

      <p className="text-xs mb-3" style={{ color: 'var(--text-muted)' }}>
        Available only for Super Admin and Seller Admin. Keep your face centered with good lighting.
      </p>

      {!roleAllowed && (
        <div className="rounded-xl px-3 py-2 mb-3 text-sm" style={{ background: 'rgba(245,158,11,0.12)', border: '1px solid rgba(245,158,11,0.35)', color: '#f59e0b' }}>
          Your current account role is not eligible for face login.
        </div>
      )}

      <div className="mb-3 text-sm" style={{ color: 'var(--text-secondary)' }}>
        Status: <span className="font-semibold" style={{ color: enrolled ? '#10b981' : 'var(--text-primary)' }}>{enrolled ? 'Enabled' : 'Not enrolled'}</span>
      </div>

      <div className="rounded-xl overflow-hidden mb-3" style={{ border: '1px solid var(--color-border)', background: 'rgba(2,6,23,0.25)' }}>
        <video ref={videoRef} muted playsInline className="w-full max-h-72 object-cover" />
      </div>

      <div className="flex flex-wrap gap-2">
        {!cameraOn ? (
          <button
            type="button"
            onClick={startCamera}
            disabled={cameraLoading || !roleAllowed}
            className="px-3 py-2 rounded-lg text-sm font-semibold text-white disabled:opacity-50 flex items-center gap-2"
            style={{ background: 'var(--gradient-primary)' }}
          >
            <Camera size={14} /> {cameraLoading ? 'Starting...' : 'Start Camera'}
          </button>
        ) : (
          <button
            type="button"
            onClick={stopCamera}
            className="px-3 py-2 rounded-lg text-sm font-semibold text-white flex items-center gap-2"
            style={{ background: 'linear-gradient(135deg, #334155, #1e293b)' }}
          >
            <CameraOff size={14} /> Stop Camera
          </button>
        )}

        <button
          type="button"
          onClick={enrollFace}
          disabled={!cameraOn || saving || !roleAllowed}
          className="px-3 py-2 rounded-lg text-sm font-semibold text-white disabled:opacity-50"
          style={{ background: 'linear-gradient(135deg,#10b981,#059669)' }}
        >
          {saving ? 'Saving...' : enrolled ? 'Re-Enroll Face' : 'Enroll Face'}
        </button>

        {enrolled && (
          <button
            type="button"
            onClick={removeFace}
            disabled={saving || !roleAllowed}
            className="px-3 py-2 rounded-lg text-sm font-semibold text-white disabled:opacity-50 flex items-center gap-2"
            style={{ background: 'linear-gradient(135deg,#ef4444,#dc2626)' }}
          >
            <Trash2 size={14} /> Remove Face
          </button>
        )}
      </div>
    </div>
  )
}
