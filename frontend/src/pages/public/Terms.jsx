import { motion } from 'framer-motion'
import { Link } from 'react-router-dom'
import { FileText, Shield, AlertTriangle, Lock, RotateCcw } from 'lucide-react'
import Navbar from '@/components/layout/Navbar'
import Footer from '@/components/layout/Footer'

const sections = [
  { n: '1', title: 'Agreement', body: 'By accessing or using CodshipX, you agree to be bound by these Terms & Conditions. If you do not agree, please discontinue use immediately.' },
  { n: '2', title: 'Definitions', body: 'Platform refers to the CodshipX system. Company refers to Captain Ceylon (Pvt) Ltd. User/Seller refers to any registered user. Credits are prepaid units used to access platform services.' },
  { n: '3', title: 'Nature of Service', body: 'CodshipX provides courier integration, order management, CRM, and analytics tools for COD sellers in Sri Lanka. CodshipX is not a seller, courier, or payment handler.' },
  { n: '4', title: 'Account Registration', body: 'Users must provide accurate, truthful information during registration. CodshipX reserves the right to approve or reject any registration. You are responsible for maintaining the security of your account credentials.' },
  { n: '5', title: 'Credit System', body: 'Trial credits are valid for 7 days. Purchased credits are valid for 90 days. Credits are non-transferable between accounts and non-refundable after use or expiry. Each order creation deducts 1 credit.' },
  { n: '6', title: 'Acceptable Use', body: 'Users must not engage in fraud, misuse, illegal activities, or misleading practices on the platform. Violation may result in immediate account suspension without refund.' },
  { n: '7', title: 'Seller Responsibility', body: 'The seller is fully responsible for product quality, accuracy, packaging, and customer handling. CodshipX bears no responsibility for product-related disputes between sellers and customers.' },
  { n: '8', title: 'COD Risk & Fake Customers', body: 'CodshipX does not guarantee protection from fake customers or fraudulent orders. The seller accepts all COD-related risks. Accounts with high fake order rates may be suspended.' },
  { n: '9', title: 'Courier Disclaimer', body: 'CodshipX integrates third-party courier services and is not liable for delays, damages, or lost shipments. Courier-related issues must be resolved directly with the courier provider.' },
  { n: '10', title: 'Account Suspension', body: 'Accounts may be suspended or terminated for high return rates, fraud, or policy violations without refund of remaining credits.' },
  { n: '11', title: 'Intellectual Property', body: 'All content, branding, and software belong to CodshipX / Captain Ceylon (Pvt) Ltd and cannot be used, copied, or distributed without written permission.' },
  { n: '12', title: 'Limitation of Liability', body: 'CodshipX is not liable for business losses, customer disputes, or courier-related issues. Our maximum liability is limited to the value of unused credits in your account.' },
  { n: '13', title: 'Indemnification', body: 'Users agree to indemnify and hold harmless CodshipX against any claims, damages, or expenses resulting from misuse of the platform or violations of these terms.' },
  { n: '14', title: 'Termination', body: 'CodshipX may terminate accounts without prior notice for violations of these terms. Upon termination, unused credits may be forfeited.' },
  { n: '15', title: 'Changes to Terms', body: 'Terms may be updated at any time. Continued use of the platform after changes are published constitutes acceptance of the updated terms.' },
  { n: '16', title: 'Governing Law', body: 'These terms are governed by the laws of Sri Lanka. Any disputes shall be subject to the exclusive jurisdiction of the courts of Sri Lanka.' },
  { n: '17', title: 'Contact', body: null, isContact: true },
]

export default function Terms() {
  return (
    <div className="min-h-screen flex flex-col" style={{ background: 'var(--color-bg)' }}>
      <div className="relative z-10 flex-1">
        <Navbar />
        <div className="max-w-4xl mx-auto px-4 pt-28 pb-20">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>

            {/* Header */}
            <div className="text-center mb-12">
              <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl mb-4"
                style={{ background: 'rgba(152,204,64,0.12)', border: '1px solid rgba(152,204,64,0.25)' }}>
                <FileText size={28} style={{ color: '#98CC40' }} />
              </div>
              <h1 className="text-3xl sm:text-4xl font-bold text-white mb-2">Terms & Conditions</h1>
              <p className="text-slate-500 text-sm">Last Updated: 22/04/2025 · CodshipX (Brand of Captain Ceylon (Pvt) Ltd)</p>
              <div className="flex items-center justify-center gap-2 mt-4 px-4 py-2 rounded-full w-fit mx-auto"
                style={{ background: 'rgba(245,158,11,0.08)', border: '1px solid rgba(245,158,11,0.2)' }}>
                <AlertTriangle size={13} className="text-amber-400" />
                <span className="text-amber-300 text-xs">Please read carefully before using the platform</span>
              </div>
            </div>

            {/* Sections */}
            <div className="space-y-4">
              {sections.map(({ n, title, body, isContact }) => (
                <motion.div key={n}
                  initial={{ opacity: 0, y: 10 }} whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }} transition={{ duration: 0.3 }}
                  className="rounded-xl p-5"
                  style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
                  <div className="flex items-start gap-3">
                    <span className="flex-shrink-0 w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold"
                      style={{ background: 'rgba(152,204,64,0.15)', color: '#98CC40' }}>{n}</span>
                    <div>
                      <h3 className="text-white font-semibold text-sm mb-1.5">{title}</h3>
                      {isContact ? (
                        <div className="text-slate-400 text-sm space-y-1">
                          <p>Captain Ceylon (Pvt) Ltd</p>
                          <p>No:199, Koralawella Road, Moratuwa</p>
                          <p>Email: <span className="text-white">support@codshipx.com</span></p>
                        </div>
                      ) : (
                        <p className="text-slate-400 text-sm leading-relaxed">{body}</p>
                      )}
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>

            {/* Related links */}
            <div className="mt-10 flex flex-wrap gap-3 justify-center">
              {[
                { to: '/privacy',       label: 'Privacy Policy',     icon: Lock,      color: '#38bdf8' },
                { to: '/refund-policy', label: 'Refund Policy',      icon: RotateCcw, color: '#34d399' },
                { to: '/',              label: '← Back to Home',     icon: Shield,    color: '#98CC40' },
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
