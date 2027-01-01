import { useEffect, useMemo, useState } from 'react'
import { Briefcase, ClipboardList, Crown, Flag, Globe2, Repeat, Settings2, UserPlus, Users, type LucideIcon } from 'lucide-react'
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
import { TeamDesignations } from '../../components/teams/TeamDesignations'
import { ApplicationsPanel } from '../../components/teams/ApplicationsPanel'
import { PlansPanel } from '../../components/teams/PlansPanel'
import { RegisterPanel } from '../../components/teams/RegisterPanel'
import { ChangesPanel } from '../../components/teams/ChangesPanel'
import { Upgrades } from '../upgrades/Upgrades'
import { CountBadge } from '../../components/ui/CountBadge'
import { usePendingCounts } from '../../components/layout/usePendingCounts'

type Tab = 'directory' | 'people' | 'membership'
type People = 'applications' | 'website' | 'changes' | 'register'
const TABS: [Tab, string, LucideIcon][] = [
  ['directory', 'Teams & bodies', Users],
  ['people', 'Members & applications', ClipboardList],
  ['membership', 'Membership & rules', Settings2],
]
const PEOPLE: [People, string, LucideIcon][] = [
  ['applications', 'Members', Users],
  ['website', 'Website applications', ClipboardList],
  ['changes', 'Designation changes', Repeat],
  ['register', 'Register a person', UserPlus],
]
/** The three teams, in the order the admin asked for. */
const TEAMS: { key: TeamKey; icon: LucideIcon; tone: string }[] = [
  { key: 'national', icon: Flag, tone: '#f47700' },
  { key: 'management', icon: Briefcase, tone: '#8a2424' },
  { key: 'international', icon: Globe2, tone: '#c9971a' },
  { key: 'patrons', icon: Crown, tone: '#5b1414' },
]

interface Data {
  teams: { key: TeamKey; name: string; rootId: string | null }[]
  bodies: OrgBody[]
  designations: Designation[]
  plans: MembershipPlan[]
  rules: TeamRules
}

/** Reads the place in the page from the address: older links (#applications, #changes, #register, #designations) still land right. */
function fromHash(): { tab: Tab; people: People; team: TeamKey } {
  const h = window.location.hash.slice(1)
  const team = (['national', 'management', 'international', 'patrons'] as TeamKey[]).find((t) => h === t) ?? 'national'
  if (h === 'membership') return { tab: 'membership', people: 'applications', team }
  if (h === 'people' || PEOPLE.some(([p]) => p === h)) return { tab: 'people', people: PEOPLE.some(([p]) => p === h) ? (h as People) : 'applications', team }
  return { tab: 'directory', people: 'applications', team }
}

/**
 * Teams & Membership, in three parts. "Teams & bodies": pick the National, Management or International team to see its
 * bodies and its designations (fee and the levels each is open for). "Members & applications": the team's members and
 * applications, the website's applications, designation changes and registering a person, together. "Membership & rules":
 * the member levels and prices the website uses, and the kinds of body.
 */
