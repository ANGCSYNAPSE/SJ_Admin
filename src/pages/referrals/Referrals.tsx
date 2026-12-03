import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Gift, Network, Search, Star, Users } from 'lucide-react'
import { fetchReferralOverview } from '../../api/referrals'
import { apiErrorMessage, resolveUploadUrl } from '../../api/client'
import { formatDateTime } from '../../lib/format'
import { Loader } from '../../components/ui/Loader'
import { ReferralTree } from '../../components/referrals/ReferralTree'
import { ReferralSettings } from '../../components/referrals/ReferralSettings'
import type { LedgerRecentRow, LegacyReferralRow, ReferralOverview } from '../../types/api'

type Tab = 'people' | 'tree' | 'settings'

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
  const [tab, setTab] = useState<Tab>('people')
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
  const stats = [
    { label: 'Successful referrals', value: data.totals.referrals, icon: Users },
    { label: 'Points given', value: data.totals.points, icon: Star },
    { label: 'People who referred someone', value: data.totals.referrers, icon: Gift },
    ...(data.ledger ? [{ label: 'Largest network', value: Math.max(0, ...data.people.map((p) => p.network ?? 0)), icon: Network }] : []),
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
            <div>
              <p className="text-2xl font-bold text-heading">{s.value.toLocaleString('en-IN')}</p>
              <p className="text-[13px] text-[#666]">{s.label}</p>
            </div>
          </div>
        ))}
      </div>
      <p className="text-[13px] text-body">
        When someone finishes registering with a code, the new person gets <b>{data.welcomePoints ?? 0} points</b> and the owner of the code gets{' '}
        <b>{data.pointsPerReferral} points</b>
        {data.ledger && rules && rules.levelPoints.length > 1 && (
          <>
            ; the people above them get {rules.levelPoints.slice(1).map((p, i) => `${p} (level ${i + 2})`).join(', ')}
            {rules.deeperPoints ? ` and ${rules.deeperPoints} at every deeper level` : ''}
          </>
        )}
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
          <p className="mb-3 text-[13px] text-body">The people at the top of the tree (they referred someone and joined without a code). Open a branch to see who they brought in.</p>
          <ReferralTree />
        </section>
      )}

      {tab === 'settings' && <ReferralSettings onChanged={() => setAttempt((a) => a + 1)} />}

      {tab === 'people' && (
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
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
                  {['Person', 'Code', 'Referred', ...(data.ledger ? ['Network', 'Milestone'] : []), 'Points', 'Invited by'].map((h) => (
                    <th key={h} className="px-5 py-3 font-semibold">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {shown.map((p) => (
                  <tr key={p.userId} className="border-t border-card-border-alt">
                    <td className="px-5 py-3">
                      <Link to={`/referrals/${p.userId}`} className="flex items-center gap-3 hover:underline">
                        {p.avatarUrl ? (
                          <img src={resolveUploadUrl(p.avatarUrl) ?? undefined} alt="" className="size-8 shrink-0 rounded-full object-cover" />
                        ) : (
                          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[#fde9c8] text-xs font-bold text-maroon">{p.name.trim().charAt(0).toUpperCase()}</span>
                        )}
                        <span className="min-w-0">
                          <span className="block font-semibold text-heading">{p.name}</span>
                          <span className="block text-[12px] text-muted">{p.mobile}</span>
                        </span>
                      </Link>
                    </td>
                    <td className="px-5 py-3 font-mono tracking-wider text-heading">{p.code}</td>
                    <td className="px-5 py-3 text-heading">{p.count}</td>
                    {data.ledger && <td className="px-5 py-3 text-heading">{p.network ?? 0}</td>}
                    {data.ledger && <td className="px-5 py-3 text-body">{p.milestone ? `Level ${p.milestone}` : '—'}</td>}
                    <td className="px-5 py-3 font-bold text-maroon">{p.points.toLocaleString('en-IN')}</td>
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
          <span className="block text-[12px]">
            {r.reason}
            {r.relatedName && r.kind === 'referral' ? `: ${r.relatedName}` : ''}
            {r.status === 'reversed' ? ' (reversed)' : ''}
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
