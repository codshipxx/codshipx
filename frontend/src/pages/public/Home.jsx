import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  CheckCircle,
  CheckCircle2,
  GraduationCap,
  Lock,
  Package,
  PlayCircle,
  ShieldCheck,
  Truck,
  Users,
  XCircle,
} from 'lucide-react'
import api from '@/utils/api'
import PublicSiteNavbar from '@/components/layout/PublicSiteNavbar'
import PublicSiteFooter from '@/components/layout/PublicSiteFooter'

const HERO_BG = '/Symbol/Codshipxl.jpg'
const CTA_VAN = '/Symbol/Bottom Van New.png'

const HERO_BADGES = [
  { image: '/Symbol/Verified-Badge.png', label: 'Verified Sellers' },
  { image: '/Symbol/Return-Fee-FREE.png', label: 'Return Fee FREE' },
  { image: '/Symbol/Special-Courier-Rates.png', label: 'Special Courier Rates' },
  { image: '/Symbol/05.png', label: 'Fake Customer Protection' },
]

const WHY_CHOOSE = [
  { image: '/Symbol/Verified-Badge.png', title: 'Return Fee FREE', description: 'We cover return fees, you keep your profit.' },
  { image: '/Symbol/Special-Courier-Rates.png', title: 'Special Courier Rates', description: 'Exclusive low rates for our sellers.' },
  { image: '/Symbol/03.png', title: 'Verified Badge', description: 'Build trust with buyers with verified badge.' },
  { icon: Users, title: 'Blacklist Protection', description: 'Protect your business from fake customers.' },
  { image: '/Symbol/04.png', title: 'We Promote You', description: 'Get featured and reach thousands of buyers.' },
  { icon: GraduationCap, title: 'Training & Support', description: '24/7 support and training to grow your business.' },
]

const HOW_IT_WORKS = [
  { step: '1', title: 'Sign Up', description: 'Create your account in seconds.', image: '/Symbol/Sign-Up.png' },
  { step: '2', title: 'Get Verified', description: 'Our team verifies your business and documents.', image: '/Symbol/Get-Verified.png' },
  { step: '3', title: 'Start Selling', description: 'List your products and start receiving COD orders.', image: '/Symbol/Start-Selling.png' },
  { step: '4', title: 'Deliver & Grow', description: 'We deliver on time and you focus on growing.', image: '/Symbol/Deliver-&-Grow.png' },
]


