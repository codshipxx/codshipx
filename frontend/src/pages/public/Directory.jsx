import { useEffect, useMemo, useState } from 'react'
import {
  CheckCircle2,
  Filter,
  MapPin,
  Package,
  Search,
  ShieldCheck,
  Star,
  Truck,
  Users,
} from 'lucide-react'
import api from '@/utils/api'
import PublicSiteNavbar from '@/components/layout/PublicSiteNavbar'
import PublicSiteFooter from '@/components/layout/PublicSiteFooter'


const BADGE_STYLES = {
  elite: { text: 'Elite', color: '#b7791f', bg: 'rgba(246,173,85,0.18)' },
  top_seller: { text: 'Top Seller', color: '#5d9a1d', bg: 'rgba(99,165,31,0.16)' },
  trusted: { text: 'Trusted', color: '#0f7f5f', bg: 'rgba(16,185,129,0.16)' },
  verified: { text: 'Verified', color: '#1e88c8', bg: 'rgba(56,189,248,0.16)' },
}

function SellerCard({ seller }) {
  const badge = BADGE_STYLES[seller.badge_level] || BADGE_STYLES.verified
  const name = seller.business_name || seller.seller_name || 'Seller'
  const initials = name.charAt(0).toUpperCase()
  const deliveryRate = Number(seller.delivery_rate || seller.score?.delivery_rate || 0)
  const totalOrders = Number(seller.total_orders || 0)
  const rating = Math.max(0, Math.min(5, Math.round(Number(seller.score || 0) / 20)))

  return (
    <article className="rounded-2xl border p-4 transition-all hover:-translate-y-0.5" style={{ borderColor: '#e5ecf3', background: '#ffffff' }}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl text-white font-bold" style={{ background: 'linear-gradient(135deg,#0f2345,#63a51f)' }}>
            {initials}
          </div>
          <div className="min-w-0">
            <h3 className="truncate text-sm font-bold" style={{ color: '#10203c' }}>{name}</h3>
            {seller.district && (
              <p className="mt-0.5 text-xs flex items-center gap-1" style={{ color: '#5f7089' }}>
                <MapPin size={10} /> {seller.district}
              </p>
            )}
          </div>
        </div>
        <span className="rounded-full px-2.5 py-1 text-xs font-semibold" style={{ background: badge.bg, color: badge.color }}>
          {badge.text}
        </span>
      </div>

      <div className="mt-4 grid grid-cols-3 gap-2">
        <div className="rounded-lg p-2 text-center" style={{ background: '#f4f8ff' }}>
          <p className="text-sm font-extrabold" style={{ color: '#63a51f' }}>{deliveryRate.toFixed(0)}%</p>
          <p className="text-[11px]" style={{ color: '#5f7089' }}>Delivery</p>
        </div>
        <div className="rounded-lg p-2 text-center" style={{ background: '#f4f8ff' }}>
          <p className="text-sm font-extrabold" style={{ color: '#1e88c8' }}>{Number(seller.score || 0).toFixed(0)}</p>
          <p className="text-[11px]" style={{ color: '#5f7089' }}>Score</p>
        </div>
        <div className="rounded-lg p-2 text-center" style={{ background: '#f4f8ff' }}>
          <p className="text-sm font-extrabold" style={{ color: '#0f2345' }}>{totalOrders}</p>
          <p className="text-[11px]" style={{ color: '#5f7089' }}>Orders</p>
        </div>
      </div>

      <div className="mt-3 flex items-center gap-1">
        {[...Array(5)].map((_, i) => (
          <Star key={i} size={12} className={i < rating ? 'fill-amber-400 text-amber-400' : 'text-slate-300'} />
        ))}
      </div>
    </article>
  )
}

