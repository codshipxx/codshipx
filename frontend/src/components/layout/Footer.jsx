import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Shield, FileText, RotateCcw, Lock, Mail, MapPin, Globe, ArrowUpRight } from 'lucide-react'

const FOOTER_LINKS = {
  Platform: [
    { to: '/directory', label: 'Seller Directory' },
    { to: '/register',  label: 'Become a Seller' },
    { to: '/login',     label: 'Sign In' },
    { to: '/about',     label: 'About Us' },
  ],
  Legal: [
    { to: '/terms',         label: 'Terms & Conditions', icon: FileText },
    { to: '/privacy',       label: 'Privacy Policy',     icon: Lock },
    { to: '/refund-policy', label: 'Refund Policy',      icon: RotateCcw },
  ],
}

export default function Footer() {
  return (
    <footer style={{ background: 'rgba(4,10,22,0.98)', borderTop: '1px solid rgba(152,204,64,0.12)' }}>
      <div className="max-w-6xl mx-auto px-4 py-16">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-10 mb-12">

          {/* Brand */}
          <div className="md:col-span-2">
            <div className="flex items-center gap-2 mb-4">
              <img src="/logo.png" alt="CODShipX" className="h-10 w-auto object-contain"
                onError={e => { e.currentTarget.style.display = 'none' }} />
              <span className="text-xl font-bold" style={{ color: '#98CC40' }}>
                COD<span className="text-white">ShipX</span>
              </span>
            </div>
            <p className="text-slate-400 text-sm leading-relaxed mb-5 max-w-xs">
              Sri Lanka's first verified COD seller ecosystem. Real performance data, transparent scoring, and professional logistics integration.
            </p>
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <MapPin size={12} style={{ color: '#98CC40' }} />
                No:199, Koralawella Road, Moratuwa
              </div>
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <Mail size={12} style={{ color: '#98CC40' }} />
                support@codshipx.com
              </div>
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <Globe size={12} style={{ color: '#98CC40' }} />
                codshipx.com
              </div>
            </div>
          </div>

          {/* Platform links */}
          <div>
            <h4 className="text-white font-semibold text-sm mb-4 flex items-center gap-2">
              <span className="w-4 h-0.5 rounded-full" style={{ background: '#98CC40' }} />
              Platform
            </h4>
            <ul className="space-y-2.5">
              {FOOTER_LINKS.Platform.map(({ to, label }) => (
                <li key={to}>
                  <Link to={to}
                    className="text-sm text-slate-400 hover:text-white transition-colors flex items-center gap-1.5 group">
                    <ArrowUpRight size={12} className="opacity-0 group-hover:opacity-100 transition-opacity" style={{ color: '#98CC40' }} />
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Legal links */}
          <div>
            <h4 className="text-white font-semibold text-sm mb-4 flex items-center gap-2">
              <span className="w-4 h-0.5 rounded-full" style={{ background: '#38bdf8' }} />
              Legal
            </h4>
            <ul className="space-y-2.5">
              {FOOTER_LINKS.Legal.map(({ to, label, icon: Icon }) => (
                <li key={to}>
                  <Link to={to}
                    className="text-sm text-slate-400 hover:text-white transition-colors flex items-center gap-1.5 group">
                    <Icon size={12} className="flex-shrink-0 opacity-60 group-hover:opacity-100 transition-opacity" style={{ color: '#38bdf8' }} />
                    {label}
                  </Link>
                </li>
              ))}
            </ul>

            {/* Trust badges */}
            <div className="mt-6 space-y-2">
              {['KYC Verified Sellers', 'SSL Secured', '25 Districts'].map((badge) => (
                <div key={badge} className="flex items-center gap-1.5">
                  <Shield size={10} style={{ color: '#98CC40' }} />
                  <span className="text-xs text-slate-500">{badge}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="pt-8 border-t border-white/5 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="text-xs text-slate-600">
            © {new Date().getFullYear()} Captain Ceylon (Pvt) Ltd. All rights reserved. CODShipX is a registered brand.
          </p>
          <div className="flex items-center gap-4">
            {FOOTER_LINKS.Legal.map(({ to, label }) => (
              <Link key={to} to={to} className="text-xs text-slate-600 hover:text-slate-400 transition-colors">
                {label}
              </Link>
            ))}
          </div>
        </div>
      </div>
    </footer>
  )
}
