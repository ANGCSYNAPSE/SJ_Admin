import { useState } from 'react'
import { Loader2, Plus, Trash2 } from 'lucide-react'
import { apiErrorMessage } from '../../api/client'
import { deletePlan, rupees, saveTeamRules, savePlan, type MembershipPlan, type TeamRules } from '../../api/teams'
import { useToast } from '../ui/Toast'

const input = 'w-full rounded-lg border border-card-border bg-white px-3 py-2 text-sm text-heading focus:border-orange focus:outline-none'
type Draft = Omit<MembershipPlan, 'id' | 'slug'> & { id: string | null; slug?: string }

/** Membership categories (independent of designations) and the volunteer and body-type switches. */
export function PlansPanel({ plans, rules, onChanged }: { plans: MembershipPlan[]; rules: TeamRules; onChanged: () => void }) {
  const toast = useToast()
  const [drafts, setDrafts] = useState<Draft[]>(() => plans.map((p) => ({ ...p })))
  const [rulesDraft, setRulesDraft] = useState(rules)
  const [busy, setBusy] = useState<string | null>(null)

  async function run(key: string, work: () => Promise<unknown>, success: string) {
    setBusy(key)
    try {
      await work()
      toast.success(success)
      onChanged()
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Could not save.'))
    } finally {
      setBusy(null)
    }
  }

  const edit = (i: number, patch: Partial<Draft>) => setDrafts(drafts.map((d, j) => (j === i ? { ...d, ...patch } : d)))

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-4 rounded-xl border border-card-border-alt bg-white p-5">
        <div>
          <h2 className="font-display text-lg font-bold text-maroon">Membership categories</h2>
          <p className="text-[13px] text-body">
            A person holds one category, apart from any designation. Fees are worked out on the server: everything held, less every verified payment
            (the joining fee counts).
          </p>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          {drafts.map((d, i) => (
            <div key={d.id ?? `new-${i}`} className={`flex flex-col gap-2 rounded-lg border border-card-border-alt p-4 ${d.isActive ? '' : 'opacity-60'}`}>
              <div className="grid grid-cols-[1fr_120px] gap-2">
                <input value={d.name} onChange={(e) => edit(i, { name: e.target.value.slice(0, 80) })} placeholder="Name" className={input} />
                <input type="number" min={0} value={d.fee} onChange={(e) => edit(i, { fee: Math.max(0, Math.floor(Number(e.target.value) || 0)) })} className={input} />
              </div>
              <textarea rows={2} value={d.description ?? ''} onChange={(e) => edit(i, { description: e.target.value || null })} placeholder="Description" className={`${input} resize-none`} />
              <textarea
                rows={3}
                value={d.benefits.join('\n')}
                onChange={(e) => edit(i, { benefits: e.target.value.split('\n').map((x) => x.trim()).filter(Boolean) })}
                placeholder="Benefits (one per line)"
                className={`${input} resize-none`}
              />
              <input value={d.eligibility ?? ''} onChange={(e) => edit(i, { eligibility: e.target.value || null })} placeholder="Who may choose it (optional)" className={input} />
              <div className="flex flex-wrap items-center gap-3">
                <label className="flex items-center gap-2 text-[13px] text-heading">
                  <input type="checkbox" checked={d.isActive} onChange={(e) => edit(i, { isActive: e.target.checked })} className="size-4 accent-orange" /> On
                </label>
                <span className="text-[12px] text-muted">{d.fee ? rupees(d.fee) : 'Free'}</span>
                <button
                  type="button"
                  disabled={busy !== null || !d.name.trim()}
                  onClick={() => {
                    const { id, slug: _s, ...input } = d
                    void run(`plan-${i}`, () => savePlan(id, input), 'Saved.')
                  }}
                  className="ml-auto flex items-center gap-1 rounded-lg bg-orange px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
                >
                  {busy === `plan-${i}` && <Loader2 size={12} className="animate-spin" />} Save
                </button>
                {d.id && (
                  <button
                    type="button"
                    title="Delete (switched off instead if in use)"
                    onClick={() => window.confirm(`Delete ${d.name}?`) && run(`del-${i}`, () => deletePlan(d.id!), 'Done.')}
                    className="text-red-500"
                  >
                    <Trash2 size={14} />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setDrafts([...drafts, { id: null, name: '', fee: 0, description: null, benefits: [], eligibility: null, sortOrder: drafts.length + 1, isActive: true }])}
          className="flex w-fit items-center gap-1 rounded-lg border border-dashed border-card-border px-3 py-2 text-[13px] font-semibold text-orange"
        >
          <Plus size={14} /> Add category
        </button>
      </section>

      <section className="flex flex-col gap-3 rounded-xl border border-card-border-alt bg-white p-5">
        <h2 className="font-display text-lg font-bold text-maroon">Volunteers and body types</h2>
        <label className="flex items-center gap-2 text-[13px] text-heading">
          <input type="checkbox" checked={rulesDraft.volunteerExempt} onChange={(e) => setRulesDraft({ ...rulesDraft, volunteerExempt: e.target.checked })} className="size-4 accent-orange" />
          Volunteers pay no fee for these categories:
        </label>
        <div className="flex flex-wrap gap-1.5 pl-6">
          {plans.map((p) => {
            const on = rulesDraft.exemptPlans.includes(p.slug)
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setRulesDraft({ ...rulesDraft, exemptPlans: on ? rulesDraft.exemptPlans.filter((s) => s !== p.slug) : [...rulesDraft.exemptPlans, p.slug] })}
                className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${on ? 'border-orange bg-orange/10 text-orange' : 'border-card-border text-body'}`}
              >
                {p.name}
              </button>
            )
          })}
        </div>
        <label className="flex items-center gap-2 text-[13px] text-heading">
          <input
            type="checkbox"
            checked={rulesDraft.volunteerMayHoldPaid}
            onChange={(e) => setRulesDraft({ ...rulesDraft, volunteerMayHoldPaid: e.target.checked })}
            className="size-4 accent-orange"
          />
          A volunteer-only account may also apply for a paid designation or category
        </label>
        <label className="flex flex-col gap-1 text-[13px] font-semibold text-heading">
          Kinds of body (one per line; offered when adding bodies and designations)
          <textarea
            rows={6}
            value={rulesDraft.bodyTypes.join('\n')}
            onChange={(e) => setRulesDraft({ ...rulesDraft, bodyTypes: e.target.value.split('\n').map((x) => x.trim()).filter(Boolean) })}
            className={`${input} max-w-sm resize-y font-normal`}
          />
        </label>
        <button
          type="button"
          disabled={busy !== null || !rulesDraft.bodyTypes.length}
          onClick={() => run('rules', () => saveTeamRules(rulesDraft), 'Saved.')}
          className="flex w-fit items-center gap-2 rounded-lg bg-orange px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
        >
          {busy === 'rules' && <Loader2 size={13} className="animate-spin" />} Save
        </button>
      </section>
    </div>
  )
}
