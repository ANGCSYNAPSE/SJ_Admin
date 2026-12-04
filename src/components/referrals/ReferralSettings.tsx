import { useEffect, useState } from 'react'
import { Loader2, Plus, RefreshCw, X } from 'lucide-react'
import { fetchReferralMilestones, fetchReferralRules, recalculateReferrals, saveReferralMilestones, saveReferralRules } from '../../api/referrals'
import { fetchUsers } from '../../api/users'
import { apiErrorMessage } from '../../api/client'
import { useToast } from '../../components/ui/Toast'
import { Loader } from '../../components/ui/Loader'
import type { AdminUser, ReferralMilestone, ReferralRules } from '../../types/api'

const input = 'w-full rounded-lg border border-card-border bg-white px-3 py-2 text-sm text-heading focus:border-orange focus:outline-none'
const num = (v: string) => Math.max(0, Math.floor(Number(v) || 0))

/** The referral rules (points by level) and the network milestones, both the admin's to set. */
export function ReferralSettings({ onChanged }: { onChanged: () => void }) {
  const toast = useToast()
  const [rules, setRules] = useState<ReferralRules | null>(null)
  const [milestones, setMilestones] = useState<ReferralMilestone[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  // the admins who can be the main account at the top of the tree
  const [admins, setAdmins] = useState<AdminUser[]>([])

  useEffect(() => {
    fetchUsers()
      .then((list) => setAdmins(list.filter((u) => u.role === 'admin' && !u.isBlocked)))
      .catch(() => undefined)
  }, [])

  useEffect(() => {
    let cancelled = false
    Promise.all([fetchReferralRules(), fetchReferralMilestones()])
      .then(([r, m]) => {
        if (cancelled) return
        setRules(r)
        setMilestones(m)
      })
      .catch((err) => !cancelled && setError(apiErrorMessage(err, 'Could not load the referral rules.')))
    return () => {
      cancelled = true
    }
  }, [])

  if (error) return <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>
  if (!rules || !milestones) return <Loader label="Loading rules…" />

  async function run(key: string, work: () => Promise<string | undefined>) {
    setBusy(key)
    try {
      const message = await work()
      if (message) toast.success(message)
      onChanged()
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Could not save.'))
    } finally {
      setBusy(null)
    }
  }

  const setLevel = (index: number, value: string) =>
    setRules({ ...rules, levelPoints: rules.levelPoints.map((p, i) => (i === index ? num(value) : p)) })

  const editMilestone = (index: number, patch: Partial<ReferralMilestone>) =>
    setMilestones(milestones.map((m, i) => (i === index ? { ...m, ...patch } : m)))

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-4 rounded-xl border border-card-border-alt bg-white p-5">
        <div>
          <h2 className="font-display text-lg font-bold text-maroon">Points per referral</h2>
          <p className="text-[13px] text-body">
            When someone joins with a code, the new person and everyone above them up the chain earn these points. Changes apply to
            people who join from now on; points already given stay as they are.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <label className="flex flex-col gap-1.5 text-[13px] font-semibold text-heading">
            The new person (welcome)
            <input type="number" min={0} value={rules.joinerPoints} onChange={(e) => setRules({ ...rules, joinerPoints: num(e.target.value) })} className={input} />
          </label>
          <label className="flex flex-col gap-1.5 text-[13px] font-semibold text-heading">
            Every level after the list
            <input type="number" min={0} value={rules.deeperPoints} onChange={(e) => setRules({ ...rules, deeperPoints: num(e.target.value) })} className={input} />
          </label>
          <label className="flex flex-col gap-1.5 text-[13px] font-semibold text-heading">
            Milestones count
            <select value={rules.milestoneBasis} onChange={(e) => setRules({ ...rules, milestoneBasis: e.target.value as ReferralRules['milestoneBasis'] })} className={input}>
              <option value="network">Whole network (all levels)</option>
              <option value="direct">Only people they referred themselves</option>
            </select>
          </label>
        </div>

        <div className="flex flex-col gap-2">
          <span className="text-[13px] font-semibold text-heading">By level</span>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
            {rules.levelPoints.map((p, i) => (
              <div key={i} className="relative flex flex-col gap-1">
                <span className="text-[11px] text-muted">{i === 0 ? 'Level 1 (owns the code)' : `Level ${i + 1}`}</span>
                <input type="number" min={0} value={p} onChange={(e) => setLevel(i, e.target.value)} className={input} />
                {i > 0 && i === rules.levelPoints.length - 1 && (
                  <button
                    type="button"
                    onClick={() => setRules({ ...rules, levelPoints: rules.levelPoints.slice(0, -1) })}
                    className="absolute right-1 top-0 text-muted hover:text-red-600"
                    aria-label="Remove this level"
                  >
                    <X size={12} />
                  </button>
                )}
              </div>
            ))}
            {rules.levelPoints.length < 50 && (
              <button
                type="button"
                onClick={() => setRules({ ...rules, levelPoints: [...rules.levelPoints, rules.deeperPoints] })}
                className="mt-5 flex items-center justify-center gap-1 rounded-lg border border-dashed border-card-border text-[12px] font-semibold text-orange hover:bg-search-bg"
              >
                <Plus size={13} /> Level {rules.levelPoints.length + 1}
              </button>
            )}
          </div>
          <p className="text-[11px] text-muted">
            Example: A refers B, B refers C. When C joins, C gets {rules.joinerPoints}, B gets {rules.levelPoints[0] ?? 0} (level 1) and A gets{' '}
            {rules.levelPoints[1] ?? rules.deeperPoints} (level 2).
          </p>
        </div>

        <div className="flex flex-col gap-3 rounded-lg border border-orange/30 bg-[#fffaf0] p-4">
          <div>
            <span className="text-[13px] font-bold text-heading">Main account (top of the tree)</span>
            <p className="text-[12px] text-body">
              Every person is somewhere below this account. People who joined without a referral code, and people an admin adds, sit
              directly under it. It earns the points below for every new person anywhere in the tree, unless it already earns for
              that person as their referrer or higher up.
            </p>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <label className="flex flex-col gap-1.5 text-[13px] font-semibold text-heading">
              Main account
              <select value={rules.rootUserId ?? ''} onChange={(e) => setRules({ ...rules, rootUserId: e.target.value || null })} className={input}>
                <option value="">The first full admin (automatic)</option>
                {admins.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.fullName} ({a.email})
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1.5 text-[13px] font-semibold text-heading">
              Points to the main account for each new person
              <input type="number" min={0} value={rules.rootPoints ?? 0} onChange={(e) => setRules({ ...rules, rootPoints: num(e.target.value) })} className={input} />
            </label>
          </div>
          <p className="text-[11px] text-muted">
            Use “Credit earlier referrals” after changing this to pay the main account for people who joined before.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            disabled={busy !== null}
            onClick={() => run('rules', async () => (await saveReferralRules(rules)).message)}
            className="flex items-center gap-2 rounded-lg bg-orange px-4 py-2.5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-60"
          >
            {busy === 'rules' && <Loader2 size={14} className="animate-spin" />}
            Save points
          </button>
          <button
            type="button"
            disabled={busy !== null}
            title="Pays what earlier referrals have not paid under the current rules (higher levels, milestones). Nothing is paid twice."
            onClick={() => {
              if (!window.confirm('Pay what earlier referrals have not yet paid under the current rules? Everyone credited is notified. Nothing is paid twice.')) return
              void run('recalc', recalculateReferrals)
            }}
            className="flex items-center gap-2 rounded-lg border border-header-border px-4 py-2.5 text-sm font-semibold text-heading hover:bg-search-bg disabled:opacity-60"
          >
            {busy === 'recalc' ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />}
            Credit earlier referrals
          </button>
        </div>
      </section>

      <section className="flex flex-col gap-4 rounded-xl border border-card-border-alt bg-white p-5">
        <div>
          <h2 className="font-display text-lg font-bold text-maroon">Network milestones</h2>
          <p className="text-[13px] text-body">
            Reached when a person’s network grows to the target. Each is reached once and kept. Points and benefits are 0 / empty until you
            set them. Saving checks everyone against the new targets.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-[13px]">
            <thead className="text-[11px] uppercase text-[#666]">
              <tr>
                {['Level', 'Name', 'People needed', 'Points', 'Benefits', 'On', 'Reached', ''].map((h) => (
                  <th key={h} className="px-2 py-2 font-semibold">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {milestones.map((m, i) => (
                <tr key={m.id ?? `new-${i}`} className="border-t border-card-border-alt">
                  <td className="w-16 px-2 py-1.5">
                    <input type="number" min={1} value={m.level} onChange={(e) => editMilestone(i, { level: Math.max(1, num(e.target.value)) })} className={input} />
                  </td>
                  <td className="px-2 py-1.5">
                    <input value={m.name} onChange={(e) => editMilestone(i, { name: e.target.value.slice(0, 80) })} className={input} />
                  </td>
                  <td className="w-28 px-2 py-1.5">
                    <input type="number" min={1} value={m.target} onChange={(e) => editMilestone(i, { target: Math.max(1, num(e.target.value)) })} className={input} />
                  </td>
                  <td className="w-24 px-2 py-1.5">
                    <input type="number" min={0} value={m.points} onChange={(e) => editMilestone(i, { points: num(e.target.value) })} className={input} />
                  </td>
                  <td className="px-2 py-1.5">
                    <input value={m.benefits ?? ''} onChange={(e) => editMilestone(i, { benefits: e.target.value.slice(0, 1000) || null })} className={input} placeholder="—" />
                  </td>
                  <td className="px-2 py-1.5 text-center">
                    <input type="checkbox" checked={m.isActive} onChange={(e) => editMilestone(i, { isActive: e.target.checked })} className="size-4 accent-orange" />
                  </td>
                  <td className="px-2 py-1.5 text-center text-muted">{m.achieved ?? 0}</td>
                  <td className="px-2 py-1.5">
                    <button
                      type="button"
                      onClick={() => setMilestones(milestones.filter((_, j) => j !== i))}
                      className="text-muted hover:text-red-600"
                      aria-label="Remove milestone"
                      title={m.achieved ? 'People have reached it: it will be switched off, not deleted.' : 'Remove'}
                    >
                      <X size={14} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => {
              const last = milestones.at(-1)
              const level = (last?.level ?? 0) + 1
              setMilestones([...milestones, { level, name: `Level ${level}`, target: (last?.target ?? 0) + 1, points: 0, benefits: null, isActive: true }])
            }}
            className="flex items-center gap-1 rounded-lg border border-dashed border-card-border px-3 py-2 text-[13px] font-semibold text-orange hover:bg-search-bg"
          >
            <Plus size={14} /> Add milestone
          </button>
          <button
            type="button"
            disabled={busy !== null}
            onClick={() =>
              run('milestones', async () => {
                const saved = await saveReferralMilestones(milestones)
                setMilestones(saved.milestones)
                return saved.message
              })
            }
            className="flex items-center gap-2 rounded-lg bg-orange px-4 py-2.5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-60"
          >
            {busy === 'milestones' && <Loader2 size={14} className="animate-spin" />}
            Save milestones
          </button>
        </div>
      </section>
    </div>
  )
}
