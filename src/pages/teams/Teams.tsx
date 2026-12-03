import { useEffect, useState } from 'react'
import { apiErrorMessage } from '../../api/client'
import {
  fetchBodies,
  fetchDesignations,
  fetchPlans,
  fetchTeamRules,
  type Designation,
  type MembershipPlan,
  type OrgBody,
  type TeamKey,
  type TeamRules,
} from '../../api/teams'
import { Loader } from '../../components/ui/Loader'
import { BodiesPanel } from '../../components/teams/BodiesPanel'
import { ApplicationsPanel } from '../../components/teams/ApplicationsPanel'
import { DesignationsPanel } from '../../components/teams/DesignationsPanel'
import { PlansPanel } from '../../components/teams/PlansPanel'
import { RegisterPanel } from '../../components/teams/RegisterPanel'
import { ChangesPanel } from '../../components/teams/ChangesPanel'

type Tab = 'directory' | 'applications' | 'changes' | 'register' | 'designations' | 'membership'
const TABS: [Tab, string][] = [
  ['directory', 'Teams & bodies'],
  ['applications', 'Members & applications'],
  ['changes', 'Designation changes'],
  ['register', 'Register a person'],
  ['designations', 'Designations'],
  ['membership', 'Membership & rules'],
]

interface Data {
  teams: { key: TeamKey; name: string; rootId: string | null }[]
  bodies: OrgBody[]
  designations: Designation[]
  plans: MembershipPlan[]
  rules: TeamRules
}

/** Management, National and International teams: their bodies, designations, membership categories, applications and payments. */
export function Teams() {
  const [data, setData] = useState<Data | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [tab, setTab] = useState<Tab>(() => {
    const hash = window.location.hash.slice(1) as Tab
    return TABS.some(([t]) => t === hash) ? hash : 'directory'
  })
  const [attempt, setAttempt] = useState(0)
  const [bodyFilter, setBodyFilter] = useState<OrgBody | null>(null)

  useEffect(() => {
    let cancelled = false
    Promise.all([fetchBodies(), fetchDesignations(), fetchPlans(), fetchTeamRules()])
      .then(([b, designations, plans, rules]) => !cancelled && setData({ ...b, designations, plans, rules }))
      .catch((err) => !cancelled && setError(apiErrorMessage(err, 'Could not load the teams.')))
    return () => {
      cancelled = true
    }
  }, [attempt])

  const choose = (t: Tab) => {
    setTab(t)
    window.history.replaceState(null, '', `#${t}`)
  }
  const reload = () => setAttempt((n) => n + 1)

  if (error) return <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>
  if (!data) return <Loader label="Loading teams…" />

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap gap-1 border-b border-card-border-alt">
        {TABS.map(([value, label]) => (
          <button
            key={value}
            type="button"
            onClick={() => choose(value)}
            className={`border-b-2 px-4 pb-2.5 text-[13px] font-semibold ${tab === value ? 'border-orange text-orange' : 'border-transparent text-muted hover:text-heading'}`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'directory' && (
        <BodiesPanel
          teams={data.teams}
          bodies={data.bodies}
          bodyTypes={data.rules.bodyTypes}
          onChanged={reload}
          onShowMembers={(body) => {
            setBodyFilter(body)
            choose('applications')
          }}
        />
      )}
      {tab === 'applications' && (
        <ApplicationsPanel
          key={bodyFilter?.id ?? 'all'}
          body={bodyFilter}
          onClearBody={() => setBodyFilter(null)}
          bodies={data.bodies}
          designations={data.designations}
          plans={data.plans}
        />
      )}
      {tab === 'changes' && <ChangesPanel />}
      {tab === 'register' && (
        <RegisterPanel
          teams={data.teams}
          bodies={data.bodies}
          designations={data.designations}
          plans={data.plans}
          onDone={() => {
            reload()
            choose('applications')
          }}
        />
      )}
      {tab === 'designations' && <DesignationsPanel designations={data.designations} plans={data.plans} bodyTypes={data.rules.bodyTypes} onChanged={reload} />}
      {tab === 'membership' && <PlansPanel key={attempt} plans={data.plans} rules={data.rules} onChanged={reload} />}
    </div>
  )
}
