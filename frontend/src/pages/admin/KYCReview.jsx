import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { ShieldCheck, CheckCircle, XCircle, Eye, X, Clock, MapPin, ExternalLink, FileText, Download } from 'lucide-react'
import toast from 'react-hot-toast'
import DashboardLayout from '@/components/layout/DashboardLayout'
import { GlassCard } from '@/components/ui/Cards'
import StatusBadge from '@/components/ui/StatusBadge'
import api from '@/utils/api'

export default function KYCReview() {
  const [kycList, setKycList]   = useState([])
  const [loading, setLoading]   = useState(true)
  const [filter, setFilter]     = useState('pending')
  const [selected, setSelected] = useState(null)
  const [rejReason, setRejReason] = useState('')
  const [imgBlobs, setImgBlobs] = useState({})
  const [imgLoadFailed, setImgLoadFailed] = useState({})
  // imgBlobs shape: { [key]: { url: blobUrl, type: mimeType } }
  const [courierForm, setCourierForm] = useState({
    courier_name: 'Fardar Express Domestic (PVT) LTD',
    courier_client_id: '',
    courier_api_key: '',
    courier_api_secret: '',
  })
  const [actioning, setActioning] = useState(false)

  const load = () => {
    setLoading(true)
    api.get('/admin/kyc', { params: { status: filter } })
      .then((r) => setKycList(r.data.data || []))
      .catch(() => toast.error('Failed to load KYC'))
      .finally(() => setLoading(false))
  }

  useEffect(() => { load() }, [filter])

  useEffect(() => {
    if (!selected) return

    // Revoke old blob URLs and reset state when changing records.
    setImgBlobs(prev => {
      Object.values(prev).forEach((b) => URL.revokeObjectURL(b?.url))
      return {}
    })
    setImgLoadFailed({})

    const fields = [
      ['id_photo_front_url', 'id_photo_front'],
      ['id_photo_back_url', 'id_photo_back'],
      ['selfie_photo_url', 'selfie_photo'],
      ['business_reg_doc_url', 'business_reg_doc'],
    ]

    fields.forEach(([urlKey, blobKey]) => {
      const url = selected[urlKey]
      if (!url) return

      api.get(url, { responseType: 'blob' })
        .then((r) => {
          const blobUrl = URL.createObjectURL(r.data)
          const mimeType = r.data.type || 'image/jpeg'
          setImgBlobs((prev) => ({ ...prev, [blobKey]: { url: blobUrl, type: mimeType } }))
        })
        .catch(() => {
          setImgLoadFailed((prev) => ({ ...prev, [blobKey]: true }))
        })
    })
  }, [selected?.id])

  useEffect(() => {
    if (!selected) return
    setCourierForm({
      courier_name: 'Fardar Express Domestic (PVT) LTD',
      courier_client_id: '',
      courier_api_key: '',
      courier_api_secret: '',
    })
  }, [selected])

  const approve = async (id) => {
    if (!courierForm.courier_client_id || !courierForm.courier_api_key) {
      toast.error('Courier client ID and API key are required')
      return
    }

    setActioning(true)
    try {
      await api.post(`/admin/kyc/${id}/approve`, courierForm)
      toast.success('KYC approved and courier linked')
      setSelected(null)
      load()
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to approve KYC')
    }
    finally { setActioning(false) }
  }

  const reject = async (id) => {
    if (!rejReason) { toast.error('Enter rejection reason'); return }
    setActioning(true)
    try {
      await api.post(`/admin/kyc/${id}/reject`, { reason: rejReason })
      toast.success('KYC Rejected')
      setSelected(null)
      setRejReason('')
      load()
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to reject KYC')
    }
    finally { setActioning(false) }
  }

  const moveToPending = async (id) => {
    setActioning(true)
    try {
      await api.post(`/admin/kyc/${id}/move-pending`)
      toast.success('KYC moved back to pending review')
      setSelected(null)
      load()
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to move KYC to pending')
    }
    finally { setActioning(false) }
  }

  return (
    <DashboardLayout isAdmin>
      <div className="kyc-review-page">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-white font-display">KYC Review</h1>
        <p className="text-slate-400 text-sm mt-0.5">Verify seller identity documents</p>
      </div>

      <div className="flex flex-wrap gap-2 mb-5">
        {['pending', 'approved', 'rejected'].map((s) => (
          <button key={s} onClick={() => setFilter(s)}
            className={`px-4 py-2 rounded-xl text-sm font-medium capitalize transition-all
              ${filter === s ? 'bg-violet-600 text-white' : 'text-slate-400 hover:text-white hover:bg-white/5'}`}
            style={filter === s
              ? { border: '1px solid rgba(139,92,246,0.35)' }
              : { background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.14)' }}>
            {s}
          </button>
        ))}
      </div>

      <GlassCard className="overflow-hidden" delay={0.05}>
        {loading ? (
          <div className="p-6 space-y-3">{[...Array(4)].map((_, i) => <div key={i} className="shimmer h-16 rounded-xl" />)}</div>
        ) : kycList.length === 0 ? (
          <div className="text-center py-16">
            <ShieldCheck size={48} className="mx-auto text-slate-600 mb-3" />
            <p className="text-slate-400">No {filter} KYC submissions</p>
          </div>
        ) : (
          <div className="divide-y divide-white/5">
            {kycList.map((k, i) => (
              <motion.div key={k.id} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.04 }}
                className="flex items-center gap-4 p-4 hover:bg-white/2 transition-colors">
                <div className="w-10 h-10 rounded-full flex items-center justify-center font-bold text-white"
                     style={{ background: 'linear-gradient(135deg, #7c3aed, #06b6d4)' }}>
                  {k.user?.name?.[0]?.toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-white">{k.user?.name}</p>
                  <p className="text-xs text-slate-400">{k.user?.business_name} · {k.id_type?.toUpperCase()} · {k.id_number}</p>
                </div>
                <div className="hidden md:block">
                  <StatusBadge status={k.status} />
                </div>
                <p className="text-xs text-slate-400 hidden lg:block">
                  {new Date(k.created_at).toLocaleDateString('en-LK')}
                </p>
                <motion.button whileHover={{ scale: 1.1 }} onClick={() => { setSelected(k); setRejReason('') }}
                  className="p-2 rounded-xl text-slate-400 hover:text-violet-400 hover:bg-violet-400/10 transition-all">
                  <Eye size={16} />
                </motion.button>
              </motion.div>
            ))}
          </div>
        )}
      </GlassCard>

      {/* Review modal */}
      <AnimatePresence>
        {selected && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4"
            onClick={(e) => e.target === e.currentTarget && setSelected(null)}>
            <motion.div initial={{ scale: 0.9 }} animate={{ scale: 1 }} exit={{ scale: 0.9 }}
              className="glass-card p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-bold text-white">KYC Review — {selected.user?.name}</h3>
                <button onClick={() => setSelected(null)} className="text-slate-400 hover:text-white"><X size={20} /></button>
              </div>

              {/* Info */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-5 text-sm">
                {[
                  ['Seller', selected.user?.name],
                  ['Business', selected.business_name || selected.user?.business_name],
                  ['Product Category', selected.product_category],
                  ['Products Selling', selected.products_selling],
                  ['Mobile', selected.user?.mobile],
                  ['ID Type', selected.id_type?.toUpperCase()],
                  ['ID Number', selected.id_number],
                  ['Submitted', new Date(selected.created_at).toLocaleDateString('en-LK')],
                  ['Selfie Latitude', selected.selfie_latitude ?? '—'],
                  ['Selfie Longitude', selected.selfie_longitude ?? '—'],
                ].map(([l, v]) => (
                  <div key={l}>
                    <p className="text-slate-500 text-xs">{l}</p>
                    <p className="text-white font-medium">{v || '—'}</p>
                  </div>
                ))}
              </div>

              {(selected.selfie_location_address || selected.selfie_latitude != null || selected.selfie_longitude != null || selected.selfie_google_maps_url) && (
                <div className="mb-5 rounded-xl p-3" style={{ background: 'rgba(16,185,129,0.08)', border: '1px solid rgba(16,185,129,0.25)' }}>
                  <p className="text-xs font-semibold text-emerald-300 mb-1">Selfie Capture Location</p>
                  <p className="text-xs text-slate-300 mb-2">
                    {selected.selfie_location_address || (
                      (selected.selfie_latitude != null && selected.selfie_longitude != null)
                        ? `${selected.selfie_latitude}, ${selected.selfie_longitude}`
                        : 'Address not available'
                    )}
                  </p>
                  {(selected.selfie_google_maps_url || (selected.selfie_latitude != null && selected.selfie_longitude != null)) && (
                    <a
                      href={selected.selfie_google_maps_url || `https://www.google.com/maps/search/?api=1&query=${selected.selfie_latitude},${selected.selfie_longitude}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-300 hover:underline"
                    >
                      <MapPin size={13} /> Open in Google Maps
                    </a>
                  )}
                </div>
              )}

              {/* Document images */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-5">
                {[
                  ['ID Front',  'id_photo_front'],
                  ['ID Back',   'id_photo_back'],
                  ['Selfie',    'selfie_photo'],
                ].map(([label, key]) => {
                  const blob = imgBlobs[key]
                  const hasUrl = !!selected[key + '_url']
                  const loadFailed = !!imgLoadFailed[key]
                  return (
                    <div key={label} className="rounded-xl overflow-hidden" style={{ border: '1px solid rgba(255,255,255,0.07)' }}>
                      <p className="text-xs text-slate-400 px-3 py-1.5 font-medium">{label}</p>
                      {!hasUrl ? (
                        <div className="h-36 flex items-center justify-center text-xs text-slate-500" style={{ background: 'rgba(255,255,255,0.02)' }}>Not provided</div>
                      ) : loadFailed ? (
                        <div className="h-36 flex items-center justify-center text-xs text-rose-300 text-center px-3" style={{ background: 'rgba(255,255,255,0.02)' }}>
                          Preview failed to load
                        </div>
                      ) : !blob ? (
                        <div className="h-36 flex items-center justify-center" style={{ background: 'rgba(255,255,255,0.02)' }}>
                          <div className="spinner" style={{ width: 24, height: 24 }} />
                        </div>
                      ) : blob.type === 'application/pdf' ? (
                        <div className="p-3 text-center" style={{ background: 'rgba(255,255,255,0.02)' }}>
                          <FileText size={32} className="mx-auto mb-2" style={{ color: '#94a3b8' }} />
                          <p className="text-xs text-slate-400 mb-2">PDF Document</p>
                          <a href={blob.url} target="_blank" rel="noreferrer"
                             className="inline-flex items-center gap-1 text-xs text-violet-400 hover:underline">
                            <ExternalLink size={12} /> Open PDF
                          </a>
                        </div>
                      ) : (
                        <div className="relative group">
                          <img src={blob.url} alt={label} className="w-full h-36 object-cover" />
                          <a href={blob.url} target="_blank" rel="noreferrer"
                             className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity rounded-b"
                             style={{ background: 'rgba(0,0,0,0.55)' }}>
                            <span className="inline-flex items-center gap-1 text-xs text-white font-medium">
                              <ExternalLink size={13} /> Full Size
                            </span>
                          </a>
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>

              {selected.business_reg_doc_url && (() => {
                const blob = imgBlobs['business_reg_doc']
                const loadFailed = !!imgLoadFailed['business_reg_doc']
                return (
                  <div className="mb-5 rounded-xl overflow-hidden" style={{ border: '1px solid rgba(255,255,255,0.07)' }}>
                    <div className="flex items-center justify-between px-3 py-1.5">
                      <p className="text-xs text-slate-400 font-medium">Business Registration Document</p>
                      {blob && (
                        <a href={blob.url} target="_blank" rel="noreferrer"
                           className="inline-flex items-center gap-1 text-xs text-violet-400 hover:underline">
                          <Download size={11} /> {blob.type === 'application/pdf' ? 'Open PDF' : 'Full Size'}
                        </a>
                      )}
                    </div>
                    {loadFailed ? (
                      <div className="h-20 flex items-center justify-center text-xs text-rose-300" style={{ background: 'rgba(255,255,255,0.02)' }}>
                        Preview failed to load
                      </div>
                    ) : !blob ? (
                      <div className="h-20 flex items-center justify-center" style={{ background: 'rgba(255,255,255,0.02)' }}>
                        <div className="spinner" style={{ width: 20, height: 20 }} />
                      </div>
                    ) : blob.type === 'application/pdf' ? (
                      <iframe
                        src={blob.url}
                        title="Business Registration PDF"
                        className="w-full"
                        style={{ height: 360, border: 'none', background: '#fff' }}
                      />
                    ) : (
                      <div className="relative group">
                        <img src={blob.url} alt="Business Doc" className="w-full max-h-56 object-contain" style={{ background: 'rgba(255,255,255,0.02)' }} />
                        <a href={blob.url} target="_blank" rel="noreferrer"
                           className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                           style={{ background: 'rgba(0,0,0,0.5)' }}>
                          <span className="inline-flex items-center gap-1 text-xs text-white font-medium">
                            <ExternalLink size={13} /> Full Size
                          </span>
                        </a>
                      </div>
                    )}
                  </div>
                )
              })()}

              {selected.status === 'pending' && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
                    <div className="sm:col-span-2">
                      <label className="block text-sm font-medium text-slate-300 mb-1.5">Courier Provider</label>
                      <input
                        value={courierForm.courier_name}
                        onChange={(e) => setCourierForm((prev) => ({ ...prev, courier_name: e.target.value }))}
                        className="input-dark w-full px-3 py-2.5 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-slate-300 mb-1.5">Courier Client ID</label>
                      <input
                        value={courierForm.courier_client_id}
                        onChange={(e) => setCourierForm((prev) => ({ ...prev, courier_client_id: e.target.value }))}
                        placeholder={selected.user?.courier_account?.masked_client_id || 'Seller courier client ID'}
                        className="input-dark w-full px-3 py-2.5 text-sm"
                      />
                      {selected.user?.courier_account?.masked_client_id && <p className="text-[11px] text-slate-500 mt-1">Saved: {selected.user?.courier_account?.masked_client_id}</p>}
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-slate-300 mb-1.5">Courier API Key</label>
                      <input
                        value={courierForm.courier_api_key}
                        onChange={(e) => setCourierForm((prev) => ({ ...prev, courier_api_key: e.target.value }))}
                        placeholder={selected.user?.courier_account?.masked_api_key || 'Seller courier API key'}
                        className="input-dark w-full px-3 py-2.5 text-sm"
                      />
                      {selected.user?.courier_account?.masked_api_key && <p className="text-[11px] text-slate-500 mt-1">Saved: {selected.user?.courier_account?.masked_api_key}</p>}
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-sm font-medium text-slate-300 mb-1.5">Courier API Secret <span className="text-slate-500">(optional)</span></label>
                      <input
                        value={courierForm.courier_api_secret}
                        onChange={(e) => setCourierForm((prev) => ({ ...prev, courier_api_secret: e.target.value }))}
                        placeholder={selected.user?.courier_account?.has_api_secret ? 'Saved secret available. Enter to replace' : 'Optional secret if courier provides one'}
                        className="input-dark w-full px-3 py-2.5 text-sm"
                      />
                    </div>
                  </div>

                  <div className="mb-3">
                    <label className="block text-sm font-medium text-slate-300 mb-1.5">Rejection Reason (required to reject)</label>
                    <input value={rejReason} onChange={(e) => setRejReason(e.target.value)}
                      placeholder="e.g. ID image is blurry, please resubmit"
                      className="input-dark w-full px-3 py-2.5 text-sm" />
                  </div>
                  <div className="flex flex-col sm:flex-row gap-3">
                    <motion.button whileTap={{ scale: 0.97 }} onClick={() => approve(selected.id)} disabled={actioning}
                      className="flex-1 py-2.5 rounded-xl font-semibold text-sm text-white flex items-center justify-center gap-2 disabled:opacity-50"
                      style={{ background: 'linear-gradient(135deg, #10b981, #059669)', border: '1px solid rgba(16,185,129,0.45)' }}>
                      <CheckCircle size={16} /> {actioning ? '…' : 'Approve'}
                    </motion.button>
                    <motion.button whileTap={{ scale: 0.97 }} onClick={() => reject(selected.id)} disabled={actioning || !rejReason}
                      className="flex-1 py-2.5 rounded-xl font-semibold text-sm text-white flex items-center justify-center gap-2 disabled:opacity-50"
                      style={{ background: 'linear-gradient(135deg, #e11d48, #be123c)', border: '1px solid rgba(244,63,94,0.45)' }}>
                      <XCircle size={16} /> {actioning ? '…' : 'Reject'}
                    </motion.button>
                  </div>
                </>
              )}

              {selected.status !== 'pending' && (
                <div className="space-y-3">
                  <div className="flex items-center gap-2 p-3 rounded-xl"
                       style={{ background: selected.status === 'approved' ? 'rgba(16,185,129,0.1)' : 'rgba(244,63,94,0.1)' }}>
                    {selected.status === 'approved'
                      ? <CheckCircle size={18} className="text-emerald-400" />
                      : <XCircle    size={18} className="text-rose-400" />}
                    <span className={`text-sm font-medium ${selected.status === 'approved' ? 'text-emerald-400' : 'text-rose-400'}`}>
                      {selected.status === 'approved' ? 'Approved' : `Rejected: ${selected.rejection_reason || '—'}`}
                    </span>
                  </div>

                  {(selected.status === 'rejected' || selected.status === 'resubmit') && (
                    <button
                      onClick={() => moveToPending(selected.id)}
                      disabled={actioning}
                      className="w-full py-2.5 rounded-xl font-semibold text-sm text-white disabled:opacity-50"
                      style={{ background: 'linear-gradient(135deg, #0891b2, #0ea5e9)', border: '1px solid rgba(56,189,248,0.45)' }}
                    >
                      {actioning ? '…' : 'Move Back To Pending'}
                    </button>
                  )}
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      </div>
    </DashboardLayout>
  )
}
