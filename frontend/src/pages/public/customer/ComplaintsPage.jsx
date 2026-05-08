import { Camera, Loader2, Send } from 'lucide-react'

const COMPLAINT_TYPES = [
  { value: 'wrong_product', label: 'Wrong Product' },
  { value: 'poor_quality', label: 'Poor Quality' },
  { value: 'damaged_item', label: 'Damaged Item' },
  { value: 'fake_advertisement', label: 'Fake Advertisement' },
  { value: 'wrong_size_color', label: 'Wrong Size / Color Sent' },
  { value: 'phone_not_working', label: 'Phone Number Not Working' },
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
  return (
    <div className="space-y-5">
      <div className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
        <h3 className="text-lg font-semibold">Submit Complaint to Admin</h3>
        <p className="mt-1 text-sm text-slate-600">You can view, remove, and re-upload photos before submitting.</p>

        <div className="mt-4 flex flex-col gap-3 sm:flex-row">
          <input value={sellerClientId} onChange={(e) => onSellerClientIdChange(e.target.value)} placeholder="Seller Client ID (e.g., CSX-000123)" className="h-11 flex-1 rounded-xl border border-slate-300 px-3 text-sm outline-none" />
          <button type="button" onClick={verifySeller} disabled={loadingSeller} className="h-11 rounded-2xl bg-lime-600 px-5 text-sm font-bold text-white disabled:opacity-60">
            {loadingSeller ? 'Checking...' : 'Verify Seller'}
          </button>
        </div>

        {sellerData && (
          <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
            Verified seller: <span className="font-semibold">{sellerData.business_name || sellerData.name}</span> ({sellerData.client_id})
          </div>
        )}

        <div className="mt-5 grid gap-5 xl:grid-cols-[1.15fr_0.85fr]">
          <div className="space-y-4">
            <div className="grid gap-3 md:grid-cols-2">
          <select value={complaintType} onChange={(e) => onComplaintTypeChange(e.target.value)} className="h-11 rounded-xl border border-slate-300 px-3 text-sm outline-none">
            {COMPLAINT_TYPES.map((item) => (
              <option key={item.value} value={item.value}>{item.label}</option>
            ))}
          </select>

          <label className="flex h-11 cursor-pointer items-center rounded-xl border border-slate-300 px-3 text-sm text-slate-700">
            Upload gallery photo
            <input type="file" accept="image/*" className="hidden" onChange={(e) => onGalleryUpload(e.target.files?.[0] || null)} />
          </label>
            </div>

            {galleryPreview && (
          <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
            <p className="mb-2 text-xs font-semibold text-slate-700">Uploaded Gallery Photo</p>
            <img src={galleryPreview} alt="Uploaded gallery" className="max-h-56 w-full rounded-lg object-contain" />
            <div className="mt-2 flex gap-2">
              <button type="button" onClick={onGalleryDelete} className="h-9 rounded-lg border border-rose-300 bg-rose-50 px-3 text-xs font-semibold text-rose-700">Delete Photo</button>
              <label className="flex h-9 cursor-pointer items-center rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700">
                Re-upload Photo
                <input type="file" accept="image/*" className="hidden" onChange={(e) => onGalleryUpload(e.target.files?.[0] || null)} />
              </label>
            </div>
          </div>
            )}

            <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
          <p className="mb-2 text-xs font-semibold text-slate-700">Live Camera Capture</p>
          {!cameraOn ? (
            <button type="button" onClick={startCamera} className="inline-flex h-10 items-center gap-2 rounded-lg bg-slate-800 px-4 text-sm font-semibold text-white">
              <Camera size={16} /> Open Camera
            </button>
          ) : (
            <div className="space-y-2">
              <video ref={videoRef} className="h-56 w-full rounded-lg bg-black object-cover" autoPlay muted playsInline />
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={captureLivePhoto} className="h-10 rounded-lg bg-emerald-600 px-4 text-sm font-semibold text-white">Capture Live Photo</button>
                <button type="button" onClick={stopCamera} className="h-10 rounded-lg bg-slate-600 px-4 text-sm font-semibold text-white">Close Camera</button>
              </div>
            </div>
          )}
            </div>

            {livePreview && (
          <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
            <p className="mb-2 text-xs font-semibold text-slate-700">Captured Live Photo</p>
            <img src={livePreview} alt="Captured live" className="max-h-56 w-full rounded-lg object-contain" />
            <div className="mt-2 flex gap-2">
              <button type="button" onClick={onLiveDelete} className="h-9 rounded-lg border border-rose-300 bg-rose-50 px-3 text-xs font-semibold text-rose-700">Delete Capture</button>
              <button type="button" onClick={captureLivePhoto} className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700">Capture Again</button>
            </div>
          </div>
            )}

            <textarea value={message} onChange={(e) => onMessageChange(e.target.value)} placeholder="Describe the complaint clearly..." rows={5} className="mt-3 w-full rounded-2xl border border-slate-300 px-4 py-3 text-sm outline-none" />

            <button type="button" onClick={submitComplaint} disabled={submitting || needsProfileCompletion} className="mt-3 inline-flex h-11 items-center gap-2 rounded-2xl bg-rose-600 px-5 text-sm font-bold text-white disabled:opacity-60">
          {submitting ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />} Submit Complaint
        </button>
          </div>

          <div className="rounded-[24px] border border-slate-200 bg-slate-50 p-5">
            <p className="text-sm font-semibold text-slate-900">Complaint Guidance</p>
            <div className="mt-4 space-y-3 text-sm leading-6 text-slate-700">
              <p>1. Verify the seller first using the seller client ID.</p>
              <p>2. Add clear photo evidence for damaged-item disputes.</p>
              <p>3. Write a useful complaint summary so the admin can review faster.</p>
              <p>4. If your profile is incomplete, finish it from the profile tab first.</p>
            </div>
          </div>
        </div>
      </div>

      <div className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h3 className="text-lg font-semibold">Complaint History</h3>
          <button type="button" onClick={refreshComplaintHistory} disabled={loadingComplaintHistory} className="h-10 rounded-xl border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-700 disabled:opacity-60">
            {loadingComplaintHistory ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>

        <div className="max-h-[520px] space-y-3 overflow-auto pr-1">
          {complaintHistory.length === 0 && <p className="text-sm text-slate-600">No complaint history yet.</p>}
          {complaintHistory.map((item) => (
            <div key={item.id} className="rounded-[24px] border border-slate-200 bg-slate-50 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-800">Complaint #{item.id}</p>
                <span className="rounded-full bg-slate-900 px-3 py-1 text-[11px] font-semibold capitalize text-white">{item.status || 'pending'}</span>
              </div>
              <p className="mt-1 text-xs text-slate-700">Seller: {item.seller?.business_name || item.seller?.name || '-'}</p>
              <p className="mt-1 text-xs text-slate-700">Category: {item.complaint_type || '-'}</p>
              <p className="mt-2 text-sm text-slate-700">{item.message}</p>

              {(item.evidence_live_photo_url || item.evidence_gallery_photo_url) && (
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  {item.evidence_live_photo_url && <img src={item.evidence_live_photo_url} alt="Live evidence" className="h-32 w-full rounded-lg object-cover" />}
                  {item.evidence_gallery_photo_url && <img src={item.evidence_gallery_photo_url} alt="Gallery evidence" className="h-32 w-full rounded-lg object-cover" />}
                </div>
              )}

              {item.admin_note && <p className="mt-3 rounded-xl bg-amber-50 p-3 text-xs text-amber-900">Admin note: {item.admin_note}</p>}
              <p className="mt-1 text-xs text-slate-500">Created: {item.created_at ? new Date(item.created_at).toLocaleString() : '-'}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
