import { motion } from 'framer-motion'
import { Link } from 'react-router-dom'
import { Lock, FileText, CheckCircle } from 'lucide-react'
import Navbar from '@/components/layout/Navbar'

const Section = ({ title, children }) => (
  <div className="mb-8">
    <h2 className="text-lg font-bold text-white mb-3 flex items-center gap-2">
      <span className="w-1 h-5 rounded-full inline-block flex-shrink-0" style={{ background: '#38bdf8' }} />
      {title}
    </h2>
    <div className="text-slate-400 text-sm leading-relaxed space-y-3 pl-3">{children}</div>
  </div>
)

export default function Privacy() {
  return (
    <div className="min-h-screen" style={{ background: 'var(--color-bg)' }}>
      <div className="relative z-10">
        <Navbar />
        <div className="max-w-4xl mx-auto px-4 pt-28 pb-20">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
            <div className="flex items-center gap-3 mb-2">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center"
                style={{ background: 'rgba(56,189,248,0.15)', border: '1px solid rgba(56,189,248,0.3)' }}>
                <Lock size={18} style={{ color: '#38bdf8' }} />
              </div>
              <div>
                <h1 className="text-2xl sm:text-3xl font-bold font-display text-white">Privacy Policy</h1>
                <p className="text-slate-500 text-xs mt-0.5">Last updated: January 2025 · CODShipX (Pvt) Ltd</p>
              </div>
            </div>

            <div className="glass-card p-6 sm:p-8 mt-8">
              <p className="text-slate-400 text-sm leading-relaxed mb-8">
                CODShipX (Pvt) Ltd ("we", "us", "our") is committed to protecting your privacy. This Privacy Policy 
                explains how we collect, use, disclose, and safeguard your information when you use the CODShipX platform.
              </p>

              <Section title="1. Information We Collect">
                <p><strong className="text-slate-300">Personal Information:</strong></p>
                <ul className="list-disc pl-5 space-y-1">
                  <li>Full name, mobile number, and email address</li>
                  <li>National Identity Card (NIC) or Passport details for KYC</li>
                  <li>Selfie photograph for identity verification</li>
                  <li>Business name, address, and registration details</li>
                </ul>
                <p className="mt-3"><strong className="text-slate-300">Order & Transaction Data:</strong></p>
                <ul className="list-disc pl-5 space-y-1">
                  <li>Customer names, phone numbers, and delivery addresses</li>
                  <li>Order details, COD amounts, and payment slips</li>
                  <li>Credit transaction history</li>
                  <li>Courier waybill and tracking information</li>
                </ul>
                <p className="mt-3"><strong className="text-slate-300">Technical Data:</strong></p>
                <ul className="list-disc pl-5 space-y-1">
                  <li>IP address, browser type, and device information</li>
                  <li>Login timestamps and session data</li>
                  <li>API usage logs</li>
                </ul>
              </Section>

              <Section title="2. How We Use Your Information">
                <ul className="list-disc pl-5 space-y-1">
                  <li>To verify your identity and process KYC approval</li>
                  <li>To create and manage your seller account</li>
                  <li>To process orders and generate waybills</li>
                  <li>To calculate and display your seller score and badge level</li>
                  <li>To send OTP verification messages via SMS</li>
                  <li>To send order status notifications to you and your customers</li>
                  <li>To detect and prevent fraud or abuse</li>
                  <li>To improve our platform and services</li>
                  <li>To comply with legal obligations</li>
                </ul>
              </Section>

              <Section title="3. Information Sharing">
                <p>We do not sell your personal information. We may share data with:</p>
                <ul className="list-disc pl-5 space-y-1">
                  <li><strong className="text-slate-300">Courier Partners:</strong> Order and customer delivery details necessary for shipment processing</li>
                  <li><strong className="text-slate-300">SMS Providers:</strong> Mobile numbers for OTP and notification delivery</li>
                  <li><strong className="text-slate-300">Payment Processors:</strong> Transaction data for credit purchases</li>
                  <li><strong className="text-slate-300">Legal Authorities:</strong> When required by law or court order</li>
                </ul>
                <p>Customer data you enter (names, addresses, phone numbers) is used solely for order processing and is not shared with other sellers.</p>
              </Section>

              <Section title="4. Public Directory">
                <p>If you are listed in the CODShipX Verified Seller Directory, the following information is publicly visible:</p>
                <ul className="list-disc pl-5 space-y-1">
                  <li>Business name and district</li>
                  <li>Badge level and seller score</li>
                  <li>Delivery rate and order statistics</li>
                  <li>Product category</li>
                </ul>
                <p>Your personal contact details, NIC, and financial information are never publicly displayed.</p>
              </Section>

              <Section title="5. Data Security">
                <p>We implement industry-standard security measures including:</p>
                <ul className="list-disc pl-5 space-y-1">
                  <li>HTTPS encryption for all data transmission</li>
                  <li>Hashed password storage (never stored in plain text)</li>
                  <li>API token authentication via Laravel Sanctum</li>
                  <li>Restricted access to KYC documents</li>
                  <li>Regular security audits</li>
                </ul>
                <p>Despite these measures, no system is 100% secure. We encourage you to use a strong password and keep your login credentials confidential.</p>
              </Section>

              <Section title="6. Data Retention">
                <p>We retain your data for as long as your account is active or as required by law. KYC documents are retained for a minimum of 5 years for compliance purposes. You may request deletion of your account and associated data by contacting us, subject to legal retention requirements.</p>
              </Section>

              <Section title="7. Your Rights">
                <p>You have the right to:</p>
                <ul className="list-disc pl-5 space-y-1">
                  <li>Access the personal data we hold about you</li>
                  <li>Request correction of inaccurate data</li>
                  <li>Request deletion of your account and data</li>
                  <li>Withdraw consent for marketing communications</li>
                  <li>Lodge a complaint with relevant authorities</li>
                </ul>
                <p>To exercise these rights, contact us at <span className="text-white font-medium">support@codshipx.com</span></p>
              </Section>

              <Section title="8. Cookies">
                <p>CODShipX uses minimal cookies for session management and authentication. We do not use third-party advertising cookies. You can disable cookies in your browser settings, but this may affect platform functionality.</p>
              </Section>

              <Section title="9. Changes to This Policy">
                <p>We may update this Privacy Policy from time to time. We will notify you of significant changes via email or platform notification. Continued use of the platform after changes constitutes acceptance of the updated policy.</p>
              </Section>

              <Section title="10. Contact Us">
                <p>For privacy-related inquiries: <span className="text-white font-medium">privacy@codshipx.com</span></p>
                <p>CODShipX (Pvt) Ltd, Sri Lanka</p>
              </Section>
            </div>

            <div className="mt-8 flex flex-wrap gap-4 justify-center">
              <Link to="/terms" className="text-sm text-slate-400 hover:text-white transition-colors flex items-center gap-1.5">
                <FileText size={14} /> Terms & Conditions
              </Link>
              <Link to="/refund-policy" className="text-sm text-slate-400 hover:text-white transition-colors flex items-center gap-1.5">
                <CheckCircle size={14} /> Refund & Return Policy
              </Link>
              <Link to="/" className="text-sm text-slate-400 hover:text-white transition-colors">← Back to Home</Link>
            </div>
          </motion.div>
        </div>
      </div>
    </div>
  )
}
