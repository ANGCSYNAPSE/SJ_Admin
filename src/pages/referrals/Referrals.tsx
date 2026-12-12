import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Gift, Network, Search, Star, Users } from 'lucide-react'
import { fetchReferralOverview } from '../../api/referrals'
import { apiErrorMessage, resolveUploadUrl } from '../../api/client'
import { formatDateTime } from '../../lib/format'
import { Loader } from '../../components/ui/Loader'
import { ReferralTree } from '../../components/referrals/ReferralTree'
import { ReferralSettings } from '../../components/referrals/ReferralSettings'
import { RewardsPanel } from '../../components/referrals/RewardsPanel'
import { BreakdownList, BreakdownTags, EntryTag, InfoTip, PointsLegend } from '../../components/referrals/PointsInfo'
import type { LedgerRecentRow, LegacyReferralRow, ReferralOverview } from '../../types/api'

type Tab = 'people' | 'tree' | 'rewards' | 'settings'

const PAGE_SIZE = 15

/**
 * Refer and earn: the totals, everyone's code, points and network (highest first) with the latest point entries, the whole
 * tree one branch at a time, and the rules and milestones.
 */
export function Referrals() {
  const [data, setData] = useState<ReferralOverview | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [everyone, setEveryone] = useState(false)
  const [page, setPage] = useState(1)
  const [params] = useSearchParams()
  const asked = params.get('tab')
  const [tab, setTab] = useState<Tab>(asked === 'tree' || asked === 'settings' || asked === 'rewards' ? asked : 'people')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let cancelled = false
    fetchReferralOverview()
      .then((d) => !cancelled && setData(d))
      .catch((e) => !cancelled && setError(apiErrorMessage(e, 'Could not load referrals. The backend needs its latest version and database update.')))
    return () => {
      cancelled = true
    }
  }, [attempt])

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase()
    return (data?.people ?? []).filter((p) => {
      // A search looks through everyone; otherwise the list shows those who have referred someone, unless asked for all.
      if (q) return [p.name, p.email, p.mobile, p.code].some((v) => v?.toLowerCase().includes(q))
      return everyone || p.count > 0
    })
  }, [data, query, everyone])

  if (error) return <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>
  if (!data) return <Loader label="Loading referrals…" />

  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE))
  const current = Math.min(page, pages)
  const shown = rows.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE)
  const stats: { label: string; value: number; icon: typeof Users; tip: ReactNode }[] = [
    {
      label: 'Successful referrals',
      value: data.totals.referrals,
      icon: Users,
      tip: 'Everyone who registered with someone’s referral code and still has an account. People who joined without a code are not counted here.',
    },
    {
      label: 'Points given',
      value: data.breakdown?.total ?? data.totals.points,
      icon: Star,
      tip: data.breakdown ? <BreakdownList breakdown={data.breakdown} title="All points, by where they came from" /> : 'All points everyone holds now.',
    },
    {
      label: 'People who referred someone',
      value: data.totals.referrers,
      icon: Gift,
      tip: 'How many people have at least one person who registered with their own code.',
    },
    ...(data.ledger
      ? [
          {
            label: 'Largest network',
            value: Math.max(0, ...data.people.filter((p) => !p.isMain).map((p) => p.network ?? 0)),
            icon: Network,
            tip: 'The most people below any one devotee, at every level (not counting the main account, which has everyone below it).',
          },
        ]
      : []),
  ]
  const rules = data.rules

  return (
    <div className="flex flex-col gap-6">
      <div className={`grid gap-4 sm:grid-cols-2 ${data.ledger ? 'xl:grid-cols-4' : 'xl:grid-cols-3'}`}>
        {stats.map((s) => (
          <div key={s.label} className="flex items-center gap-4 rounded-xl border border-card-border-alt bg-white p-5">
            <span className="flex size-11 items-center justify-center rounded-full bg-orange text-white">
              <s.icon size={20} />
            </span>
            <div className="min-w-0">
              <p className="text-2xl font-bold text-heading">{s.value.toLocaleString('en-IN')}</p>
              <p className="flex items-center gap-1 text-[13px] text-[#666]">
                {s.label}
                <InfoTip label={`About “${s.label}”`}>{s.tip}</InfoTip>
              </p>
            </div>
          </div>
        ))}
      </div>
      {data.breakdown && data.breakdown.total !== 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-card-border-alt bg-white px-5 py-3 text-[13px]">
          <span className="font-semibold text-heading">Where the {data.breakdown.total.toLocaleString('en-IN')} points came from:</span>
          <BreakdownTags breakdown={data.breakdown} max={7} />
          <InfoTip label="What each kind of points means">
            <PointsLegend />
          </InfoTip>
        </div>
      )}

      <p className="text-[13px] text-body">
        When someone finishes registering with a code, the new person gets <b>{rules?.joinerPoints ?? data.welcomePoints ?? 0} points</b>
        {rules?.welcomePoints !== undefined ? ` (${rules.welcomePoints} welcome + ${rules.referralBonusPoints} bonus; ${rules.welcomePoints} without a code)` : ''} and the owner of the code gets{' '}
        <b>{data.pointsPerReferral} points</b>
        {data.ledger && rules && (rules.levelPoints.length > 1 || rules.deeperPoints > 0) && (
          <>
            ; the people above them in their line get {rules.levelPoints.slice(1).map((p, i) => `${p} (level ${i + 2})`).join(', ')}
            {rules.deeperPoints ? `${rules.levelPoints.length > 1 ? ' and ' : ''}${rules.deeperPoints} at every level further up, to the top` : ''}
          </>
        )}
        {data.ledger ? `. The main account${data.mainAccount?.name ? ` (${data.mainAccount.name})` : ''} is at the top of every chain and earns by the same levels (it is the owner of the code for everyone who joined without one)` : ''}
        {rules?.codeOffers?.length
          ? `. Offer codes: a code ending in ${rules.codeOffers.join(' or ')} (e.g. ROHIT${rules.codeOffers[0]}) gives the new person that many points instead of the usual bonus`
          : ''}
        . If the new account is deleted, the points for it stop counting.
      </p>
      {!data.ledger && (
        <p className="rounded-lg bg-[#fff9e6] px-4 py-3 text-[13px] text-[#8a6100]">
          The network, ledger, milestones and adjustments need the database update (migration 059). Until then referrals work as before, one level.
        </p>
      )}

      <div className="flex gap-1 border-b border-card-border-alt">
        {(
          [
            ['people', 'People & points'],
            ['tree', 'Referral tree'],
            ['rewards', 'Rewards & redemption'],
            ['settings', 'Rules & milestones'],
          ] as [Tab, string][]
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            onClick={() => setTab(value)}
            className={`border-b-2 px-4 pb-2.5 text-[13px] font-semibold ${tab === value ? 'border-orange text-orange' : 'border-transparent text-muted hover:text-heading'}`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'tree' && (
        <section className="rounded-xl border border-card-border-alt bg-white p-5">
          <p className="mb-4 text-[13px] text-body">
            The main account is at the top: everyone is somewhere below it. People who joined without a referral code, and people an
            admin added, sit directly under it; everyone else is under the person whose code they used. Press “Show” on a card to
            open the people below it, and a name to open that person.
          </p>
          <ReferralTree />
        </section>
      )}

      {tab === 'rewards' && <RewardsPanel />}

      {tab === 'settings' && <ReferralSettings onChanged={() => setAttempt((a) => a + 1)} />}

      {tab === 'people' && (
      <div className="grid gap-6 2xl:grid-cols-[minmax(0,1fr)_360px]">
        <section className="rounded-xl border border-card-border-alt bg-white">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-card-border-alt px-5 py-4">
            <label className="flex items-center gap-2 rounded-lg border border-card-border bg-search-bg px-3 py-2">
              <Search size={14} className="text-muted" />
              <input value={query} onChange={(e) => { setQuery(e.target.value); setPage(1) }} placeholder="Search name, email, mobile or code" aria-label="Search people" className="w-72 bg-transparent text-[13px] text-heading focus:outline-none" />
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-[13px] text-body">
              <input type="checkbox" checked={everyone} onChange={(e) => { setEveryone(e.target.checked); setPage(1) }} className="size-4 accent-orange" />
              Show everyone’s code
            </label>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#faf6ee] text-[12px] uppercase text-[#666]">
                <tr>
                  {(
                    [
                      ['Person', null],
                      ['Code', 'Their referral code. Old codes they changed from still work for them.'],
                      ['Referred', 'People who registered with their own code (level 1).'],
                      ...(data.ledger
                        ? [
                            ['Network', 'Everyone below them at every level: their referrals, their referrals’ referrals, and so on.'],
                            ['Rank', 'The highest rank they reached (Bronze 3 … Arc 1).'],
                          ]
                        : []),
                      ['Points', 'Their total. Hover the i next to a number to see where it came from.'],
                      ['Invited by', 'Whose code they used. “—” means they joined directly (under the main account).'],
                    ] as [string, string | null][]
                  ).map(([h, tip]) => (
                    <th key={h} className="px-5 py-3 font-semibold">
                      <span className="inline-flex items-center gap-1">
                        {h}
                        {tip && <InfoTip label={`About “${h}”`}>{tip}</InfoTip>}
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {shown.map((p) => (
                  <tr key={p.userId} className="border-t border-card-border-alt">
                    <td className="min-w-[210px] px-5 py-3">
                      <Link to={`/referrals/${p.userId}`} className="flex items-center gap-3 hover:underline">
                        {p.avatarUrl ? (
                          <img src={resolveUploadUrl(p.avatarUrl) ?? undefined} alt="" className="size-8 shrink-0 rounded-full object-cover" />
                        ) : (
                          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[#fde9c8] text-xs font-bold text-maroon">{p.name.trim().charAt(0).toUpperCase()}</span>
                        )}
                        <span className="min-w-0">
                          <span className="block font-semibold text-heading">
                            {p.name}
                            {p.isMain && <span className="ml-1.5 whitespace-nowrap rounded bg-[#f3e8ff] px-1.5 py-px text-[10px] font-bold text-[#6b21a8]">Main account</span>}
                          </span>
                          <span className="block text-[12px] text-muted">{p.mobile}</span>
                        </span>
                      </Link>
                    </td>
                    <td className="px-5 py-3 font-mono tracking-wider text-heading">{p.code}</td>
                    <td className="px-5 py-3 text-heading">{p.count}</td>
                    {data.ledger && <td className="px-5 py-3 text-heading">{p.network ?? 0}</td>}
                    {data.ledger && <td className="px-5 py-3 text-body">{p.rank?.name ?? (p.milestone ? `Level ${p.milestone}` : '—')}</td>}
                    <td className="min-w-[200px] px-5 py-3">
                      <span className="flex items-center gap-1.5 font-bold text-maroon">
                        {p.points.toLocaleString('en-IN')}
                        {p.breakdown && p.points !== 0 && (
                          <InfoTip label={`Where ${p.name}’s points came from`}>
                            <BreakdownList breakdown={p.breakdown} title={`${p.name}: where the points came from`} />
                          </InfoTip>
                        )}
                      </span>
                      {p.breakdown && <BreakdownTags breakdown={p.breakdown} max={2} />}
                    </td>
                    <td className="px-5 py-3 text-body">
                      {p.invitedBy ? <Link to={`/referrals/${p.invitedBy.id}`} className="text-orange hover:underline">{p.invitedBy.name}</Link> : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {shown.length === 0 && (
            <p className="px-5 py-10 text-center text-sm text-muted">{query ? 'Nobody matches this search.' : 'No one has referred anyone yet. Tick “Show everyone’s code” to see all codes.'}</p>
          )}
          {pages > 1 && (
            <div className="flex items-center justify-between border-t border-card-border-alt px-5 py-3 text-[13px]">
              <span className="text-muted">Page {current} of {pages}</span>
              <span className="flex gap-2">
                <button type="button" disabled={current === 1} onClick={() => setPage(current - 1)} className="rounded-md border border-card-border-alt px-3 py-1.5 font-semibold disabled:opacity-50">Previous</button>
                <button type="button" disabled={current === pages} onClick={() => setPage(current + 1)} className="rounded-md border border-card-border-alt px-3 py-1.5 font-semibold disabled:opacity-50">Next</button>
              </span>
            </div>
          )}
        </section>

        <section className="h-fit rounded-xl border border-card-border-alt bg-white p-5">
          <h2 className="mb-3 font-display text-lg font-bold text-maroon">{data.ledger ? 'Latest points' : 'Latest referrals'}</h2>
          {data.recent.length === 0 ? (
            <p className="text-sm text-muted">Nothing yet.</p>
          ) : data.ledger ? (
            <LedgerFeed rows={data.recent} />
          ) : (
            <LegacyFeed rows={data.recent} />
          )}
        </section>
      </div>
      )}
    </div>
  )
}

function LedgerFeed({ rows }: { rows: LedgerRecentRow[] }) {
  return (
    <ul className="flex flex-col divide-y divide-card-border-alt">
      {rows.map((r) => (
        <li key={r.id} className={`py-2.5 text-sm text-body ${r.status === 'reversed' ? 'opacity-50' : ''}`}>
          <span className="flex items-baseline justify-between gap-2">
            <Link to={`/referrals/${r.user.id}`} className="truncate font-semibold text-heading hover:underline">
              {r.user.name}
            </Link>
            <span className={`shrink-0 font-bold ${r.points < 0 ? 'text-red-600' : 'text-maroon'}`}>
              {r.points > 0 ? '+' : ''}
              {r.points}
            </span>
          </span>
          <span className="mt-0.5 flex items-start gap-1.5 text-[12px]">
            <EntryTag kind={r.kind} level={r.level} />
            <span>
            {r.reason}
            {r.relatedName && (r.kind === 'referral' || r.kind === 'network') ? `: ${r.relatedName}` : ''}
            {r.status === 'reversed' ? ' (reversed)' : ''}
            </span>
          </span>
          <span className="block text-[11px] text-muted">
            {formatDateTime(r.createdAt)}
            {r.adminName ? ` · by ${r.adminName}` : ''}
          </span>
        </li>
      ))}
    </ul>
  )
}

function LegacyFeed({ rows }: { rows: LegacyReferralRow[] }) {
  return (
    <ul className="flex flex-col divide-y divide-card-border-alt">
      {rows.map((r) => (
        <li key={r.id} className="py-2.5 text-sm text-body">
          <Link to={`/referrals/${r.referred.id}`} className="font-semibold text-heading hover:underline">{r.referred.name}</Link>
          {' joined with '}
          <Link to={`/referrals/${r.referrer.id}`} className="font-semibold text-orange hover:underline">{r.referrer.name}</Link>
          {'’s code'}
          <span className="mt-0.5 block text-[11px] text-muted">
            {r.referrer.name.split(' ')[0]} +{r.points}
            {r.referredPoints ? ` · ${r.referred.name.split(' ')[0]} +${r.referredPoints}` : ''} · {formatDateTime(r.createdAt)}
          </span>
        </li>
      ))}
    </ul>
  )
}
