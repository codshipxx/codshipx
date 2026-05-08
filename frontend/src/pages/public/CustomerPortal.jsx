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
      const res = await api.get(`/public/seller/${encodeURIComponent(normalizedClientId)}`)
      setSellerData(res.data)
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
    setCameraOn(false)
  }

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false })
      mediaStreamRef.current = stream

      if (videoRef.current) {
        videoRef.current.srcObject = stream
        await videoRef.current.play()
      }

      setCameraOn(true)
    } catch {
      toast.error('Camera access failed. Please allow camera permission.')
    }
  }

  const captureLivePhoto = async () => {
    if (!videoRef.current) return

    const video = videoRef.current
    const canvas = document.createElement('canvas')
    canvas.width = video.videoWidth || 1280
    canvas.height = video.videoHeight || 720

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

    if (!message.trim() || message.trim().length < 10) {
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
      form.append('message', message.trim())

      if (liveBlob) {
        form.append('live_photo', new File([liveBlob], 'live-photo.jpg', { type: 'image/jpeg' }))
      }
      if (galleryFile) {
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

  if (booting) {
    return (
      <div className="flex min-h-screen items-center justify-center" style={{ background: 'linear-gradient(180deg, #f4f7f2 0%, #eef4ff 100%)' }}>
        <div className="rounded-3xl border border-slate-200 bg-white px-8 py-6 text-center shadow-sm">
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-slate-200 border-t-emerald-600" />
          <p className="mt-4 text-sm font-medium text-slate-700">Loading your customer dashboard...</p>
        </div>
      </div>
    )
  }

  return (
    <div style={{ background: 'linear-gradient(180deg, #f4f7f2 0%, #eef4ff 100%)' }}>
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
