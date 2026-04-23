import { motion } from 'framer-motion'
import { Link } from 'react-router-dom'
import { RotateCcw, FileText, Lock } from 'lucide-react'
import Navbar from '@/components/layout/Navbar'

const Section = ({ title, children }) => (
  <div className="mb-8">
    <h2 className="text-lg font-bold text-white mb-3 flex items-center gap-2">
      <span className="w-1 h-5 rounded-full inline-block flex-shrink-0" style={{ background: '#34d399' }} />
      {title}
    </h2>
    <div className="text-slate-400 text-sm leading-relaxed space-y-3 pl-3">{children}</div>
  </div>
)

export default function RefundPolicy() {
  return (
    <div className="min-h-screen" style={{ background: 'var(--color-bg)' }}>
      <div className="relative z-10">
        <Navbar />
        <div className="max-w-4xl mx-auto px-4 pt-28 pb-20">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
            <div className="flex items-center gap-3 mb-2">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center"
                style={{ background: 'rgba(52,211,153,0.15)', border: '1px solid rgba(52,211,153,0.3)' }}>
                <RotateCcw size={18} style={{ color: '#34d399' }} />
              </div>
              <div>
                <h1 className="text-2xl sm:text-3xl font-bold font-display text-white">Refund & Return Policy</h1>
                <p className="text-slate-500 text-xs mt-0.5">Last updated: January 2025 · CODShipX (Pvt) Ltd</p>
              </div>
            </div>

            <div className="glass-card p-6 sm:p-8 mt-8">
              <p className="text-slate-400 text-sm leading-relaxed mb-8">
                This Refund and Return Policy outlines the conditions under which credits, payments, and order 
                returns are handled on the CODShipX platform. Please read this carefully before purchasing credits 
                or processing orders.
              </p>

              <Section title="1. Credit Refund Policy">
                <p><strong className="text-slate-300">Order Cancellation Refunds:</strong></p>
                <ul className="list-disc pl-5 space-y-1">
                  <li>If you cancel a pending order before it is dispatched, 1 credit will be automatically refunded to your account</li>
                  <li>Credits are refunded instantly upon successful cancellation</li>
                  <li>Orders that have been dispatched, are in transit, or delivered cannot be cancelled for a credit refund</li>
                </ul>
                <p className="mt-3"><strong className="text-slate-300">Return Order Refunds:</strong></p>
                <ul className="list-disc pl-5 space-y-1">
                  <li>If an order is confirmed as returned by the courier (Fardar-verified), 1 credit will be refunded</li>
                  <li>Return credit refunds are processed through the Inventory Returns module</li>
                  <li>The waybill must be verified as a confirmed return before the credit refund is issued</li>
                </ul>
              </Section>

              <Section title="2. Credit Purchase Refunds">
                <p>Credit packages purchased through the platform are generally non-refundable once activated. Exceptions may apply in the following cases:</p>
                <ul className="list-disc pl-5 space-y-1">
                  <li>Technical errors resulting in double-charging</li>
                  <li>Credits not added to your account after a confirmed payment</li>
                  <li>Platform-side errors verified by our support team</li>
                </ul>
                <p>To request a credit purchase refund, contact <span className="text-white font-medium">support@codshipx.com</span> within 7 days of the transaction with your payment receipt.</p>
              </Section>

              <Section title="3. Order Return Process (COD Orders)">
                <p>For COD orders that are returned by the courier:</p>
                <ul className="list-disc pl-5 space-y-1">
                  <li>The order status will be updated to "Returned" by the courier via the reverse API</li>
                  <li>Sellers must record the physical return in the Inventory Returns section</li>
                  <li>Provide the Fardar waybill ID to verify the return status</li>
                  <li>Upon verification, inventory is updated and 1 credit is refunded</li>
                </ul>
                <p>CODShipX is not responsible for the physical condition of returned goods — this is between the seller and the courier.</p>
              </Section>

              <Section title="4. Discounted COD Orders">
                <p>For orders processed under the Discounted COD payment type:</p>
                <ul className="list-disc pl-5 space-y-1">
                  <li>A payment slip must be attached at the time of order creation</li>
                  <li>The discounted COD amount is set by the seller and is final</li>
                  <li>Refund eligibility follows the same rules as standard COD orders</li>
                  <li>Payment slips are retained for audit purposes and are not refundable</li>
                </ul>
              </Section>

              <Section title="5. Non-Refundable Items">
                <p>The following are not eligible for refunds:</p>
                <ul className="list-disc pl-5 space-y-1">
                  <li>Credits used for successfully delivered orders</li>
                  <li>Credits that have expired as per the credit package terms</li>
                  <li>Accounts suspended due to policy violations</li>
                  <li>SMS notification credits consumed</li>
                  <li>Waybill generation fees (where applicable)</li>
                </ul>
              </Section>

              <Section title="6. Dispute Resolution">
                <p>If you believe a refund has been incorrectly denied:</p>
                <ul className="list-disc pl-5 space-y-1">
                  <li>Submit a dispute request to <span className="text-white font-medium">support@codshipx.com</span></li>
                  <li>Include your order number, account details, and reason for dispute</li>
                  <li>Our team will review and respond within 5 business days</li>
                  <li>Decisions made by CODShipX support are final</li>
                </ul>
              </Section>

              <Section title="7. Platform Service Interruptions">
                <p>In the event of extended platform downtime caused by CODShipX (more than 24 hours), affected sellers may be eligible for credit compensation at our discretion. This does not apply to downtime caused by third-party services, courier APIs, or force majeure events.</p>
              </Section>

              <Section title="8. Contact">
                <p>For refund and return inquiries: <span className="text-white font-medium">support@codshipx.com</span></p>
                <p>Response time: 1–3 business days</p>
              </Section>
            </div>

            <div className="mt-8 flex flex-wrap gap-4 justify-center">
              <Link to="/terms" className="text-sm text-slate-400 hover:text-white transition-colors flex items-center gap-1.5">
                <FileText size={14} /> Terms & Conditions
              </Link>
              <Link to="/privacy" className="text-sm text-slate-400 hover:text-white transition-colors flex items-center gap-1.5">
                <Lock size={14} /> Privacy Policy
              </Link>
              <Link to="/" className="text-sm text-slate-400 hover:text-white transition-colors">← Back to Home</Link>
            </div>
          </motion.div>
        </div>
      </div>
    </div>
  )
}
