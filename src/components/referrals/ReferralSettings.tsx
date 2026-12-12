import { useEffect, useState } from 'react'
import { Loader2, Plus, RefreshCw, X } from 'lucide-react'
import { fetchReferralMilestones, fetchReferralRules, recalculateReferrals, saveReferralMilestones, saveReferralRules } from '../../api/referrals'
import { apiErrorMessage } from '../../api/client'
import { useToast } from '../../components/ui/Toast'
import { Loader } from '../../components/ui/Loader'
import type { ReferralMilestone, ReferralRules } from '../../types/api'

const input = 'w-full rounded-lg border border-card-border bg-white px-3 py-2 text-sm text-heading focus:border-orange focus:outline-none'
const num = (v: string) => Math.max(0, Math.floor(Number(v) || 0))

/** The ranks' metals, lowest first, with the colours their medals use on the site. */
const RANK_METALS = [
  { key: 'bronze', label: 'Bronze', hi: '#f8d0a8', mid: '#c27a3e', lo: '#6e3a13' },
  { key: 'silver', label: 'Silver', hi: '#ffffff', mid: '#c3c9d1', lo: '#6f7885' },
  { key: 'gold', label: 'Gold', hi: '#fff3c0', mid: '#e2ad2f', lo: '#8a5a08' },
  { key: 'platinum', label: 'Platinum', hi: '#ffffff', mid: '#b8cde1', lo: '#4f6b88' },
  { key: 'diamond', label: 'Diamond', hi: '#f2feff', mid: '#68d3f1', lo: '#156b94' },
  { key: 'crown', label: 'Crown', hi: '#f4e6ff', mid: '#a265e2', lo: '#45166f' },
  { key: 'arc', label: 'Arc', hi: '#ffe6b5', mid: '#f2711d', lo: '#7a1c0d' },
] as const

const metalName = (tier: string) => RANK_METALS.find((r) => r.key === tier)?.label ?? tier

/** A name the admin has not written themselves ("Silver 2", "Level 4"), so it may follow the metal and step. */
const isStandardName = (m: ReferralMilestone) => /^(Level \d+|(Bronze|Silver|Gold|Platinum|Diamond|Crown|Arc) [123])$/.test(m.name)

/** The standard targets: Bronze 3 at 1, Bronze 2 from 2, Bronze 1 from 6, Silver 3 from 11, Silver 2 from 26, then each step doubles. */
const STANDARD_TARGETS = [1, 2, 6, 11, 26, 51, 101, 201, 401, 801, 1601, 3201, 6401, 12801, 25601, 51201, 102401, 204801, 409601, 819201, 1638401]

/** The 21 standard ranks, keeping each existing rank (its id, points and benefits) where the metal and step match. */
function standardRanks(current: ReferralMilestone[]): ReferralMilestone[] {
  const ranks = RANK_METALS.flatMap((r, t) =>
    [3, 2, 1].map((division, d) => {
      const i = t * 3 + d
      const had = current.find((m) => m.tier === r.key && m.division === division)
      return { ...(had ?? { points: 0, benefits: null }), level: i + 1, name: `${r.label} ${division}`, tier: r.key, division, target: STANDARD_TARGETS[i], isActive: true }
    }),
  )
  // plain milestones stay in the list, after the ranks, switched off (one somebody reached is kept, never deleted)
  const rest = current.filter((m) => !m.tier).map((m, i) => ({ ...m, level: 100 + i, isActive: false }))
  return [...ranks, ...rest]
}

/** A small round swatch of the metal with the step in it (the site draws the full medal). */
function MedalSwatch({ tier, division }: { tier?: string | null; division?: number | null }) {
  const metal = RANK_METALS.find((r) => r.key === tier)
  if (!metal) return <span className="text-muted">—</span>
  return (
    <span
      className="flex size-7 items-center justify-center rounded-full font-serif text-[13px] font-bold shadow-sm"
      style={{ background: `radial-gradient(circle at 35% 30%, ${metal.hi}, ${metal.mid} 60%, ${metal.lo})`, color: metal.lo, boxShadow: `inset 0 0 0 2px ${metal.hi}99` }}
      title={`${metal.label} ${division ?? ''}`}
    >
      {division ?? ''}
    </span>
  )
}

