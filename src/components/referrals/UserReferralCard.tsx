import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { BadgeCheck, ExternalLink } from 'lucide-react'
import { fetchUserReferrals } from '../../api/referrals'
import { apiErrorMessage, resolveUploadUrl } from '../../api/client'
import { formatDate } from '../../lib/format'
import { typeLabel } from '../../lib/registrations'
import type { ReferralSummary } from '../../types/api'
import { Pager, pageOf } from '../ui/Pager'

const PAGE_SIZE = 10

/** On a person's profile: their code and points, who invited them, and a table of the people who used their code, page by page. */
export function UserReferralCard({ userId }: { userId: string }) {
  const [data, setData] = useState<ReferralSummary | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [page, setPage] = useState(1)

  useEffect(() => {
    let cancelled = false
    setData(null)
    setError(null)
    setPage(1)
    fetchUserReferrals(userId)
      .then((d) => !cancelled && setData(d))
      .catch((e) => !cancelled && setError(apiErrorMessage(e, 'Referral details could not be loaded. The backend needs its latest version and database update.')))
    return () => {
      cancelled = true
    }
  }, [userId])

  return (
    <section className="rounded-xl border border-card-border-alt bg-white p-5">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="font-display text-lg font-bold text-maroon">Referrals</h2>
        <Link to={`/referrals/${userId}`} className="text-[13px] font-semibold text-orange hover:underline">
          Network, ledger &amp; adjustments
        </Link>
      </div>
      {error ? (
        <p className="text-sm text-body">{error}</p>
      ) : !data ? (
        <div className="h-24 animate-pulse rounded-lg bg-search-bg" />
      ) : (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-3 gap-3 text-center">
            {[
              { label: 'Referral code', value: data.code, mono: true },
              { label: 'Points', value: data.points.toLocaleString('en-IN') },
              { label: 'People joined', value: data.count.toLocaleString('en-IN') },
            ].map((s) => (
              <div key={s.label} className="rounded-lg bg-[#fffbf3] px-2 py-3">
                <p className={`text-lg font-bold text-maroon ${s.mono ? 'font-mono tracking-widest' : ''}`}>{s.value}</p>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">{s.label}</p>
              </div>
            ))}
          </div>
          <p className="text-sm text-body">
            {data.invitedBy ? (
              <>
                Joined with the code of{' '}
                <Link to={`/users/${data.invitedBy.id}`} className="font-semibold text-orange hover:underline">
                  {data.invitedBy.name}
                </Link>
                {data.welcomeEarned ? ` and got ${data.welcomeEarned} points for it` : ''}.
              </>
            ) : data.welcomeEarned ? (
              `Joined with a referral code and got ${data.welcomeEarned} points for it.`
            ) : (
              'Did not join with a referral code.'
            )}
          </p>
          {data.people.length === 0 ? (
            <p className="text-sm text-muted">Nobody has used this code yet.</p>
          ) : (
            <div>
              <div className="overflow-x-auto rounded-lg border border-card-border-alt">
                <table className="w-full min-w-[560px] text-left text-sm">
                  <thead className="bg-[#fffbf3] text-[11px] uppercase tracking-wide text-[#666]">
                    <tr>
                      <th className="w-10 px-3 py-2.5 font-semibold">#</th>
                      <th className="px-3 py-2.5 font-semibold">Person</th>
                      <th className="px-3 py-2.5 font-semibold">Joined as</th>
                      <th className="px-3 py-2.5 font-semibold">Location</th>
                      <th className="px-3 py-2.5 font-semibold">Joined</th>
                      <th className="px-3 py-2.5 text-right font-semibold">Points</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-card-border-alt">
                    {pageOf(data.people, page, PAGE_SIZE).map((p, i) => {
                      const photo = resolveUploadUrl(p.photoUrl)
                      const kinds = [p.isVolunteer ? 'Volunteer' : null, ...p.types.map((t) => typeLabel[t])].filter(Boolean)
                      return (
                        <tr key={p.id} className="transition-colors hover:bg-[#fffbf3]">
                          <td className="px-3 py-2.5 text-[12px] text-muted">{(page - 1) * PAGE_SIZE + i + 1}</td>
                          <td className="px-3 py-2.5">
                            <Link to={`/users/${p.id}`} className="flex min-w-0 items-center gap-2.5">
                              {photo ? (
                                <img src={photo} alt="" className="size-8 shrink-0 rounded-full object-cover" />
                              ) : (
                                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[#fde9c8] font-display text-sm font-bold text-maroon">{p.name.trim().charAt(0).toUpperCase()}</span>
                              )}
                              <span className="flex min-w-0 items-center gap-1 font-semibold text-heading hover:text-orange">
                                <span className="truncate">{p.name}</span>
                                {p.verified && <BadgeCheck size={14} className="shrink-0 text-green-600" aria-label="Verified" />}
                              </span>
                            </Link>
                          </td>
                          <td className="px-3 py-2.5 text-[12.5px] text-body">{kinds.join(', ') || 'Devotee'}</td>
                          <td className="px-3 py-2.5 text-[12.5px] text-body">{p.location || <span className="text-muted">-</span>}</td>
                          <td className="whitespace-nowrap px-3 py-2.5 text-[12.5px] text-body">{formatDate(p.joinedAt)}</td>
                          <td className="px-3 py-2.5 text-right">
                            <span className="rounded-full bg-green-100 px-2 py-0.5 text-[11px] font-bold text-green-800">+{p.points}</span>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
              <Pager page={page} size={PAGE_SIZE} total={data.people.length} onPage={setPage} noun="people" />
            </div>
          )}
          <a href={data.link} target="_blank" rel="noreferrer" className="flex w-fit items-center gap-1 text-[12px] font-semibold text-orange hover:underline">
            Their invite link <ExternalLink size={12} />
          </a>
        </div>
      )}
    </section>
  )
}
