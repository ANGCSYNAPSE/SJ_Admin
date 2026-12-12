import { useMemo, useState } from 'react'
import { Check, Loader2, Plus, Trash2, X } from 'lucide-react'
import { apiErrorMessage } from '../../api/client'
import { deleteDesignation, rupees, saveDesignation, type Designation, type DesignationInput, type OrgBody, type TeamKey } from '../../api/teams'
import { useToast } from '../ui/Toast'

const input = 'rounded-lg border border-card-border bg-white px-2.5 py-1.5 text-[13px] text-heading focus:border-orange focus:outline-none'

/** What a level is called: the top of the National team is the national level, the rest by the kind of body. */
const levelName = (team: TeamKey, type: string) => (team === 'national' && type === 'Country' ? 'National' : type)

/**
 * How many people may hold it in each place: a whole number, or empty for no limit (a Member, say). The website shows a
 * full designation with who holds it, and no one else can apply for it there.
 */
function SeatsInput({ value, onChange }: { value: number | null; onChange: (v: number | null) => void }) {
  return (
    <input
      type="number"
      min={1}
      value={value ?? ''}
      placeholder="∞ No limit"
      onChange={(e) => {
        const raw = e.target.value.trim()
        onChange(raw === '' ? null : Math.max(1, Math.min(100_000, Math.floor(Number(raw) || 1))))
      }}
      title={value == null ? 'No limit: anyone may apply' : `${value} ${value === 1 ? 'person' : 'people'} in each place`}
      className={`${input} w-full`}
    />
  )
}

const blank = (team: TeamKey): DesignationInput => ({
  name: '',
  teams: [team],
  bodyTypes: [],
  fee: 0,
  requiresApproval: true,
  vacancies: null,
  eligiblePlans: [],
  responsibilities: null,
  benefits: [],
  validityMonths: null,
  rank: 100,
  reportsTo: null,
  requiredDocuments: [],
  certificateEligible: true,
  isActive: true,
})

/** Only the fields the server takes: it lists more (created and updated times...), and it refuses a save that sends them back. */
const asInput = (d: Designation): DesignationInput => ({
  name: d.name,
  teams: d.teams,
  bodyTypes: d.bodyTypes ?? [],
  fee: d.fee ?? 0,
  requiresApproval: d.requiresApproval ?? true,
  vacancies: d.vacancies ?? null,
  eligiblePlans: d.eligiblePlans ?? [],
  responsibilities: d.responsibilities ?? null,
  benefits: d.benefits ?? [],
  validityMonths: d.validityMonths ?? null,
  rank: d.rank ?? 100,
  reportsTo: d.reportsTo ?? null,
  requiredDocuments: d.requiredDocuments ?? [],
  certificateEligible: d.certificateEligible ?? true,
  isActive: d.isActive ?? true,
})

/**
 * The designations of one team, as the website's application form offers them: each with its fee, the levels it is open
 * for (every level, or only some: "National" alone, say, and not the states and districts below) and whether it is on.
 * Changes are saved a row at a time. A designation shared with another team is only taken out of this one.
 */