/** The referral rules (points by level) and the network milestones, both the admin's to set. */
export function ReferralSettings({ onChanged }: { onChanged: () => void }) {
  const toast = useToast()
  const [rules, setRules] = useState<ReferralRules | null>(null)
  const [milestones, setMilestones] = useState<ReferralMilestone[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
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

  const direct = rules.levelPoints[0] ?? 0
  const joiner = (rules.welcomePoints ?? 0) + (rules.referralBonusPoints ?? 0)
  const ups = rules.levelPoints.slice(1)
  const deeper = rules.deeperPoints ?? 0
  const whole = (v: string) => Math.max(0, Math.floor(Number(v) || 0))
  const setUps = (list: number[]) => setRules({ ...rules, levelPoints: [direct, ...list] })
  // each level should earn the same or less than the one below it: the nearest person gets the most
  const chain = [direct, ...ups, deeper]
  const badAt = chain.findIndex((p, k) => k > 0 && p > chain[k - 1])
  // what one join pays in all when the code owner has `above` people above them (the top of the chain included)
  const costWith = (above: number) => joiner + direct + ups.slice(0, above).reduce((a, b) => a + b, 0) + Math.max(0, above - ups.length) * deeper

  const editMilestone = (index: number, patch: Partial<ReferralMilestone>) =>
    setMilestones(milestones.map((m, i) => (i === index ? { ...m, ...patch } : m)))

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-4 rounded-xl border border-card-border-alt bg-white p-5">
        <div>
          <h2 className="font-display text-lg font-bold text-maroon">Points per referral</h2>
          <p className="text-[13px] text-body">
            When someone joins with a code, the new person, the owner of the code and everyone above them up the chain earn points.
            Changes apply to people who join from now on; points already given stay as they are.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-4">
          <label className="flex flex-col gap-1.5 text-[13px] font-semibold text-heading">
            Welcome bonus (everyone)
            <input type="number" min={0} value={rules.welcomePoints ?? 0} onChange={(e) => setRules({ ...rules, welcomePoints: num(e.target.value) })} className={input} />
            <span className="text-[11px] font-normal text-muted">All that someone who comes straight to the website gets.</span>
          </label>
          <label className="flex flex-col gap-1.5 text-[13px] font-semibold text-heading">
            Referral bonus (joined with a code)
            <input type="number" min={0} value={rules.referralBonusPoints ?? 0} onChange={(e) => setRules({ ...rules, referralBonusPoints: num(e.target.value) })} className={input} />
            <span className="text-[11px] font-normal text-muted">On top of the welcome bonus.</span>
          </label>
          <label className="flex flex-col gap-1.5 text-[13px] font-semibold text-heading">
            Direct referrer (owns the code)
            <input type="number" min={0} value={direct} onChange={(e) => setRules({ ...rules, levelPoints: [num(e.target.value), ...rules.levelPoints.slice(1)] })} className={input} />
            <span className="text-[11px] font-normal text-muted">The people above them earn the levels below.</span>
          </label>
          <label className="flex flex-col gap-1.5 text-[13px] font-semibold text-heading">
            Ranks count
            <select value={rules.milestoneBasis} onChange={(e) => setRules({ ...rules, milestoneBasis: e.target.value as ReferralRules['milestoneBasis'] })} className={input}>
              <option value="network">Whole network (all levels)</option>
              <option value="direct">Only people they referred themselves</option>
            </select>
          </label>
        </div>

        <div className="flex flex-col gap-3 rounded-lg border border-orange/30 bg-[#fffaf0] p-4">
          <div>
            <span className="text-[13px] font-bold text-heading">Points for the people above</span>
            <p className="text-[12px] text-body">
              When someone joins, the owner of the code gets the direct points above, and the people above the owner <b>in their own line</b> (not
              other branches) get these, nearest first. The last box is for everyone further up, all the way to the top, so nobody in a long
              chain is left out. Whole points only; each level should get the same or less than the one below it.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
            {ups.map((p, i) => (
              <div key={i} className="relative flex flex-col gap-1">
                <span className="text-[11px] text-muted">{i === 0 ? 'Just above the owner' : `Level ${i + 2}`}</span>
                <input type="number" min={0} step={1} value={p} onChange={(e) => setUps(ups.map((x, k) => (k === i ? whole(e.target.value) : x)))} className={input} />
                {i === ups.length - 1 && (
                  <button type="button" onClick={() => setUps(ups.slice(0, -1))} className="absolute right-1 top-0 text-muted hover:text-red-600" aria-label="Remove this level">
                    <X size={12} />
                  </button>
                )}
              </div>
            ))}
            {ups.length < 49 && (
              <button
                type="button"
                onClick={() => setUps([...ups, Math.min(deeper > 0 ? deeper : 1, ups.at(-1) ?? direct)])}
                className="mt-5 flex h-[38px] items-center justify-center gap-1 rounded-lg border border-dashed border-card-border text-[12px] font-semibold text-orange hover:bg-search-bg"
              >
                <Plus size={13} /> Level {ups.length + 2}
              </button>
            )}
            <div className="flex flex-col gap-1">
              <span className="text-[11px] font-semibold text-heading">{ups.length ? `Level ${ups.length + 3}` : 'Level 2'} and everyone further up, to the top</span>
              <input type="number" min={0} step={1} value={deeper} onChange={(e) => setRules({ ...rules, deeperPoints: whole(e.target.value) })} className={input} />
            </div>
          </div>
          {badAt > 0 && (
            <p className="text-[12px] font-semibold text-red-600">
              {badAt === chain.length - 1 ? 'Everyone further up' : badAt === 1 ? 'The person just above the owner' : `Level ${badAt + 1}`} gets more than the level below. Each level should get the same or less.
            </p>
          )}
          <ChainExample joiner={joiner} direct={direct} ups={ups} deeper={deeper} cost={costWith} />
          <p className="text-[11px] text-muted">
            Set the last box to 0 to stop paying beyond the levels you listed. Someone who joins without a code gets {rules.welcomePoints ?? 0} and sits directly under the
            main account, which earns the owner&apos;s {direct} for them. 1 point = ₹1 (set under Rewards). Use “Credit earlier referrals” after changing this to pay the
            people above for earlier joins.
          </p>
        </div>

        <OfferCodes rules={rules} onChange={setRules} />

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            disabled={busy !== null}
            onClick={() =>
              run('rules', async () => {
                const saved = await saveReferralRules(rules)
                setRules(saved.rules)
                return saved.message
              })
            }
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
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-maroon">Ranks</h2>
            <p className="max-w-[720px] text-[13px] text-body">
              Seven metals, Bronze to Arc, each in three steps: 3 first, then 2, then 1. A person moves up by themselves as soon as enough
              people are under them (as “Ranks count” above says), sees a celebration on the site, and their card takes on the metal’s
              colour and medal. A rank once reached is kept. Put points on a rank to reward people for growing their team: they are added
              to the wallet when someone reaches it, and people who already reached it get them when you save. Each person is paid
              once per rank. 0 points = only the rank, no reward.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setMilestones(standardRanks(milestones))}
            className="rounded-lg border border-card-border px-3 py-2 text-[13px] font-semibold text-maroon hover:bg-search-bg"
            title="Bronze 3 at 1 person, Bronze 2 from 2, Bronze 1 from 6, Silver 3 from 11, Silver 2 from 26, then each step doubles. Not saved until you press Save."
          >
            Fill the standard ranks
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1080px] text-left text-[13px]">
            <thead className="text-[11px] uppercase text-[#666]">
              <tr>
                {['Order', 'Medal', 'Metal', 'Step', 'Name', 'From (people)', 'Points', 'Benefits', 'On', 'Reached', ''].map((h) => (
                  <th key={h} className="px-2 py-2 font-semibold">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {milestones.map((m, i) => (
                <tr key={m.id ?? `new-${i}`} className="border-t border-card-border-alt">
                  <td className="w-[84px] min-w-[84px] px-2 py-1.5">
                    <input type="number" min={1} value={m.level} onChange={(e) => editMilestone(i, { level: Math.max(1, num(e.target.value)) })} className={input} />
                  </td>
                  <td className="px-2 py-1.5">
                    <MedalSwatch tier={m.tier} division={m.division} />
                  </td>
                  <td className="w-28 px-2 py-1.5">
                    <select
                      value={m.tier ?? ''}
                      onChange={(e) => {
                        const tier = e.target.value || null
                        const division = tier ? (m.division ?? 3) : null
                        editMilestone(i, { tier, division, ...(isStandardName(m) ? { name: tier ? `${metalName(tier)} ${division}` : m.name } : {}) })
                      }}
                      className={input}
                    >
                      <option value="">None</option>
                      {RANK_METALS.map((r) => (
                        <option key={r.key} value={r.key}>
                          {r.label}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="w-20 px-2 py-1.5">
                    <select
                      value={m.division ?? ''}
                      disabled={!m.tier}
                      onChange={(e) => {
                        const division = Number(e.target.value)
                        editMilestone(i, { division, ...(m.tier && isStandardName(m) ? { name: `${metalName(m.tier)} ${division}` } : {}) })
                      }}
                      className={input}
                    >
                      {!m.tier && <option value="">—</option>}
                      {[3, 2, 1].map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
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
              // the step after the last one: 3 → 2 → 1, then the next metal's 3
              const at = RANK_METALS.findIndex((r) => r.key === last?.tier)
              const step = last?.tier && last.division && last.division > 1 ? { tier: last.tier, division: last.division - 1 } : at >= 0 && at < RANK_METALS.length - 1 ? { tier: RANK_METALS[at + 1].key, division: 3 } : null
              setMilestones([
                ...milestones,
                { level, name: step ? `${metalName(step.tier)} ${step.division}` : `Level ${level}`, tier: step?.tier ?? null, division: step?.division ?? null, target: (last?.target ?? 0) * 2 || 1, points: 0, benefits: null, isActive: true },
              ])
            }}
            className="flex items-center gap-1 rounded-lg border border-dashed border-card-border px-3 py-2 text-[13px] font-semibold text-orange hover:bg-search-bg"
          >
            <Plus size={14} /> Add a step
          </button>
          <button
            type="button"
            disabled={busy !== null}
            onClick={() => {
              const paying = milestones.filter((m) => m.isActive && m.points > 0 && (m.achieved ?? 0) > 0)
              if (
                paying.length > 0 &&
                !window.confirm(
                  `People who already reached these ranks and were not paid for them yet will get the points now: ${paying.map((m) => `${m.name} (${m.points} points × up to ${m.achieved})`).join(', ')}. Continue?`,
                )
              )
                return
              void run('milestones', async () => {
                const saved = await saveReferralMilestones(milestones)
                setMilestones(saved.milestones)
                return saved.message
              })
            }}
            className="flex items-center gap-2 rounded-lg bg-orange px-4 py-2.5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-60"
          >
            {busy === 'milestones' && <Loader2 size={14} className="animate-spin" />}
            Save ranks
          </button>
        </div>
      </section>
    </div>
  )
}

/**
 * Offer codes: numbers a member may end their referral code with. ROHIT300 gives whoever joins 300 points (in place of the
 * usual referral bonus). A code may end in a number only if it is one of these.
 */
function OfferCodes({ rules, onChange }: { rules: ReferralRules; onChange: (r: ReferralRules) => void }) {
  const offers = rules.codeOffers ?? []
  const set = (list: number[]) => onChange({ ...rules, codeOffers: list })
  const dupes = new Set(offers).size !== offers.length
  return (
    <div className="flex flex-col gap-3 rounded-lg border border-[#d9c2f0] bg-[#faf5ff] p-4">
      <div>
        <span className="text-[13px] font-bold text-heading">Offer codes</span>
        <p className="text-[12px] text-body">
          Devotees may end their referral code with one of these numbers, e.g. ROHIT{offers[0] ?? 300} or SH{offers[0] ?? 100}. Whoever joins
          with such a code gets that many points as their referral bonus (in place of the usual {rules.referralBonusPoints ?? 0}), on top of the
          welcome bonus. When members change their code they see ready-made suggestions from
          their name. A code can end in a number only when it is one of these; if you stop an offer, codes ending in it give the usual
          bonus again. The person who owns the code still gets their usual {rules.levelPoints[0] ?? 0}.
        </p>
      </div>
      <div className="flex flex-wrap items-end gap-3">
        {offers.map((n, i) => (
          <div key={i} className="relative flex w-40 flex-col gap-1">
            <span className="text-[11px] text-muted">Offer {i + 1} (points)</span>
            <input
              type="number"
              min={1}
              value={n || ''}
              onChange={(e) => set(offers.map((o, j) => (j === i ? Math.max(0, Math.floor(Number(e.target.value) || 0)) : o)))}
              className={input}
            />
            <button type="button" onClick={() => set(offers.filter((_, j) => j !== i))} className="absolute right-1 top-0 text-muted hover:text-red-600" aria-label="Remove this offer">
              <X size={12} />
            </button>
          </div>
        ))}
        {offers.length < 3 && (
          <button
            type="button"
            onClick={() => set([...offers, offers.length ? Math.max(...offers) + 100 : 100])}
            className="flex h-[38px] items-center gap-1 rounded-lg border border-dashed border-card-border px-3 text-[12px] font-semibold text-orange hover:bg-white"
          >
            <Plus size={13} /> Add offer
          </button>
        )}
      </div>
      {dupes && <p className="text-[12px] text-red-600">Each offer must be a different number.</p>}
      {offers.filter((n) => n > 0).length > 0 ? (
        <ul className="flex flex-col gap-1 text-[12px] text-body">
          {offers
            .filter((n) => n > 0)
            .map((n) => (
              <li key={n}>
                <b className="font-mono text-heading">ROHIT{n}</b>: the new person gets {(rules.welcomePoints ?? 0) + n} ({rules.welcomePoints ?? 0} welcome + {n}
                {' '}offer), Rohit gets {rules.levelPoints[0] ?? 0}, and everyone above Rohit up to the main account earns by their level.
              </li>
            ))}
        </ul>
      ) : (
        <p className="text-[12px] text-muted">No offers: codes cannot end in a number, and every code gives the usual bonus.</p>
      )}
    </div>
  )
}

/** The points as the people see them. */
const showPoints = (n: number) => n.toLocaleString('en-IN')

/**
 * The chain as a worked example under the rules on screen: a new devotee joins with the code of someone with a line of people
 * above them up to the main account, and what one join costs in chains of different length.
 */
function ChainExample({ joiner, direct, ups, deeper, cost }: { joiner: number; direct: number; ups: number[]; deeper: number; cost: (above: number) => number }) {
  const above = Math.max(6, ups.length + 2)
  const rows = [
    { who: 'New devotee', role: 'joins with a code', points: joiner },
    { who: 'Code owner', role: 'direct referrer', points: direct },
    ...Array.from({ length: above }, (_, i) => ({
      who: i === above - 1 ? 'Top of the chain' : i === 0 ? 'Just above the owner' : `Level ${i + 2}`,
      role: i === above - 1 ? 'the main account or the top person' : '',
      points: i < ups.length ? ups[i] : deeper,
    })),
  ]
  return (
    <div className="rounded-lg border border-card-border-alt bg-white px-3 py-2.5 text-[12px]">
      <p className="mb-2 font-semibold text-heading">Example: a new devotee joins, and the code owner has {above} people above them</p>
      <div className="grid gap-1.5 sm:grid-cols-4 lg:grid-cols-5">
        {rows.map((r, i) => (
          <div key={i} className={`rounded-md px-2 py-1.5 ${r.points > 0 ? 'bg-[#f0faf2]' : 'bg-search-bg'}`}>
            <div className="font-bold text-heading">{r.who}</div>
            <div className="min-h-[14px] text-[11px] text-muted">{r.role}</div>
            <div className={r.points > 0 ? 'font-bold text-[#1e7b3a]' : 'font-bold text-muted'}>{r.points > 0 ? `+${showPoints(r.points)}` : '0'}</div>
          </div>
        ))}
      </div>
      <p className="mt-2 text-[11px] text-muted">
        One join pays {showPoints(cost(5))} points in all when 5 people are above the owner, {showPoints(cost(20))} for 20, {showPoints(cost(100))} for 100 and {showPoints(cost(10000))} for a
        chain of 10,000. Only the people above in the same line are paid.
      </p>
    </div>
  )
}
