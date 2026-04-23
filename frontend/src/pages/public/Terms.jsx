import { motion } from 'framer-motion'
import { Link } from 'react-router-dom'
import { FileText, Shield, AlertTriangle, CheckCircle } from 'lucide-react'
import Navbar from '@/components/layout/Navbar'

const Section = ({ title, children }) => (
  <div className="mb-8">
    <h2 className="text-lg font-bold text-white mb-3 flex items-center gap-2">
      <span className="w-1 h-5 rounded-full inline-block flex-shrink-0" style={{ background: '#98CC40' }} />
      {title}
    </h2>
    <div className="text-slate-400 text-sm leading-relaxed space-y-3 pl-3">{children}</div>
  </div>
)

export default function Terms() {
  return (
    <div className="min-h-screen" style={{ background: 'var(--color-bg)' }}>
      <div className="relative z-10">
        <Navbar />
        <div className="max-w-4xl mx-auto px-4 pt-28 pb-20">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
            <div className="flex items-center gap-3 mb-2">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center"
                style={{ background: 'rgba(152,204,64,0.15)', border: '1px solid rgba(152,204,64,0.3)' }}>
                <FileText size={18} style={{ color: '#98CC40' }} />
              </div>
              <div>
                <h1 className="text-2xl sm:text-3xl font-bold font-display text-white">Terms & Conditions</h1>
                <p className="text-slate-500 text-xs mt-0.5">Last updated: January 2025 · CODShipX (Pvt) Ltd</p>
              </div>
            </div>

            <div className="glass-card p-6 sm:p-8 mt-8">
              <div className="flex items-start gap-3 p-4 rounded-xl mb-8"
                style={{ background: 'rgba(245,158,11,0.08)', border: '1px solid rgba(245,158,11,0.2)' }}>
                <AlertTriangle size={16} className="text-amber-400 flex-shrink-0 mt-0.5" />
                <p className="text-amber-300 text-sm">
                  Please read these Terms and Conditions carefully before using the CODShipX platform. 
                  By registering or using our services, you agree to be bound by these terms.
                </p>
              </div>

              <Section title="1. Acceptance of Terms">
                <p>By accessing or using CODShipX ("Platform", "Service"), operated by CODShipX (Pvt) Ltd ("Company", "We", "Us"), you agree to comply with and be bound by these Terms and Conditions.</p>
                <p>If you do not agree to these terms, you must not use the platform. We reserve the right to update these terms at any time, and continued use of the platform constitutes acceptance of any changes.</p>
              </Section>

              <Section title="2. Eligibility & Registration">
                <p>To use CODShipX, you must:</p>
                <ul className="list-disc pl-5 space-y-1">
                  <li>Be at least 18 years of age</li>
                  <li>Be a registered business or individual seller operating in Sri Lanka</li>
                  <li>Provide accurate and truthful information during registration</li>
                  <li>Complete the KYC (Know Your Customer) verification process</li>
                  <li>Maintain a valid mobile number for OTP verification</li>
                </ul>
              </Section>

              <Section title="3. KYC Verification">
                <p>All sellers must complete identity verification before processing orders. This includes:</p>
                <ul className="list-disc pl-5 space-y-1">
                  <li>Submission of a valid National Identity Card (NIC) or Passport</li>
                  <li>A selfie photograph for identity confirmation</li>
                  <li>Business registration documents (where applicable)</li>
                </ul>
                <p>CODShipX reserves the right to reject or revoke KYC approval at any time if fraudulent or misleading information is detected.</p>
              </Section>

              <Section title="4. Credit System">
                <p>CODShipX operates on a prepaid credit system:</p>
                <ul className="list-disc pl-5 space-y-1">
                  <li>Each order creation deducts 1 credit from your balance</li>
                  <li>New accounts receive 5 free starter credits upon registration</li>
                  <li>Credits must be purchased in advance through available credit packages</li>
                  <li>Credits are non-transferable between accounts</li>
                  <li>Cancelled orders receive a credit refund; delivered orders do not</li>
                  <li>Credits may have an expiry date as specified in the credit package</li>
                </ul>
              </Section>

              <Section title="5. Order Processing & COD">
                <p>When creating Cash-on-Delivery (COD) orders:</p>
                <ul className="list-disc pl-5 space-y-1">
                  <li>You are responsible for the accuracy of all order details</li>
                  <li>COD amounts must reflect the actual agreed price with the customer</li>
                  <li>Discounted COD orders require a valid payment slip attachment</li>
                  <li>Fake or fraudulent orders will result in account suspension</li>
                  <li>Order status updates are final once dispatched to the courier</li>
                </ul>
              </Section>

              <Section title="6. Courier Integration & Waybills">
                <p>CODShipX integrates with third-party courier services. We are not responsible for:</p>
                <ul className="list-disc pl-5 space-y-1">
                  <li>Delays or failures caused by courier partners</li>
                  <li>Lost or damaged parcels during transit</li>
                  <li>Incorrect delivery due to inaccurate address information provided by the seller</li>
                </ul>
                <p>Waybill generation is subject to your active courier account configuration.</p>
              </Section>

              <Section title="7. Seller Conduct & Prohibited Activities">
                <p>You must not use CODShipX to:</p>
                <ul className="list-disc pl-5 space-y-1">
                  <li>Process orders for illegal goods or services</li>
                  <li>Submit false or misleading customer information</li>
                  <li>Manipulate your seller score or badge level</li>
                  <li>Create multiple accounts to circumvent restrictions</li>
                  <li>Engage in any activity that harms other sellers or customers on the platform</li>
                </ul>
                <p>Violation of these rules may result in immediate account suspension without refund of remaining credits.</p>
              </Section>

              <Section title="8. Badges & Seller Scoring">
                <p>Seller badges (Verified, Trusted, Top Seller, Elite) are automatically assigned based on performance metrics including delivery rate, return rate, and order volume. Badge levels may be downgraded if performance drops below thresholds. CODShipX reserves the right to modify scoring criteria at any time.</p>
              </Section>

              <Section title="9. Limitation of Liability">
                <p>CODShipX shall not be liable for any indirect, incidental, or consequential damages arising from the use of the platform, including but not limited to lost profits, failed deliveries, or data loss. Our maximum liability is limited to the value of credits in your account at the time of the incident.</p>
              </Section>

              <Section title="10. Termination">
                <p>We reserve the right to suspend or terminate your account at any time for violation of these terms, fraudulent activity, or at our sole discretion. Upon termination, unused credits may be forfeited unless otherwise agreed in writing.</p>
              </Section>

              <Section title="11. Governing Law">
                <p>These Terms and Conditions are governed by the laws of Sri Lanka. Any disputes shall be subject to the exclusive jurisdiction of the courts of Sri Lanka.</p>
              </Section>

              <Section title="12. Contact">
                <p>For questions about these Terms, contact us at: <span className="text-white font-medium">support@codshipx.com</span></p>
              </Section>
            </div>

            <div className="mt-8 flex flex-wrap gap-4 justify-center">
              <Link to="/privacy" className="text-sm text-slate-400 hover:text-white transition-colors flex items-center gap-1.5">
                <Shield size={14} /> Privacy Policy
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
