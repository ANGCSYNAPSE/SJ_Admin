import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { BadgeCheck, ExternalLink } from 'lucide-react'
import { fetchUserReferrals } from '../../api/referrals'
import { apiErrorMessage, resolveUploadUrl } from '../../api/client'
import { formatDate } from '../../lib/format'
import { typeLabel } from '../../lib/registrations'
import type { ReferralSummary } from '../../types/api'

/** On a person's profile: their code and points, who invited them, and a short card for each person who used their code. */
export function UserReferralCard({ userId }: { userId: string }) {
  const [data, setData] = useState<ReferralSummary | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setData(null)
    setError(null)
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
            <ul className="grid gap-3 sm:grid-cols-2">
              {data.people.map((p) => {
                const photo = resolveUploadUrl(p.photoUrl)
                const kinds = [p.isMember ? 'Member' : null, p.isVolunteer ? 'Volunteer' : null, ...p.types.map((t) => typeLabel[t])].filter(Boolean)
                return (
                  <li key={p.id}>
                    <Link to={`/users/${p.id}`} className="flex items-center gap-3 rounded-lg border border-card-border bg-[#fffbf3] p-3 transition-colors hover:border-orange">
                      {photo ? (
                        <img src={photo} alt="" className="size-11 shrink-0 rounded-full object-cover" />
                      ) : (
                        <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-[#fde9c8] font-display text-lg font-bold text-maroon">{p.name.trim().charAt(0).toUpperCase()}</span>
                      )}
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-1 text-sm font-semibold text-heading">
                          <span className="truncate">{p.name}</span>
                          {p.verified && <BadgeCheck size={14} className="shrink-0 text-green-600" aria-label="Verified" />}
                        </span>
                        <span className="block truncate text-[12px] text-body">{[kinds.join(', ') || 'Devotee', p.location].filter(Boolean).join(' · ')}</span>
                        <span className="block text-[11px] text-muted">Joined {formatDate(p.joinedAt)}</span>
                      </span>
                      <span className="shrink-0 rounded-full bg-green-100 px-2 py-0.5 text-[11px] font-bold text-green-800">+{p.points}</span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          )}
          <a href={data.link} target="_blank" rel="noreferrer" className="flex w-fit items-center gap-1 text-[12px] font-semibold text-orange hover:underline">
            Their invite link <ExternalLink size={12} />
          </a>
        </div>
      )}
    </section>
  )
}
