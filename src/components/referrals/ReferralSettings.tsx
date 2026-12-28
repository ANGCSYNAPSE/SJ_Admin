import { useEffect, useState } from 'react'
import { Loader2, Plus, RefreshCw, X } from 'lucide-react'
import { fetchReferralMilestones, fetchReferralRules, recalculateReferrals, saveReferralMilestones, saveReferralRules } from '../../api/referrals'
import { apiErrorMessage } from '../../api/client'
import { useToast } from '../../components/ui/Toast'
import { Loader } from '../../components/ui/Loader'
import type { ReferralMilestone, ReferralRules } from '../../types/api'

const input = 'w-full rounded-lg border border-card-border bg-white px-3 py-2 text-sm text-heading focus:border-orange focus:outline-none'
const num = (v: string) => Math.max(0, Math.floor(Number(v) || 0))

/** The twenty ranks, lowest first, with their Hindi name and meaning and the colours their medals use on the site (light, middle, dark). */
const RANKS = [
  { key: 'star', label: 'Star', hindi: 'स्टार', meaning: 'शुरुआती तारा', hi: '#fff6c8', mid: '#f4c542', lo: '#8a6410' },
  { key: 'super_star', label: 'Super Star', hindi: 'सुपर स्टार', meaning: 'चमकता सितारा', hi: '#fffbe0', mid: '#ffb703', lo: '#9a4a00' },
  { key: 'bronze', label: 'Bronze', hindi: 'ब्रॉन्ज़', meaning: 'कांस्य पदक स्तर', hi: '#f8d0a8', mid: '#c27a3e', lo: '#6e3a13' },
  { key: 'silver', label: 'Silver', hindi: 'सिल्वर', meaning: 'रजत स्तर', hi: '#ffffff', mid: '#c3c9d1', lo: '#6f7885' },
  { key: 'gold', label: 'Gold', hindi: 'गोल्ड', meaning: 'स्वर्ण स्तर', hi: '#fff3c0', mid: '#e2ad2f', lo: '#8a5a08' },
  { key: 'platinum', label: 'Platinum', hindi: 'प्लैटिनम', meaning: 'प्लैटिनम स्तर', hi: '#ffffff', mid: '#b8cde1', lo: '#4f6b88' },
  { key: 'pearl', label: 'Pearl', hindi: 'पर्ल', meaning: 'मोती स्तर', hi: '#ffffff', mid: '#efe3ea', lo: '#8c6f80' },
  { key: 'topaz', label: 'Topaz', hindi: 'टोपाज़', meaning: 'पुखराज स्तर', hi: '#fff0c2', mid: '#f3a530', lo: '#8a4b07' },
  { key: 'emerald', label: 'Emerald', hindi: 'एमराल्ड', meaning: 'पन्ना स्तर', hi: '#d9ffe9', mid: '#2fbf71', lo: '#0b5a33' },
  { key: 'sapphire', label: 'Sapphire', hindi: 'सैफायर', meaning: 'नीलम स्तर', hi: '#dfe9ff', mid: '#3a66e0', lo: '#0f2a7a' },
  { key: 'ruby', label: 'Ruby', hindi: 'रूबी', meaning: 'माणिक स्तर', hi: '#ffd6de', mid: '#d61f45', lo: '#6e0a1f' },
  { key: 'opal', label: 'Opal', hindi: 'ओपल', meaning: 'ओपल रत्न स्तर', hi: '#ffffff', mid: '#a9e4e8', lo: '#4c6f9a' },
  { key: 'diamond', label: 'Diamond', hindi: 'डायमंड', meaning: 'हीरा स्तर', hi: '#f2feff', mid: '#68d3f1', lo: '#156b94' },
  { key: 'double_diamond', label: 'Double Diamond', hindi: 'डबल डायमंड', meaning: 'दोहरा हीरा', hi: '#f5fdff', mid: '#8fd8f5', lo: '#1d5f8a' },
  { key: 'blue_diamond', label: 'Blue Diamond', hindi: 'ब्लू डायमंड', meaning: 'नीला हीरा', hi: '#e3f2ff', mid: '#1e7bff', lo: '#0a2f7a' },
  { key: 'black_diamond', label: 'Black Diamond', hindi: 'ब्लैक डायमंड', meaning: 'काला हीरा', hi: '#e8eaee', mid: '#50555e', lo: '#0b0c0f' },
  { key: 'crown', label: 'Crown', hindi: 'क्राउन', meaning: 'ताज धारक', hi: '#f4e6ff', mid: '#a265e2', lo: '#45166f' },
  { key: 'crown_diamond', label: 'Crown Diamond', hindi: 'क्राउन डायमंड', meaning: 'ताज और हीरा', hi: '#f3ecff', mid: '#8c6cf0', lo: '#2c1a73' },
  { key: 'royal_ambassador', label: 'Royal Ambassador', hindi: 'रॉयल एम्बेसडर', meaning: 'शाही प्रतिनिधि', hi: '#ffe9b0', mid: '#b8862b', lo: '#4a1410' },
  { key: 'crown_ambassador', label: 'Crown Ambassador', hindi: 'क्राउन एम्बेसडर', meaning: 'सर्वोच्च शिखर', hi: '#fff6d0', mid: '#e2b13a', lo: '#2a1a02' },
] as const

