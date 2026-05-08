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
      <div className="overflow-hidden rounded-[28px] border border-slate-200 bg-white shadow-sm">
        <div className="grid gap-6 px-6 py-6 lg:grid-cols-[1.2fr_0.8fr] lg:px-8">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.3em] text-emerald-700">Account Summary</p>
            <h2 className="mt-3 text-3xl font-bold text-slate-900">Welcome to your customer dashboard</h2>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-600">
              Track your orders, manage your account profile, review complaint status, and monitor active login sessions from one place.
            </p>

            <div className={`mt-5 inline-flex rounded-2xl px-4 py-3 text-sm font-semibold ${needsProfileCompletion ? 'border border-amber-200 bg-amber-50 text-amber-800' : 'border border-emerald-200 bg-emerald-50 text-emerald-700'}`}>
              {needsProfileCompletion
                ? 'Complete your profile to unlock the full complaint flow and password login.'
                : 'Your profile is complete and your account is fully ready.'}
            </div>
          </div>

          <div className="rounded-[24px] border border-slate-200 bg-slate-50 p-5">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-500">Identity Snapshot</p>
            <div className="mt-4 space-y-3 text-sm text-slate-700">
              <div className="flex items-center justify-between gap-4 border-b border-slate-200 pb-3">
                <span className="text-slate-500">Mobile</span>
                <span className="font-semibold text-slate-900">{customer?.mobile || '-'}</span>
              </div>
              <div className="flex items-center justify-between gap-4 border-b border-slate-200 pb-3">
                <span className="text-slate-500">Username</span>
                <span className="font-semibold text-slate-900">{customer?.username || '-'}</span>
              </div>
              <div className="flex items-center justify-between gap-4 border-b border-slate-200 pb-3">
                <span className="text-slate-500">Email</span>
                <span className="truncate font-semibold text-slate-900">{customer?.email || '-'}</span>
              </div>
              <div className="flex items-center justify-between gap-4">
                <span className="text-slate-500">Verification</span>
                <span className="rounded-full bg-slate-900 px-3 py-1 text-xs font-semibold text-white">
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
        <div className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
          <h3 className="text-lg font-semibold text-slate-900">What you can do here</h3>
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            {[
              'Review your order history and current delivery outcomes.',
              'Complete profile details and set your customer password.',
              'Submit complaints with live and uploaded photo evidence.',
              'Review complaint decisions and active device sessions.',
            ].map((item) => (
              <div key={item} className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4 text-sm leading-6 text-slate-700">
                {item}
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
          <h3 className="text-lg font-semibold text-slate-900">Account Health</h3>
          <div className="mt-5 space-y-4">
            <div>
              <div className="mb-2 flex items-center justify-between text-sm text-slate-600">
                <span>Profile readiness</span>
                <span>{needsProfileCompletion ? '55%' : '100%'}</span>
              </div>
              <div className="h-3 rounded-full bg-slate-100">
                <div className={`h-3 rounded-full ${needsProfileCompletion ? 'bg-amber-500' : 'bg-emerald-500'}`} style={{ width: needsProfileCompletion ? '55%' : '100%' }} />
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
              Your complaint tools are strongest once your profile details and password are fully set. Use the profile tab if anything is still missing.
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
