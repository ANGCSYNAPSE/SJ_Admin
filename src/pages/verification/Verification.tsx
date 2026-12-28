import { useCallback, useState } from 'react'
import { JoinTeamRequests } from '../../components/verification/JoinTeamRequests'
import { RoleRequests } from '../../components/verification/RoleRequests'

type Tab = 'roles' | 'team'

/**
 * What the team checks: roles people add from "Upgrade profile" (Artist, Temple... or a custom one) and requests to join a
 * team. Accounts themselves need no checking.
 */
export function Verification() {
  const [tab, setTab] = useState<Tab>('roles')
  const [counts, setCounts] = useState<Partial<Record<Tab, number>>>({})
  const countRoles = useCallback((n: number) => setCounts((c) => ({ ...c, roles: n })), [])
  const countTeam = useCallback((n: number) => setCounts((c) => ({ ...c, team: n })), [])

  const tabs: { id: Tab; label: string }[] = [
    { id: 'roles', label: 'Profile upgrades' },
    { id: 'team', label: 'Join Team' },
  ]

  return (
    <div className="flex flex-col gap-5">
      <p className="max-w-3xl text-[13px] text-body">Approve roles added from Upgrade profile, and requests to join a team.</p>

      <div className="flex gap-1 overflow-x-auto border-b border-card-border-alt">
        {tabs.map((t) => {
          const n = counts[t.id]
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`-mb-px whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors ${
                tab === t.id ? 'border-orange text-orange' : 'border-transparent text-body hover:text-heading'
              }`}
            >
              {t.label}
              {n !== undefined && <span className={`ml-1.5 rounded-full px-2 py-0.5 text-[11px] ${n ? 'bg-orange text-white' : 'bg-search-bg'}`}>{n}</span>}
            </button>
          )
        })}
      </div>

      {/* both kept mounted so each tab's count stays right */}
      <div className={tab === 'roles' ? '' : 'hidden'}>
        <RoleRequests onCount={countRoles} />
      </div>
      <div className={tab === 'team' ? '' : 'hidden'}>
        <JoinTeamRequests onCount={countTeam} />
      </div>
    </div>
  )
}
