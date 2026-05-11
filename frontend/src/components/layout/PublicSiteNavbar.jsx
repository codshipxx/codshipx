import PublicNavbar from '@/components/layout/PublicNavbar'

export const PUBLIC_NAV_LINKS = [
  { to: '/', label: 'Home' },
  { to: '/#how-it-works', label: 'How It Works' },
  { to: '/#features', label: 'Features' },
  { to: '/about', label: 'About Us' },
  { to: '/#contact', label: 'Contact' },
]

export default function PublicSiteNavbar() {
  return <PublicNavbar navLinks={PUBLIC_NAV_LINKS} logoSrc="/Symbol/public-logo-crisp.png" />
}
