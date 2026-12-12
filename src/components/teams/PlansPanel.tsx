import { useState } from 'react'
import { Loader2 } from 'lucide-react'
import { apiErrorMessage } from '../../api/client'
import { saveTeamRules, type TeamRules } from '../../api/teams'
import { LevelEditor } from '../../pages/upgrades/Upgrades'
import { useToast } from '../ui/Toast'

const input = 'w-full rounded-lg border border-card-border bg-white px-3 py-2 text-sm text-heading focus:border-orange focus:outline-none'

/**
 * Membership as the website uses it: the member levels (National, State … Village, Management, International) and their
 * prices, then the kinds of body and the volunteer rule. The older membership categories (Sadasya, Karyakarta …) are not
 * used by the website and are not shown.
 */
export function PlansPanel({ rules, onChanged }: { rules: TeamRules; onChanged: () => void }) {
  const toast = useToast()
  const [draft, setDraft] = useState(rules)
  const [busy, setBusy] = useState(false)

  async function save() {
    setBusy(true)
    try {
      await saveTeamRules(draft)
      toast.success('Saved.')
      onChanged()
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Could not save.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <LevelEditor />

      <section className="flex flex-col gap-3 rounded-2xl border border-card-border-alt bg-white/95 p-5">
        <h2 className="font-display text-lg font-bold text-maroon">Kinds of body and volunteers</h2>
        <label className="flex flex-col gap-1 text-[13px] font-semibold text-heading">
          Kinds of body (one per line; offered when adding bodies, and as the levels of each team's designations)
          <textarea
            rows={6}
            value={draft.bodyTypes.join('\n')}
            onChange={(e) => setDraft({ ...draft, bodyTypes: e.target.value.split('\n').map((x) => x.trim()).filter(Boolean) })}
            className={`${input} max-w-sm resize-y font-normal`}
          />
        </label>
        <label className="flex items-center gap-2 text-[13px] text-heading">
          <input type="checkbox" checked={draft.volunteerMayHoldPaid} onChange={(e) => setDraft({ ...draft, volunteerMayHoldPaid: e.target.checked })} className="size-4 accent-orange" />
          A volunteer-only account may also apply for a paid designation
        </label>
        <button
          type="button"
          disabled={busy || !draft.bodyTypes.length}
          onClick={() => void save()}
          className="flex w-fit items-center gap-2 rounded-lg bg-orange px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
        >
          {busy && <Loader2 size={13} className="animate-spin" />} Save
        </button>
      </section>
    </div>
  )
}
