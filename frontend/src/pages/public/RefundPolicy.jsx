import PublicSiteNavbar from '@/components/layout/PublicSiteNavbar'
import PublicSiteFooter from '@/components/layout/PublicSiteFooter'

const SECTIONS = [
  { title: '1. Introduction', body: 'CodshipX is a COD logistics and order management platform. By using our platform, you agree to this policy.' },
  { title: '2. Platform Role', body: 'CodshipX acts only as a technology platform and courier integration provider. We are not a seller, courier, or payment handler.' },
  { title: '3. Refund Eligibility', body: 'Refunds apply only to platform services such as credits in cases like system failure, duplicate payment, or technical issues.' },
  { title: '4. Non-Refundable Items', body: 'Used credits, completed orders, activated packages, and third-party charges are non-refundable.' },
  { title: '5. Credit Validity', body: 'Trial credits valid for 7 days. Purchased credits valid for 90 days. Expired credits are non-refundable.' },
  { title: '6. Courier Charges', body: 'Courier return charges will NOT be applied to sellers as per CodshipX policy.' },
  { title: '7. Product Returns', body: 'All product returns must be handled between seller and customer. CodshipX holds no responsibility.' },
  { title: '8. Seller Responsibility', body: 'Seller is responsible for product quality, accuracy, packaging, and customer handling.' },
  { title: '9. Fake Customer Disclaimer', body: 'CodshipX does not guarantee protection from fake customers and is not responsible for such losses.' },
  { title: '10. Courier Damage Disclaimer', body: 'CodshipX is not responsible for damaged, lost, or delayed shipments handled by courier partners.' },
  { title: '11. Return Rate Monitoring', body: 'Accounts with high return rates may be suspended or terminated without refund.' },
  { title: '12. Refund Requests', body: 'Submit request with payment proof. Review takes up to 3 business days.' },
  { title: '13. Refund Processing', body: 'Approved refunds processed within 7 business days via bank transfer or original method.' },
  { title: '14. Service Modification', body: 'CodshipX may modify or discontinue services. Partial refunds may apply for unused credits.' },
  { title: '15. Changes', body: 'Policy may be updated anytime and published on website.' },
  { title: '16. Contact', body: 'Captain Ceylon (Pvt) Ltd\nNo:199, Koralawella Road, Moratuwa\nEmail: support@codshipx.com' },
]

export default function RefundPolicy() {
  return (
    <div className="min-h-screen" style={{ background: '#f7f9fc', color: '#1a2744' }}>
      <PublicSiteNavbar />

      <main className="mx-auto w-full max-w-none px-4 py-8 md:px-6 lg:px-12">
        <section className="rounded-2xl border bg-white p-5 md:p-6" style={{ borderColor: '#dfe8f2' }}>
          <h1 className="text-2xl font-extrabold md:text-3xl" style={{ color: '#0f1f3d' }}>REFUND / RETURN POLICY - CodshipX</h1>
          <div className="mt-3 space-y-1 text-sm" style={{ color: '#4e607a' }}>
            <p>CodshipX (Brand of Captain Ceylon (Pvt) Ltd)</p>
            <p>Website: codshipx.com</p>
            <p>Address: No:199, Koralawella Road, Moratuwa</p>
            <p>Last Updated: 22/04/2026</p>
          </div>

          <div className="mt-6 space-y-4">
            {SECTIONS.map((section) => (
              <article key={section.title} className="rounded-xl border p-4" style={{ borderColor: '#e7edf3', background: 'linear-gradient(180deg,#ffffff 0%,#fbfdff 100%)' }}>
                <h2 className="text-base font-bold" style={{ color: '#10203c' }}>{section.title}</h2>
                <p className="mt-2 whitespace-pre-line text-sm leading-relaxed" style={{ color: '#4e607a' }}>{section.body}</p>
              </article>
            ))}
          </div>
        </section>
      </main>

      <PublicSiteFooter />
    </div>
  )
}
