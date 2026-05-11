import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useSelector } from 'react-redux'
import { ArrowRight, Menu, X } from 'lucide-react'

const DEFAULT_NAV_LINKS = [
  { to: '/', label: 'Home' },
  { to: '#how-it-works', label: 'How It Works' },
  { to: '#features', label: 'Features' },
  { to: '#pricing', label: 'Pricing' },
  { to: '/about', label: 'About Us' },
  { to: '#contact', label: 'Contact' },
]

const NAV_LOGO = '/Symbol/public-logo-crisp.png'

export default function PublicNavbar({ navLinks = DEFAULT_NAV_LINKS, logoSrc = NAV_LOGO }) {
  const { user } = useSelector((s) => s.auth)
  const [mobileOpen, setMobileOpen] = useState(false)
  const dashLink = user?.role === 'admin' ? '/admin' : '/seller'
  const location = useLocation()
  const navigate = useNavigate()

  // Smooth-scroll to a hash section, navigating to home first if needed
  const handleHashLink = (e, to) => {
    e.preventDefault()
    setMobileOpen(false)
    // Resolve the section id: strip leading '/' and '#'
    const hash = to.startsWith('/#') ? to.slice(1) : to  // e.g. '#how-it-works'
    const id = hash.replace('#', '')                      // e.g. 'how-it-works'

    const scrollTo = () => {
      const el = document.getElementById(id)
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }
    }

    if (location.pathname === '/') {
      scrollTo()
    } else {
      navigate('/') 
      setTimeout(scrollTo, 300)
    }
  }

  const isHashLink = (to) => to.startsWith('#') || to.startsWith('/#')

  useEffect(() => {
    const root = document.documentElement
    const previous = root.getAttribute('data-theme')
    root.setAttribute('data-theme', 'light')

    return () => {
      if (previous) {
        root.setAttribute('data-theme', previous)
      } else {
        root.removeAttribute('data-theme')
      }
    }
  }, [])

  return (
    <header className="sticky top-0 z-50 w-full" style={{ background: '#ffffff', borderBottom: '1px solid #e8edf2' }}>
      <div className="mx-auto flex h-[76px] w-full max-w-none items-center justify-between gap-4 px-4 md:h-[84px] md:px-6 lg:px-12">
        <Link to="/" className="flex items-center">
          <img src={logoSrc} alt="CodshipX" className="h-11 w-auto sm:h-12 md:h-14 lg:h-[58px]" />
        </Link>

        <nav className="hidden items-center gap-8 text-[14px] font-semibold lg:flex" style={{ color: '#1f2f49' }}>
          {navLinks.map((item) => (
            isHashLink(item.to)
              ? <a key={item.label} href={item.to} onClick={(e) => handleHashLink(e, item.to)} className="transition-colors hover:text-[#63a51f]">{item.label}</a>
              : <Link key={item.label} to={item.to} className="transition-colors hover:text-[#63a51f]">{item.label}</Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          {user ? (
            <Link to={dashLink} className="hidden rounded-lg px-4 py-2 text-sm font-bold text-white sm:inline-flex" style={{ background: '#63a51f' }}>
              Dashboard
            </Link>
          ) : (
            <>
              <Link to="/login" className="hidden rounded-lg px-4 py-2 text-sm font-bold sm:inline-flex" style={{ border: '1px solid #dbe4ec', color: '#1f2f49' }}>
                Login
              </Link>
              <Link to="/register" className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-bold text-white sm:gap-2 sm:px-4" style={{ background: '#63a51f' }}>
                <span className="hidden sm:inline">Get Started</span>
                <span className="inline sm:hidden">Join</span>
                <ArrowRight size={14} />
              </Link>
            </>
          )}

          <button onClick={() => setMobileOpen((v) => !v)} className="rounded-lg p-2 lg:hidden" style={{ color: '#1f2f49' }}>
            {mobileOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="space-y-1 border-t px-4 pb-4 pt-2 lg:hidden" style={{ borderColor: '#e8edf2', background: '#ffffff' }}>
          {navLinks.map((item) => (
            isHashLink(item.to)
              ? <a key={item.label} href={item.to} onClick={(e) => handleHashLink(e, item.to)} className="block py-2 text-sm font-medium" style={{ color: '#1f2f49' }}>{item.label}</a>
              : <Link key={item.label} to={item.to} onClick={() => setMobileOpen(false)} className="block py-2 text-sm font-medium" style={{ color: '#1f2f49' }}>{item.label}</Link>
          ))}
        </div>
      )}
    </header>
  )
}