export function Teams() {
  const [data, setData] = useState<Data | null>(null)
  const [error, setError] = useState<string | null>(null)
  const start = useMemo(fromHash, [])
  const [tab, setTab] = useState<Tab>(start.tab)
  const [people, setPeople] = useState<People>(start.people)
  const [team, setTeam] = useState<TeamKey>(start.team)
  const [attempt, setAttempt] = useState(0)
  const pending = usePendingCounts()
  const waiting: Record<People, number> = { applications: pending?.teams ?? 0, website: pending?.upgrades ?? 0, changes: pending?.changes ?? 0, register: 0 }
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

  const go = (t: Tab, p: People = people) => {
    setTab(t)
    setPeople(p)
    window.history.replaceState(null, '', `#${t === 'people' ? p : t === 'directory' ? team : t}`)
  }
  const reload = () => setAttempt((n) => n + 1)

  if (error) return <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>
  if (!data) return <Loader label="Loading teams…" />

  const teamName = data.teams.find((t) => t.key === team)?.name ?? team
  const stats = (key: TeamKey) => {
    const list = data.bodies.filter((b) => b.team === key)
    return { bodies: Math.max(0, list.length - 1), members: list.reduce((n, b) => n + b.members, 0), posts: data.designations.filter((d) => d.isActive && d.teams.includes(key)).length }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex w-fit flex-wrap gap-1 rounded-2xl border border-card-border-alt bg-white/90 p-1.5 shadow-sm backdrop-blur" role="tablist">
        {TABS.map(([value, label, Icon]) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={tab === value}
            onClick={() => go(value)}
            className={`flex items-center gap-2 rounded-xl px-4 py-2 text-[13px] font-semibold transition-colors ${tab === value ? 'bg-maroon text-white shadow' : 'text-body hover:bg-search-bg hover:text-heading'}`}
          >
            <Icon size={15} /> {label}
            {value === 'people' && <CountBadge count={waiting.applications + waiting.website + waiting.changes} />}
          </button>
        ))}
      </div>

      {tab === 'directory' && (
        <>
          <div className="grid gap-4 md:grid-cols-3">
            {TEAMS.map(({ key, icon: Icon, tone }) => {
              const on = team === key
              const s = stats(key)
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    setTeam(key)
                    window.history.replaceState(null, '', `#${key}`)
                  }}
                  aria-pressed={on}
                  className={`group relative isolate flex items-center gap-4 overflow-hidden rounded-2xl border p-4 text-left transition-all ${on ? 'border-transparent text-white shadow-[0_14px_30px_rgba(61,16,16,0.25)]' : 'border-card-border-alt bg-white/90 hover:-translate-y-0.5 hover:shadow-md'}`}
                  style={on ? { background: `linear-gradient(135deg, ${tone}, #3d1010)` } : undefined}
                >
                  <span aria-hidden className="absolute -right-6 -bottom-8 -z-10 size-28 rounded-full opacity-15" style={{ background: on ? '#fff' : tone }} />
                  <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl" style={on ? { background: 'rgba(255,255,255,0.18)' } : { background: `${tone}1a`, color: tone }}>
                    <Icon size={22} />
                  </span>
                  <span className="min-w-0">
                    <span className={`block font-display text-xl font-bold ${on ? 'text-white' : 'text-maroon'}`}>{data.teams.find((t) => t.key === key)?.name ?? key}</span>
                    <span className={`block text-[12px] ${on ? 'text-white/80' : 'text-muted'}`}>
                      {s.members} members · {s.bodies} bodies · {s.posts} designations
                    </span>
                  </span>
                </button>
              )
            })}
          </div>

          <BodiesPanel
            key={team}
            team={team}
            teams={data.teams}
            bodies={data.bodies}
            bodyTypes={data.rules.bodyTypes}
            onChanged={reload}
            onShowMembers={(body) => {
              setBodyFilter(body)
              go('people', 'applications')
            }}
          />
          <TeamDesignations key={`d-${team}`} team={team} teamName={teamName} designations={data.designations} bodies={data.bodies} onChanged={reload} />
        </>
      )}

      {tab === 'people' && (
        <>
          <div className="flex flex-wrap gap-1 border-b border-card-border-alt">
            {PEOPLE.map(([value, label, Icon]) => (
              <button
                key={value}
                type="button"
                onClick={() => go('people', value)}
                className={`flex items-center gap-1.5 border-b-2 px-4 pb-2.5 text-[13px] font-semibold ${people === value ? 'border-orange text-orange' : 'border-transparent text-muted hover:text-heading'}`}
              >
                <Icon size={14} /> {label}
                <CountBadge count={waiting[value]} />
              </button>
            ))}
          </div>
          {people === 'applications' && (
            <ApplicationsPanel
              key={bodyFilter?.id ?? 'all'}
              body={bodyFilter}
              onClearBody={() => setBodyFilter(null)}
              bodies={data.bodies}
              designations={data.designations}
              plans={data.plans}
            />
          )}
          {people === 'website' && <Upgrades embedded />}
          {people === 'changes' && <ChangesPanel />}
          {people === 'register' && (
            <RegisterPanel
              teams={data.teams}
              bodies={data.bodies}
              designations={data.designations}
              onDone={() => {
                reload()
                go('people', 'applications')
              }}
            />
          )}
        </>
      )}

      {tab === 'membership' && <PlansPanel key={attempt} rules={data.rules} onChanged={reload} />}
    </div>
  )
}