export default function Directory() {
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [district, setDistrict] = useState('All')
  const [sellers, setSellers] = useState([])

  useEffect(() => {
    let active = true
    setLoading(true)
    api.get('/directory')
      .then((res) => {
        if (!active) return
        const payload = res.data || {}
        const rows = Array.isArray(payload.data) ? payload.data : (Array.isArray(payload) ? payload : [])
        setSellers(rows)
        setError('')
      })
      .catch(() => {
        if (!active) return
        setError('Failed to load sellers. Please try again.')
      })
      .finally(() => {
        if (!active) return
        setLoading(false)
      })
    return () => { active = false }
  }, [])

  const districts = useMemo(() => {
    const values = new Set(['All'])
    sellers.forEach((s) => {
      if (s.district) values.add(s.district)
    })
    return Array.from(values)
  }, [sellers])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return sellers.filter((s) => {
      const name = (s.business_name || s.seller_name || '').toLowerCase()
      const byText = !q || name.includes(q)
      const byDistrict = district === 'All' || s.district === district
      return byText && byDistrict
    })
  }, [sellers, query, district])

  return (
    <div className="min-h-screen" style={{ background: '#f7f9fc' }}>
      <PublicSiteNavbar />

      <section className="border-b" style={{ borderColor: '#e9eef3', background: '#f2f6fb' }}>
        <div className="mx-auto w-full max-w-none px-4 py-8 md:px-6 lg:px-12">
          <p className="inline-flex items-center gap-2 text-sm font-semibold" style={{ color: '#1a2744' }}>
            <CheckCircle2 size={16} color="#63a51f" /> Verified Sellers. Trusted Delivery.
          </p>
          <h1 className="mt-2 text-3xl font-extrabold leading-tight sm:text-4xl lg:text-5xl" style={{ color: '#0f1f3d' }}>
            Seller Guide & Directory
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed sm:text-base" style={{ color: '#4e607a' }}>
            Find verified COD sellers with trusted delivery performance, transparent scores, and district-wide availability.
          </p>

          <div className="mt-5 grid gap-3 sm:grid-cols-[1fr_auto]">
            <div className="flex items-center gap-2 rounded-xl border bg-white px-3" style={{ borderColor: '#d9e3ed' }}>
              <Search size={16} color="#5f7089" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search seller name"
                className="h-11 w-full border-0 bg-transparent text-sm outline-none"
              />
            </div>
            <div className="flex items-center gap-2 rounded-xl border bg-white px-3" style={{ borderColor: '#d9e3ed' }}>
              <Filter size={16} color="#5f7089" />
              <select value={district} onChange={(e) => setDistrict(e.target.value)} className="h-11 bg-transparent text-sm outline-none">
                {districts.map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl bg-white p-3" style={{ border: '1px solid #e5ecf3' }}>
              <div className="flex items-center gap-2"><Users size={16} color="#63a51f" /><p className="text-xs" style={{ color: '#5f7089' }}>Verified Sellers</p></div>
              <p className="mt-1 text-lg font-extrabold" style={{ color: '#10203c' }}>{sellers.length}+</p>
            </div>
            <div className="rounded-xl bg-white p-3" style={{ border: '1px solid #e5ecf3' }}>
              <div className="flex items-center gap-2"><Package size={16} color="#1e88c8" /><p className="text-xs" style={{ color: '#5f7089' }}>Orders Processed</p></div>
              <p className="mt-1 text-lg font-extrabold" style={{ color: '#10203c' }}>10,000+</p>
            </div>
            <div className="rounded-xl bg-white p-3" style={{ border: '1px solid #e5ecf3' }}>
              <div className="flex items-center gap-2"><Truck size={16} color="#63a51f" /><p className="text-xs" style={{ color: '#5f7089' }}>Delivery Success</p></div>
              <p className="mt-1 text-lg font-extrabold" style={{ color: '#10203c' }}>95%</p>
            </div>
            <div className="rounded-xl bg-white p-3" style={{ border: '1px solid #e5ecf3' }}>
              <div className="flex items-center gap-2"><ShieldCheck size={16} color="#1e88c8" /><p className="text-xs" style={{ color: '#5f7089' }}>Trusted Network</p></div>
              <p className="mt-1 text-lg font-extrabold" style={{ color: '#10203c' }}>Islandwide</p>
            </div>
          </div>
        </div>
      </section>

      <main className="mx-auto w-full max-w-none px-4 py-7 md:px-6 lg:px-12">
        {error && (
          <div className="rounded-xl border px-4 py-3 text-sm" style={{ borderColor: '#f3c5c5', background: '#fff6f6', color: '#b43030' }}>
            {error}
          </div>
        )}

        {loading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {[...Array(8)].map((_, i) => (
              <div key={i} className="h-52 animate-pulse rounded-2xl" style={{ background: '#eaf0f6' }} />
            ))}
          </div>
        ) : (
          <>
            <div className="mb-4 text-sm" style={{ color: '#5f7089' }}>
              Showing <span className="font-bold" style={{ color: '#10203c' }}>{filtered.length}</span> seller(s)
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {filtered.map((seller) => (
                <SellerCard key={seller.id || `${seller.business_name}-${seller.client_id || Math.random()}`} seller={seller} />
              ))}
            </div>
            {!filtered.length && (
              <div className="rounded-xl border p-6 text-center" style={{ borderColor: '#e5ecf3', background: '#ffffff' }}>
                <p className="text-base font-semibold" style={{ color: '#10203c' }}>No sellers found</p>
                <p className="mt-1 text-sm" style={{ color: '#5f7089' }}>Try a different search keyword or district filter.</p>
              </div>
            )}
          </>
        )}
      </main>

      <PublicSiteFooter />
    </div>
  )
}
