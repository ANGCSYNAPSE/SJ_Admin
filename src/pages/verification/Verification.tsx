import { useCallback, useState } from 'react'
import { RoleRequests, type RoleCounts, type RoleView } from '../../components/verification/RoleRequests'

/**
 * Profile upgrades: the roles people add from "Upgrade profile" (Artist, Temple... or a custom one). Pending ones are
 * approved or declined here. Join Team requests are on Membership upgrades; accounts themselves need no checking.
 */
export function Verification() {
  const [view, setView] = useState<RoleView>('pending')
  const [counts, setCounts] = useState<RoleCounts>()
  const onCounts = useCallback((c: RoleCounts) => setCounts(c), [])

  const tabs: { id: RoleView; label: string }[] = [
    { id: 'pending', label: 'Pending verification' },
    { id: 'verified', label: 'Verified accounts' },
    { id: 'all', label: 'Everyone' },
  ]

  return (
    <div className="flex flex-col gap-5">
      <p className="max-w-3xl text-[13px] text-body">Roles people add from Upgrade profile. Join Team requests are on Membership upgrades.</p>

      <div className="flex gap-1 overflow-x-auto border-b border-card-border-alt">
        {tabs.map((t) => {
          const n = counts?.[t.id]
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setView(t.id)}
              className={`-mb-px whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors ${
                view === t.id ? 'border-orange text-orange' : 'border-transparent text-body hover:text-heading'
              }`}
            >
              {t.label}
              {n !== undefined && (
                <span className={`ml-1.5 rounded-full px-2 py-0.5 text-[11px] ${t.id === 'pending' && n ? 'bg-orange text-white' : 'bg-search-bg'}`}>{n}</span>
              )}
            </button>
          )
        })}
      </div>

      <RoleRequests view={view} onCounts={onCounts} />
    </div>
  )
}
