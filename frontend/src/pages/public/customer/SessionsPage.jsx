export default function SessionsPage({ sessions, loadingSessions, revokingOthers, revokingSessionId, onRefresh, onRevokeOthers, onRevoke }) {
  return (
    <div className="rounded-[28px] p-6 shadow-sm" style={{ border: '1px solid var(--color-border)', background: 'var(--color-card)' }}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>Active Devices</h3>
        <div className="flex gap-2">
          <button type="button" onClick={onRefresh} disabled={loadingSessions} className="h-10 rounded-xl px-4 text-xs font-semibold disabled:opacity-60" style={{ border: '1px solid var(--color-border)', background: 'rgba(152,204,64,0.08)', color: 'var(--text-primary)' }}>
            {loadingSessions ? 'Refreshing...' : 'Refresh'}
          </button>
          <button type="button" onClick={onRevokeOthers} disabled={revokingOthers} className="h-10 rounded-xl bg-amber-600 px-4 text-xs font-semibold text-white disabled:opacity-60">
            {revokingOthers ? 'Revoking...' : 'Revoke Others'}
          </button>
        </div>
      </div>

      <div className="grid gap-3 xl:grid-cols-2">
        {sessions.length === 0 && <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>No active sessions found.</p>}
        {sessions.map((s) => (
          <div key={s.id} className="rounded-[24px] p-4" style={{ border: '1px solid var(--color-border)', background: 'rgba(152,204,64,0.06)' }}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>{s.is_current ? 'Current device' : `Session #${s.id}`}</p>
              {!s.is_current && (
                <button type="button" onClick={() => onRevoke(s.id)} disabled={revokingSessionId === s.id} className="h-9 rounded-xl bg-rose-600 px-3 text-xs font-semibold text-white disabled:opacity-60">
                  {revokingSessionId === s.id ? 'Revoking...' : 'Revoke'}
                </button>
              )}
            </div>

            <div className="mt-4 space-y-2 text-sm" style={{ color: 'var(--text-secondary)' }}>
              <div className="flex items-center justify-between gap-4 pb-2" style={{ borderBottom: '1px solid var(--color-border)' }}>
                <span style={{ color: 'var(--text-muted)' }}>IP</span>
                <span className="font-medium" style={{ color: 'var(--text-primary)' }}>{s.ip_address || '-'}</span>
              </div>
              <div className="pb-2" style={{ borderBottom: '1px solid var(--color-border)' }}>
                <p style={{ color: 'var(--text-muted)' }}>User Agent</p>
                <p className="mt-1 break-words" style={{ color: 'var(--text-primary)' }}>{s.user_agent || '-'}</p>
              </div>
              <div className="flex items-center justify-between gap-4">
                <span style={{ color: 'var(--text-muted)' }}>Last Seen</span>
                <span className="font-medium" style={{ color: 'var(--text-primary)' }}>{s.last_seen_at ? new Date(s.last_seen_at).toLocaleString() : '-'}</span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
