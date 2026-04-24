import { motion } from 'framer-motion'
import { Link } from 'react-router-dom'
import { RotateCcw, FileText, Lock, Shield } from 'lucide-react'
import Navbar from '@/components/layout/Navbar'
import Footer from '@/components/layout/Footer'

const sections = [
  { n: '1', title: 'Introduction', body: 'CodshipX is a COD logistics and order management platform operated by Captain Ceylon (Pvt) Ltd. By using our platform, you agree to this Refund & Return Policy.' },
  { n: '2', title: 'Platform Role', body: 'CodshipX acts only as a technology platform and courier integration provider. We are not a seller, courier, or payment handler. All product-related returns are between the seller and customer.' },
  { n: '3', title: 'Refund Eligibility', body: 'Refunds apply only to platform services such as credits in cases of system failure, duplicate payment, or verified technical issues. Requests must be submitted within 7 days with payment proof.' },
  { n: '4', title: 'Non-Refundable Items', items: ['Used credits for completed or delivered orders', 'Activated credit packages', 'Expired credits (trial: 7 days, purchased: 90 days)', 'Third-party courier charges', 'Accounts suspended for policy violations'] },
  { n: '5', title: 'Credit Validity', body: 'Trial credits are valid for 7 days from assignment. Purchased credits are valid for 90 days from purchase date. Expired credits are non-refundable under any circumstances.' },
  { n: '6', title: 'Courier Return Charges', body: 'Courier return charges will NOT be applied to sellers as per CodshipX policy. This is a key benefit of using our platform.' },
  { n: '7', title: 'Product Returns', body: 'All product returns must be handled directly between the seller and customer. CodshipX holds no responsibility for product condition, return logistics, or customer disputes.' },
  { n: '8', title: 'Seller Responsibility', body: 'The seller is responsible for product quality, accuracy, packaging, and customer handling. CodshipX is not liable for any losses arising from seller-customer disputes.' },
  { n: '9', title: 'Fake Customer Disclaimer', body: 'CodshipX does not guarantee protection from fake customers and is not responsible for losses arising from fraudulent orders. Sellers accept all COD-related risks.' },
  { n: '10', title: 'Courier Damage Disclaimer', body: 'CodshipX is not responsible for damaged, lost, or delayed shipments handled by courier partners. Such issues must be resolved directly with the courier.' },
  { n: '11', title: 'Return Rate Monitoring', body: 'Accounts with consistently high return rates may be suspended or terminated without refund of remaining credits, as per our platform quality standards.' },
  { n: '12', title: 'Refund Requests', body: 'Submit your refund request to support@codshipx.com with payment proof and account details. Review takes up to 3 business days.' },
  { n: '13', title: 'Refund Processing', body: 'Approved refunds are processed within 7 business days via bank transfer or the original payment method.' },
  { n: '14', title: 'Service Modification', body: 'CodshipX may modify or discontinue services at any time. Partial refunds may apply for unused credits in such cases, at our discretion.' },
  { n: '15', title: 'Changes to Policy', body: 'This policy may be updated at any time. Changes will be published on our website. Continued use constitutes acceptance.' },
  { n: '16', title: 'Contact', isContact: true },
]

export default function RefundPolicy() {
  return (
    <div className="min-h-screen flex flex-col" style={{ background: 'var(--color-bg)' }}>
      <div className="relative z-10 flex-1">
        <Navbar />
        <div className="max-w-4xl mx-auto px-4 pt-28 pb-20">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>

            <div className="text-center mb-12">
              <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl mb-4"
                style={{ background: 'rgba(52,211,153,0.12)', border: '1px solid rgba(52,211,153,0.25)' }}>
                <RotateCcw size={28} style={{ color: '#34d399' }} />
              </div>
              <h1 className="text-3xl sm:text-4xl font-bold text-white mb-2">Refund & Return Policy</h1>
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
                      style={{ background: 'rgba(52,211,153,0.15)', color: '#34d399' }}>{n}</span>
                    <div className="flex-1">
                      <h3 className="text-white font-semibold text-sm mb-1.5">{title}</h3>
                      {isContact ? (
                        <div className="text-slate-400 text-sm space-y-1">
                          <p>Captain Ceylon (Pvt) Ltd</p>
                          <p>No:199, Koralawella Road, Moratuwa</p>
                          <p>Email: <span className="text-white">support@codshipx.com</span></p>
                          <p className="text-slate-500 text-xs mt-1">Response time: 1–3 business days</p>
                        </div>
                      ) : items ? (
                        <ul className="space-y-1.5">
                          {items.map((item, i) => (
                            <li key={i} className="flex items-start gap-2 text-slate-400 text-sm">
                              <span className="w-1.5 h-1.5 rounded-full mt-1.5 flex-shrink-0" style={{ background: '#34d399' }} />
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
                { to: '/terms',   label: 'Terms & Conditions', icon: FileText, color: '#98CC40' },
                { to: '/privacy', label: 'Privacy Policy',     icon: Lock,     color: '#38bdf8' },
                { to: '/',        label: '← Back to Home',     icon: Shield,   color: '#34d399' },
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
