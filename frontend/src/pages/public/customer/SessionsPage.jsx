export default function SessionsPage({ sessions, loadingSessions, revokingOthers, revokingSessionId, onRefresh, onRevokeOthers, onRevoke }) {
  return (
    <div className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-lg font-semibold">Active Devices</h3>
        <div className="flex gap-2">
          <button type="button" onClick={onRefresh} disabled={loadingSessions} className="h-10 rounded-xl border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-700 disabled:opacity-60">
            {loadingSessions ? 'Refreshing...' : 'Refresh'}
          </button>
          <button type="button" onClick={onRevokeOthers} disabled={revokingOthers} className="h-10 rounded-xl bg-amber-600 px-4 text-xs font-semibold text-white disabled:opacity-60">
            {revokingOthers ? 'Revoking...' : 'Revoke Others'}
          </button>
        </div>
      </div>

      <div className="grid gap-3 xl:grid-cols-2">
        {sessions.length === 0 && <p className="text-sm text-slate-600">No active sessions found.</p>}
        {sessions.map((s) => (
          <div key={s.id} className="rounded-[24px] border border-slate-200 bg-slate-50 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-semibold text-slate-800">{s.is_current ? 'Current device' : `Session #${s.id}`}</p>
              {!s.is_current && (
                <button type="button" onClick={() => onRevoke(s.id)} disabled={revokingSessionId === s.id} className="h-9 rounded-xl bg-rose-600 px-3 text-xs font-semibold text-white disabled:opacity-60">
                  {revokingSessionId === s.id ? 'Revoking...' : 'Revoke'}
                </button>
              )}
            </div>

            <div className="mt-4 space-y-2 text-sm text-slate-700">
              <div className="flex items-center justify-between gap-4 border-b border-slate-200 pb-2">
                <span className="text-slate-500">IP</span>
                <span className="font-medium text-slate-900">{s.ip_address || '-'}</span>
              </div>
              <div className="border-b border-slate-200 pb-2">
                <p className="text-slate-500">User Agent</p>
                <p className="mt-1 break-words text-slate-900">{s.user_agent || '-'}</p>
              </div>
              <div className="flex items-center justify-between gap-4">
                <span className="text-slate-500">Last Seen</span>
                <span className="font-medium text-slate-900">{s.last_seen_at ? new Date(s.last_seen_at).toLocaleString() : '-'}</span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
