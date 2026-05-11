import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import api from '@/utils/api'
import DashboardLayout from '@/pages/public/customer/DashboardLayout'
import OverviewPage from '@/pages/public/customer/OverviewPage'
import ProfilePage from '@/pages/public/customer/ProfilePage'
import OrdersPage from '@/pages/public/customer/OrdersPage'
import ComplaintsPage from '@/pages/public/customer/ComplaintsPage'
import SessionsPage from '@/pages/public/customer/SessionsPage'
import { clearCxToken, getCxToken } from '@/utils/customerAuth'

export default function CustomerPortal() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const tabParam = searchParams.get('tab') || 'overview'
  const [activeTab, setActiveTab] = useState(tabParam)

  const [cxToken, setCxToken] = useState(() => getCxToken())
  const authHeaders = useMemo(() => (cxToken ? { 'X-CX-Token': cxToken } : {}), [cxToken])

  const [customer, setCustomer] = useState(null)
  const [booting, setBooting] = useState(true)
  const [orders, setOrders] = useState([])
  const [loadingOrders, setLoadingOrders] = useState(false)

  const [completeForm, setCompleteForm] = useState({
    name: '',
    email: '',
    birthday: '',
    gender: '',
    address: '',
    city: '',
    district: '',
    username: '',
    password: '',
    password_confirmation: '',
  })
  const [savingComplete, setSavingComplete] = useState(false)
  const [avatarBusy, setAvatarBusy] = useState(false)

  const [sessions, setSessions] = useState([])
  const [loadingSessions, setLoadingSessions] = useState(false)
  const [revokingSessionId, setRevokingSessionId] = useState(null)
  const [revokingOthers, setRevokingOthers] = useState(false)

  const [sellerClientId, setSellerClientId] = useState('')
  const [sellerData, setSellerData] = useState(null)
  const [loadingSeller, setLoadingSeller] = useState(false)

  const [complaintType, setComplaintType] = useState('damaged_item')
  const [message, setMessage] = useState('')
  const [galleryFile, setGalleryFile] = useState(null)
  const [liveBlob, setLiveBlob] = useState(null)
  const [galleryPreview, setGalleryPreview] = useState('')
  const [livePreview, setLivePreview] = useState('')
  const [cameraOn, setCameraOn] = useState(false)
  const [cameraReady, setCameraReady] = useState(false)
  const [requestingCamera, setRequestingCamera] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  const [complaintHistory, setComplaintHistory] = useState([])
  const [loadingComplaintHistory, setLoadingComplaintHistory] = useState(false)

  const videoRef = useRef(null)
  const mediaStreamRef = useRef(null)

  const needsProfileCompletion = Boolean(customer && !customer.profile_completed)

  const normalizedClientId = useMemo(() => {
    const raw = sellerClientId.trim().toUpperCase()
    if (!raw) return ''
    if (/^CSX\d+$/.test(raw)) return raw.replace(/^CSX/, 'CSX-')
    return raw
  }, [sellerClientId])

  useEffect(() => {
    if (!galleryFile) {
      setGalleryPreview('')
      return undefined
    }

    const url = URL.createObjectURL(galleryFile)
    setGalleryPreview(url)

    return () => URL.revokeObjectURL(url)
  }, [galleryFile])

  useEffect(() => {
    if (!liveBlob) {
      setLivePreview('')
      return undefined
    }

    const url = URL.createObjectURL(liveBlob)
    setLivePreview(url)

    return () => URL.revokeObjectURL(url)
  }, [liveBlob])

  useEffect(() => {
    if (complaintType !== 'phone_not_working') {
      return
    }

    stopCamera()
    setGalleryFile(null)
    setLiveBlob(null)
    setMessage('')
  }, [complaintType])

  const syncCompleteFormFromCustomer = (c) => {
    if (!c) return

    setCompleteForm((prev) => ({
      ...prev,
      name: c.name || prev.name,
      email: c.email || prev.email,
      birthday: c.birthday ? String(c.birthday).slice(0, 10) : prev.birthday,
      gender: c.gender || prev.gender,
      address: c.address || prev.address,
      city: c.city || prev.city,
      district: c.district || prev.district,
      username: c.username || prev.username,
      password: '',
      password_confirmation: '',
    }))
  }

  const restoreSession = async () => {
    if (!cxToken) {
      navigate('/customer/login', { replace: true })
      return
    }

    try {
      const res = await api.get('/public/cx/auth/me', { headers: authHeaders })
      const c = res.data.customer || null
      if (!c) throw new Error('No customer')

      setCustomer(c)
      syncCompleteFormFromCustomer(c)
    } catch {
      clearCxToken()
      setCxToken('')
      navigate('/customer/login', { replace: true })
    } finally {
      setBooting(false)
    }
  }

  const loadOrders = async () => {
    if (!cxToken) return

    setLoadingOrders(true)
    try {
      const res = await api.get('/public/cx/auth/orders', { headers: authHeaders })
      setOrders(Array.isArray(res.data?.orders) ? res.data.orders : [])
    } catch (e) {
      toast.error(e.response?.data?.message || 'Failed to load order history')
    } finally {
      setLoadingOrders(false)
    }
  }

  const loadSessions = async () => {
    if (!cxToken) return

    setLoadingSessions(true)
    try {
      const res = await api.get('/public/cx/auth/sessions', { headers: authHeaders })
      setSessions(Array.isArray(res.data?.sessions) ? res.data.sessions : [])
    } catch (e) {
      toast.error(e.response?.data?.message || 'Failed to load active sessions')
    } finally {
      setLoadingSessions(false)
    }
  }

  const loadComplaintHistory = async () => {
    if (!cxToken) return

    setLoadingComplaintHistory(true)
    try {
      const res = await api.get('/public/cx/auth/complaints', { headers: authHeaders })
      setComplaintHistory(Array.isArray(res.data?.complaints) ? res.data.complaints : [])
    } catch (e) {
      toast.error(e.response?.data?.message || 'Failed to load complaint history')
    } finally {
      setLoadingComplaintHistory(false)
    }
  }

  useEffect(() => {
    setActiveTab(tabParam)
  }, [tabParam])

  useEffect(() => {
    restoreSession()
  }, [cxToken])

  useEffect(() => {
    if (customer && cxToken) {
      loadOrders()
      loadSessions()
      loadComplaintHistory()
    }
  }, [customer, cxToken])

  const saveProfile = async () => {
    if (!cxToken) {
      toast.error('Login first')
      return
    }

    if (!completeForm.name || !completeForm.email || !completeForm.birthday || !completeForm.gender || !completeForm.username) {
      toast.error('Complete all required profile fields')
      return
    }

    if (completeForm.password && completeForm.password !== completeForm.password_confirmation) {
      toast.error('Password confirmation does not match')
      return
    }

    setSavingComplete(true)
    try {
      const res = await api.post('/public/cx/auth/profile/complete', {
        ...completeForm,
      }, { headers: authHeaders })

      setCustomer(res.data.customer)
      syncCompleteFormFromCustomer(res.data.customer)
      toast.success('Profile updated successfully')
    } catch (e) {
      toast.error(e.response?.data?.message || 'Failed to update profile')
    } finally {
      setSavingComplete(false)
    }
  }

  const handleAvatarUpload = async (file) => {
    if (!file || !cxToken) return

    setAvatarBusy(true)
    try {
      const form = new FormData()
      form.append('avatar', file)

      const res = await api.post('/public/cx/auth/profile/avatar', form, {
        headers: { ...authHeaders, 'Content-Type': 'multipart/form-data' },
      })

      setCustomer(res.data.customer)
      toast.success('Avatar updated successfully')
    } catch (e) {
      toast.error(e.response?.data?.message || 'Failed to upload avatar')
    } finally {
      setAvatarBusy(false)
    }
  }

  const handleAvatarRemove = async () => {
    if (!cxToken || !customer?.avatar_url) return

    setAvatarBusy(true)
    try {
      const res = await api.delete('/public/cx/auth/profile/avatar', { headers: authHeaders })
      setCustomer(res.data.customer)
      toast.success('Avatar removed successfully')
    } catch (e) {
      toast.error(e.response?.data?.message || 'Failed to remove avatar')
    } finally {
      setAvatarBusy(false)
    }
  }

  const verifySeller = async () => {
    if (!normalizedClientId) {
      toast.error('Enter seller client ID')
      return
    }

    setLoadingSeller(true)
    try {
      const res = await api.get('/public/sellers/search', {
        params: { q: normalizedClientId },
      })

      const items = Array.isArray(res.data?.results) ? res.data.results : []
      const normalized = normalizedClientId.replace(/-/g, '')
      const exact = items.find((item) => {
        const candidate = String(item?.client_id || '').toUpperCase().replace(/-/g, '')
        if (candidate && candidate === normalized) return true
        return String(item?.id || '') === normalizedClientId
      })

      if (!exact) {
        setSellerData(null)
        toast.error('Seller not found')
        return
      }

      setSellerData(exact)
      toast.success('Seller found')
    } catch {
      setSellerData(null)
      toast.error('Seller not found')
    } finally {
      setLoadingSeller(false)
    }
  }

  const stopCamera = () => {
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop())
      mediaStreamRef.current = null
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null
    }
    setCameraReady(false)
    setRequestingCamera(false)
    setCameraOn(false)
  }

  const getCameraPermissionState = async () => {
    try {
      if (!navigator.permissions?.query) {
        return 'unknown'
      }

      const status = await navigator.permissions.query({ name: 'camera' })
      return status?.state || 'unknown'
    } catch {
      return 'unknown'
    }
  }

  const waitForPreview = async (video) => {
    if (!video) return false

    const started = await new Promise((resolve) => {
      let done = false

      const finish = (ok) => {
        if (done) return
        done = true
        video.removeEventListener('loadeddata', onLoaded)
        video.removeEventListener('loadedmetadata', onLoaded)
        resolve(ok)
      }

      const onLoaded = () => finish(true)

      video.addEventListener('loadeddata', onLoaded)
      video.addEventListener('loadedmetadata', onLoaded)
      setTimeout(() => finish(false), 2200)
    })

    return started || (video.videoWidth > 0 && video.videoHeight > 0)
  }

  const attachStreamToVideo = async (stream) => {
    if (!videoRef.current) return false

    const video = videoRef.current
    video.srcObject = stream
    video.muted = true
    video.playsInline = true
    await video.play().catch(() => {})

    return waitForPreview(video)
  }

  const trackToBlobViaImageCapture = async (track) => {
    if (!track || typeof window === 'undefined' || typeof window.ImageCapture !== 'function') {
      return null
    }

    try {
      const capture = new window.ImageCapture(track)
      const photoBlob = await capture.takePhoto()
      return photoBlob || null
    } catch {
      return null
    }
  }

  const startCamera = async () => {
    if (!navigator?.mediaDevices?.getUserMedia) {
      toast.error('Camera is not supported on this browser.')
      return
    }

    if (!window.isSecureContext) {
      toast.error('Camera access requires HTTPS or localhost. Open this page in a secure browser context.')
      return
    }

    stopCamera()
    setRequestingCamera(true)

    const permissionState = await getCameraPermissionState()
    if (permissionState === 'denied') {
      setRequestingCamera(false)
      toast.error('Camera permission is blocked in browser settings. Enable camera access for this site, then try again.')
      return
    }

    try {
      // Step 1: force a minimal permission request first.
      let stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false })

      if (!stream) {
        throw new Error('Unable to initialize camera stream')
      }

      let hasPreview = await attachStreamToVideo(stream)

      // Step 2: if preview is still black, try each physical video input explicitly.
      if (!hasPreview && navigator.mediaDevices?.enumerateDevices) {
        const devices = await navigator.mediaDevices.enumerateDevices()
        const cameras = devices.filter((d) => d.kind === 'videoinput')

        for (const cam of cameras) {
          try {
            stream.getTracks().forEach((t) => t.stop())
            stream = await navigator.mediaDevices.getUserMedia({
              video: {
                deviceId: { exact: cam.deviceId },
                width: { ideal: 1280 },
                height: { ideal: 720 },
              },
              audio: false,
            })

            hasPreview = await attachStreamToVideo(stream)
            if (hasPreview) break
          } catch {
            // Try next camera device.
          }
        }
      }

      if (!hasPreview) {
        // Retry bind once after a short delay; some devices expose dimensions late.
        await new Promise((resolve) => setTimeout(resolve, 500))
        hasPreview = await attachStreamToVideo(stream)
      }

      mediaStreamRef.current = stream
      setCameraOn(true)
      setCameraReady(true)

      if (!hasPreview) {
        toast.error('Camera stream opened but preview is delayed/black. You can still press Capture Live Photo; the app will use direct camera capture fallback.')
      }
    } catch (error) {
      stopCamera()
      const reason = error?.name || ''
      if (reason === 'NotAllowedError' || reason === 'PermissionDeniedError') {
        toast.error('Camera permission was denied. Use the browser address-bar site settings to allow camera access, then retry.')
      } else if (reason === 'NotFoundError' || reason === 'DevicesNotFoundError') {
        toast.error('No camera device was found on this device.')
      } else if (reason === 'NotReadableError' || reason === 'TrackStartError') {
        toast.error('Camera is busy in another app or browser tab. Close the other app and try again.')
      } else {
        toast.error('Camera access failed. Please allow camera permission and try again.')
      }
    } finally {
      setRequestingCamera(false)
    }
  }

  const captureLivePhoto = async () => {
    const activeStream = mediaStreamRef.current
    const activeTrack = activeStream?.getVideoTracks?.()[0] || null

    if (!videoRef.current && !activeTrack) return

    const video = videoRef.current

    if (!video || video.readyState < 2 || !video.videoWidth || !video.videoHeight) {
      const fallbackBlob = await trackToBlobViaImageCapture(activeTrack)
      if (fallbackBlob) {
        setLiveBlob(fallbackBlob)
        toast.success('Live photo captured')
        return
      }

      toast.error('Camera is still loading. Please wait until the preview is visible.')
      return
    }

    const canvas = document.createElement('canvas')
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.92))
    if (blob) {
      setLiveBlob(blob)
      toast.success('Live photo captured')
    }
  }

  const submitComplaint = async () => {
    if (!cxToken) {
      toast.error('Login first')
      return
    }

    if (needsProfileCompletion) {
      toast.error('Complete your profile first')
      return
    }

    if (!sellerData?.id) {
      toast.error('Verify seller first')
      return
    }

    const isPhoneIssue = complaintType === 'phone_not_working'
    const complaintMessage = isPhoneIssue
      ? 'Seller phone number not working.'
      : message.trim()

    if (!isPhoneIssue && complaintMessage.length < 10) {
      toast.error('Complaint message must be at least 10 characters')
      return
    }

    if (complaintType === 'damaged_item' && (!liveBlob || !galleryFile)) {
      toast.error('Damaged item complaints require both live and uploaded photos')
      return
    }

    setSubmitting(true)
    try {
      const form = new FormData()
      form.append('seller_id', String(sellerData.id))
      form.append('cx_mobile', customer?.mobile || '')
      form.append('cx_name', customer?.name || completeForm.name || '')
      form.append('type', 'complaint')
      form.append('complaint_type', complaintType)
      form.append('message', complaintMessage)

      if (!isPhoneIssue && liveBlob) {
        form.append('live_photo', new File([liveBlob], 'live-photo.jpg', { type: 'image/jpeg' }))
      }
      if (!isPhoneIssue && galleryFile) {
        form.append('gallery_photo', galleryFile)
      }

      await api.post('/public/reviews', form, {
        headers: { 'Content-Type': 'multipart/form-data', ...authHeaders },
      })

      setMessage('')
      setGalleryFile(null)
      setLiveBlob(null)
      toast.success('Complaint submitted to admin successfully')
      await loadComplaintHistory()
    } catch (e) {
      toast.error(e.response?.data?.message || 'Complaint submission failed')
    } finally {
      setSubmitting(false)
    }
  }

  const revokeSession = async (sessionId) => {
    if (!cxToken) return

    setRevokingSessionId(sessionId)
    try {
      await api.delete(`/public/cx/auth/sessions/${sessionId}`, { headers: authHeaders })
      toast.success('Session revoked')
      await loadSessions()
    } catch (e) {
      toast.error(e.response?.data?.message || 'Failed to revoke session')
    } finally {
      setRevokingSessionId(null)
    }
  }

  const revokeOtherSessions = async () => {
    if (!cxToken) return

    setRevokingOthers(true)
    try {
      await api.post('/public/cx/auth/sessions/revoke-others', {}, { headers: authHeaders })
      toast.success('Other sessions revoked')
      await loadSessions()
    } catch (e) {
      toast.error(e.response?.data?.message || 'Failed to revoke sessions')
    } finally {
      setRevokingOthers(false)
    }
  }

  const logoutCx = async () => {
    try {
      if (cxToken) {
        await api.post('/public/cx/auth/logout', {}, { headers: authHeaders })
      }
    } catch {
      // no-op
    } finally {
      clearCxToken()
      stopCamera()
      setCxToken('')
      setCustomer(null)
      setOrders([])
      setSessions([])
      setComplaintHistory([])
      setActiveTab('overview')
      setSellerData(null)
      setGalleryFile(null)
      setLiveBlob(null)
      setMessage('')
      toast.success('Logged out')
      navigate('/customer/login', { replace: true })
    }
  }

  const handleTabChange = (nextTab) => {
    setActiveTab(nextTab)
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev)
      next.set('tab', nextTab)
      return next
    })
  }

  useEffect(() => () => {
    stopCamera()
  }, [])

  if (booting) {
    return (
      <div className="flex min-h-screen items-center justify-center" style={{ background: 'var(--color-bg)' }}>
        <div className="rounded-3xl px-8 py-6 text-center" style={{ border: '1px solid var(--color-border)', background: 'var(--color-card)' }}>
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4" style={{ borderColor: 'rgba(152,204,64,0.2)', borderTopColor: 'var(--color-primary)' }} />
          <p className="mt-4 text-sm font-medium" style={{ color: 'var(--text-secondary)' }}>Loading your customer dashboard...</p>
        </div>
      </div>
    )
  }

  return (
    <div style={{ background: 'var(--color-bg)' }}>
      <DashboardLayout customer={customer} activeTab={activeTab} onTabChange={handleTabChange} onLogout={logoutCx} needsProfileCompletion={needsProfileCompletion}>
        {activeTab === 'overview' && <OverviewPage customer={customer} needsProfileCompletion={needsProfileCompletion} />}

        {activeTab === 'profile' && (
          <ProfilePage
            needsProfileCompletion={needsProfileCompletion}
            completeForm={completeForm}
            onChangeForm={(key, value) => setCompleteForm((p) => ({ ...p, [key]: value }))}
            onSaveProfile={saveProfile}
            savingComplete={savingComplete}
            customer={customer}
            onAvatarUpload={handleAvatarUpload}
            onAvatarRemove={handleAvatarRemove}
            avatarBusy={avatarBusy}
          />
        )}

        {activeTab === 'orders' && <OrdersPage orders={orders} loadingOrders={loadingOrders} onRefresh={loadOrders} />}

        {activeTab === 'complaints' && (
          <ComplaintsPage
            sellerClientId={sellerClientId}
            onSellerClientIdChange={setSellerClientId}
            verifySeller={verifySeller}
            loadingSeller={loadingSeller}
            sellerData={sellerData}
            complaintType={complaintType}
            onComplaintTypeChange={setComplaintType}
            galleryPreview={galleryPreview}
            onGalleryUpload={setGalleryFile}
            onGalleryDelete={() => setGalleryFile(null)}
            cameraOn={cameraOn}
            cameraReady={cameraReady}
            requestingCamera={requestingCamera}
            startCamera={startCamera}
            stopCamera={stopCamera}
            captureLivePhoto={captureLivePhoto}
            videoRef={videoRef}
            livePreview={livePreview}
            onLiveDelete={() => setLiveBlob(null)}
            message={message}
            onMessageChange={setMessage}
            submitComplaint={submitComplaint}
            submitting={submitting}
            needsProfileCompletion={needsProfileCompletion}
            complaintHistory={complaintHistory}
            loadingComplaintHistory={loadingComplaintHistory}
            refreshComplaintHistory={loadComplaintHistory}
          />
        )}

        {activeTab === 'sessions' && (
          <SessionsPage
            sessions={sessions}
            loadingSessions={loadingSessions}
            revokingOthers={revokingOthers}
            revokingSessionId={revokingSessionId}
            onRefresh={loadSessions}
            onRevokeOthers={revokeOtherSessions}
            onRevoke={revokeSession}
          />
        )}
      </DashboardLayout>
    </div>
  )
}