const rankLabel = (tier: string) => RANKS.find((r) => r.key === tier)?.label ?? tier

/** A name the admin has not written themselves (a rank's own name, or "Level 4"), so it may follow the rank chosen. */
const isStandardName = (m: ReferralMilestone) => /^Level \d+$/.test(m.name) || RANKS.some((r) => r.label === m.name)

/** The standard targets: Star at 1 person, Super Star from 2, Bronze from 6, Silver from 11, Gold from 26, then each rank doubles. */
const STANDARD_TARGETS = [1, 2, 6, 11, 26, 51, 101, 201, 401, 801, 1601, 3201, 6401, 12801, 25601, 51201, 102401, 204801, 409601, 819201]

/** The 20 standard ranks, keeping each existing rank (its id, points and benefits) where the rank matches. */
function standardRanks(current: ReferralMilestone[]): ReferralMilestone[] {
  const ranks = RANKS.map((r, i) => {
    const had = current.find((m) => m.tier === r.key && !m.division)
    return { ...(had ?? { points: 0, benefits: null }), level: i + 1, name: r.label, tier: r.key, division: null, target: STANDARD_TARGETS[i], isActive: true }
  })
  // plain milestones stay in the list, after the ranks, switched off (one somebody reached is kept, never deleted)
  const rest = current.filter((m) => !m.tier).map((m, i) => ({ ...m, level: 100 + i, isActive: false }))
  return [...ranks, ...rest]
}

/** A small round swatch in the rank's colours (the site draws the full medal). */
function MedalSwatch({ tier }: { tier?: string | null }) {
  const rank = RANKS.find((r) => r.key === tier)
  if (!rank) return <span className="text-muted">—</span>
  return (
    <span
      className="block size-7 rounded-full shadow-sm"
      style={{ background: `radial-gradient(circle at 35% 30%, ${rank.hi}, ${rank.mid} 60%, ${rank.lo})`, boxShadow: `inset 0 0 0 2px ${rank.hi}99` }}
      title={rank.label}
    />
  )
}

