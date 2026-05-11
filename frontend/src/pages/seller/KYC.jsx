import { useEffect, useMemo, useRef, useState, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Shield, Upload, CheckCircle, Clock, XCircle,
  Eye, FileText, AlertTriangle, ChevronRight, Smartphone,
  Camera, MapPin, RefreshCw, X, QrCode, Copy, CheckCheck
} from 'lucide-react'
import toast from 'react-hot-toast'
import DashboardLayout from '@/components/layout/DashboardLayout'
import { GlassCard } from '@/components/ui/Cards'
import api from '@/utils/api'
import { parseSriLankanNic } from '@/utils/sriLankanNic'

const STEPS = ['ID Type', 'Documents', 'Review & Submit']

export default function KYC() {
  const [kyc, setKyc]       = useState(null)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [editing, setEditing] = useState(false)
  const [step, setStep]     = useState(0)
  const [idType, setIdType] = useState('nic')
  const [idNumber, setIdNumber] = useState('')
  const [businessName, setBusinessName] = useState('')
  const [productCategory, setProductCategory] = useState('')
  const [productsSelling, setProductsSelling] = useState('')
  const [files, setFiles]   = useState({ id_photo_front: null, id_photo_back: null, selfie_photo: null, business_reg_doc: null })
  const [selfieLocation, setSelfieLocation] = useState(null) // { lat, lng, address }
  const [cameraOpen, setCameraOpen] = useState(false)
  const [cameraStream, setCameraStream] = useState(null)
  const [locationError, setLocationError] = useState(null)
  const [gettingLocation, setGettingLocation] = useState(false)
  const [qrSessionUrl, setQrSessionUrl] = useState('')
  const [creatingQr, setCreatingQr] = useState(false)
  const [qrCopied, setQrCopied] = useState(false)
  const [mobileSelfieDone, setMobileSelfieDone] = useState(false)
  const [showQrFallback, setShowQrFallback] = useState(false)
  const [mobileSelfiePreview, setMobileSelfiePreview] = useState(null) // blob URL for thumbnail
  const [docBlobs, setDocBlobs] = useState({})
  const videoRef = useRef(null)
  const canvasRef = useRef(null)
  const inputRefs = useRef({})
  const prevSelfieRef = useRef(null) // tracks selfie URL before QR session starts
  const prevKycUpdatedAtRef = useRef(null)
  const previewBlobRef = useRef(null) // stored so we can revoke on cleanup

  const resetDraftFiles = () => setFiles({ id_photo_front: null, id_photo_back: null, selfie_photo: null, business_reg_doc: null })

  const startEditing = () => {
    setEditing(true)
    setStep(0)
  }

  const stopEditing = () => {
    setEditing(false)
    setStep(0)
    resetDraftFiles()
  }

  useEffect(() => {
    api.get('/seller/kyc').then((r) => setKyc(r.data)).catch(() => {}).finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    if (!qrSessionUrl) return

    const poll = setInterval(() => {
      api.get('/seller/kyc').then((r) => {
        const updated = r.data
        // KYC document URL is stable (/api/kyc/doc/{id}/selfie), so detect by updated_at.
        const hasNewSelfie = Boolean(updated?.selfie_photo_url)
        const changedAfterSession = Boolean(
          updated?.updated_at &&
          prevKycUpdatedAtRef.current &&
          updated.updated_at !== prevKycUpdatedAtRef.current
        )

        if (hasNewSelfie && (changedAfterSession || !prevSelfieRef.current)) {
          setKyc(updated)
          setMobileSelfieDone(true)
          setQrSessionUrl('')
          toast.success('Mobile selfie uploaded! You can continue your submission.')
          // Load selfie as blob for preview thumbnail
          api.get(updated.selfie_photo_url, { responseType: 'blob' }).then(r => {
            if (previewBlobRef.current) URL.revokeObjectURL(previewBlobRef.current)
            const objUrl = URL.createObjectURL(r.data)
            previewBlobRef.current = objUrl
            setMobileSelfiePreview(objUrl)
          }).catch(() => {})
        }
      }).catch(() => {})
    }, 2000)

    return () => clearInterval(poll)
  }, [qrSessionUrl])

  useEffect(() => {
    if (!kyc) return
    setIdType(kyc.id_type || 'nic')
    setIdNumber(kyc.id_number || '')
    // Only sync form fields if they're currently empty (don't overwrite user edits)
    setBusinessName(prev => prev || kyc.business_name || '')
    setProductCategory(prev => prev || kyc.product_category || '')
    setProductsSelling(prev => prev || kyc.products_selling || '')

    if (kyc.selfie_latitude != null && kyc.selfie_longitude != null) {
      setSelfieLocation(prev => prev || {
        lat: Number(kyc.selfie_latitude),
        lng: Number(kyc.selfie_longitude),
        address: kyc.selfie_location_address || `${kyc.selfie_latitude}, ${kyc.selfie_longitude}`,
      })
    }
  }, [kyc])

  useEffect(() => {
    if (!kyc?.id) return

    let active = true
    const createdUrls = []

    setDocBlobs((prev) => {
      Object.values(prev).forEach((url) => {
        if (url) URL.revokeObjectURL(url)
      })
      return {}
    })

    const fields = [
      ['id_photo_front_url', 'id_photo_front'],
      ['id_photo_back_url', 'id_photo_back'],
      ['selfie_photo_url', 'selfie_photo'],
      ['business_reg_doc_url', 'business_reg_doc'],
    ]

    fields.forEach(async ([urlField, key]) => {
      const url = kyc?.[urlField]
      if (!url) return
      try {
        const response = await api.get(url, { responseType: 'blob' })
        const objectUrl = URL.createObjectURL(response.data)
        createdUrls.push(objectUrl)
        if (!active) {
          URL.revokeObjectURL(objectUrl)
          return
        }
        setDocBlobs((prev) => ({ ...prev, [key]: objectUrl }))
      } catch {
        // Ignore preview fetch failures; submit validations still rely on KYC payload.
      }
    })

    return () => {
      active = false
      createdUrls.forEach((url) => URL.revokeObjectURL(url))
    }
  }, [kyc?.id, kyc?.id_photo_front_url, kyc?.id_photo_back_url, kyc?.selfie_photo_url, kyc?.business_reg_doc_url])

  const nicInfo = useMemo(() => {
    if (idType !== 'nic') {
      return null
    }

    return parseSriLankanNic(idNumber)
  }, [idNumber, idType])

  const selectFile = (field, event) => {
    const file = event.target.files?.[0] || null
    setFiles((current) => ({ ...current, [field]: file }))
    event.target.value = ''
  }

  const openPicker = (field) => {
    inputRefs.current[field]?.click()
  }

  const clearSelectedFile = (field) => {
    setFiles((current) => ({ ...current, [field]: null }))
  }

  const stopCamera = useCallback(() => {
    if (cameraStream) {
      cameraStream.getTracks().forEach(t => t.stop())
      setCameraStream(null)
    }
    setCameraOpen(false)
  }, [cameraStream])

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

  useEffect(() => () => { if (cameraStream) cameraStream.getTracks().forEach(t => t.stop()) }, [cameraStream])
  // Revoke selfie preview blob on unmount
  useEffect(() => () => { if (previewBlobRef.current) URL.revokeObjectURL(previewBlobRef.current) }, [])

  const openCamera = async () => {
    setLocationError(null)
    setShowQrFallback(false)
    setGettingLocation(true)

    if (!window.isSecureContext) {
      setLocationError('Camera access requires HTTPS or localhost. Open this page in a secure browser context.')
      setShowQrFallback(true)
      setGettingLocation(false)
      return
    }

    if (!navigator.geolocation) {
      setLocationError('This device/browser does not support GPS geolocation. Please use mobile QR capture.')
      setShowQrFallback(true)
      setGettingLocation(false)
      return
    }

    try {
      const pos = await new Promise((res, rej) =>
        navigator.geolocation.getCurrentPosition(res, rej, {
          enableHighAccuracy: true,
          timeout: 20000,
          maximumAge: 0,
        })
      )
      const { latitude: lat, longitude: lng, accuracy } = pos.coords

      if (!accuracy || accuracy > 150) {
        setLocationError(`Device GPS is not accurate enough (${Math.round(accuracy || 0)}m). Please use mobile QR capture for exact location.`)
        setShowQrFallback(true)
        setGettingLocation(false)
        return
      }

      let address = `${lat.toFixed(5)}, ${lng.toFixed(5)}`
      try {
        const r = await fetch(`https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json`)
        const d = await r.json()
        if (d.display_name) address = d.display_name
      } catch {}
      setSelfieLocation({ lat, lng, address })
    } catch {
      setLocationError('Location denied/unavailable. Use mobile QR capture for exact GPS location.')
      setShowQrFallback(true)
      setGettingLocation(false)
      return
    }
    setGettingLocation(false)
    try {
      const permissionState = await getCameraPermissionState()
      if (permissionState === 'denied') {
        toast.error('Camera permission is blocked in browser settings. Enable camera access for this site and try again.')
        setShowQrFallback(true)
        return
      }

      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false })
      setCameraStream(stream)
      setCameraOpen(true)
      setTimeout(() => { if (videoRef.current) videoRef.current.srcObject = stream }, 100)
    } catch (error) {
      const reason = error?.name || ''
      if (reason === 'NotAllowedError' || reason === 'PermissionDeniedError') {
        toast.error('Camera permission was denied. Use the browser site settings to allow camera access and retry.')
      } else if (reason === 'NotFoundError' || reason === 'DevicesNotFoundError') {
        toast.error('No camera device was found on this device.')
      } else if (reason === 'NotReadableError' || reason === 'TrackStartError') {
        toast.error('Camera is busy in another app or browser tab. Close the other app and try again.')
      } else {
        toast.error('Camera access failed.')
      }
      setShowQrFallback(true)
    }
  }

  const capturePhoto = () => {
    const video = videoRef.current
    const canvas = canvasRef.current
    if (!video || !canvas) return
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    canvas.getContext('2d').drawImage(video, 0, 0)
    canvas.toBlob(blob => {
      if (!blob) return
      const file = new File([blob], 'selfie.jpg', { type: 'image/jpeg' })
      setFiles(c => ({ ...c, selfie_photo: file }))
      stopCamera()
    }, 'image/jpeg', 0.92)
  }

  const createMobileSelfieSession = async () => {
    if (!idNumber) {
      toast.error('Please enter ID number before generating QR')
      setStep(0)
      return
    }

    setCreatingQr(true)
    setQrCopied(false)
    setMobileSelfieDone(false)
    setLocationError(null)
    // Record current selfie URL so polling can detect a NEW upload
    prevSelfieRef.current = kyc?.selfie_photo_url || null
    prevKycUpdatedAtRef.current = kyc?.updated_at || null

    try {
      const res = await api.post('/seller/kyc/selfie-session', {
        id_type: idType,
        id_number: idNumber,
        business_name: businessName || null,
      })

      const token = res.data?.token
      if (!token) throw new Error('Missing mobile token')

      const base = window.location.origin
      const url = `${base}/kyc/mobile-selfie?token=${encodeURIComponent(token)}`
      setQrSessionUrl(url)
      setShowQrFallback(true)
    } catch (e) {
      toast.error(e?.response?.data?.message || 'Failed to generate QR session')
    } finally {
      setCreatingQr(false)
    }
  }

  const copyQrLink = async () => {
    if (!qrSessionUrl) return
    try {
      await navigator.clipboard.writeText(qrSessionUrl)
      setQrCopied(true)
      setTimeout(() => setQrCopied(false), 1800)
    } catch {
      toast.error('Failed to copy link')
    }
  }

  const submit = async () => {
    const isApprovedProfileUpdate = kyc?.status === 'approved'

    if (!businessName.trim()) {
      toast.error('Business name is required')
      return
    }
    if (!productCategory.trim()) {
      toast.error('Product category is required')
      return
    }
    if (!productsSelling.trim()) {
      toast.error('Products selling details are required')
      return
    }
    if (!isApprovedProfileUpdate) {
      if (!idNumber) {
        toast.error('ID number is required')
        return
      }
      if (idType === 'nic' && nicInfo && !nicInfo.valid) {
        toast.error('NIC number format is invalid. Please go back and fix it.')
        return
      }
      if (!files.id_photo_front && !kyc?.id_photo_front_url) {
        toast.error('ID front is required')
        return
      }
      if (!files.id_photo_back && !kyc?.id_photo_back_url) {
        toast.error('ID back is required')
        return
      }
      if (!files.selfie_photo && !kyc?.selfie_photo_url) {
        toast.error('Selfie is required')
        return
      }
      if (!files.business_reg_doc && !kyc?.business_reg_doc_url) {
        toast.error('Business registration document is required')
        return
      }
      if (!selfieLocation && (kyc?.selfie_latitude == null || kyc?.selfie_longitude == null || !kyc?.selfie_location_address)) {
        toast.error('Selfie location is required. Capture selfie from camera or mobile QR with GPS enabled.')
        return
      }
    }
    setSubmitting(true)
    const fd = new FormData()
    fd.append('id_type',           idType)
    fd.append('id_number',         idNumber)
    fd.append('business_name',     businessName)
    fd.append('product_category',  productCategory)
    fd.append('products_selling',  productsSelling)
    if (files.id_photo_front) fd.append('id_photo_front', files.id_photo_front)
    if (files.id_photo_back)   fd.append('id_photo_back', files.id_photo_back)
    if (files.selfie_photo) fd.append('selfie_photo',  files.selfie_photo)
    if (selfieLocation) {
      fd.append('selfie_latitude',         selfieLocation.lat)
      fd.append('selfie_longitude',        selfieLocation.lng)
      fd.append('selfie_location_address', selfieLocation.address)
    }
    if (files.business_reg_doc) fd.append('business_reg_doc', files.business_reg_doc)

    try {
      const res = await api.post('/seller/kyc', fd, { timeout: 180000 })
      setKyc(res.data.kyc)
      stopEditing()
      toast.success(isApprovedProfileUpdate
        ? 'KYC business details updated successfully.'
        : (kyc ? 'KYC updated. Awaiting admin review.' : 'KYC submitted! Awaiting admin review.'))
    } catch (e) {
      const data = e.response?.data
      if (data?.errors) {
        // Laravel validation error — show first field error
        const firstError = Object.values(data.errors)[0]
        toast.error(Array.isArray(firstError) ? firstError[0] : String(firstError))
      } else if (data?.message) {
        toast.error(data.message)
      } else if (e.response?.status === 413) {
        toast.error('File too large. Please use images under 5MB each.')
      } else if (e.code === 'ECONNABORTED') {
        toast.error('KYC upload timed out. Please reduce file sizes and try again.')
      } else if (!e.response) {
        console.error('KYC submit failed before response', {
          code: e.code,
          message: e.message,
          url: e.config?.url,
          baseURL: e.config?.baseURL,
        })
        toast.error('KYC upload failed before the server responded. This is usually a file size, timeout, or hosting limit issue.')
      } else {
        toast.error(`Submission failed (${e.response?.status || 'unknown error'}). Please try again.`)
      }
    } finally {
      setSubmitting(false)
    }
  }

  const existingDocuments = {
    id_photo_front: docBlobs.id_photo_front || null,
    id_photo_back: docBlobs.id_photo_back || null,
    selfie_photo: docBlobs.selfie_photo || null,
    business_reg_doc: docBlobs.business_reg_doc || null,
  }

  const hasSubmittedKyc = Boolean(
    kyc && (
      kyc.id_photo_front_url ||
      kyc.id_photo_back_url ||
      kyc.selfie_photo_url ||
      kyc.business_reg_doc_url
    )
  )

  const DocumentField = ({ field, label, file, required, existingUrl, helperText, accept, caption }) => (
    <div>
      <p className="text-sm text-slate-300 mb-2 font-medium">
        {label} {required && <span className="text-rose-400">*</span>}
      </p>
      <input
        ref={(node) => {
          inputRefs.current[field] = node
        }}
        type="file"
        accept={accept}
        className="hidden"
        onChange={(event) => selectFile(field, event)}
      />
      <div
        className={`border-2 border-dashed rounded-xl p-5 transition-all ${file ? 'border-emerald-400/50 bg-emerald-400/5' : 'border-white/10 bg-white/[0.03]'}`}
      >
        <div className="flex flex-col items-center text-center">
          <Upload size={24} className={`mb-2 ${file ? 'text-emerald-400' : 'text-slate-500'}`} />
          {file ? (
            <>
              <div className="flex items-center justify-center gap-2 text-emerald-400 mb-1">
                <CheckCircle size={18} />
                <span className="text-sm font-medium break-all">{file.name}</span>
              </div>
              <p className="text-slate-400 text-xs">Selected from your device</p>
            </>
          ) : (
            <>
              <p className="text-slate-300 text-sm font-medium">Choose a file from your device</p>
              <p className="text-slate-500 text-xs mt-1">{caption}</p>
            </>
          )}
        </div>
        <div className="flex flex-wrap justify-center gap-2 mt-4">
          <button
            type="button"
            onClick={() => openPicker(field)}
            className="px-4 py-2 rounded-lg text-sm font-semibold text-white"
            style={{ background: 'linear-gradient(135deg, #7c3aed, #06b6d4)' }}
          >
            <span className="inline-flex items-center gap-2"><Smartphone size={15} /> Upload File</span>
          </button>
          {file && (
            <button
              type="button"
              onClick={() => clearSelectedFile(field)}
              className="px-4 py-2 rounded-lg text-sm font-semibold text-slate-300"
              style={{ background: 'rgba(255,255,255,0.06)' }}
            >
              Remove
            </button>
          )}
        </div>
      </div>
      {helperText && <p className="text-slate-500 text-xs mt-2">{helperText}</p>}
      {!file && existingUrl && (
        <a href={existingUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-violet-400 hover:underline mt-2">
          <Eye size={12} /> View current uploaded document
        </a>
      )}
    </div>
  )

  // Show status if already submitted
  if (!loading && kyc && hasSubmittedKyc && !editing) {
    const statusConfig = {
      pending:   { icon: Clock,         color: '#f59e0b', bg: 'rgba(245,158,11,0.1)',  text: 'Under Review', desc: "Your documents are being reviewed. This usually takes 24-48 hours." },
      approved:  { icon: CheckCircle,   color: '#10b981', bg: 'rgba(16,185,129,0.1)', text: 'Verified!',    desc: "Your identity has been verified. You now have a Verified badge!" },
      rejected:  { icon: XCircle,       color: '#f43f5e', bg: 'rgba(244,63,94,0.1)',  text: 'Rejected',     desc: kyc.rejection_reason || "Please resubmit with correct documents." },
      resubmit:  { icon: AlertTriangle, color: '#f59e0b', bg: 'rgba(245,158,11,0.1)', text: 'Resubmit',     desc: kyc.rejection_reason || "Please resubmit your documents." },
    }
    const s = statusConfig[kyc.status] ?? statusConfig['pending']
    return (
      <DashboardLayout>
        <div className="kyc-page mb-6">
          <h1 className="text-2xl font-bold text-white font-display">KYC Verification</h1>
          <p className="text-slate-400 text-sm mt-0.5">Identity verification status</p>
        </div>
        <div className="w-full max-w-2xl">
          <GlassCard className="p-8 text-center" delay={0.05}>
            <motion.div
              className="inline-flex w-20 h-20 items-center justify-center rounded-full mb-5"
              style={{ background: s.bg }}
              animate={kyc.status === 'approved' ? { scale: [1, 1.05, 1] } : {}}
              transition={{ duration: 2, repeat: Infinity }}
            >
              <s.icon size={36} style={{ color: s.color }} />
            </motion.div>
            <h2 className="text-2xl font-bold text-white mb-2">{s.text}</h2>
            <p className="text-slate-400 text-sm mb-6">{s.desc}</p>
            <div className="text-left rounded-xl p-4 mb-5" style={{ background: 'rgba(255,255,255,0.03)' }}>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                <div>
                  <p className="text-slate-500 text-xs">Submitted ID</p>
                  <p className="text-white">{kyc.id_type?.toUpperCase()} · {kyc.id_number}</p>
                </div>
                <div>
                  <p className="text-slate-500 text-xs">Business Name</p>
                  <p className="text-white">{kyc.business_name || 'Not provided'}</p>
                </div>
              </div>
              {(kyc.selfie_location_address || (kyc.selfie_latitude != null && kyc.selfie_longitude != null)) && (
                <div className="mt-3 rounded-lg p-3" style={{ background: 'rgba(16,185,129,0.08)', border: '1px solid rgba(16,185,129,0.25)' }}>
                  <p className="text-xs font-semibold text-emerald-300 mb-1">Selfie Capture Location</p>
                  {kyc.selfie_location_address && (
                    <p className="text-xs text-slate-300 mb-2">{kyc.selfie_location_address}</p>
                  )}
                  {kyc.selfie_google_maps_url && (
                    <a
                      href={kyc.selfie_google_maps_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs text-emerald-300 hover:underline"
                    >
                      <MapPin size={12} /> Open in Google Maps
                    </a>
                  )}
                </div>
              )}

              <div className="flex flex-wrap gap-3 mt-3">
                {[
                  ['Front ID', kyc.id_photo_front_url],
                  ['Back ID', kyc.id_photo_back_url],
                  ['Selfie', kyc.selfie_photo_url],
                  ['Business Doc', kyc.business_reg_doc_url],
                ].filter(([, url]) => !!url).map(([label, url]) => (
                  <a key={label} href={url} target="_blank" rel="noreferrer" className="text-xs text-violet-400 hover:underline inline-flex items-center gap-1">
                    <Eye size={12} /> {label}
                  </a>
                ))}
              </div>
            </div>
            {kyc.status === 'approved' && (
              <div className="p-3 rounded-xl mb-4" style={{ background: 'rgba(16,185,129,0.1)', border: '1px solid rgba(16,185,129,0.2)' }}>
                <p className="text-emerald-400 text-sm font-semibold">✅ Verified Seller Badge Unlocked!</p>
              </div>
            )}
            {(kyc.status === 'approved' || kyc.status === 'rejected' || kyc.status === 'resubmit') && (
              <div className="flex justify-center gap-3">
                <button
                  onClick={startEditing}
                  className="btn-gradient px-6 py-2.5 rounded-xl text-sm font-semibold relative z-10"
                >
                  {kyc.status === 'approved' ? 'Update KYC Details' : 'Resubmit Documents'}
                </button>
              </div>
            )}
          </GlassCard>
        </div>
      </DashboardLayout>
    )
  }

  return (
    <DashboardLayout>
      <div className="kyc-page">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-white font-display">KYC Verification</h1>
        <p className="text-slate-400 text-sm mt-0.5">{kyc ? 'Update your submitted KYC details before approval' : 'Verify your identity to unlock all features'}</p>
      </div>

      {/* Steps */}
      <div className="mb-7 flex flex-wrap items-center gap-2">
        {STEPS.map((s, i) => (
          <div key={i} className="flex items-center gap-2">
            <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-all
              ${step >= i ? 'text-white' : 'text-slate-500'}`}
              style={{ background: step >= i ? 'linear-gradient(135deg, #7c3aed, #06b6d4)' : 'rgba(255,255,255,0.05)' }}>
              {step > i ? <CheckCircle size={14} /> : i + 1}
            </div>
            <span className={`text-sm hidden sm:block ${step === i ? 'text-white font-medium' : 'text-slate-500'}`}>{s}</span>
            {i < STEPS.length - 1 && <ChevronRight size={14} className="text-slate-600" />}
          </div>
        ))}
      </div>

      <div className="w-full max-w-4xl">
        <AnimatePresence mode="wait">
          {step === 0 && (
            <motion.div key="step0" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
              <GlassCard className="p-6">
                <h3 className="text-white font-semibold text-lg mb-5 flex items-center gap-2">
                  <FileText size={18} className="text-violet-400" /> Select ID Type
                </h3>
                <div className="mb-4">
                  <label className="block text-sm font-medium text-slate-300 mb-2">
                    Business Name <span className="text-rose-400">*</span>
                  </label>
                  <input
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    placeholder="e.g. Kamal Stores"
                    className={`input-dark w-full px-3 py-2.5 text-sm ${!businessName.trim() ? 'ring-1 ring-rose-500/50' : ''}`}
                  />
                  {!businessName.trim() && (
                    <p className="text-rose-400 text-xs mt-1">Business name is required</p>
                  )}
                </div>
                <div className="mb-4">
                  <label className="block text-sm font-medium text-slate-300 mb-2">Product Category <span className="text-rose-400">*</span></label>
                  <select
                    value={productCategory}
                    onChange={(e) => setProductCategory(e.target.value)}
                    className={`input-dark w-full px-3 py-2.5 text-sm ${!productCategory.trim() ? 'ring-1 ring-rose-500/50' : ''}`}
                  >
                    <option value="">Select a category</option>
                    {['Electronics','Clothing & Fashion','Health & Beauty','Food & Beverages','Home & Garden','Sports & Outdoors','Toys & Games','Books & Stationery','Automotive','Agriculture','Other'].map(c => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                  {!productCategory.trim() && (
                    <p className="text-rose-400 text-xs mt-1">Product category is required</p>
                  )}
                </div>
                <div className="mb-4">
                  <label className="block text-sm font-medium text-slate-300 mb-2">Products You Are Selling <span className="text-rose-400">*</span></label>
                  <textarea
                    value={productsSelling}
                    onChange={(e) => setProductsSelling(e.target.value)}
                    placeholder="e.g. Mobile phones, accessories, chargers..."
                    rows={3}
                    className={`input-dark w-full px-3 py-2.5 text-sm resize-none ${!productsSelling.trim() ? 'ring-1 ring-rose-500/50' : ''}`}
                  />
                  {!productsSelling.trim() && (
                    <p className="text-rose-400 text-xs mt-1">Products selling details are required</p>
                  )}
                </div>
                <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
                  {[['nic', 'NIC'], ['passport', 'Passport'], ['license', 'License']].map(([val, label]) => (
                    <motion.button
                      key={val}
                      whileHover={{ scale: 1.02 }}
                      onClick={() => setIdType(val)}
                      className={`p-4 rounded-xl text-sm font-semibold border transition-all ${idType === val
                        ? 'text-white border-violet-500'
                        : 'text-slate-400 border-white/10 hover:border-white/20'}`}
                      style={{ background: idType === val ? 'rgba(124,58,237,0.15)' : 'rgba(255,255,255,0.03)' }}
                    >
                      {label}
                    </motion.button>
                  ))}
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-2">ID Number <span className="text-rose-400">*</span></label>
                  <input
                    value={idNumber}
                    onChange={(e) => setIdNumber(e.target.value)}
                    placeholder={idType === 'nic' ? '123456789V or 200012345678' : 'Enter ID number'}
                    className="input-dark w-full px-3 py-2.5 text-sm"
                  />
                  {idType === 'nic' && idNumber && nicInfo?.valid && (
                    <div className="mt-3 rounded-xl p-3" style={{ background: 'rgba(16,185,129,0.10)', border: '1px solid rgba(16,185,129,0.20)' }}>
                      <p className="text-emerald-400 text-xs font-semibold mb-1">✅ Valid NIC — Details detected</p>
                      <p className="text-slate-200 text-sm">Birth Date: <strong>{nicInfo.formattedBirthDate}</strong></p>
                      <p className="text-slate-400 text-xs mt-1">Gender: {nicInfo.gender}</p>
                    </div>
                  )}
                  {idType === 'nic' && idNumber && nicInfo && !nicInfo.valid && (
                    <div className="mt-3 rounded-xl p-3" style={{ background: 'rgba(244,63,94,0.10)', border: '1px solid rgba(244,63,94,0.25)' }}>
                      <p className="text-rose-400 text-xs font-semibold">❌ Invalid NIC: {nicInfo.message}</p>
                      <p className="text-slate-400 text-xs mt-1">Format: old NIC — 9 digits + V/X (e.g. 912345678V), new NIC — 12 digits (e.g. 199123456789)</p>
                    </div>
                  )}
                </div>
                <button
                  disabled={!idNumber || !businessName.trim() || !productCategory.trim() || !productsSelling.trim() || (idType === 'nic' && idNumber && nicInfo && !nicInfo.valid)}
                  onClick={() => {
                    if (!businessName.trim()) { toast.error('Business name is required'); return }
                    if (!idNumber) { toast.error('ID number is required'); return }
                    if (!productCategory.trim()) { toast.error('Product category is required'); return }
                    if (!productsSelling.trim()) { toast.error('Products selling details are required'); return }
                    if (idType === 'nic' && nicInfo && !nicInfo.valid) { toast.error('Enter a valid Sri Lankan NIC number'); return }
                    setStep(1)
                  }}
                  className="btn-gradient mt-5 px-6 py-2.5 rounded-xl text-sm font-semibold relative z-10 disabled:opacity-50"
                >
                  Continue →
                </button>
              </GlassCard>
            </motion.div>
          )}

          {step === 1 && (
            <motion.div key="step1" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
              <GlassCard className="p-6">
                <h3 className="text-white font-semibold text-lg mb-5 flex items-center gap-2">
                  <Upload size={18} className="text-cyan-400" /> Upload Documents
                </h3>
                <div className="space-y-4">
                  <DocumentField field="id_photo_front" label={`${idType === 'nic' ? 'NIC' : idType} — Front`} file={files.id_photo_front} required existingUrl={existingDocuments.id_photo_front} helperText={existingDocuments.id_photo_front ? 'Upload only if you want to replace the current front image.' : ''} accept="image/*,.jpg,.jpeg,.png,.webp" caption="JPG, PNG, WEBP · Max 5MB" />
                  <DocumentField field="id_photo_back" label={`${idType === 'nic' ? 'NIC' : idType} — Back`} file={files.id_photo_back} required existingUrl={existingDocuments.id_photo_back} helperText={existingDocuments.id_photo_back ? 'Upload only if you want to replace the current back image.' : ''} accept="image/*,.jpg,.jpeg,.png,.webp" caption="JPG, PNG, WEBP · Max 5MB" />
                  <div className="rounded-xl p-3" style={{ background: 'rgba(244,63,94,0.12)', border: '1px solid rgba(244,63,94,0.35)' }}>
                    <p className="text-rose-300 text-xs font-semibold">
                      Important: You must take a live selfie inside your store. The selfie must clearly show your face and part of your store background.
                    </p>
                  </div>
                  {/* Selfie — live camera */}
                  <div>
                    <p className="text-sm text-slate-300 mb-2 font-medium">Selfie (holding your ID) <span className="text-rose-400">*</span></p>
                    <div className={`border-2 border-dashed rounded-xl p-5 transition-all ${files.selfie_photo ? 'border-emerald-400/50 bg-emerald-400/5' : 'border-white/10 bg-white/[0.03]'}`}>
                      <div className="flex flex-col items-center text-center">
                        <Camera size={24} className={`mb-2 ${files.selfie_photo ? 'text-emerald-400' : 'text-slate-500'}`} />
                        {files.selfie_photo ? (
                          <>
                            <div className="flex items-center gap-2 text-emerald-400 mb-1">
                              <CheckCircle size={18} />
                              <span className="text-sm font-medium">Selfie captured</span>
                            </div>
                            {selfieLocation && (
                              <p className="text-slate-400 text-xs flex items-center gap-1 mt-1">
                                <MapPin size={11} /> {selfieLocation.address.slice(0, 60)}{selfieLocation.address.length > 60 ? '…' : ''}
                              </p>
                            )}
                          </>
                        ) : mobileSelfieDone ? (
                          <div className="flex items-center gap-2 text-emerald-400 mb-1">
                            <CheckCircle size={18} />
                            <span className="text-sm font-medium">Selfie received from mobile</span>
                          </div>
                        ) : (
                          <>
                            <p className="text-slate-300 text-sm font-medium">Take a selfie holding your ID</p>
                            <p className="text-slate-500 text-xs mt-1">Use desktop camera <strong>or</strong> scan QR with your mobile phone.</p>
                          </>
                        )}
                      </div>
                      {locationError && <p className="text-rose-400 text-xs text-center mt-3">{locationError}</p>}

                      {/* Action buttons — always show both options */}
                      {!files.selfie_photo && !mobileSelfieDone && (
                        <div className="flex flex-wrap justify-center gap-2 mt-4">
                          <button
                            type="button"
                            onClick={openCamera}
                            disabled={gettingLocation}
                            className="px-4 py-2 rounded-lg text-sm font-semibold text-white disabled:opacity-60"
                            style={{ background: 'linear-gradient(135deg, #7c3aed, #06b6d4)' }}
                          >
                            <span className="inline-flex items-center gap-2">
                              {gettingLocation
                                ? <><div className="spinner" style={{width:14,height:14}} /> Getting location…</>
                                : <><Camera size={15} /> Open Camera</>
                              }
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={createMobileSelfieSession}
                            disabled={creatingQr || !idNumber}
                            className="px-4 py-2 rounded-lg text-sm font-semibold text-white disabled:opacity-60"
                            style={{ background: 'linear-gradient(135deg, #0891b2, #06b6d4)' }}
                          >
                            <span className="inline-flex items-center gap-2">
                              <QrCode size={15} /> {creatingQr ? 'Generating QR…' : 'Use Mobile Phone'}
                            </span>
                          </button>
                        </div>
                      )}

                      {/* Retake button if selfie already captured via desktop camera */}
                      {files.selfie_photo && (
                        <div className="flex flex-wrap justify-center gap-2 mt-4">
                          <button
                            type="button"
                            onClick={() => { setFiles(c => ({ ...c, selfie_photo: null })); setSelfieLocation(null) }}
                            className="px-4 py-2 rounded-lg text-sm font-semibold text-slate-300"
                            style={{ background: 'rgba(255,255,255,0.06)' }}
                          >Remove</button>
                        </div>
                      )}

                      {/* QR code panel — shows after "Use Mobile Phone" is clicked */}
                      {qrSessionUrl && !files.selfie_photo && !mobileSelfieDone && (
                        <div className="mt-4 rounded-xl p-3" style={{ background: 'rgba(14,165,233,0.08)', border: '1px solid rgba(14,165,233,0.28)' }}>
                          <p className="text-cyan-300 text-xs font-semibold mb-1">Scan this QR with your mobile phone</p>
                          <p className="text-slate-400 text-xs mb-3">
                            Open your camera app, scan the QR, allow camera &amp; GPS on your phone, then take the selfie.
                            This desktop will update automatically.
                          </p>
                          <div className="inline-block rounded-lg p-2" style={{ background: '#fff' }}>
                            <img
                              src={`https://quickchart.io/qr?size=200&text=${encodeURIComponent(qrSessionUrl)}`}
                              alt="Mobile selfie QR"
                              className="h-[200px] w-[200px]"
                            />
                          </div>
                          <div className="mt-2 flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={copyQrLink}
                              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs"
                              style={{ background: 'rgba(255,255,255,0.08)', color: 'var(--text-primary)' }}
                            >
                              {qrCopied ? <CheckCheck size={12} /> : <Copy size={12} />} {qrCopied ? 'Copied' : 'Copy Link'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setQrSessionUrl('')}
                              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs"
                              style={{ background: 'rgba(255,255,255,0.08)', color: 'var(--text-secondary)' }}
                            >
                              <X size={12} /> Close QR
                            </button>
                          </div>
                          <p className="text-[11px] text-slate-400 mt-2 flex items-center gap-1">
                            <RefreshCw size={10} className="animate-spin" /> Waiting for mobile upload… this updates automatically.
                          </p>
                        </div>
                      )}

                      {/* Success — mobile selfie received */}
                      {mobileSelfieDone && !files.selfie_photo && (
                        <div className="mt-4 rounded-xl p-3" style={{ background: 'rgba(16,185,129,0.10)', border: '1px solid rgba(16,185,129,0.24)' }}>
                          {mobileSelfiePreview && (
                            <img
                              src={mobileSelfiePreview}
                              alt="Mobile selfie"
                              className="w-24 h-24 rounded-xl object-cover mx-auto mb-2"
                              style={{ border: '2px solid rgba(16,185,129,0.5)' }}
                            />
                          )}
                          <p className="text-emerald-300 text-xs font-semibold text-center">✓ Mobile selfie received with GPS</p>
                          {(kyc?.selfie_location_address || (kyc?.selfie_latitude != null && kyc?.selfie_longitude != null)) && (
                            <p className="text-slate-300 text-[11px] mt-1 text-center">
                              <span className="inline-flex items-center gap-1"><MapPin size={11} /> {kyc?.selfie_location_address || `${kyc?.selfie_latitude}, ${kyc?.selfie_longitude}`}</span>
                            </p>
                          )}
                          <p className="text-slate-300 text-xs mt-1 text-center">Click <strong>Review →</strong> to continue on this desktop.</p>
                          <button
                            type="button"
                            onClick={() => {
                              setMobileSelfieDone(false)
                              setMobileSelfiePreview(null)
                              createMobileSelfieSession()
                            }}
                            disabled={creatingQr || !idNumber}
                            className="mt-2 w-full inline-flex items-center justify-center gap-1 rounded-md px-2 py-1 text-xs text-slate-400 hover:text-white"
                            style={{ background: 'rgba(255,255,255,0.06)' }}
                          >
                            <QrCode size={11} /> Retake via mobile
                          </button>
                        </div>
                      )}
                    </div>
                    {!files.selfie_photo && existingDocuments.selfie_photo && (
                      <a href={existingDocuments.selfie_photo} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-violet-400 hover:underline mt-2">
                        <Eye size={12} /> View current selfie
                      </a>
                    )}
                  </div>
                  <DocumentField field="business_reg_doc" label="Business Registration Document" file={files.business_reg_doc} required existingUrl={existingDocuments.business_reg_doc} helperText={existingDocuments.business_reg_doc ? 'Upload only if you want to replace the current document.' : 'PDF or image files are supported.'} accept="application/pdf,image/*,.pdf,.jpg,.jpeg,.png,.webp" caption="PDF, JPG, PNG, WEBP · Max 10MB" />
                </div>
                <div className="mt-5 flex flex-col gap-3 sm:flex-row">
                    <button onClick={() => setStep(0)} className="px-5 py-2.5 rounded-xl text-sm font-semibold text-slate-400 hover:text-white transition-colors"
                      style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.16)' }}>← Back</button>
                  <button
                    onClick={() => {
                      if (!idNumber) { toast.error('ID number is required'); return }
                      if (!files.id_photo_front && !kyc?.id_photo_front_url) { toast.error('ID front photo is required'); return }
                      if (!files.id_photo_back && !kyc?.id_photo_back_url) { toast.error('ID back photo is required'); return }
                      if (!files.selfie_photo && !kyc?.selfie_photo_url && !mobileSelfieDone) { toast.error('Selfie is required — use camera or mobile QR'); return }
                      if (!files.business_reg_doc && !kyc?.business_reg_doc_url) { toast.error('Business registration document is required'); return }
                      if (!selfieLocation && (kyc?.selfie_latitude == null || kyc?.selfie_longitude == null || !kyc?.selfie_location_address)) {
                        toast.error('Selfie location is required — capture selfie with GPS enabled.')
                        return
                      }
                      setStep(2)
                    }}
                    className="btn-gradient px-6 py-2.5 rounded-xl text-sm font-semibold relative z-10"
                  >
                    Review →
                  </button>
                </div>
              </GlassCard>
            </motion.div>
          )}

          {step === 2 && (
            <motion.div key="step2" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
              <GlassCard className="p-6">
                <h3 className="text-white font-semibold text-lg mb-5 flex items-center gap-2">
                  <Shield size={18} className="text-emerald-400" /> Review & Submit
                </h3>
                <div className="space-y-3 mb-5">
                  {[
                    ['ID Type', idType.toUpperCase()],
                    ['ID Number', idNumber],
                    ...(idType === 'nic' && nicInfo?.valid ? [['Birth Date', nicInfo.formattedBirthDate], ['Gender', nicInfo.gender]] : []),
                    ['Business Name', businessName || 'Not provided'],
                    ...(productCategory ? [['Product Category', productCategory]] : []),
                    ...(productsSelling ? [['Products Selling', productsSelling]] : []),
                    ['Front Photo', files.id_photo_front?.name || (kyc?.id_photo_front_url ? 'Using existing' : '—')],
                    ['Back Photo',  files.id_photo_back?.name  || (kyc?.id_photo_back_url ? 'Using existing' : 'Not uploaded')],
                    ['Selfie',      files.selfie_photo?.name   || (mobileSelfieDone ? '✓ Via mobile capture' : kyc?.selfie_photo_url ? 'Using existing' : '—')],
                    ['Selfie Location', selfieLocation?.address || kyc?.selfie_location_address || ((kyc?.selfie_latitude != null && kyc?.selfie_longitude != null) ? `${kyc.selfie_latitude}, ${kyc.selfie_longitude}` : '—')],
                    ['Business Doc', files.business_reg_doc?.name || (kyc?.business_reg_doc_url ? 'Using existing' : 'Not uploaded')],
                  ].map(([l, v]) => (
                    <div key={l} className="flex justify-between py-2 border-b border-white/5">
                      <span className="text-slate-400 text-sm">{l}</span>
                      <span className="text-white text-sm font-medium">{v}</span>
                    </div>
                  ))}
                </div>
                <div className="p-3 rounded-xl mb-5" style={{ background: 'rgba(124,58,237,0.1)', border: '1px solid rgba(124,58,237,0.2)' }}>
                  <p className="text-slate-300 text-xs">Your documents are stored securely and only used for identity verification purposes.</p>
                </div>
                <div className="flex flex-col gap-3 sm:flex-row">
                    <button onClick={() => setStep(1)} className="px-5 py-2.5 rounded-xl text-sm font-semibold text-slate-400 hover:text-white"
                      style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.16)' }}>← Back</button>
                  {kyc && (
                    <button
                      onClick={stopEditing}
                      className="px-5 py-2.5 rounded-xl text-sm font-semibold text-slate-400 hover:text-white"
                      style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.16)' }}
                    >
                      Cancel
                    </button>
                  )}
                  <motion.button
                    onClick={submit}
                    disabled={submitting}
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    className="btn-gradient flex-1 py-2.5 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 relative z-10"
                  >
                    {submitting ? <><div className="spinner" /> Submitting...</> : <><Shield size={16} /> {kyc ? 'Save KYC Update' : 'Submit for Verification'}</>}
                  </motion.button>
                </div>
              </GlassCard>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      {/* Camera modal */}
      <AnimatePresence>
        {cameraOpen && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            style={{ background: 'rgba(0,0,0,0.85)' }}
          >
            <motion.div
              initial={{ scale: 0.9 }} animate={{ scale: 1 }} exit={{ scale: 0.9 }}
              className="rounded-2xl overflow-hidden w-full max-w-sm"
              style={{ background: '#0f172a', border: '1px solid rgba(255,255,255,0.1)' }}
            >
              <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
                <span className="text-white font-semibold text-sm flex items-center gap-2"><Camera size={16} className="text-violet-400" /> Take Selfie</span>
                <button onClick={stopCamera} className="text-slate-400 hover:text-white"><X size={18} /></button>
              </div>
              <div className="relative bg-black">
                <video ref={videoRef} autoPlay playsInline muted className="w-full" style={{ maxHeight: 360, objectFit: 'cover' }} />
                {selfieLocation && (
                  <div className="absolute bottom-2 left-2 right-2 rounded-lg px-2 py-1" style={{ background: 'rgba(0,0,0,0.6)' }}>
                    <p className="text-white text-xs flex items-center gap-1">
                      <MapPin size={10} className="text-emerald-400" />
                      {selfieLocation.address.slice(0, 55)}{selfieLocation.address.length > 55 ? '…' : ''}
                    </p>
                  </div>
                )}
              </div>
              <canvas ref={canvasRef} className="hidden" />
              <div className="p-4 flex justify-center">
                <button
                  onClick={capturePhoto}
                  className="w-16 h-16 rounded-full flex items-center justify-center text-white"
                  style={{ background: 'linear-gradient(135deg, #7c3aed, #06b6d4)', boxShadow: '0 0 20px rgba(124,58,237,0.5)' }}
                >
                  <Camera size={28} />
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      </div>
    </DashboardLayout>
  )
}
