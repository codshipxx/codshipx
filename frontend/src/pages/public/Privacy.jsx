import PublicSiteNavbar from '@/components/layout/PublicSiteNavbar'
import PublicSiteFooter from '@/components/layout/PublicSiteFooter'

const SECTIONS = [
  { title: '1. Introduction', body: 'CodshipX ("we", "our", "us") is a brand operated under Captain Ceylon (Pvt) Ltd. We are committed to protecting your personal information and your right to privacy. This Privacy Policy explains how we collect, use, disclose, and safeguard your information.' },
  { title: '2. Information We Collect', body: '2.1 Personal Information\nFull Name, Phone Number, WhatsApp Number, Email Address, Business Name, Business URL, Address\n\n2.2 Business Information\nMonthly order volume, courier usage details, payment preferences\n\n2.3 Automatically Collected Data\nIP address, device information, browser type, cookies and tracking data' },
  { title: '3. How We Use Your Information', body: 'We use your information to create and manage accounts, provide services, verify sellers, improve platform performance, communicate with users, and run marketing activities.' },
  { title: '4. Sharing Your Information', body: 'We do not sell your personal data. We may share data with courier providers, payment processors, technology partners, and legal authorities if required.' },
  { title: '5. Data Protection & Security', body: 'We use secure servers, encryption (SSL), restricted access, and monitoring systems to protect your data.' },
  { title: '6. Cookies & Tracking Technologies', body: 'We use cookies to improve experience, track performance, and support marketing. Users can disable cookies via browser settings.' },
  { title: '7. Your Rights', body: 'You have the right to access, correct, delete your data, and withdraw consent under applicable laws.' },
  { title: '8. Data Retention', body: 'We retain data only as long as necessary to provide services and meet legal obligations.' },
  { title: '9. Third-Party Links', body: 'We are not responsible for the privacy practices of third-party websites.' },
  { title: '10. Children\'s Privacy', body: 'We do not knowingly collect data from individuals under 18 years.' },
  { title: '11. Changes to This Policy', body: 'We may update this policy periodically. Updates will be posted on this page.' },
  { title: '12. Contact Us', body: 'Captain Ceylon (Pvt) Ltd\nNo:199, Koralawella Road, Moratuwa\nEmail: support@codshipx.com' },
]

export default function Privacy() {
  return (
    <div className="min-h-screen" style={{ background: '#f7f9fc', color: '#1a2744' }}>
      <PublicSiteNavbar />

      <main className="mx-auto w-full max-w-none px-4 py-8 md:px-6 lg:px-12">
        <section className="rounded-2xl border bg-white p-5 md:p-6" style={{ borderColor: '#dfe8f2' }}>
          <h1 className="text-2xl font-extrabold md:text-3xl" style={{ color: '#0f1f3d' }}>PRIVACY POLICY - CodshipX</h1>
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
