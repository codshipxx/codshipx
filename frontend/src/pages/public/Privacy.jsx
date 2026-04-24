import { motion } from 'framer-motion'
import { Link } from 'react-router-dom'
import { Lock, FileText, RotateCcw, Shield } from 'lucide-react'
import Navbar from '@/components/layout/Navbar'
import Footer from '@/components/layout/Footer'

const sections = [
  { n: '1', title: 'Introduction', body: 'CodshipX (we, our, us) is a brand operated under Captain Ceylon (Pvt) Ltd. We are committed to protecting your personal information and your right to privacy. This Privacy Policy explains how we collect, use, disclose, and safeguard your information when you use our platform.' },
  { n: '2', title: 'Information We Collect', items: ['Personal: Full Name, Phone Number, WhatsApp Number, Email Address, Business Name, Business URL, Address', 'Business: Monthly order volume, courier usage details, payment preferences', 'Automatically: IP address, device information, browser type, cookies and tracking data'] },
  { n: '3', title: 'How We Use Your Information', body: 'We use your information to create and manage accounts, provide services, verify sellers, improve platform performance, communicate with users, and run marketing activities.' },
  { n: '4', title: 'Sharing Your Information', body: 'We do not sell your personal data. We may share data with courier providers, payment processors, technology partners, and legal authorities if required by law.' },
  { n: '5', title: 'Data Protection & Security', body: 'We use secure servers, SSL encryption, restricted access controls, and monitoring systems to protect your data. Passwords are hashed and never stored in plain text.' },
  { n: '6', title: 'Cookies & Tracking Technologies', body: 'We use cookies to improve user experience, track platform performance, and support marketing. Users can disable cookies via browser settings, though this may affect functionality.' },
  { n: '7', title: 'Your Rights', body: 'You have the right to access, correct, and delete your personal data, and to withdraw consent for marketing communications. Contact us at support@codshipx.com to exercise these rights.' },
  { n: '8', title: 'Data Retention', body: 'We retain data only as long as necessary to provide services and meet legal obligations. KYC documents are retained for a minimum of 5 years for compliance purposes.' },
  { n: '9', title: "Children's Privacy", body: 'We do not knowingly collect data from individuals under 18 years of age. If you believe a minor has provided us data, please contact us immediately.' },
  { n: '10', title: 'Third-Party Links', body: 'We are not responsible for the privacy practices of third-party websites linked from our platform. We encourage you to review their privacy policies.' },
  { n: '11', title: 'Changes to This Policy', body: 'We may update this policy periodically. Updates will be posted on this page with a revised date. Continued use of the platform constitutes acceptance.' },
  { n: '12', title: 'Contact Us', isContact: true },
]

export default function Privacy() {
  return (
    <div className="min-h-screen flex flex-col" style={{ background: 'var(--color-bg)' }}>
      <div className="relative z-10 flex-1">
        <Navbar />
        <div className="max-w-4xl mx-auto px-4 pt-28 pb-20">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>

            <div className="text-center mb-12">
              <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl mb-4"
                style={{ background: 'rgba(56,189,248,0.12)', border: '1px solid rgba(56,189,248,0.25)' }}>
                <Lock size={28} style={{ color: '#38bdf8' }} />
              </div>
              <h1 className="text-3xl sm:text-4xl font-bold text-white mb-2">Privacy Policy</h1>
              <p className="text-slate-500 text-sm">Last Updated: 22/04/2026 · CodshipX (Brand of Captain Ceylon (Pvt) Ltd)</p>
            </div>

            <div className="space-y-4">
              {sections.map(({ n, title, body, items, isContact }) => (
                <motion.div key={n}
                  initial={{ opacity: 0, y: 10 }} whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }} transition={{ duration: 0.3 }}
                  className="rounded-xl p-5"
                  style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
                  <div className="flex items-start gap-3">
                    <span className="flex-shrink-0 w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold"
                      style={{ background: 'rgba(56,189,248,0.15)', color: '#38bdf8' }}>{n}</span>
                    <div className="flex-1">
                      <h3 className="text-white font-semibold text-sm mb-1.5">{title}</h3>
                      {isContact ? (
                        <div className="text-slate-400 text-sm space-y-1">
                          <p>Captain Ceylon (Pvt) Ltd</p>
                          <p>No:199, Koralawella Road, Moratuwa</p>
                          <p>Email: <span className="text-white">support@codshipx.com</span></p>
                        </div>
                      ) : items ? (
                        <ul className="space-y-1.5">
                          {items.map((item, i) => (
                            <li key={i} className="flex items-start gap-2 text-slate-400 text-sm">
                              <span className="w-1.5 h-1.5 rounded-full mt-1.5 flex-shrink-0" style={{ background: '#38bdf8' }} />
                              {item}
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="text-slate-400 text-sm leading-relaxed">{body}</p>
                      )}
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>

            <div className="mt-10 flex flex-wrap gap-3 justify-center">
              {[
                { to: '/terms',         label: 'Terms & Conditions', icon: FileText,  color: '#98CC40' },
                { to: '/refund-policy', label: 'Refund Policy',      icon: RotateCcw, color: '#34d399' },
                { to: '/',              label: '← Back to Home',     icon: Shield,    color: '#38bdf8' },
              ].map(({ to, label, icon: Icon, color }) => (
                <Link key={to} to={to}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm transition-all"
                  style={{ color, border: `1px solid ${color}25`, background: `${color}08` }}
                  onMouseEnter={e => e.currentTarget.style.background = `${color}15`}
                  onMouseLeave={e => e.currentTarget.style.background = `${color}08`}>
                  <Icon size={13} />{label}
                </Link>
              ))}
            </div>
          </motion.div>
        </div>
      </div>
      <Footer />
    </div>
  )
}