export function TeamDesignations({ team, teamName, designations, bodies, onChanged }: { team: TeamKey; teamName: string; designations: Designation[]; bodies: OrgBody[]; onChanged: () => void }) {
  const toast = useToast()
  const [drafts, setDrafts] = useState<Record<string, DesignationInput>>({})
  const [adding, setAdding] = useState<DesignationInput | null>(null)
  const [busy, setBusy] = useState<string | null>(null)

  // the levels of this team: the kinds of body in its tree, from the top down
  const levels = useMemo(() => {
    const depth = new Map<string, number>()
    const parent = new Map(bodies.map((b) => [b.id, b.parentId]))
    const deep = (id: string | null): number => (id && parent.has(id) ? 1 + deep(parent.get(id) ?? null) : 0)
    for (const b of bodies) if (b.team === team) depth.set(b.type, Math.min(depth.get(b.type) ?? 99, deep(b.id)))
    return [...depth.entries()].sort((a, b) => a[1] - b[1]).map(([t]) => t)
  }, [bodies, team])

  const list = designations.filter((d) => d.teams.includes(team)).sort((a, b) => a.rank - b.rank || a.name.localeCompare(b.name))
  const form = (d: Designation) => drafts[d.id] ?? asInput(d)
  const edit = (d: Designation, patch: Partial<DesignationInput>) => setDrafts({ ...drafts, [d.id]: { ...form(d), ...patch } })

  /** No kinds of body named: open at every level, in every team it is in. */
  const everywhere = (f: DesignationInput) => f.bodyTypes.length === 0
  /** The kinds of body it is limited to in its other teams (kept as they are when this team's levels change). */
  const elsewhere = (f: DesignationInput) =>
    everywhere(f) ? [...new Set(bodies.filter((b) => b.team !== team && f.teams.includes(b.team)).map((b) => b.type))] : f.bodyTypes.filter((t) => !levels.includes(t))
  /** The levels of this team it is open at. */
  const openHere = (f: DesignationInput) => (everywhere(f) ? levels : f.bodyTypes.filter((t) => levels.includes(t)))
  const limitTo = (f: DesignationInput, here: string[]) => {
    const others = elsewhere(f)
    return here.length === levels.length && others.length === 0 ? [] : [...others, ...here]
  }
  /** Turns one level on or off. Turning off the last one is not done: the switch takes a designation off altogether. */
  const toggle = (f: DesignationInput, type: string): string[] => {
    const here = openHere(f)
    if (everywhere(f)) return limitTo(f, [type])
    const next = here.includes(type) ? here.filter((t) => t !== type) : [...here, type]
    return next.length ? limitTo(f, next) : f.bodyTypes
  }

  async function run(key: string, work: () => Promise<unknown>, success: string) {
    setBusy(key)
    try {
      await work()
      toast.success(success)
      onChanged()
      return true
    } catch (err) {
      toast.error(apiErrorMessage(err, 'That did not work.'))
      return false
    } finally {
      setBusy(null)
    }
  }

  const save = (d: Designation) =>
    run(d.id, () => saveDesignation(d.id, form(d)), 'Saved.').then((ok) => {
      if (!ok) return
      const { [d.id]: _gone, ...rest } = drafts
      setDrafts(rest)
    })

  const remove = (d: Designation) => {
    if (d.teams.length > 1) {
      if (!window.confirm(`Take ${d.name} out of the ${teamName}? It stays in the other teams.`)) return
      void run(d.id, () => saveDesignation(d.id, { ...asInput(d), teams: d.teams.filter((t) => t !== team) }), 'Taken out of this team.')
      return
    }
    if (!window.confirm(`Delete ${d.name}? If anyone holds or applied for it, it is switched off instead.`)) return
    void run(d.id, () => deleteDesignation(d.id), 'Deleted (or switched off if someone holds it).')
  }

  const levelChips = (f: DesignationInput, onPick: (bodyTypes: string[]) => void) => {
    const here = openHere(f)
    const every = levels.length > 0 && levels.every((t) => here.includes(t))
    return (
      <div className="flex flex-wrap gap-1">
        <button
          type="button"
          onClick={() => onPick(limitTo(f, levels))}
          className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition-colors ${every ? 'border-orange bg-orange text-white' : 'border-card-border text-body hover:border-orange'}`}
        >
          Every level
        </button>
        {levels.map((t) => {
          const on = !every && here.includes(t)
          return (
            <button
              key={t}
              type="button"
              onClick={() => onPick(toggle(f, t))}
              className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition-colors ${on ? 'border-orange bg-orange/10 text-orange' : 'border-card-border text-body hover:border-orange'}`}
            >
              {levelName(team, t)}
            </button>
          )
        })}
        {here.length === 0 && <span className="text-[11px] text-red-600">Not open at any level here</span>}
      </div>
    )
  }

  return (
    <section className="flex flex-col gap-4 rounded-2xl border border-card-border-alt bg-white/95 p-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold text-maroon">Designations in the {teamName}</h2>
          <p className="text-[12.5px] text-body">What the website's application form offers. Set each one's fee, how many people may hold it in each place (empty for no limit), and the levels it is open for.</p>
        </div>
        {!adding && (
          <button type="button" onClick={() => setAdding(blank(team))} className="flex items-center gap-1 rounded-lg bg-orange px-3.5 py-2 text-[13px] font-semibold text-white">
            <Plus size={14} /> Add designation
          </button>
        )}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[880px] text-left text-[13px]">
          <thead className="text-[11px] uppercase tracking-wide text-muted">
            <tr className="border-b border-card-border-alt">
              <th className="py-2 pr-3 font-semibold">Designation</th>
              <th className="w-[130px] py-2 pr-3 font-semibold">Fee (₹)</th>
              <th className="w-[110px] py-2 pr-3 font-semibold" title="How many people may hold it in each place. Empty: no limit.">Seats per place</th>
              <th className="py-2 pr-3 font-semibold">Open for</th>
              <th className="w-[70px] py-2 pr-3 font-semibold">People</th>
              <th className="w-[60px] py-2 pr-3 font-semibold">On</th>
              <th className="w-[110px] py-2" />
            </tr>
          </thead>
          <tbody>
            {adding && (
              <tr className="border-b border-card-border-alt bg-orange/5">
                <td className="py-2.5 pr-3">
                  <input autoFocus value={adding.name} onChange={(e) => setAdding({ ...adding, name: e.target.value.slice(0, 120) })} placeholder="e.g. Joint Secretary" className={`${input} w-full`} />
                </td>
                <td className="py-2.5 pr-3">
                  <input type="number" min={0} value={adding.fee} onChange={(e) => setAdding({ ...adding, fee: Math.max(0, Math.floor(Number(e.target.value) || 0)) })} className={`${input} w-full`} />
                </td>
                <td className="py-2.5 pr-3">
                  <SeatsInput value={adding.vacancies} onChange={(vacancies) => setAdding({ ...adding, vacancies })} />
                </td>
                <td className="py-2.5 pr-3">{levelChips(adding, (bodyTypes) => setAdding({ ...adding, bodyTypes }))}</td>
                <td />
                <td />
                <td className="py-2.5">
                  <span className="flex justify-end gap-1">
                    <button
                      type="button"
                      disabled={busy === 'new' || !adding.name.trim()}
                      onClick={() => void run('new', () => saveDesignation(null, { ...adding, name: adding.name.trim(), rank: list.length ? Math.max(...list.map((d) => d.rank)) + 1 : 10 }), 'Designation added.').then((ok) => ok && setAdding(null))}
                      className="flex items-center gap-1 rounded-lg bg-orange px-2.5 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
                    >
                      {busy === 'new' ? <Loader2 size={12} className="animate-spin" /> : <Check size={12} />} Add
                    </button>
                    <button type="button" onClick={() => setAdding(null)} aria-label="Cancel" className="rounded-lg p-1.5 text-muted hover:text-heading">
                      <X size={14} />
                    </button>
                  </span>
                </td>
              </tr>
            )}
            {list.map((d) => {
              const f = form(d)
              const dirty = Boolean(drafts[d.id])
              // a switched-off designation is faded, but its switch and Save stay clear
              const dim = f.isActive ? '' : 'opacity-55'
              return (
                <tr key={d.id} className="border-b border-card-border-alt last:border-0">
                  <td className={`py-2.5 pr-3 ${dim}`}>
                    <input value={f.name} onChange={(e) => edit(d, { name: e.target.value.slice(0, 120) })} className={`${input} w-full font-semibold`} />
                    {d.teams.length > 1 && <p className="mt-0.5 text-[10.5px] text-muted">Also in the {d.teams.filter((t) => t !== team).map((t) => (t === 'national' ? 'National' : t === 'management' ? 'Management' : 'International')).join(' and ')} team</p>}
                  </td>
                  <td className={`py-2.5 pr-3 ${dim}`}>
                    <input type="number" min={0} value={f.fee} onChange={(e) => edit(d, { fee: Math.max(0, Math.floor(Number(e.target.value) || 0)) })} className={`${input} w-full`} title={f.fee ? rupees(f.fee) : 'Free'} />
                  </td>
                  <td className={`py-2.5 pr-3 ${dim}`}>
                    <SeatsInput value={f.vacancies} onChange={(vacancies) => edit(d, { vacancies })} />
                  </td>
                  <td className={`py-2.5 pr-3 ${dim}`}>{levelChips(f, (bodyTypes) => edit(d, { bodyTypes }))}</td>
                  <td className={`py-2.5 pr-3 text-body ${dim}`}>{d.holders ?? 0}</td>
                  <td className="py-2.5 pr-3">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={f.isActive}
                      aria-label={f.isActive ? `Switch ${d.name} off` : `Switch ${d.name} on`}
                      onClick={() => edit(d, { isActive: !f.isActive })}
                      className={`relative h-5 w-9 rounded-full transition-colors ${f.isActive ? 'bg-success' : 'bg-[#d9cfc3]'}`}
                    >
                      <span className={`absolute top-0.5 size-4 rounded-full bg-white shadow transition-all ${f.isActive ? 'left-[18px]' : 'left-0.5'}`} />
                    </button>
                  </td>
                  <td className="py-2.5">
                    <span className="flex items-center justify-end gap-1">
                      {dirty && (
                        <button type="button" disabled={busy === d.id || !f.name.trim()} onClick={() => void save(d)} className="flex items-center gap-1 rounded-lg bg-orange px-2.5 py-1.5 text-xs font-semibold text-white disabled:opacity-50">
                          {busy === d.id ? <Loader2 size={12} className="animate-spin" /> : <Check size={12} />} Save
                        </button>
                      )}
                      <button type="button" disabled={busy === d.id} onClick={() => remove(d)} title={d.teams.length > 1 ? 'Take out of this team' : 'Delete'} aria-label={`Delete ${d.name}`} className="rounded-lg p-1.5 text-muted hover:bg-red-50 hover:text-red-600">
                        <Trash2 size={14} />
                      </button>
                    </span>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
        {list.length === 0 && !adding && <p className="py-6 text-center text-sm text-muted">No designations in this team yet.</p>}
      </div>
    </section>
  )
}