/** The referral rules (points by level) and the network milestones, both the admin's to set. */
export function ReferralSettings({ onChanged }: { onChanged: () => void }) {
  const toast = useToast()
  const [rules, setRules] = useState<ReferralRules | null>(null)
  const [milestones, setMilestones] = useState<ReferralMilestone[] | null>(null)
  const [prefilled, setPrefilled] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  useEffect(() => {
    let cancelled = false
    Promise.all([fetchReferralRules(), fetchReferralMilestones()])
      .then(([r, m]) => {
        if (cancelled) return
        setRules(r)
        // still the old ladder (Bronze 3 … Arc 1): put the 20 ranks in its place, ready to save
        const oldLadder = !m.some((x) => x.tier && !x.division)
        setMilestones(oldLadder ? standardRanks(m) : m)
        setPrefilled(oldLadder)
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

  const editMilestone = (index: number, patch: Partial<ReferralMilestone>) =>
    setMilestones(milestones.map((m, i) => (i === index ? { ...m, ...patch } : m)))

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-4 rounded-xl border border-card-border-alt bg-white p-5">
        <div>
          <h2 className="font-display text-lg font-bold text-maroon">Points per referral</h2>
          <p className="text-[13px] text-body">
            Points for each join. Changes apply to new joins only.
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

        <UplinePoints rules={rules} onChange={setRules} />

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
              Twenty ranks, Star to Crown Ambassador. People move up on their own; a rank is kept once reached. 0 points = rank only.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setMilestones(standardRanks(milestones))}
            className="rounded-lg border border-card-border px-3 py-2 text-[13px] font-semibold text-maroon hover:bg-search-bg"
            title="Star at 1 person, Super Star from 2, Bronze from 6, Silver from 11, Gold from 26, then each rank doubles. Not saved until you press Save ranks."
          >
            Fill the standard ranks
          </button>
        </div>
        {prefilled && (
          <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[13px] font-medium text-amber-800">
            The 20 new ranks are filled in below. Press <b>Save ranks</b> to make them live.
          </p>
        )}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[980px] text-left text-[13px]">
            <thead className="text-[11px] uppercase text-[#666]">
              <tr>
                {['Order', 'Medal', 'Rank', 'Name', 'From (people)', 'Points', 'Benefits', 'On', 'Reached', ''].map((h) => (
                  <th key={h} className="px-2 py-2 font-semibold">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {milestones.map((m, i) =>
                m.retired ? null : (
                <tr key={m.id ?? `new-${i}`} className="border-t border-card-border-alt">
                  <td className="w-[84px] min-w-[84px] px-2 py-1.5">
                    <input type="number" min={1} value={m.level} onChange={(e) => editMilestone(i, { level: Math.max(1, num(e.target.value)) })} className={input} />
                  </td>
                  <td className="px-2 py-1.5">
                    <MedalSwatch tier={m.tier} />
                  </td>
                  <td className="w-44 px-2 py-1.5">
                    <select
                      value={m.tier ?? ''}
                      onChange={(e) => {
                        const tier = e.target.value || null
                        editMilestone(i, { tier, division: null, ...(isStandardName(m) && tier ? { name: rankLabel(tier) } : {}) })
                      }}
                      className={input}
                    >
                      <option value="">None (plain milestone)</option>
                      {RANKS.map((r) => (
                        <option key={r.key} value={r.key}>
                          {r.label} ({r.hindi})
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-2 py-1.5">
                    <input value={m.name} onChange={(e) => editMilestone(i, { name: e.target.value.slice(0, 80) })} className={input} />
                    {(() => {
                      const r = RANKS.find((x) => x.key === m.tier)
                      return r ? <span className="mt-0.5 block px-1 text-[11px] text-muted">{r.hindi} · {r.meaning}</span> : null
                    })()}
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
                ),
              )}
            </tbody>
          </table>
        </div>
        {milestones.some((m) => m.retired) && (
          <p className="text-[12px] text-muted">
            {milestones.filter((m) => m.retired).length} old ranks (Bronze 3 … Arc 1) are kept as history only.
          </p>
        )}
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => {
              const shown = milestones.filter((m) => !m.retired)
              const last = shown.at(-1)
              const level = Math.max(0, ...shown.map((m) => m.level)) + 1
              // the rank after the last one, if there is one left
              const at = RANKS.findIndex((r) => r.key === last?.tier)
              const tier = at >= 0 && at < RANKS.length - 1 ? RANKS[at + 1].key : !last ? RANKS[0].key : null
              setMilestones([
                ...milestones,
                { level, name: tier ? rankLabel(tier) : `Level ${level}`, tier, division: null, target: (last?.target ?? 0) * 2 || 1, points: 0, benefits: null, isActive: true },
              ])
            }}
            className="flex items-center gap-1 rounded-lg border border-dashed border-card-border px-3 py-2 text-[13px] font-semibold text-orange hover:bg-search-bg"
          >
            <Plus size={14} /> Add a rank
          </button>
          <button
            type="button"
            disabled={busy !== null}
            onClick={() => {
              const paying = milestones.filter((m) => !m.retired && m.isActive && m.points > 0 && (m.achieved ?? 0) > 0)
              if (
                paying.length > 0 &&
                !window.confirm(
                  `People who already reached these ranks and were not paid for them yet will get the points now: ${paying.map((m) => `${m.name} (${m.points} points × up to ${m.achieved})`).join(', ')}. Continue?`,
                )
              )
                return
              void run('milestones', async () => {
                const saved = await saveReferralMilestones(milestones.filter((m) => !m.retired))
                setMilestones(saved.milestones)
                setPrefilled(false)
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
          A code ending in one of these numbers (e.g. ROHIT{offers[0] ?? 300}) gives the new person that many bonus points instead of {rules.referralBonusPoints ?? 0}.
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

/** The plan the foundation uses: 50 points in all, shared by the 20 people above the code owner, nearest first. */
const STANDARD_UPLINE = [10, 5, 5, 5, 5, 2, 2, 2, 2, 2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]

/** The levels above the owner as rows of equal points: [10, 5, 5] → Level 1 at 10, Levels 2 to 3 at 5. */
const toRows = (list: number[]) =>
  list.reduce<{ count: number; points: number }[]>((rows, p) => {
    const last = rows.at(-1)
    if (last && last.points === p) last.count += 1
    else rows.push({ count: 1, points: p })
    return rows
  }, [])
const fromRows = (rows: { count: number; points: number }[]) => rows.flatMap((r) => Array.from({ length: r.count }, () => r.points))

/**
 * Points for the people above the code owner, as a short table: which levels, the points each person at those levels gets,
 * and the total. Level 1 is the person just above the owner. Nobody past the last level gets anything (unless "further up" is set).
 */
function UplinePoints({ rules, onChange }: { rules: ReferralRules; onChange: (r: ReferralRules) => void }) {
  const direct = rules.levelPoints[0] ?? 0
  const ups = rules.levelPoints.slice(1)
  // the rows as the admin made them (two rows with the same points stay two rows while they type); they start again from the
  // saved levels whenever those change from outside (loading, the standard plan)
  const [mine, setMine] = useState(() => toRows(ups))
  const rows = JSON.stringify(fromRows(mine)) === JSON.stringify(ups) ? mine : toRows(ups)
  if (rows !== mine) setMine(rows)
  const deeper = rules.deeperPoints ?? 0
  const setUps = (list: number[]) => onChange({ ...rules, levelPoints: [direct, ...list.slice(0, 49)] })
  const setRows = (next: { count: number; points: number }[]) => {
    const kept = next.filter((r) => r.count > 0)
    setMine(kept)
    setUps(fromRows(kept))
  }
  const total = ups.reduce((a, b) => a + b, 0)
  // each level should earn the same or less than the one below it: the nearest person gets the most
  const chain = [direct, ...ups, deeper]
  const bad = chain.some((p, k) => k > 0 && p > chain[k - 1])
  const cell = 'w-24 rounded-lg border border-card-border bg-white px-2.5 py-1.5 text-sm text-heading focus:border-orange focus:outline-none'
  let from = 1

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-orange/30 bg-[#fffaf0] p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <span className="text-[13px] font-bold text-heading">Points for the people above the code owner</span>
          <p className="max-w-[640px] text-[12px] text-body">
            The code owner gets {direct}. Level 1 is the person just above the owner.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onChange({ ...rules, levelPoints: [direct, ...STANDARD_UPLINE], deeperPoints: 0 })}
          className="rounded-lg border border-card-border bg-white px-3 py-1.5 text-[12px] font-semibold text-maroon hover:bg-search-bg"
          title="Level 1: 10 · Levels 2 to 5: 5 each · Levels 6 to 10: 2 each · Levels 11 to 20: 1 each. Not saved until you press Save points."
        >
          Use the standard plan (50 points, 20 levels)
        </button>
      </div>

      <table className="w-full max-w-[560px] text-left text-[13px]">
        <thead className="text-[11px] uppercase text-muted">
          <tr>
            <th className="py-1.5 font-semibold">Levels</th>
            <th className="py-1.5 font-semibold">Points each</th>
            <th className="py-1.5 text-right font-semibold">Total</th>
            <th className="w-8" />
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => {
            const start = from
            const end = start + r.count - 1
            from = end + 1
            return (
              <tr key={i} className="border-t border-card-border-alt">
                <td className="py-1.5 pr-2 text-heading">
                  {
                    <span className="flex items-center gap-1.5">
                      <span className="font-semibold">Level {start}</span>
                      <span className="text-muted">to</span>
                      <input
                        type="number"
                        min={start}
                        max={49}
                        value={end}
                        aria-label={`Last level of the row starting at level ${start}`}
                        onChange={(e) => setRows(rows.map((x, k) => (k === i ? { ...x, count: Math.max(1, Math.min(49, num(e.target.value)) - start + 1) } : x)))}
                        className="w-16 rounded-lg border border-card-border bg-white px-2 py-1 text-sm focus:border-orange focus:outline-none"
                      />
                    </span>
                  }
                </td>
                <td className="py-1.5 pr-2">
                  <input type="number" min={0} value={r.points} onChange={(e) => setRows(rows.map((x, k) => (k === i ? { ...x, points: num(e.target.value) } : x)))} className={cell} aria-label={`Points for level ${start}`} />
                </td>
                <td className="py-1.5 text-right font-semibold text-heading">{showPoints(r.points * r.count)}</td>
                <td className="py-1.5 text-right">
                  <button type="button" onClick={() => setRows(rows.filter((_, k) => k !== i))} className="text-muted hover:text-red-600" aria-label={`Remove level ${start}${r.count > 1 ? ` to ${end}` : ''}`}>
                    <X size={13} />
                  </button>
                </td>
              </tr>
            )
          })}
          <tr className="border-t-2 border-card-border">
            <td className="py-2 font-bold text-heading">{ups.length ? `${ups.length} ${ups.length === 1 ? 'level' : 'levels'}` : 'No levels'}</td>
            <td />
            <td className="py-2 text-right font-bold text-maroon">{showPoints(total)} points</td>
            <td />
          </tr>
        </tbody>
      </table>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        {ups.length < 49 && (
          <button
            type="button"
            onClick={() => setRows([...rows, { count: 1, points: Math.min(ups.at(-1) ?? direct, 1) }])}
            className="flex items-center gap-1 rounded-lg border border-dashed border-card-border px-3 py-1.5 text-[12px] font-semibold text-orange hover:bg-white"
          >
            <Plus size={13} /> Add level {ups.length + 1}
          </button>
        )}
        <label className="flex items-center gap-2 text-[12px] text-body">
          Everyone above level {ups.length || 0}, to the top, gets
          <input type="number" min={0} value={deeper} onChange={(e) => onChange({ ...rules, deeperPoints: num(e.target.value) })} className="w-16 rounded-lg border border-card-border bg-white px-2 py-1 text-sm focus:border-orange focus:outline-none" />
          each <span className="text-muted">(0 = nobody)</span>
        </label>
      </div>

      {bad && <p className="text-[12px] font-semibold text-red-600">A level gets more than the one below it. Each level should get the same or less.</p>}
      <p className="text-[11px] text-muted">
        One join pays the new devotee {(rules.welcomePoints ?? 0) + (rules.referralBonusPoints ?? 0)}, the owner {direct}, and up to {showPoints(total)} to the{' '}
        {ups.length} people above{deeper > 0 ? `, plus ${deeper} each further up` : ''}.
      </p>
    </div>
  )
}
