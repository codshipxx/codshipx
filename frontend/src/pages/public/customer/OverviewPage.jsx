export default function OverviewPage({ customer, needsProfileCompletion }) {
  const statCards = [
    {
      label: 'Total Orders',
      value: customer?.total_orders ?? 0,
      tone: 'from-slate-900 to-slate-700 text-white',
      accent: 'text-slate-200',
    },
    {
      label: 'Delivered',
      value: customer?.delivered_orders ?? 0,
      tone: 'from-emerald-600 to-teal-600 text-white',
      accent: 'text-emerald-50',
    },
    {
      label: 'Returned',
      value: customer?.returned_orders ?? 0,
      tone: 'from-amber-500 to-orange-500 text-white',
      accent: 'text-amber-50',
    },
    {
      label: 'Profile Status',
      value: needsProfileCompletion ? 'Incomplete' : 'Completed',
      tone: needsProfileCompletion ? 'from-rose-500 to-amber-500 text-white' : 'from-cyan-600 to-sky-600 text-white',
      accent: needsProfileCompletion ? 'text-rose-50' : 'text-sky-50',
    },
  ]

  return (
    <div className="space-y-5">
      <div className="overflow-hidden rounded-[28px] shadow-sm" style={{ border: '1px solid var(--color-border)', background: 'var(--color-card)' }}>
        <div className="grid gap-6 px-6 py-6 lg:grid-cols-[1.2fr_0.8fr] lg:px-8">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.3em]" style={{ color: 'var(--color-primary)' }}>Account Summary</p>
            <h2 className="mt-3 text-3xl font-bold" style={{ color: 'var(--text-primary)' }}>Welcome to your customer dashboard</h2>
            <p className="mt-3 max-w-2xl text-sm leading-6" style={{ color: 'var(--text-secondary)' }}>
              Track your orders, manage your account profile, review complaint status, and monitor active login sessions from one place.
            </p>

            <div className={`mt-5 inline-flex rounded-2xl px-4 py-3 text-sm font-semibold ${needsProfileCompletion ? 'border border-amber-200 bg-amber-50 text-amber-800' : 'border border-emerald-200 bg-emerald-50 text-emerald-700'}`}>
              {needsProfileCompletion
                ? 'Complete your profile to unlock the full complaint flow and password login.'
                : 'Your profile is complete and your account is fully ready.'}
            </div>
          </div>

          <div className="rounded-[24px] p-5" style={{ border: '1px solid var(--color-border)', background: 'rgba(152,204,64,0.06)' }}>
            <p className="text-xs font-semibold uppercase tracking-[0.22em]" style={{ color: 'var(--text-muted)' }}>Identity Snapshot</p>
            <div className="mt-4 space-y-3 text-sm" style={{ color: 'var(--text-secondary)' }}>
              <div className="flex items-center justify-between gap-4 pb-3" style={{ borderBottom: '1px solid var(--color-border)' }}>
                <span style={{ color: 'var(--text-muted)' }}>Mobile</span>
                <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>{customer?.mobile || '-'}</span>
              </div>
              <div className="flex items-center justify-between gap-4 pb-3" style={{ borderBottom: '1px solid var(--color-border)' }}>
                <span style={{ color: 'var(--text-muted)' }}>Username</span>
                <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>{customer?.username || '-'}</span>
              </div>
              <div className="flex items-center justify-between gap-4 pb-3" style={{ borderBottom: '1px solid var(--color-border)' }}>
                <span style={{ color: 'var(--text-muted)' }}>Email</span>
                <span className="truncate font-semibold" style={{ color: 'var(--text-primary)' }}>{customer?.email || '-'}</span>
              </div>
              <div className="flex items-center justify-between gap-4">
                <span style={{ color: 'var(--text-muted)' }}>Verification</span>
                <span className="rounded-full px-3 py-1 text-xs font-semibold text-white" style={{ background: 'var(--gradient-navy)' }}>
                  {customer?.mobile_verified ? 'Mobile verified' : 'Pending'}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {statCards.map((card) => (
          <div key={card.label} className={`rounded-[24px] bg-gradient-to-br p-5 shadow-sm ${card.tone}`}>
            <p className={`text-xs font-semibold uppercase tracking-[0.2em] ${card.accent}`}>{card.label}</p>
            <p className="mt-3 text-3xl font-bold">{card.value}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-5 xl:grid-cols-[1fr_0.9fr]">
        <div className="rounded-[28px] p-6 shadow-sm" style={{ border: '1px solid var(--color-border)', background: 'var(--color-card)' }}>
          <h3 className="text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>What you can do here</h3>
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            {[
              'Review your order history and current delivery outcomes.',
              'Complete profile details and set your customer password.',
              'Submit complaints with live and uploaded photo evidence.',
              'Review complaint decisions and active device sessions.',
            ].map((item) => (
              <div key={item} className="rounded-2xl px-4 py-4 text-sm leading-6" style={{ border: '1px solid var(--color-border)', background: 'rgba(152,204,64,0.05)', color: 'var(--text-secondary)' }}>
                {item}
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-[28px] p-6 shadow-sm" style={{ border: '1px solid var(--color-border)', background: 'var(--color-card)' }}>
          <h3 className="text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>Account Health</h3>
          <div className="mt-5 space-y-4">
            <div>
              <div className="mb-2 flex items-center justify-between text-sm" style={{ color: 'var(--text-secondary)' }}>
                <span>Profile readiness</span>
                <span>{needsProfileCompletion ? '55%' : '100%'}</span>
              </div>
              <div className="h-3 rounded-full" style={{ background: 'rgba(152,204,64,0.14)' }}>
                <div className={`h-3 rounded-full ${needsProfileCompletion ? 'bg-amber-500' : 'bg-emerald-500'}`} style={{ width: needsProfileCompletion ? '55%' : '100%' }} />
              </div>
            </div>

            <div className="rounded-2xl p-4 text-sm" style={{ border: '1px solid var(--color-border)', background: 'rgba(152,204,64,0.05)', color: 'var(--text-secondary)' }}>
              Your complaint tools are strongest once your profile details and password are fully set. Use the profile tab if anything is still missing.
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