function StatusCard({ title, subtitle, icon: Icon, progress = null, compactText = false, isDark = false, mobileCompact = false }) {
  const trackColor = isDark ? 'rgba(255,255,255,0.25)' : '#d0d8df'
  const nodeOffColor = isDark ? 'rgba(255,255,255,0.35)' : '#c8ced8'

  return (
    <div
      className={`rounded-xl shadow-md ${mobileCompact ? 'px-2.5 py-2 min-[390px]:px-3 min-[390px]:py-2.5' : 'px-4 py-3 max-[389px]:px-3 max-[389px]:py-2.5'}`}
      style={{
        background: isDark ? 'rgba(16,29,56,0.92)' : 'rgba(255,255,255,0.97)',
        border: `1px solid ${isDark ? 'var(--color-border)' : '#dbe3eb'}`,
      }}
    >
      <div className={`flex items-start ${mobileCompact ? 'gap-2' : 'gap-3'}`}>
        <div className={`mt-0.5 flex items-center justify-center rounded-full ${mobileCompact ? 'h-8 w-8' : 'h-10 w-10 max-[389px]:h-9 max-[389px]:w-9'}`} style={{ background: 'rgba(99,165,31,0.16)' }}>
          <Icon size={mobileCompact ? 16 : 20} color="#63a51f" className={!mobileCompact ? 'max-[389px]:scale-90' : ''} />
        </div>
        <div className="min-w-0 flex-1">
          <p className={`${mobileCompact ? 'text-[13px]' : 'text-[15px] max-[389px]:text-[14px]'} font-bold leading-tight`} style={{ color: isDark ? 'var(--text-primary)' : '#1a2744' }}>{title}</p>
          <p className={`whitespace-pre-line ${mobileCompact ? 'text-[11px]' : 'text-[13px] max-[389px]:text-[12px]'} ${compactText ? 'leading-tight' : ''}`} style={{ color: isDark ? 'var(--text-secondary)' : '#6b7c9b' }}>{subtitle}</p>
          {typeof progress === 'number' && (
            <div className={`${mobileCompact ? 'mt-1.5' : 'mt-2.5'} relative`}>
              <div className="h-[3px] w-full rounded-full" style={{ background: trackColor }}>
                <div className="h-full rounded-full" style={{ width: `${progress}%`, background: '#63a51f' }} />
              </div>
              {[0, 33, 66, 100].map((point) => (
                <span
                  key={point}
                  className="absolute top-[-2.5px] h-[7px] w-[7px] rounded-full"
                  style={{
                    left: `calc(${point}% - ${point === 100 ? 7 : 3.5}px)`,
                    background: point <= progress ? '#63a51f' : nodeOffColor,
                  }}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default function Home() {
  const isDark = false
  const [clientId, setClientId] = useState('')
  const [verifying, setVerifying] = useState(false)
  const [verifyError, setVerifyError] = useState('')
  const [sellerData, setSellerData] = useState(null)
  const [topSellerData, setTopSellerData] = useState({ top_rated: [], verified: [] })
  const [cms, setCms] = useState({})

  useEffect(() => {
    let active = true
    api.get('/public/homepage-content')
      .then((res) => {
        if (!active) return
        const p = res.data || {}
        setTopSellerData(p.top_sellers || { top_rated: [], verified: [] })
        setCms(p.cms || {})
      })
      .catch(() => {
        if (!active) return
        api.get('/public/top-sellers')
          .then((res) => active && setTopSellerData(res.data || { top_rated: [], verified: [] }))
          .catch(() => {})
      })
    return () => { active = false }
  }, [])

  const handleVerify = useCallback(async () => {
    const raw = clientId.trim().toUpperCase()
    if (!raw) {
      setVerifyError('Please enter a Client ID number.')
      setSellerData(null)
      return
    }

    const digits = raw.replace(/\D+/g, '')
    const tail4 = digits ? digits.slice(-4) : ''
    const normalizedInput = raw.replace(/-/g, '')

    const candidates = [...new Set([
      raw,
      raw.replace(/-/g, ''),
      digits ? `CSX-${digits}` : null,
      digits ? `CSX${digits}` : null,
      tail4 ? `CSX-${tail4}` : null,
      tail4 ? `CSX${tail4}` : null,
    ].filter(Boolean))]

    if (!candidates.length) {
      setVerifyError('Please enter a valid Client ID number.')
      setSellerData(null)
      return
    }

    setVerifying(true)
    setVerifyError('')
    try {
      const search = await api.get('/public/sellers/search', {
        params: { q: candidates[0] },
      })
      const list = Array.isArray(search.data?.results) ? search.data.results : []
      const numericSellerId = /^\d{6,}$/.test(raw) ? Number(raw) : null
      const match = list.find((item) => {
        const candidate = String(item?.client_id || '').toUpperCase().replace(/-/g, '')
        return (
          candidates.some((c) => candidate === String(c).replace(/-/g, '')) ||
          candidate.endsWith(normalizedInput) ||
          (numericSellerId !== null && Number(item?.id) === numericSellerId)
        )
      })

      if (!match) {
        setSellerData(null)
        setVerifyError('Seller not found. Please check the Client ID and try again.')
        return
      }

      const detail = await api.get(`/public/seller/${encodeURIComponent(match.client_id || match.id)}`)
      setSellerData(detail.data)
    } catch {
      setSellerData(null)
      setVerifyError('Seller not found. Please check the Client ID and try again.')
    } finally {
      setVerifying(false)
    }
  }, [clientId])

  const trustScore = sellerData?.trust_profile?.final_score ?? 0
  const isKycVerified = sellerData?.kyc_verified === true

  return (
    <div className="min-h-screen" style={{ background: isDark ? 'var(--color-bg)' : '#f7f9fc', color: 'var(--text-primary)' }}>
      <PublicSiteNavbar />

      <section className="w-full border-b" style={{ borderColor: isDark ? 'var(--color-border)' : '#e9eef3', background: isDark ? 'var(--color-surface)' : '#f2f6fb' }}>
        <div className="relative mx-auto w-full max-w-[1680px] overflow-hidden px-4 pb-5 pt-0 md:px-6 lg:px-12 lg:pb-7 lg:pt-0">
          <div className="pointer-events-none absolute inset-0 hidden lg:block">
            <img
              src={HERO_BG}
              alt="CodshipX hero background"
              className="h-full w-full object-cover object-[52%_28%] xl:object-[50%_18%] 2xl:object-[50%_6%]"
              style={{ imageRendering: 'auto', opacity: isDark ? 0.97 : 1, filter: 'contrast(1.02) saturate(1.04)' }}
            />
          </div>
          <div
            className="absolute inset-0 hidden lg:block"
            style={{
              background: isDark
                ? 'linear-gradient(90deg, rgba(7,16,31,0.88) 0%, rgba(7,16,31,0.72) 31%, rgba(7,16,31,0.34) 46%, rgba(7,16,31,0.08) 59%, rgba(7,16,31,0) 72%)'
                : 'linear-gradient(90deg, rgba(242,246,251,0.78) 0%, rgba(242,246,251,0.58) 31%, rgba(242,246,251,0.24) 46%, rgba(242,246,251,0.06) 59%, rgba(242,246,251,0) 72%)',
            }}
          />

          <div className="relative z-10 lg:min-h-[400px] xl:min-h-[440px] 2xl:min-h-[470px]">
            <div className="max-w-[620px] pt-8 sm:pt-9 lg:pt-10">
              <p className="mb-3 inline-flex items-center gap-2 text-[13px] font-semibold sm:text-[14px]" style={{ color: isDark ? 'var(--text-secondary)' : '#1a2744' }}>
                <CheckCircle2 size={16} color="#63a51f" /> Verified Sellers. Trusted Delivery.
              </p>
              <h1 className="text-[28px] font-bold leading-[1.06] sm:text-[38px] md:text-[44px] lg:text-[54px]" style={{ color: isDark ? 'var(--text-primary)' : '#0f1f3d' }}>
                Grow Your COD
                <br />
                Business With <span style={{ color: '#63a51f' }}>Confidence.</span>
              </h1>
              <p className="mt-4 max-w-full text-[14px] leading-[1.6] sm:max-w-[490px] sm:text-[15px] lg:text-[16px]" style={{ color: isDark ? 'var(--text-secondary)' : '#4a5f7a' }}>
                CodshipX is Sri Lanka&apos;s trusted COD platform that helps sellers reduce returns, avoid fake orders and deliver on time with special courier rates.
              </p>

              <div className="mt-6 flex flex-col items-stretch gap-3 sm:flex-row sm:items-center">
                <Link to="/register" className="inline-flex items-center justify-center gap-2 rounded-xl px-6 py-3 text-sm font-bold text-white sm:text-base" style={{ background: '#63a51f' }}>
                  Start Selling Now <ArrowRight size={16} />
                </Link>
                <a href="#how-it-works" className="inline-flex items-center justify-center gap-2 rounded-xl px-6 py-3 text-sm font-bold sm:text-base" style={{ border: `1px solid ${isDark ? 'var(--color-border)' : '#ccd7e2'}`, color: isDark ? 'var(--text-primary)' : '#1a2744', background: isDark ? 'var(--color-card)' : '#ffffff' }}>
                  See How It Works <PlayCircle size={16} />
                </a>
                <Link to="/customer" className="inline-flex items-center justify-center gap-2 rounded-xl px-6 py-3 text-sm font-bold sm:text-base" style={{ border: `1px solid ${isDark ? 'var(--color-border)' : '#ccd7e2'}`, color: isDark ? 'var(--text-primary)' : '#1a2744', background: isDark ? 'var(--color-card)' : '#ffffff' }}>
                  Customer Login / Complaint
                </Link>
              </div>

              <div className="mt-5 grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4">
                {HERO_BADGES.map((b) => (
                  <div key={b.label} className="flex items-center gap-2">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full" style={{ background: 'rgba(99,165,31,0.14)' }}>
                      <img src={b.image} alt={b.label} className="h-[18px] w-[18px] object-contain" />
                    </span>
                    <span className="text-xs font-semibold leading-tight" style={{ color: isDark ? 'var(--text-primary)' : '#1f2f49' }}>{b.label}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="relative mt-5 h-[320px] overflow-hidden rounded-2xl sm:h-[420px] md:h-[470px] lg:hidden">
              <img
                src={HERO_BG}
                alt="CodshipX hero background mobile"
                className="h-full w-full object-cover object-[56%_center] sm:object-[54%_center] md:object-[52%_center]"
                style={{ imageRendering: 'auto', opacity: isDark ? 0.98 : 1, filter: 'contrast(1.02) saturate(1.04)' }}
              />
              <div
                className="absolute inset-0"
                style={{
                  background: isDark
                    ? 'linear-gradient(135deg, rgba(7,16,31,0.24) 0%, rgba(7,16,31,0.06) 42%, rgba(7,16,31,0.16) 100%)'
                    : 'linear-gradient(135deg, rgba(242,246,251,0.10) 0%, rgba(242,246,251,0.02) 42%, rgba(242,246,251,0.12) 100%)',
                }}
              />

              <div className="pointer-events-none absolute left-2 top-2 z-20 w-[146px] space-y-1 min-[390px]:left-2.5 min-[390px]:top-2.5 min-[390px]:w-[160px] min-[640px]:left-4 min-[640px]:top-4 min-[640px]:w-[208px]">
                <StatusCard title="Order Delivered" subtitle="Delivered Successfully" icon={CheckCircle} progress={74} isDark={false} mobileCompact />
                <StatusCard title="Tracking Active" subtitle="On the way" icon={Truck} progress={62} isDark={false} mobileCompact />
                <StatusCard title="Verified Seller" subtitle={"CodshipX Verified\nTrusted & Secure"} icon={ShieldCheck} compactText isDark={false} mobileCompact />
              </div>
            </div>

              <div className="pointer-events-none absolute right-4 top-5 z-20 hidden w-[260px] space-y-3 lg:block lg:right-5 lg:w-[296px] xl:right-6">
              <StatusCard title="Order Delivered" subtitle="Delivered Successfully" icon={CheckCircle} progress={74} isDark={isDark} />
              <StatusCard title="Tracking Active" subtitle="On the way" icon={Truck} progress={62} isDark={isDark} />
              <StatusCard title="Verified Seller" subtitle={"CodshipX Verified\nTrusted & Secure"} icon={ShieldCheck} compactText isDark={isDark} />
            </div>
          </div>
        </div>
      </section>

      <main className="mx-auto w-full max-w-[1680px] space-y-8 px-4 py-7 md:px-6 lg:px-12">
        <section className="rounded-2xl border p-5 md:p-6" style={{ background: isDark ? 'var(--color-surface)' : '#f4f8ef', borderColor: isDark ? 'var(--color-border)' : '#e2ead8' }}>
          <div className="grid gap-5 lg:grid-cols-2">
            <div className="rounded-xl border p-5" style={{ background: isDark ? 'var(--color-card)' : '#f6faef', borderColor: isDark ? 'var(--color-border)' : '#e2ead8' }}>
              <div className="mb-4 flex items-start gap-4">
              <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full" style={{ background: 'rgba(99,165,31,0.14)' }}>
                <ShieldCheck size={32} color="#63a51f" />
              </span>
              <div>
                <h2 className="text-2xl font-extrabold leading-[1.1] md:text-3xl" style={{ color: isDark ? 'var(--text-primary)' : '#10203c' }}>Verify Seller</h2>
                <p className="mt-1 text-sm leading-[1.4]" style={{ color: isDark ? 'var(--text-secondary)' : '#4e607a' }}>
                    Enter the seller&apos;s Client ID to confirm they are officially verified by CodshipX.
                  </p>
                </div>
              </div>

              <div className="flex flex-col gap-3 sm:flex-row">
                <div className="flex h-11 flex-1 overflow-hidden rounded-lg border" style={{ borderColor: isDark ? 'var(--color-border)' : '#cfd9e4', background: isDark ? 'var(--color-card)' : '#ffffff' }}>
                  <span
                    className="flex h-full select-none items-center border-r px-3 text-sm font-bold"
                    style={{ borderColor: isDark ? 'var(--color-border)' : '#cfd9e4', background: isDark ? 'rgba(99,165,31,0.10)' : '#f0f4eb', color: isDark ? 'var(--text-secondary)' : '#3a5010' }}
                  >
                    CSX
                  </span>
                  <input
                    type="text"
                    value={clientId}
                    onChange={(e) => setClientId(e.target.value.toUpperCase())}
                    onKeyDown={(e) => e.key === 'Enter' && handleVerify()}
                    placeholder="Type client ID numbers only (e.g. 5406)"
                    className="h-full flex-1 bg-transparent px-3 text-sm outline-none"
                    style={{ color: isDark ? 'var(--text-primary)' : '#1a2744' }}
                  />
                </div>
                <button
                  type="button"
                  onClick={handleVerify}
                  disabled={verifying}
                  className="h-11 rounded-lg px-6 text-sm font-bold text-white disabled:opacity-70"
                  style={{ background: '#63a51f' }}
                >
                  {verifying ? 'Verifying…' : 'Verify'}
                </button>
              </div>

              <p className="mt-3 flex items-center gap-2 text-xs" style={{ color: isDark ? 'var(--text-muted)' : '#5f7089' }}>
                <Lock size={12} /> Your verification is secure and private.
              </p>
              {verifyError && <p className="mt-2 text-sm text-red-500">{verifyError}</p>}
            </div>

            <div className="rounded-xl border p-5" style={{
              background: (sellerData && isKycVerified) ? '#dcfce7' : (sellerData && !isKycVerified) ? '#fee2e2' : verifyError ? '#fee2e2' : (isDark ? 'var(--color-card)' : '#ffffff'),
              borderColor: (sellerData && isKycVerified) ? '#86efac' : (sellerData && !isKycVerified) ? '#fca5a5' : verifyError ? '#fca5a5' : (isDark ? 'var(--color-border)' : '#dbe6cf')
            }}>
              <p className="mb-4 text-sm font-bold" style={{ color: (sellerData || verifyError) ? '#111827' : '#63a51f' }}>Verification Result</p>
              <div className="flex items-center gap-2">
                {sellerData && isKycVerified ? (
                  <><CheckCircle size={22} color="#111827" /><span className="text-2xl font-extrabold md:text-3xl" style={{ color: '#111827' }}>Verified Seller</span></>
                ) : sellerData && !isKycVerified ? (
                  <><XCircle size={22} color="#111827" /><span className="text-2xl font-extrabold md:text-3xl" style={{ color: '#111827' }}>Not Verified</span></>
                ) : verifyError ? (
                  <><XCircle size={22} color="#111827" /><span className="text-2xl font-extrabold md:text-3xl" style={{ color: '#111827' }}>Not Verified</span></>
                ) : (
                  <><CheckCircle size={22} color="#63a51f" /><span className="text-2xl font-extrabold md:text-3xl" style={{ color: '#63a51f' }}>Enter Client ID to Check</span></>
                )}
              </div>

              {sellerData && isKycVerified ? (
                <>
                  {sellerData.public_badge?.image && (
                    <div className="mt-4 flex items-center gap-3 rounded-lg border px-3 py-2" style={{ borderColor: '#bbf7d0', background: 'rgba(255,255,255,0.72)' }}>
                      <img src={sellerData.public_badge.image} alt={sellerData.public_badge.label || 'Seller badge'} className="h-12 w-12 object-contain" />
                      <div>
                        <p className="text-xs" style={{ color: '#6b7280' }}>Seller Badge</p>
                        <p className="text-sm font-bold" style={{ color: '#111827' }}>{sellerData.public_badge.label || 'Verified Seller'}</p>
                      </div>
                    </div>
                  )}

                  <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
                    <div><p className="text-xs" style={{ color: isDark ? 'var(--text-muted)' : '#6b7c9b' }}>Seller Name</p><p className="text-sm font-bold" style={{ color: isDark ? 'var(--text-primary)' : '#1a2744' }}>{sellerData.business_name || sellerData.name}</p></div>
                    <div><p className="text-xs" style={{ color: isDark ? 'var(--text-muted)' : '#6b7c9b' }}>Client ID</p><p className="text-sm font-bold" style={{ color: isDark ? 'var(--text-primary)' : '#1a2744' }}>{sellerData.client_id}</p></div>
                    <div><p className="text-xs" style={{ color: isDark ? 'var(--text-muted)' : '#6b7c9b' }}>Status</p><p className="text-sm font-bold" style={{ color: '#111827' }}>Verified</p></div>
                    <div><p className="text-xs" style={{ color: isDark ? 'var(--text-muted)' : '#6b7c9b' }}>Trust Score</p><p className="text-sm font-bold" style={{ color: '#111827' }}>{trustScore}%</p></div>
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
                    <div><p className="text-xs" style={{ color: '#6b7c9b' }}>Seller Phone</p><p className="text-sm font-bold" style={{ color: '#111827' }}>{sellerData.mobile || 'N/A'}</p></div>
                    <div><p className="text-xs" style={{ color: '#6b7c9b' }}>Category</p><p className="text-sm font-bold" style={{ color: '#111827' }}>{sellerData.trust_profile?.category || 'N/A'}</p></div>
                    <div><p className="text-xs" style={{ color: '#6b7c9b' }}>Total Sales</p><p className="text-sm font-bold" style={{ color: '#111827' }}>LKR {Number(sellerData.summary?.total_sales_lkr || 0).toLocaleString()}</p></div>
                    <div><p className="text-xs" style={{ color: '#6b7c9b' }}>Delivered</p><p className="text-sm font-bold" style={{ color: '#111827' }}>{sellerData.summary?.total_delivered || 0}</p></div>
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
                    <div><p className="text-xs" style={{ color: '#6b7c9b' }}>Account Age Bonus</p><p className="text-sm font-bold" style={{ color: '#111827' }}>+{sellerData.trust_profile?.account_age_bonus || 0}</p></div>
                    <div><p className="text-xs" style={{ color: '#6b7c9b' }}>Order Volume Bonus</p><p className="text-sm font-bold" style={{ color: '#111827' }}>+{sellerData.trust_profile?.order_volume_bonus || 0}</p></div>
                    <div><p className="text-xs" style={{ color: '#6b7c9b' }}>Complaint Deductions</p><p className="text-sm font-bold" style={{ color: '#111827' }}>-{sellerData.trust_profile?.complaint_deductions || 0}</p></div>
                    <div><p className="text-xs" style={{ color: '#6b7c9b' }}>Verified Complaints</p><p className="text-sm font-bold" style={{ color: '#111827' }}>{sellerData.trust_profile?.total_verified_complaints || 0}</p></div>
                  </div>

                  {!!sellerData.trust_profile?.complaint_breakdown?.length && (
                    <div className="mt-3 rounded-lg border p-3" style={{ borderColor: '#bbf7d0', background: 'rgba(255,255,255,0.72)' }}>
                      <p className="text-xs font-bold mb-1" style={{ color: '#111827' }}>Complaint Breakdown</p>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5 text-xs" style={{ color: '#374151' }}>
                        {sellerData.trust_profile.complaint_breakdown.map((item) => (
                          <div key={item.key} className="flex items-center justify-between">
                            <span>{item.label}</span>
                            <span className="font-semibold">{item.count} x -{item.deduction_per_case}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <p className="mt-4 text-xs font-semibold" style={{ color: isDark ? 'var(--text-primary)' : '#1a2744' }}>Only <span style={{ color: '#63a51f' }}>CodshipX</span> Verified Sellers Get:</p>
                  <ul className="mt-2 grid grid-cols-2 gap-1.5 text-xs" style={{ color: isDark ? 'var(--text-secondary)' : '#4a5f7a' }}>
                    {['Lower return rates', 'Customer trust & loyalty', 'Featured promotion', 'Special courier rates'].map((item) => (
                      <li key={item} className="flex items-center gap-1.5"><CheckCircle size={12} color="#63a51f" />{item}</li>
                    ))}
                  </ul>
                </>
              ) : sellerData && !isKycVerified ? (
                <>
                  <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
                    <div><p className="text-xs" style={{ color: isDark ? 'var(--text-muted)' : '#6b7c9b' }}>Seller Name</p><p className="text-sm font-bold" style={{ color: isDark ? 'var(--text-primary)' : '#1a2744' }}>{sellerData.business_name || sellerData.name}</p></div>
                    <div><p className="text-xs" style={{ color: isDark ? 'var(--text-muted)' : '#6b7c9b' }}>Client ID</p><p className="text-sm font-bold" style={{ color: isDark ? 'var(--text-primary)' : '#1a2744' }}>{sellerData.client_id}</p></div>
                    <div><p className="text-xs" style={{ color: isDark ? 'var(--text-muted)' : '#6b7c9b' }}>Status</p><p className="text-sm font-bold" style={{ color: '#111827' }}>Pending Verification</p></div>
                    <div><p className="text-xs" style={{ color: isDark ? 'var(--text-muted)' : '#6b7c9b' }}>Trust Score</p><p className="text-sm font-bold" style={{ color: '#111827' }}>{trustScore}%</p></div>
                  </div>
                  <p className="mt-3 text-xs" style={{ color: isDark ? 'var(--text-secondary)' : '#78716c' }}>This seller exists on CodshipX but has not yet completed KYC verification.</p>
                </>
              ) : (
                <>
                  <p className="mt-4 text-xs font-semibold" style={{ color: isDark ? 'var(--text-primary)' : '#1a2744' }}>Only <span style={{ color: '#63a51f' }}>CodshipX</span> Verified Sellers Get:</p>
                  <ul className="mt-2 grid grid-cols-2 gap-1.5 text-xs" style={{ color: isDark ? 'var(--text-secondary)' : '#4a5f7a' }}>
                    {['Lower return rates', 'Customer trust & loyalty', 'Featured promotion', 'Special courier rates'].map((item) => (
                      <li key={item} className="flex items-center gap-1.5"><CheckCircle size={12} color="#63a51f" />{item}</li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          </div>
        </section>

        <section id="features" className="rounded-2xl border px-4 py-8 md:px-6" style={{ background: isDark ? 'var(--color-card)' : '#ffffff', borderColor: isDark ? 'var(--color-border)' : '#e7edf3' }}>
          <h2 className="text-center text-2xl font-extrabold md:text-3xl" style={{ color: isDark ? 'var(--text-primary)' : '#0f1f3d' }}>Why Choose CodshipX?</h2>
          <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
            {WHY_CHOOSE.map((item, idx) => (
              <div
                key={item.title}
                className={`flex items-start gap-3 rounded-xl p-2 xl:rounded-none xl:p-0 ${idx < WHY_CHOOSE.length - 1 ? 'xl:border-r xl:pr-3' : ''}`}
                style={{ borderColor: isDark ? 'var(--color-border)' : '#e8eef4' }}
              >
                <span className="mt-0.5 flex h-14 w-14 shrink-0 items-center justify-center rounded-full" style={{ background: 'rgba(99,165,31,0.14)' }}>
                  {item.icon
                    ? <item.icon size={28} color="#63a51f" />
                    : <img src={item.image} alt={item.title} className="h-9 w-9 object-contain" />}
                </span>
                <div>
                  <p className="text-sm font-bold leading-tight" style={{ color: isDark ? 'var(--text-primary)' : '#1a2744' }}>{item.title}</p>
                  <p className="mt-1 text-xs leading-snug" style={{ color: isDark ? 'var(--text-secondary)' : '#4e607a' }}>{item.description}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section id="how-it-works" className="py-2">
          <p className="text-center text-sm font-bold uppercase tracking-widest" style={{ color: '#63a51f' }}>How It Works</p>
          <h2 className="mt-1 text-center text-2xl font-extrabold md:text-3xl" style={{ color: isDark ? 'var(--text-primary)' : '#0f1f3d' }}>Simple Steps to Start Selling</h2>

          <div className="relative mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {HOW_IT_WORKS.map((step, idx) => (
              <div key={step.step} className="relative rounded-xl border p-5 text-center" style={{ background: isDark ? 'var(--color-card)' : '#ffffff', borderColor: isDark ? 'var(--color-border)' : '#e6edf4' }}>
                {idx < HOW_IT_WORKS.length - 1 && (
                  <div className="absolute right-[-30px] top-[74px] z-10 hidden items-center gap-1 lg:flex">
                    <span className="h-[2px] w-6 rounded-full" style={{ background: '#63a51f' }} />
                    <ArrowRight size={16} color="#63a51f" />
                  </div>
                )}
                <span className="absolute left-4 top-4 flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold text-white" style={{ background: '#63a51f' }}>{step.step}</span>
                <img src={step.image} alt={step.title} className="mx-auto h-28 w-auto object-contain" />
                <p className="mt-3 text-base font-bold leading-tight" style={{ color: isDark ? 'var(--text-primary)' : '#10203c' }}>{step.title}</p>
                <p className="mt-1 text-xs leading-[1.4]" style={{ color: isDark ? 'var(--text-secondary)' : '#4e607a' }}>{step.description}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-[18px] px-4 py-5 md:px-8 md:py-6" style={{ background: '#001a47' }}>
          <div className="grid grid-cols-2 gap-y-4 md:grid-cols-4 md:gap-0">
            {[
              { icon: Users, label: 'Orders Processed', value: '100,000+' },
              { icon: Package, label: 'Active Sellers', value: '500+' },
              { icon: CheckCircle, label: 'Delivery Success', value: '95%' },
              { icon: Truck, label: 'Customer Support', value: '24/7' },
            ].map(({ icon: Icon, label, value }, i) => (
              <div key={label} className="flex items-center gap-3 rounded-lg px-3 py-2 md:justify-center md:px-6" style={{ borderRight: i < 3 ? '1px solid rgba(255,255,255,0.18)' : 'none' }}>
                <Icon size={28} color="#ffffff" strokeWidth={2.1} />
                <div>
                  <p className="text-[18px] font-extrabold leading-tight md:text-[20px]" style={{ color: '#ffffff' }}>{value}</p>
                  <p className="text-[11px] md:text-[12px]" style={{ color: '#d2def0' }}>{label}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section id="contact" className="overflow-hidden rounded-[18px] border" style={{ borderColor: isDark ? 'var(--color-border)' : '#dfe9cf', background: isDark ? 'var(--color-surface)' : '#f6faef' }}>
          <div className="grid items-center md:grid-cols-[0.86fr_1.14fr]">
            <div className="px-5 pt-6 md:px-8 md:py-4">
              <img src={CTA_VAN} alt="CodshipX van" className="h-40 w-full object-contain md:h-[168px]" />
            </div>
            <div className="px-6 py-7 md:px-8 md:py-8">
              <h3 className="text-[26px] font-bold leading-[1.15] md:text-[24px] lg:text-[26px]" style={{ color: isDark ? 'var(--text-primary)' : '#10203c' }}>{cms.home_cta_title || 'Ready to Grow Your COD Business?'}</h3>
              <p className="mt-2 max-w-[470px] text-[14px] leading-relaxed md:text-[15px]" style={{ color: isDark ? 'var(--text-secondary)' : '#4e607a' }}>
                {cms.home_cta_subtitle || 'Join thousands of successful sellers who trust CodshipX for secure deliveries and better profits.'}
              </p>
              <Link to="/register" className="mt-5 inline-flex items-center gap-2 rounded-lg px-6 py-3 text-[15px] font-bold text-white" style={{ background: '#63a51f' }}>
                {cms.home_cta_button_text || 'Join CodshipX Now'} <ArrowRight size={16} />
              </Link>
            </div>
          </div>
        </section>
      </main>

      <PublicSiteFooter cms={cms} />
    </div>
  )
}
