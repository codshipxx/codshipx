import { Link } from 'react-router-dom'
import { Facebook, Instagram, Mail, MapPin, MessageCircle, Music2, Phone, Youtube } from 'lucide-react'

const DEFAULT_FOOTER_LINKS = [
  { to: '/', label: 'Home' },
  { to: '#how-it-works', label: 'How It Works' },
  { to: '#features', label: 'Features' },
  { to: '#pricing', label: 'Pricing' },
  { to: '/about', label: 'About Us' },
  { to: '#contact', label: 'Contact' },
]

const DEFAULT_SUPPORT_LINKS = [
  { to: '/support', label: 'Help Center' },
  { to: '/directory', label: 'Seller Guide' },
  { to: '/terms', label: 'Terms & Conditions' },
  { to: '/privacy', label: 'Privacy Policy' },
  { to: '/refund-policy', label: 'Return Policy' },
]

export default function PublicFooter({
  logoSrc = '/logo.png',
  cms = {},
  footerLinks = DEFAULT_FOOTER_LINKS,
  supportLinks = DEFAULT_SUPPORT_LINKS,
}) {
  return (
    <footer id="contact" className="mt-0 w-full" style={{ background: '#001a47' }}>
      <div className="mx-auto w-full max-w-none px-4 py-0 md:px-6 lg:px-12">
        <div className="grid gap-0 border-t border-white/10 md:grid-cols-2 lg:grid-cols-[1.15fr_0.8fr_0.9fr_1fr_1.15fr]">
          <div className="px-4 py-7 lg:border-r lg:border-white/10 lg:px-6">
            <img src={logoSrc} alt="CodshipX" className="h-10 w-auto md:h-11" />
            <p className="mt-1 text-[11px] font-semibold leading-tight" style={{ color: '#9db4d0' }}>Verified Sellers. Trusted Delivery.</p>
            <p className="mt-2 max-w-[220px] text-[13px] leading-[1.5]" style={{ color: '#c3d1e6' }}>
              {cms.home_footer_brand_text || 'Sri Lanka\'s most trusted COD ecosystem for smart sellers.'}
            </p>
            <div className="mt-4 flex gap-2">
              {[
                { icon: Facebook },
                { icon: Music2 },
                { icon: Youtube },
                { icon: Instagram },
                { icon: MessageCircle },
              ].map(({ icon: SIcon }, i) => (
                <a key={i} href="#contact" className="flex h-8 w-8 items-center justify-center rounded-full" style={{ color: '#d2def0', border: '1px solid rgba(210,222,240,0.28)' }}>
                  <SIcon size={13} />
                </a>
              ))}
            </div>
          </div>

          <div className="px-4 py-7 lg:border-r lg:border-white/10 lg:px-6">
            <p className="text-[15px] font-bold text-white">Quick Links</p>
            <ul className="mt-3 space-y-1 text-[13px]" style={{ color: '#d2def0' }}>
              {footerLinks.map((item) => (
                <li key={item.label}>
                  {item.to.startsWith('#')
                    ? <a href={item.to} className="hover:text-white">{item.label}</a>
                    : <Link to={item.to} className="hover:text-white">{item.label}</Link>}
                </li>
              ))}
            </ul>
          </div>

          <div className="px-4 py-7 lg:border-r lg:border-white/10 lg:px-6">
            <p className="text-[15px] font-bold text-white">Support</p>
            <ul className="mt-3 space-y-1 text-[13px]" style={{ color: '#d2def0' }}>
              {supportLinks.map((item) => (
                <li key={item.label}><Link to={item.to} className="hover:text-white">{item.label}</Link></li>
              ))}
            </ul>
          </div>

          <div className="px-4 py-7 lg:border-r lg:border-white/10 lg:px-6">
            <p className="text-[15px] font-bold text-white">Contact Us</p>
            <div className="mt-3 space-y-2 text-[13px] leading-[1.5]" style={{ color: '#d2def0' }}>
              <p className="flex items-center gap-2"><Phone size={13} className="shrink-0" />{cms.home_contact_phone || '+94 117 228 338'}</p>
              <p className="flex items-center gap-2"><Mail size={13} className="shrink-0" />{cms.home_contact_email || 'support@codshipx.com'}</p>
              <p className="flex items-start gap-2"><MapPin size={13} className="mt-0.5 shrink-0" />{cms.home_contact_address || '199, Koralawella Road, Moratuwa, Sri Lanka'}</p>
            </div>
          </div>

          <div className="px-4 py-7 lg:px-6">
            <p className="text-[15px] font-bold text-white">Stay Connected</p>
            <p className="mt-2 max-w-[220px] text-[13px] leading-[1.5]" style={{ color: '#d2def0' }}>Subscribe to get updates, tips and offers.</p>
            <div className="mt-4 flex max-w-[280px] overflow-hidden rounded-md bg-white">
              <input type="email" className="h-10 min-w-0 flex-1 border-0 px-3 text-[13px] outline-none" placeholder={cms.home_newsletter_placeholder || 'Enter your email'} />
              <button type="button" className="h-10 shrink-0 px-4 text-[13px] font-bold text-white" style={{ background: '#63a51f' }}>
                {cms.home_newsletter_button || 'Subscribe'}
              </button>
            </div>
          </div>
        </div>

        <div className="border-t border-white/10 py-4 text-center text-[12px]" style={{ color: '#92a6c4' }}>
          © {new Date().getFullYear()} CodshipX. All Rights Reserved.
        </div>
      </div>
    </footer>
  )
}
