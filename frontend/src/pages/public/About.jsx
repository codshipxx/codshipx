import PublicSiteNavbar from '@/components/layout/PublicSiteNavbar'
import PublicSiteFooter from '@/components/layout/PublicSiteFooter'
import { CheckCircle2, Check, Boxes, ShieldCheck, TrendingUp, Users, PackageCheck, Layers3, Percent } from 'lucide-react'

export default function About() {
  const heroPills = [
    { icon: '/About Symbol/Verifid Sellers.png', label: 'Verified Sellers' },
    { icon: '/About Symbol/delivery-truck.png', label: 'Trusted Delivery' },
    { icon: '/About Symbol/Scalable.png', label: 'Scalable Systems' },
    { icon: '/About Symbol/Support.png', label: 'Growth Support' },
  ]

  const journey = [
    { icon: '/About Symbol/calendar.png', value: '2021', label: 'Founded' },
    { icon: '/About Symbol/Active Sellers.png', value: '500+', label: 'Active Sellers' },
    { icon: '/About Symbol/order-Prossed.png', value: '10,000+', label: 'Orders Processed' },
    { icon: '/About Symbol/Islanwide Delivery.png', value: 'Islandwide', label: 'Delivery Network' },
  ]

  const challenges = [
    { icon: '/About Symbol/Return.png', title: 'High Order Return Rates', text: 'Returns eat into your profits and time.' },
    { icon: '/About Symbol/Expensive Delivery.png', title: 'Expensive Delivery Charges', text: 'High delivery cost reduces your margins.' },
    { icon: '/About Symbol/Fake Customers.png', title: 'Fake Customers', text: 'Fake orders waste your time and money.' },
    { icon: '/About Symbol/Lak of customer trust.png', title: 'Lack of Trust from Buyers', text: 'Buyers hesitate without seller verification.' },
    { icon: '/About Symbol/No Proper System.png', title: 'No Proper System to Scale', text: 'Hard to grow without structure and support.' },
  ]

  const differentiators = [
    {
      icon: '/About Symbol/Verifid Sellers.png',
      title: 'Verified Seller System',
      points: [
        'Every seller is verified and assigned a unique ID.',
        'Customers verify authenticity before purchasing.',
      ],
    },
    {
      icon: '/About Symbol/delivery-truck.png',
      title: 'Special Courier Network',
      points: [
        'Exclusive rates and benefits through partnerships.',
        'Reduced delivery charges.',
        'Return-fee optimized structure.',
        'Bulk-level advantages.',
      ],
    },
    {
      icon: '/About Symbol/Scalable.png',
      title: 'Smart Order Management System',
      points: ['Order tracking', 'Waybill generation', 'Courier integration', 'Performance reports'],
    },
    {
      icon: '/About Symbol/Fake Customers.png',
      title: 'Fake Customer Protection',
      points: ['Shared blacklist system helps reduce fake orders and unnecessary losses.'],
    },
    {
      icon: '/About Symbol/Support.png',
      title: 'Seller Growth Support',
      points: ['Facebook Ads guidance', 'Product sourcing support', 'Campaign strategies'],
    },
    {
      icon: '/About Symbol/delivery-truck.png',
      title: 'Promotional Opportunities',
      points: ['Optional campaigns to help verified sellers grow faster.'],
    },
  ]

  const builtBy = [
    { icon: Boxes, text: 'Sold thousands of COD orders monthly' },
    { icon: Users, text: 'Worked with hotels, offices, and retail customers' },
    { icon: TrendingUp, text: 'Built brands from scratch to scale' },
    { icon: PackageCheck, text: 'Managed real return losses, courier issues, and scaling challenges' },
  ]

  return (
    <div className="min-h-screen" style={{ background: '#f7f9fc', color: '#1a2744' }}>
      <PublicSiteNavbar />

      <main className="mx-auto w-full max-w-[1680px] px-0">
        <section className="bg-white px-4 py-6 sm:px-6 md:px-8 lg:px-12">
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="flex flex-col justify-center order-2 lg:order-1">
              <span className="inline-block w-fit rounded-full px-3 py-1 text-[13px] font-semibold" style={{ background: '#eff8ea', color: '#4f8f2b' }}>About Us</span>
              <h1 className="mt-3 text-[32px] font-extrabold leading-[1.1] sm:text-[40px] md:text-[52px] lg:text-[56px] xl:text-[62px]" style={{ color: '#12213f' }}>
                Empowering Sri Lankan Sellers. <span style={{ color: '#58a52e' }}>Building Trust.</span> Delivering Growth.
              </h1>
              <p className="mt-4 text-[15px] leading-[1.7] sm:text-[16px] md:text-[17px] text-[#334155]">
                CodshipX is a next-generation COD fulfillment and seller growth platform that helps online entrepreneurs scale faster, safer, and more profitably.
              </p>
              <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {heroPills.map((item) => (
                  <div key={item.label} className="text-center">
                    <img src={item.icon} alt={item.label} className="mx-auto h-10 w-10 sm:h-11 sm:w-11 object-contain" />
                    <p className="mt-2 text-[12px] sm:text-[13px] font-semibold" style={{ color: '#2b3a58' }}>{item.label}</p>
                  </div>
                ))}
              </div>
            </div>
            <div className="overflow-hidden rounded-2xl order-1 lg:order-2">
              <img src="/About Symbol/About Hero.png" alt="CodshipX hero" className="h-full min-h-[280px] sm:min-h-[360px] lg:min-h-[420px] w-full object-cover" />
            </div>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-[1fr_auto_1fr] lg:grid-cols-3">
            {/* Who We Are */}
            <article className="rounded-2xl border bg-white p-5 sm:p-6" style={{ borderColor: '#e0ebd8' }}>
              <h2 className="text-[24px] sm:text-[28px] font-bold leading-[1.15]" style={{ color: '#12213f' }}>Who We Are</h2>
              <div className="mt-2 h-[3px] w-10 rounded-full" style={{ background: '#66b832' }} />
              <div className="mt-4 space-y-3 text-[14px] sm:text-[15px] leading-[1.75]" style={{ color: '#334155' }}>
                <p>CodshipX is operated under Captain Ceylon (Pvt) Ltd, a company with deep experience in eCommerce, product manufacturing, logistics handling, and digital marketing.</p>
                <p>Since 2021, we have successfully developed and managed multiple business verticals including:</p>
                <ul className="mt-2 space-y-2.5">
                  <li className="flex items-start gap-2.5">
                    <span className="mt-[2px] inline-flex h-[18px] w-[18px] flex-shrink-0 items-center justify-center rounded-full" style={{ background: '#e8f5e0', border: '1.5px solid #57a62b' }}>
                      <Check size={10} strokeWidth={3} color="#57a62b" />
                    </span>
                    <span>Insect control solutions under the Power Brand</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="mt-[2px] inline-flex h-[18px] w-[18px] flex-shrink-0 items-center justify-center rounded-full" style={{ background: '#e8f5e0', border: '1.5px solid #57a62b' }}>
                      <Check size={10} strokeWidth={3} color="#57a62b" />
                    </span>
                    <span>Textile manufacturing and printing</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="mt-[2px] inline-flex h-[18px] w-[18px] flex-shrink-0 items-center justify-center rounded-full" style={{ background: '#e8f5e0', border: '1.5px solid #57a62b' }}>
                      <Check size={10} strokeWidth={3} color="#57a62b" />
                    </span>
                    <span>IT consultancy and digital solutions</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="mt-[2px] inline-flex h-[18px] w-[18px] flex-shrink-0 items-center justify-center rounded-full" style={{ background: '#e8f5e0', border: '1.5px solid #57a62b' }}>
                      <Check size={10} strokeWidth={3} color="#57a62b" />
                    </span>
                    <span>Export of premium Ceylon cinnamon products</span>
                  </li>
                </ul>
              </div>
            </article>

            {/* Warehouse image — full height matching surrounding cards */}
            <div className="overflow-hidden rounded-2xl border" style={{ borderColor: '#e0ebd8', minHeight: 320 }}>
              <img src="/About Symbol/image-01.png" alt="Warehouse" className="h-full min-h-[320px] w-full object-cover" />
            </div>

            {/* Our Journey — no underline bar, no white card boxes on stat items */}
            <article className="rounded-2xl border p-5 sm:p-6" style={{ borderColor: '#e0ebd8', background: '#f4faf2' }}>
              <h3 className="text-[24px] sm:text-[28px] font-bold leading-[1.15]" style={{ color: '#4d9a29' }}>Our Journey</h3>
              <p className="mt-3 text-[14px] sm:text-[15px] leading-[1.75]" style={{ color: '#334155' }}>
                This hands-on experience in running high-volume COD operations exposed the real challenges faced by sellers. That is exactly why CodshipX was created.
              </p>
              <div className="mt-5 grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-4">
                {journey.map((item) => (
                  <div key={item.label} className="flex flex-col items-center text-center min-w-0">
                    <img src={item.icon} alt={item.label} className="h-11 w-11 sm:h-12 sm:w-12 object-contain flex-shrink-0" />
                    <p
                      className={`mt-2 font-extrabold leading-none tracking-tight ${item.value.length > 8 ? 'text-[17px] sm:text-[20px]' : 'text-[20px] sm:text-[24px]'}`}
                      style={{ color: '#12213f' }}
                    >
                      {item.value}
                    </p>
                    <p className="mt-1 text-[11px] sm:text-[12px] font-medium leading-tight break-words w-full" style={{ color: '#4b5563' }}>{item.label}</p>
                  </div>
                ))}
              </div>
            </article>
          </div>

          <section className="mt-8 rounded-2xl border bg-white py-8 px-4 sm:px-6 text-center" style={{ borderColor: '#e5ecf0' }}>
            <h3 className="text-[28px] sm:text-[34px] md:text-[38px] font-extrabold leading-tight" style={{ color: '#12213f' }}>The Challenge</h3>
            <p className="mt-2 text-[14px] sm:text-[16px]" style={{ color: '#4b5563' }}>Running a COD business in Sri Lanka is not easy.</p>
            <div className="mt-6 grid gap-3 grid-cols-2 sm:grid-cols-3 lg:grid-cols-5">
              {challenges.map((item) => (
                <article key={item.title} className="rounded-xl border bg-white p-4 text-left shadow-sm" style={{ borderColor: '#e5ecf0' }}>
                  <img src={item.icon} alt={item.title} className="h-12 w-12 object-contain" />
                  <h4 className="mt-3 text-[15px] font-bold" style={{ color: '#1f2937' }}>{item.title}</h4>
                  <p className="mt-1 text-[13px] leading-5" style={{ color: '#6b7280' }}>{item.text}</p>
                </article>
              ))}
            </div>
          </section>

          <section className="mt-6 rounded-2xl border bg-white py-8 px-4 sm:px-6 text-center" style={{ borderColor: '#e5ecf0' }}>
            <h3 className="text-[28px] sm:text-[34px] md:text-[38px] font-extrabold leading-tight" style={{ color: '#12213f' }}>What Makes CodshipX Different?</h3>
            <p className="mt-2 text-[14px] sm:text-[16px]" style={{ color: '#4b5563' }}>Not just a courier connection. A complete COD ecosystem for growth.</p>
            <div className="mt-6 grid gap-3 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
              {differentiators.map((item) => (
                <article key={item.title} className="rounded-xl border bg-white p-4 text-left" style={{ borderColor: '#e5ecf0' }}>
                  <img src={item.icon} alt={item.title} className="h-10 w-10 object-contain" />
                  <h4 className="mt-2 text-[14px] font-extrabold" style={{ color: '#12213f' }}>{item.title}</h4>
                  <ul className="mt-2 space-y-1.5 text-[13px] leading-5">
                    {item.points.map((point) => (
                      <li key={point} className="flex items-start gap-1.5">
                        <CheckCircle2 size={13} style={{ color: '#57a62b', marginTop: 3, flexShrink: 0 }} />
                        <span style={{ color: '#3d7d1a' }}>{point}</span>
                      </li>
                    ))}
                  </ul>
                </article>
              ))}
            </div>
          </section>

          <section className="mt-5 grid gap-3 grid-cols-1 lg:grid-cols-2">
            <article className="overflow-hidden rounded-2xl border" style={{ borderColor: '#143562', background: '#0f2d5d' }}>
              <div className="grid h-full items-stretch sm:grid-cols-[1fr_290px]">
                <div className="p-5 sm:p-6">
                  <h3 className="text-[33px] sm:text-[36px] font-extrabold leading-[1.05] text-white">Our Vision</h3>
                  <div className="mt-2 h-[3px] w-14 rounded-full" style={{ background: '#7fcc40' }} />
                  <p className="mt-2.5 text-[14px] leading-6" style={{ color: '#d9e5f8' }}>
                    To build Sri Lanka's most trusted and scalable COD ecosystem where:
                  </p>
                  <ul className="mt-3 space-y-2 text-[14px] sm:text-[15px] leading-[1.35]" style={{ color: '#f0f7ff' }}>
                    <li className="flex items-start gap-2.5">
                      <span className="mt-0.5 inline-flex h-[18px] w-[18px] flex-shrink-0 items-center justify-center rounded-full" style={{ background: '#7fcc40' }}>
                        <Check size={12} strokeWidth={3} color="#ffffff" />
                      </span>
                      <span>Sellers can grow without fear of losses</span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <span className="mt-0.5 inline-flex h-[18px] w-[18px] flex-shrink-0 items-center justify-center rounded-full" style={{ background: '#7fcc40' }}>
                        <Check size={12} strokeWidth={3} color="#ffffff" />
                      </span>
                      <span>Customers can buy with confidence</span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <span className="mt-0.5 inline-flex h-[18px] w-[18px] flex-shrink-0 items-center justify-center rounded-full" style={{ background: '#7fcc40' }}>
                        <Check size={12} strokeWidth={3} color="#ffffff" />
                      </span>
                      <span>Logistics becomes a strength, not a problem</span>
                    </li>
                  </ul>
                </div>
                <div className="h-[200px] sm:h-full bg-[#0f2d5d]">
                  <img
                    src="/About Symbol/Vision.png"
                    alt="Our vision"
                    loading="lazy"
                    decoding="async"
                    width="730"
                    height="420"
                    className="h-full w-full object-contain object-center"
                  />
                </div>
              </div>
            </article>

            <article
              className="rounded-2xl border p-5 sm:p-6"
              style={{
                borderColor: '#d4e4cc',
                background: 'linear-gradient(180deg, #f0f6ed 0%, #edf4ea 100%)',
              }}
            >
              <h3 className="text-[48px] sm:text-[56px] lg:text-[62px] font-extrabold leading-[1.02]" style={{ color: '#5aa22f' }}>Our Mission</h3>
              <p className="mt-2 text-[14px] sm:text-[15px] leading-6" style={{ color: '#334155' }}>
                To empower 1,000+ Sri Lankan sellers to build profitable, sustainable COD businesses by providing:
              </p>
              <div className="mt-5 grid grid-cols-2 gap-y-4 gap-x-2 sm:grid-cols-4 sm:gap-x-4">
                <div className="text-center"><Layers3 size={40} strokeWidth={1.9} className="mx-auto" style={{ color: '#5aa22f' }} /><p className="mt-1.5 text-[13px] sm:text-[15px] lg:text-[16px] font-semibold leading-[1.2]" style={{ color: '#15264c' }}>Infrastructure</p></div>
                <div className="text-center"><ShieldCheck size={40} strokeWidth={1.9} className="mx-auto" style={{ color: '#5aa22f' }} /><p className="mt-1.5 text-[13px] sm:text-[15px] lg:text-[16px] font-semibold leading-[1.2]" style={{ color: '#15264c' }}>Trust Systems</p></div>
                <div className="text-center"><Percent size={40} strokeWidth={1.9} className="mx-auto" style={{ color: '#5aa22f' }} /><p className="mt-1.5 text-[13px] sm:text-[15px] lg:text-[16px] font-semibold leading-[1.2]" style={{ color: '#15264c' }}>Cost Advantages</p></div>
                <div className="text-center"><TrendingUp size={40} strokeWidth={1.9} className="mx-auto" style={{ color: '#5aa22f' }} /><p className="mt-1.5 text-[13px] sm:text-[15px] lg:text-[16px] font-semibold leading-[1.2]" style={{ color: '#15264c' }}>Growth Strategies</p></div>
              </div>
            </article>
          </section>

          <section className="mt-5 rounded-2xl border bg-white px-4 py-4 sm:px-5" style={{ borderColor: '#e5ecf0' }}>
            <div className="grid gap-5 items-center md:grid-cols-[1.2fr_1fr]">
              <div>
                <h3 className="text-[30px] sm:text-[38px] lg:text-[48px] font-extrabold leading-[1.03]" style={{ color: '#10254a' }}>Built by People Who Actually Do COD</h3>
                <p className="mt-1 text-[14px] sm:text-[16px] leading-7" style={{ color: '#4b5563' }}>
                  Unlike theoretical platforms, CodshipX is built by a team that actively operates real businesses.
                </p>
                <div className="mt-4 grid grid-cols-2 gap-x-5 gap-y-3 lg:grid-cols-4">
                  {builtBy.map((item) => {
                    const ItemIcon = item.icon
                    return (
                      <div key={item.text} className="flex items-start gap-2.5">
                        <span className="mt-0.5 inline-flex h-10 w-10 flex-shrink-0 items-center justify-center" style={{ color: '#69ab3c' }}>
                          <ItemIcon size={38} strokeWidth={1.85} />
                        </span>
                        <span className="text-[13px] sm:text-[14px] lg:text-[15px] leading-[1.25] font-medium" style={{ color: '#1f2937' }}>{item.text}</span>
                      </div>
                    )
                  })}
                </div>
              </div>

              <div className="overflow-hidden rounded-xl border" style={{ borderColor: '#e5ecf0' }}>
                <img
                  src="/About Symbol/Image-3.png"
                  alt="CodshipX team"
                  loading="lazy"
                  decoding="async"
                  width="790"
                  height="460"
                  className="h-[210px] w-full object-cover sm:h-[230px] lg:h-[252px]"
                />
              </div>
            </div>
          </section>

          <section className="mt-12 overflow-visible rounded-2xl border" style={{ background: '#0b2a57', borderColor: '#1c3c6d' }}>
            <div className="grid items-center md:grid-cols-[280px_1fr_230px] lg:grid-cols-[320px_1fr_250px] xl:grid-cols-[360px_1fr_270px]">
              <div className="relative flex items-end justify-start overflow-visible pl-2 pt-0 md:min-h-[200px] md:pl-0 md:pt-0 lg:min-h-[220px] lg:pl-1 xl:min-h-[240px]">
                <img
                  src="/About Symbol/Footer-Image.png"
                  alt="Join CodshipX network"
                  loading="lazy"
                  decoding="async"
                  className="h-[200px] w-auto max-w-none object-contain object-bottom sm:h-[220px] md:absolute md:bottom-[-12px] md:left-0 md:h-[262px] lg:bottom-[-14px] lg:h-[290px] xl:bottom-[-16px] xl:h-[316px] md:translate-x-[-4px] lg:translate-x-[-8px]"
                />
              </div>

              <div className="flex h-full items-center py-2.5 pl-4 pr-3 md:py-2 md:pl-0 md:pr-3 lg:py-2.5 lg:pr-4">
                <div className="mx-auto w-full max-w-[560px]">
                  <p className="text-[13px] font-semibold leading-none" style={{ color: '#c7d8f7' }}>Join CodshipX network</p>
                  <h3 className="mt-1 text-[27px] font-extrabold leading-[1.04] text-white lg:text-[32px]">Join the CodshipX Network</h3>
                  <p className="mt-1 text-[12px] leading-[1.5] lg:text-[13px]" style={{ color: '#d8e5fb' }}>
                    Whether you are just starting or already running a COD business, CodshipX gives you the tools, credibility, and infrastructure to grow faster.
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center rounded-md bg-white px-2.5 py-0.5 text-[12px] font-semibold" style={{ color: '#2b7b0f' }}>✓&nbsp; Verified Sellers</span>
                    <span className="inline-flex items-center rounded-md bg-white px-2.5 py-0.5 text-[12px] font-semibold" style={{ color: '#2b7b0f' }}>✓&nbsp; Trusted Delivery</span>
                    <span className="inline-flex items-center rounded-md bg-white px-2.5 py-0.5 text-[12px] font-semibold" style={{ color: '#2b7b0f' }}>✓&nbsp; Scalable Systems</span>
                  </div>
                </div>
              </div>

              <div className="flex flex-col items-center justify-center px-3 py-2.5 md:px-3 md:py-0 lg:px-4">
                <button className="inline-flex items-center gap-2 rounded-lg px-6 py-2 text-[15px] font-bold text-white whitespace-nowrap" style={{ background: '#66b832' }}>
                  Get Started Now <span className="text-[16px] leading-none">→</span>
                </button>
                <p className="mt-1.5 text-center text-[12px] leading-[1.35]" style={{ color: '#d8e5fb' }}>Let's grow your COD business,<br />the smart way.</p>
              </div>
            </div>
          </section>
        </section>
      </main>

      <PublicSiteFooter />
    </div>
  )
}
