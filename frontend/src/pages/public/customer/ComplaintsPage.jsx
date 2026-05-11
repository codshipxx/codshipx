import { Camera, CameraOff, Loader2, Send } from 'lucide-react'

const COMPLAINT_TYPES = [
  { value: 'wrong_product', label: 'Wrong Product' },
  { value: 'poor_quality', label: 'Poor Quality' },
  { value: 'damaged_item', label: 'Damaged Item' },
  { value: 'fake_advertisement', label: 'Fake Advertisement' },
  { value: 'wrong_size_color', label: 'Wrong Size / Color Sent' },
  { value: 'phone_not_working', label: 'Phone Number Not Working' },
  { value: 'other', label: 'Other' },
]

export default function ComplaintsPage({
  sellerClientId,
  onSellerClientIdChange,
  verifySeller,
  loadingSeller,
  sellerData,
  complaintType,
  onComplaintTypeChange,
  galleryPreview,
  onGalleryUpload,
  onGalleryDelete,
  cameraOn,
  cameraReady,
  requestingCamera,
  startCamera,
  stopCamera,
  captureLivePhoto,
  videoRef,
  livePreview,
  onLiveDelete,
  message,
  onMessageChange,
  submitComplaint,
  submitting,
  needsProfileCompletion,
  complaintHistory,
  loadingComplaintHistory,
  refreshComplaintHistory,
}) {
  const isPhoneIssue = complaintType === 'phone_not_working'

  return (
    <div className="space-y-5">
      <div className="rounded-[28px] p-6 shadow-sm" style={{ border: '1px solid var(--color-border)', background: 'var(--color-card)' }}>
        <h3 className="text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>Submit Complaint to Admin</h3>
        <p className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>You can view, remove, and re-upload photos before submitting.</p>

        <div className="mt-4 flex flex-col gap-3 sm:flex-row">
          <input value={sellerClientId} onChange={(e) => onSellerClientIdChange(e.target.value)} placeholder="Seller Client ID (e.g., CSX-000123)" className="h-11 flex-1 rounded-xl px-3 text-sm outline-none" style={{ border: '1px solid var(--color-border)', background: 'var(--color-bg)', color: 'var(--text-primary)' }} />
          <button type="button" onClick={verifySeller} disabled={loadingSeller} className="h-11 rounded-2xl bg-lime-600 px-5 text-sm font-bold text-white disabled:opacity-60">
            {loadingSeller ? 'Checking...' : 'Verify Seller'}
          </button>
        </div>

        {sellerData && (
          <div className="mt-3 rounded-xl border border-emerald-400/30 bg-emerald-500/10 p-3 text-sm text-emerald-300">
            Verified seller: <span className="font-semibold">{sellerData.business_name || sellerData.name}</span> ({sellerData.client_id})
          </div>
        )}

        <div className="mt-5 grid gap-5 xl:grid-cols-[1.15fr_0.85fr]">
          <div className="space-y-4">
            <div className={`grid gap-3 ${isPhoneIssue ? 'md:grid-cols-1' : 'md:grid-cols-2'}`}>
          <select value={complaintType} onChange={(e) => onComplaintTypeChange(e.target.value)} className="h-11 rounded-xl px-3 text-sm outline-none" style={{ border: '1px solid var(--color-border)', background: 'var(--color-bg)', color: 'var(--text-primary)' }}>
            {COMPLAINT_TYPES.map((item) => (
              <option key={item.value} value={item.value}>{item.label}</option>
            ))}
          </select>

          {!isPhoneIssue && (
            <label className="flex h-11 cursor-pointer items-center rounded-xl px-3 text-sm" style={{ border: '1px solid var(--color-border)', background: 'var(--color-bg)', color: 'var(--text-secondary)' }}>
              Upload gallery photo
              <input type="file" accept="image/*" className="hidden" onChange={(e) => onGalleryUpload(e.target.files?.[0] || null)} />
            </label>
          )}
            </div>

            {isPhoneIssue && (
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Phone number not working complaints only need seller verification and submission. Photo and message fields are not required.
              </p>
            )}

            {!isPhoneIssue && galleryPreview && (
          <div className="mt-3 rounded-xl p-3" style={{ border: '1px solid var(--color-border)', background: 'rgba(152,204,64,0.05)' }}>
            <p className="mb-2 text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>Uploaded Gallery Photo</p>
            <img src={galleryPreview} alt="Uploaded gallery" className="max-h-56 w-full rounded-lg object-contain" />
            <div className="mt-2 flex gap-2">
              <button type="button" onClick={onGalleryDelete} className="h-9 rounded-lg border border-rose-300 bg-rose-50 px-3 text-xs font-semibold text-rose-700">Delete Photo</button>
              <label className="flex h-9 cursor-pointer items-center rounded-lg px-3 text-xs font-semibold" style={{ border: '1px solid var(--color-border)', background: 'var(--color-bg)', color: 'var(--text-secondary)' }}>
                Re-upload Photo
                <input type="file" accept="image/*" className="hidden" onChange={(e) => onGalleryUpload(e.target.files?.[0] || null)} />
              </label>
            </div>
          </div>
            )}

            {!isPhoneIssue && (
              <div className="mt-3 rounded-xl p-3" style={{ border: '1px solid var(--color-border)', background: 'rgba(152,204,64,0.05)' }}>
            <p className="mb-2 text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>Live Camera Capture</p>
            {!cameraOn ? (
              <button type="button" onClick={startCamera} className="inline-flex h-10 items-center gap-2 rounded-lg bg-slate-800 px-4 text-sm font-semibold text-white">
                <Camera size={16} /> {requestingCamera ? 'Requesting Camera Access...' : 'Open Camera'}
              </button>
            ) : (
              <div className="space-y-3">
                {/* Live preview */}
                <div className="relative overflow-hidden rounded-xl bg-black">
                  <video ref={videoRef} className="h-56 w-full object-cover" autoPlay muted playsInline />
                  {!cameraReady && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-2">
                      <Loader2 size={24} className="animate-spin text-white/60" />
                      <p className="text-xs text-white/60">Starting camera…</p>
                    </div>
                  )}
                  {cameraReady && (
                    <div className="absolute bottom-2 left-1/2 -translate-x-1/2">
                      <span className="rounded-full bg-emerald-500/80 px-2 py-0.5 text-[10px] font-bold text-white uppercase tracking-wider">
                        Live
                      </span>
                    </div>
                  )}
                </div>

                {/* Capture button — large and obvious */}
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={captureLivePhoto}
                    disabled={!cameraReady}
                    className="flex flex-1 items-center justify-center gap-2 rounded-xl py-3 text-sm font-bold text-white transition-all disabled:cursor-not-allowed disabled:opacity-50"
                    style={cameraReady
                      ? { background: 'linear-gradient(135deg,#10b981,#059669)', boxShadow: '0 4px 16px rgba(16,185,129,0.35)', border: '1.5px solid rgba(16,185,129,0.50)' }
                      : { background: 'rgba(100,100,100,0.30)', border: '1px solid var(--color-border)' }
                    }
                  >
                    <Camera size={16} />
                    {cameraReady ? 'Capture Photo' : 'Preparing…'}
                  </button>
                  <button
                    type="button"
                    onClick={stopCamera}
                    className="flex items-center gap-1.5 rounded-xl px-3 py-2.5 text-xs font-semibold transition"
                    style={{ border: '1px solid var(--color-border)', background: 'transparent', color: 'var(--text-muted)' }}
                  >
                    <CameraOff size={13} /> Close
                  </button>
                </div>
                <p className="text-center text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  Press <strong>Capture Photo</strong> when you're ready — nothing is saved until you press the button.
                </p>
              </div>
            )}
              </div>
            )}

            {!isPhoneIssue && livePreview && (
          <div className="mt-3 rounded-xl p-3" style={{ border: '1px solid var(--color-border)', background: 'rgba(152,204,64,0.05)' }}>
            <p className="mb-2 text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>Captured Live Photo</p>
            <img src={livePreview} alt="Captured live" className="max-h-56 w-full rounded-lg object-contain" />
            <div className="mt-2 flex gap-2">
              <button type="button" onClick={onLiveDelete} className="h-9 rounded-lg border border-rose-300 bg-rose-50 px-3 text-xs font-semibold text-rose-700">Delete Capture</button>
              <button type="button" onClick={captureLivePhoto} className="h-9 rounded-lg px-3 text-xs font-semibold" style={{ border: '1px solid var(--color-border)', background: 'var(--color-bg)', color: 'var(--text-secondary)' }}>Capture Again</button>
            </div>
          </div>
            )}

            {!isPhoneIssue && (
              <textarea value={message} onChange={(e) => onMessageChange(e.target.value)} placeholder="Describe the complaint clearly..." rows={5} className="mt-3 w-full rounded-2xl px-4 py-3 text-sm outline-none" style={{ border: '1px solid var(--color-border)', background: 'var(--color-bg)', color: 'var(--text-primary)' }} />
            )}

            <div className="sticky bottom-3 z-10 pt-2 sm:static sm:pt-0">
            <button type="button" onClick={submitComplaint} disabled={submitting || needsProfileCompletion} className="mt-3 inline-flex h-11 w-full items-center justify-center gap-2 rounded-2xl bg-rose-600 px-5 text-sm font-bold text-white disabled:opacity-60 sm:w-auto">
          {submitting ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />} Submit Complaint
        </button>
            </div>
          </div>

          <div className="rounded-[24px] p-5" style={{ border: '1px solid var(--color-border)', background: 'rgba(152,204,64,0.05)' }}>
            <p className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>Complaint Guidance</p>
            <div className="mt-4 space-y-3 text-sm leading-6" style={{ color: 'var(--text-secondary)' }}>
              <p>1. Verify the seller first using the seller client ID.</p>
              <p>2. Add clear photo evidence for damaged-item disputes.</p>
              <p>3. Write a useful complaint summary so the admin can review faster.</p>
              <p>4. If your profile is incomplete, finish it from the profile tab first.</p>
            </div>
          </div>
        </div>
      </div>

      <div className="rounded-[28px] p-6 shadow-sm" style={{ border: '1px solid var(--color-border)', background: 'var(--color-card)' }}>
        <div className="mb-3 flex items-center justify-between gap-2">
          <h3 className="text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>Complaint History</h3>
          <button type="button" onClick={refreshComplaintHistory} disabled={loadingComplaintHistory} className="h-10 rounded-xl px-4 text-xs font-semibold disabled:opacity-60" style={{ border: '1px solid var(--color-border)', background: 'rgba(152,204,64,0.08)', color: 'var(--text-primary)' }}>
            {loadingComplaintHistory ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>

        <div className="max-h-[520px] space-y-3 overflow-auto pr-1">
          {complaintHistory.length === 0 && <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>No complaint history yet.</p>}
          {complaintHistory.map((item) => (
            <div key={item.id} className="rounded-[24px] p-4" style={{ border: '1px solid var(--color-border)', background: 'rgba(152,204,64,0.05)' }}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs font-bold uppercase tracking-[0.18em]" style={{ color: 'var(--text-primary)' }}>Complaint #{item.id}</p>
                <span className="rounded-full px-3 py-1 text-[11px] font-semibold capitalize text-white" style={{ background: 'var(--gradient-navy)' }}>{item.status || 'pending'}</span>
              </div>
              <p className="mt-1 text-xs" style={{ color: 'var(--text-secondary)' }}>Seller: {item.seller?.business_name || item.seller?.name || '-'}</p>
              <p className="mt-1 text-xs" style={{ color: 'var(--text-secondary)' }}>Category: {item.complaint_type || '-'}</p>
              <p className="mt-2 text-sm" style={{ color: 'var(--text-secondary)' }}>{item.message}</p>

              {(item.evidence_live_photo_url || item.evidence_gallery_photo_url) && (
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  {item.evidence_live_photo_url && <img src={item.evidence_live_photo_url} alt="Live evidence" className="h-32 w-full rounded-lg object-cover" />}
                  {item.evidence_gallery_photo_url && <img src={item.evidence_gallery_photo_url} alt="Gallery evidence" className="h-32 w-full rounded-lg object-cover" />}
                </div>
              )}

              {item.admin_note && <p className="mt-3 rounded-xl bg-amber-50 p-3 text-xs text-amber-900">Admin note: {item.admin_note}</p>}
              <p className="mt-1 text-xs" style={{ color: 'var(--text-muted)' }}>Created: {item.created_at ? new Date(item.created_at).toLocaleString() : '-'}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
