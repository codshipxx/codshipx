import PublicSiteNavbar from '@/components/layout/PublicSiteNavbar'
import PublicSiteFooter from '@/components/layout/PublicSiteFooter'

const SECTIONS = [
  { title: '1. Agreement', body: 'By accessing or using CodshipX, you agree to be bound by these Terms & Conditions.' },
  { title: '2. Definitions', body: 'Platform refers to CodshipX system. Company refers to Captain Ceylon (Pvt) Ltd. User/Seller refers to any user of the platform. Credits are prepaid units used to access services.' },
  { title: '3. Nature of Service', body: 'CodshipX provides courier integration, order management, and analytics tools. It is not a seller, courier, or payment handler.' },
  { title: '4. Account Registration', body: 'Users must provide accurate information and are responsible for their account. CodshipX may approve or reject registrations.' },
  { title: '5. Credit System', body: 'Trial credits valid for 7 days. Purchased credits valid for 90 days. Credits are non-transferable and non-refundable after use or expiry.' },
  { title: '6. Acceptable Use', body: 'Users must not engage in fraud, misuse, illegal activities, or misleading practices.' },
  { title: '7. Seller Responsibility', body: 'Seller is fully responsible for product quality, accuracy, packaging, and customer handling.' },
  { title: '8. COD Risk & Fake Customers', body: 'CodshipX does not guarantee protection from fake customers. Seller accepts all COD risks.' },
  { title: '9. Courier Disclaimer', body: 'CodshipX integrates third-party couriers and is not liable for delays, damages, or lost shipments.' },
  { title: '10. Account Suspension', body: 'Accounts may be suspended or terminated for high return rates, fraud, or policy violations without refund.' },
  { title: '11. Intellectual Property', body: 'All content belongs to CodshipX / Captain Ceylon (Pvt) Ltd and cannot be used without permission.' },
  { title: '12. Limitation of Liability', body: 'CodshipX is not liable for business losses, customer disputes, or courier-related issues.' },
  { title: '13. Indemnification', body: 'Users agree to indemnify CodshipX against claims resulting from misuse or violations.' },
  { title: '14. Termination', body: 'CodshipX may terminate accounts without notice for violations.' },
  { title: '15. Changes', body: 'Terms may be updated at any time and continued use indicates acceptance.' },
  { title: '16. Governing Law', body: 'These terms are governed by the laws of Sri Lanka.' },
  { title: '17. Contact', body: 'Captain Ceylon (Pvt) Ltd\nNo:199, Koralawella Road, Moratuwa\nEmail: support@codshipx.com' },
]

export default function Terms() {
  return (
    <div className="min-h-screen" style={{ background: '#f7f9fc', color: '#1a2744' }}>
      <PublicSiteNavbar />

      <main className="mx-auto w-full max-w-none px-4 py-8 md:px-6 lg:px-12">
        <section className="rounded-2xl border bg-white p-5 md:p-6" style={{ borderColor: '#dfe8f2' }}>
          <h1 className="text-2xl font-extrabold md:text-3xl" style={{ color: '#0f1f3d' }}>TERMS & CONDITIONS - CodshipX</h1>
          <div className="mt-3 space-y-1 text-sm" style={{ color: '#4e607a' }}>
            <p>CodshipX (Brand of Captain Ceylon (Pvt) Ltd)</p>
            <p>Website: codshipx.com</p>
            <p>Address: No:199, Koralawella Road, Moratuwa</p>
            <p>Last Updated: 22/04/2025</p>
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
