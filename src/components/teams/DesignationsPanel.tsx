import { useMemo, useState } from 'react'
import { Loader2, Plus, Search, SquarePen, Trash2 } from 'lucide-react'
import { apiErrorMessage } from '../../api/client'
import { TEAM_LABEL, deleteDesignation, rupees, saveDesignation, type Designation, type DesignationInput, type MembershipPlan, type TeamKey } from '../../api/teams'
import { useToast } from '../ui/Toast'

const input = 'w-full rounded-lg border border-card-border bg-white px-3 py-2 text-sm text-heading focus:border-orange focus:outline-none'
const TEAMS = Object.keys(TEAM_LABEL) as TeamKey[]
const lines = (s: string) => s.split('\n').map((x) => x.trim()).filter(Boolean)

const blank: DesignationInput = {
  name: '',
  teams: ['national'],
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
}

/** Every designation: which teams and kinds of body it is for, its fee, approval, places, membership needed, and the rest. */
export function DesignationsPanel({
  designations,
  plans,
  bodyTypes,
  onChanged,
}: {
  designations: Designation[]
  plans: MembershipPlan[]
  bodyTypes: string[]
  onChanged: () => void
}) {
  const toast = useToast()
  const [team, setTeam] = useState<TeamKey | 'all'>('all')
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState<{ id: string | null; form: DesignationInput } | null>(null)
  const [busy, setBusy] = useState(false)

  const shown = useMemo(
    () =>
      designations.filter(
        (d) => (team === 'all' || d.teams.includes(team)) && (!query.trim() || d.name.toLowerCase().includes(query.trim().toLowerCase())),
      ),
    [designations, team, query],
  )

  async function save() {
    if (!editing) return
    setBusy(true)
    try {
      await saveDesignation(editing.id, editing.form)
      toast.success('Saved.')
      setEditing(null)
      onChanged()
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Could not save.'))
    } finally {
      setBusy(false)
    }
  }

  async function remove(d: Designation) {
    if (!window.confirm(`Delete ${d.name}? If anyone holds or applied for it, it is switched off instead.`)) return
    try {
      toast.success(await deleteDesignation(d.id))
      onChanged()
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Could not delete.'))
    }
  }

  const f = editing?.form
  const set = (patch: Partial<DesignationInput>) => editing && setEditing({ ...editing, form: { ...editing.form, ...patch } })
  const toggle = <T,>(list: T[], value: T) => (list.includes(value) ? list.filter((x) => x !== value) : [...list, value])

  return (
    <section className="flex flex-col rounded-xl border border-card-border-alt bg-white">
      <div className="flex flex-wrap items-center gap-2 border-b border-card-border-alt px-5 py-3">
        {(['all', ...TEAMS] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTeam(t)}
            className={`rounded-full border px-3 py-1 text-xs font-semibold ${team === t ? 'border-orange bg-orange text-white' : 'border-header-border text-heading'}`}
          >
            {t === 'all' ? 'All' : TEAM_LABEL[t]}
          </button>
        ))}
        <label className="ml-auto flex items-center gap-2 rounded-md border border-header-border bg-search-bg px-2 py-1.5">
          <Search size={12} className="text-muted" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search" className="w-40 bg-transparent text-xs focus:outline-none" />
        </label>
        <button
          type="button"
          onClick={() => setEditing({ id: null, form: { ...blank, teams: team === 'all' ? ['national'] : [team] } })}
          className="flex items-center gap-1 rounded-lg bg-orange px-3 py-2 text-xs font-semibold text-white"
        >
          <Plus size={13} /> Add designation
        </button>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[860px] text-left text-[13px]">
          <thead className="bg-[#faf6ee] text-[11px] uppercase text-[#666]">
            <tr>
              {['Designation', 'Teams', 'Fee', 'Approval', 'Places', 'Holders', ''].map((h) => (
                <th key={h} className="px-4 py-2.5 font-semibold">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.map((d) => (
              <tr key={d.id} className={`border-t border-card-border-alt ${d.isActive ? '' : 'opacity-50'}`}>
                <td className="px-4 py-2.5">
                  <p className="font-semibold text-heading">{d.name}</p>
                  <p className="text-[11px] text-muted">
                    Rank {d.rank}
                    {d.reportsToName ? ` · reports to ${d.reportsToName}` : ''}
                    {d.bodyTypes.length ? ` · ${d.bodyTypes.join(', ')}` : ''}
                    {d.isActive ? '' : ' · off'}
                  </p>
                </td>
                <td className="px-4 py-2.5 text-[12px] text-body">{d.teams.map((t) => TEAM_LABEL[t].replace(' Team', '')).join(', ')}</td>
                <td className="px-4 py-2.5 font-semibold text-heading">{d.fee ? rupees(d.fee) : 'Free'}</td>
                <td className="px-4 py-2.5 text-[12px] text-body">{d.requiresApproval ? 'Needed' : 'Automatic'}</td>
                <td className="px-4 py-2.5 text-[12px] text-body">{d.vacancies ?? 'No limit'}</td>
                <td className="px-4 py-2.5 text-[12px] text-body">{d.holders ?? 0}</td>
                <td className="px-4 py-2.5">
                  <div className="flex justify-end gap-3">
                    <button
                      type="button"
                      title="Edit"
                      onClick={() => {
                        const { id, holders: _h, reportsToName: _r, ...form } = d
                        setEditing({ id, form })
                      }}
                      className="text-orange"
                    >
                      <SquarePen size={14} />
                    </button>
                    <button type="button" title="Delete" onClick={() => remove(d)} className="text-red-500">
                      <Trash2 size={14} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {editing && f && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 p-4">
          <div className="my-8 flex w-full max-w-2xl flex-col gap-4 rounded-2xl bg-white p-6 shadow-xl">
            <p className="text-lg font-semibold text-heading">{editing.id ? `Edit ${f.name || 'designation'}` : 'Add a designation'}</p>
            <div className="grid gap-3 md:grid-cols-2">
              <Field label="Name">
                <input value={f.name} onChange={(e) => set({ name: e.target.value.slice(0, 120) })} className={input} />
              </Field>
              <Field label="Fee (₹, 0 = free)">
                <input type="number" min={0} value={f.fee} onChange={(e) => set({ fee: Math.max(0, Math.floor(Number(e.target.value) || 0)) })} className={input} />
              </Field>
              <Field label="Teams" wide>
                <div className="flex flex-wrap gap-2">
                  {TEAMS.map((t) => (
                    <Chip key={t} on={f.teams.includes(t)} onClick={() => set({ teams: toggle(f.teams, t) })}>
                      {TEAM_LABEL[t]}
                    </Chip>
                  ))}
                </div>
              </Field>
              <Field label="For these kinds of body (none = any)" wide>
                <div className="flex flex-wrap gap-1.5">
                  {bodyTypes.map((t) => (
                    <Chip key={t} on={f.bodyTypes.includes(t)} onClick={() => set({ bodyTypes: toggle(f.bodyTypes, t) })}>
                      {t}
                    </Chip>
                  ))}
                </div>
              </Field>
              <Field label="Membership needed (none = any)" wide>
                <div className="flex flex-wrap gap-1.5">
                  {plans.map((p) => (
                    <Chip key={p.id} on={f.eligiblePlans.includes(p.id)} onClick={() => set({ eligiblePlans: toggle(f.eligiblePlans, p.id) })}>
                      {p.name}
                    </Chip>
                  ))}
                </div>
              </Field>
              <Field label="Places per body (blank = no limit)">
                <input
                  type="number"
                  min={0}
                  value={f.vacancies ?? ''}
                  onChange={(e) => set({ vacancies: e.target.value === '' ? null : Math.max(0, Math.floor(Number(e.target.value))) })}
                  className={input}
                />
              </Field>
              <Field label="Valid for (months, blank = no end)">
                <input
                  type="number"
                  min={1}
                  value={f.validityMonths ?? ''}
                  onChange={(e) => set({ validityMonths: e.target.value === '' ? null : Math.max(1, Math.floor(Number(e.target.value))) })}
                  className={input}
                />
              </Field>
              <Field label="Rank (smaller = more senior)">
                <input type="number" min={0} value={f.rank} onChange={(e) => set({ rank: Math.max(0, Math.floor(Number(e.target.value) || 0)) })} className={input} />
              </Field>
              <Field label="Reports to">
                <select value={f.reportsTo ?? ''} onChange={(e) => set({ reportsTo: e.target.value || null })} className={input}>
                  <option value="">—</option>
                  {designations
                    .filter((d) => d.id !== editing.id)
                    .map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                </select>
              </Field>
              <Field label="Responsibilities" wide>
                <textarea rows={3} value={f.responsibilities ?? ''} onChange={(e) => set({ responsibilities: e.target.value.slice(0, 2000) || null })} className={`${input} resize-none`} />
              </Field>
              <Field label="Benefits (one per line)">
                <textarea rows={3} value={f.benefits.join('\n')} onChange={(e) => set({ benefits: lines(e.target.value) })} className={`${input} resize-none`} />
              </Field>
              <Field label="Documents to upload (one per line)">
                <textarea rows={3} value={f.requiredDocuments.join('\n')} onChange={(e) => set({ requiredDocuments: lines(e.target.value) })} className={`${input} resize-none`} placeholder="e.g. Photo ID" />
              </Field>
              <div className="flex flex-col gap-2 md:col-span-2">
                <Check on={f.requiresApproval} onChange={(v) => set({ requiresApproval: v })}>
                  The team approves each application
                </Check>
                <Check on={f.certificateEligible} onChange={(v) => set({ certificateEligible: v })}>
                  Holders can receive an appointment certificate
                </Check>
                <Check on={f.isActive} onChange={(v) => set({ isActive: v })}>
                  On (shown on the registration form)
                </Check>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditing(null)} className="rounded-lg px-4 py-2 text-sm font-semibold text-heading hover:bg-search-bg">
                Cancel
              </button>
              <button
                type="button"
                disabled={busy || !f.name.trim() || !f.teams.length}
                onClick={save}
                className="flex items-center gap-2 rounded-lg bg-orange px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
              >
                {busy && <Loader2 size={13} className="animate-spin" />} Save
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}

function Field({ label, wide, children }: { label: string; wide?: boolean; children: React.ReactNode }) {
  return (
    <label className={`flex flex-col gap-1 text-[12px] font-semibold text-heading ${wide ? 'md:col-span-2' : ''}`}>
      {label}
      {children}
    </label>
  )
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${on ? 'border-orange bg-orange/10 text-orange' : 'border-card-border text-body'}`}
    >
      {children}
    </button>
  )
}

function Check({ on, onChange, children }: { on: boolean; onChange: (v: boolean) => void; children: React.ReactNode }) {
  return (
    <label className="flex items-center gap-2 text-[13px] text-heading">
      <input type="checkbox" checked={on} onChange={(e) => onChange(e.target.checked)} className="size-4 accent-orange" />
      {children}
    </label>
  )
}
