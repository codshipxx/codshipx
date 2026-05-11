import PublicFooter from '@/components/layout/PublicFooter'

const PUBLIC_FOOTER_LINKS = [
  { to: '/', label: 'Home' },
  { to: '/#how-it-works', label: 'How It Works' },
  { to: '/#features', label: 'Features' },
  { to: '/about', label: 'About Us' },
  { to: '/#contact', label: 'Contact' },
]

const PUBLIC_SUPPORT_LINKS = [
  { to: '/support', label: 'Help Center' },
  { to: '/directory', label: 'Seller Guide' },
  { to: '/terms', label: 'Terms & Conditions' },
  { to: '/privacy', label: 'Privacy Policy' },
  { to: '/refund-policy', label: 'Return Policy' },
]

export default function PublicSiteFooter({ cms = {} }) {
  return (
    <PublicFooter
      logoSrc="/logo.png"
      cms={cms}
      footerLinks={PUBLIC_FOOTER_LINKS}
      supportLinks={PUBLIC_SUPPORT_LINKS}
    />
  )
}
