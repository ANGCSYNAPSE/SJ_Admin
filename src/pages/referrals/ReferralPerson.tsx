import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Award, Loader2, Undo2 } from 'lucide-react'
import { adjustReferralPoints, fetchUserReferrals, reverseLedgerEntry } from '../../api/referrals'
import { apiErrorMessage } from '../../api/client'
import { formatDate, formatDateTime } from '../../lib/format'
import { Loader } from '../../components/ui/Loader'
import { useToast } from '../../components/ui/Toast'
import { ReferralTree } from '../../components/referrals/ReferralTree'
import type { LedgerEntry, ReferralPersonDetail } from '../../types/api'

const KIND_LABEL: Record<LedgerEntry['kind'], string> = {
  welcome: 'Welcome',
  referral: 'Referral',
  milestone: 'Milestone',
  adjustment: 'Adjustment',
}

/**
 * One person's referrals, as only the admin sees them: who is above them, their network one branch at a time, every
 * point entry (with reversal), milestones, and adding or taking away points by hand.
 */
export function ReferralPerson() {
  const { userId = '' } = useParams()
  const toast = useToast()
  const [data, setData] = useState<ReferralPersonDetail | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [points, setPoints] = useState('')
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    fetchUserReferrals(userId)
      .then((d) => !cancelled && setData(d))
      .catch((err) => !cancelled && setError(apiErrorMessage(err, 'Could not load this person.')))
    return () => {
      cancelled = true
    }
  }, [userId, attempt])

  if (error) return <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>
  if (!data) return <Loader label="Loading…" />

  async function submitAdjustment() {
    const n = Number(points)
    if (!Number.isInteger(n) || n === 0) return toast.error('Give a whole number of points, other than 0 (use a minus sign to take away).')
    if (reason.trim().length < 5) return toast.error('Give a reason. It is shown to the person.')
    setBusy('adjust')
    try {
      await adjustReferralPoints(userId, n, reason.trim())
      toast.success(n > 0 ? `${n} points added.` : `${-n} points taken away.`)
      setPoints('')
      setReason('')
      setAttempt((a) => a + 1)
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Could not adjust the points.'))
    } finally {
      setBusy(null)
    }
  }

  async function reverse(entry: LedgerEntry) {
    const why = window.prompt(`Reverse "${entry.reason}" (${entry.points > 0 ? '+' : ''}${entry.points})? Give a reason:`)
    if (!why || why.trim().length < 5) return
    setBusy(entry.id)
    try {
      await reverseLedgerEntry(entry.id, why.trim())
      toast.success('Reversed.')
      setAttempt((a) => a + 1)
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Could not reverse it.'))
    } finally {
      setBusy(null)
    }
  }

  const stats = [
    { label: 'Points', value: data.points },
    { label: 'Referred directly', value: data.count },
    { label: 'Whole network', value: data.network },
    { label: 'Milestones reached', value: data.milestones.filter((m) => m.achievedAt).length },
  ]

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link to="/referrals" className="text-xs font-semibold text-muted hover:text-orange">
            ← Refer &amp; Earn
          </Link>
          <h1 className="mt-1 text-xl font-semibold text-heading">{data.name}</h1>
          <p className="text-[13px] text-body">
            Code <span className="font-mono font-semibold tracking-wider text-heading">{data.code}</span>
            {' · '}
            <Link to={`/users/${userId}`} className="text-orange hover:underline">
              Open account
            </Link>
          </p>
        </div>
      </div>

      {!data.ledger && (
        <p className="rounded-lg bg-[#fff9e6] px-4 py-3 text-[13px] text-[#8a6100]">
          The database needs its update (migration 059) for the network, ledger and adjustments. Until then only direct referrals show.
        </p>
      )}

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="rounded-xl border border-card-border-alt bg-white px-4 py-3">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">{s.label}</p>
            <p className="text-xl font-semibold text-heading">{s.value.toLocaleString('en-IN')}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="flex flex-col gap-6">
          <section className="rounded-xl border border-card-border-alt bg-white p-5">
            <h2 className="mb-1 font-display text-lg font-bold text-maroon">Network</h2>
            {data.levels.length > 0 && (
              <p className="mb-3 text-[12px] text-muted">
                {data.levels.map((n, i) => `Level ${i + 1}: ${n}`).join(' · ')}
              </p>
            )}
            <ReferralTree root={userId} />
          </section>

          <section className="rounded-xl border border-card-border-alt bg-white">
            <h2 className="px-5 pt-5 font-display text-lg font-bold text-maroon">Points ledger</h2>
            {data.entries.length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-muted">No entries.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="mt-3 w-full text-left text-[13px]">
                  <thead className="bg-[#faf6ee] text-[11px] uppercase text-[#666]">
                    <tr>
                      {['Date', 'Kind', 'What for', 'Points', ''].map((h) => (
                        <th key={h} className="px-4 py-2.5 font-semibold">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {data.entries.map((e) => (
                      <tr key={e.id} className={`border-t border-card-border-alt ${e.counts ? '' : 'opacity-50'}`}>
                        <td className="whitespace-nowrap px-4 py-2.5 text-body">{formatDateTime(e.createdAt)}</td>
                        <td className="px-4 py-2.5">
                          <span className="rounded bg-search-bg px-1.5 py-0.5 text-[11px] font-semibold text-heading">
                            {KIND_LABEL[e.kind]}
                            {e.level ? ` L${e.level}` : ''}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-body">
                          {e.reason}
                          {e.relatedName && e.kind === 'referral' && (
                            <span className="block text-[11px] text-muted">
                              {e.relatedName}
                              {e.sourceName && e.level && e.level > 1 ? ` (via ${e.sourceName})` : ''}
                            </span>
                          )}
                          {e.adminName && <span className="block text-[11px] text-muted">By {e.adminName}</span>}
                          {e.status === 'reversed' && <span className="block text-[11px] text-red-600">Reversed: {e.reversedReason}</span>}
                          {e.status === 'credited' && !e.counts && <span className="block text-[11px] text-muted">Not counted: the person has left.</span>}
                        </td>
                        <td className={`px-4 py-2.5 font-bold ${e.points < 0 ? 'text-red-600' : 'text-maroon'}`}>
                          {e.points > 0 ? '+' : ''}
                          {e.points}
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          {e.status === 'credited' && (
                            <button
                              type="button"
                              title="Reverse this entry"
                              disabled={busy !== null}
                              onClick={() => reverse(e)}
                              className="text-muted hover:text-red-600 disabled:opacity-40"
                            >
                              {busy === e.id ? <Loader2 size={14} className="animate-spin" /> : <Undo2 size={14} />}
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>

        <div className="flex flex-col gap-6">
          <section className="rounded-xl border border-card-border-alt bg-white p-5">
            <h2 className="mb-3 font-display text-lg font-bold text-maroon">Above them</h2>
            {data.upline.length === 0 ? (
              <p className="text-sm text-muted">They joined without a referral code.</p>
            ) : (
              <ol className="flex flex-col gap-1.5">
                {data.upline.map((u) => (
                  <li key={u.id} className="flex items-center justify-between text-[13px]">
                    <Link to={`/referrals/${u.id}`} className={`font-semibold hover:underline ${u.left ? 'text-muted line-through' : 'text-heading'}`}>
                      {u.name}
                    </Link>
                    <span className="text-[11px] text-muted">{u.level === 1 ? 'Referred them' : `${u.level} levels up`}</span>
                  </li>
                ))}
              </ol>
            )}
            <p className="mt-3 text-[11px] text-muted">Only the team sees this. Members never see who is above them.</p>
          </section>

          {data.ledger && (
            <section className="rounded-xl border border-card-border-alt bg-white p-5">
              <h2 className="mb-3 font-display text-lg font-bold text-maroon">Adjust points</h2>
              <div className="flex flex-col gap-3">
                <input
                  type="number"
                  value={points}
                  onChange={(e) => setPoints(e.target.value)}
                  placeholder="e.g. 50, or -20 to take away"
                  className="rounded-lg border border-card-border px-3 py-2 text-sm focus:border-orange focus:outline-none"
                />
                <textarea
                  value={reason}
                  onChange={(e) => setReason(e.target.value.slice(0, 500))}
                  rows={3}
                  placeholder="Reason (shown to the person, and kept on record)"
                  className="resize-none rounded-lg border border-card-border px-3 py-2 text-sm focus:border-orange focus:outline-none"
                />
                <button
                  type="button"
                  disabled={busy !== null}
                  onClick={submitAdjustment}
                  className="flex items-center justify-center gap-2 rounded-lg bg-orange px-4 py-2.5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-60"
                >
                  {busy === 'adjust' && <Loader2 size={14} className="animate-spin" />}
                  Save adjustment
                </button>
              </div>
            </section>
          )}

          {data.milestones.length > 0 && (
            <section className="rounded-xl border border-card-border-alt bg-white p-5">
              <h2 className="mb-3 font-display text-lg font-bold text-maroon">Milestones</h2>
              <ul className="flex flex-col gap-2">
                {data.milestones.map((m) => (
                  <li key={m.id} className="flex items-center gap-2 text-[13px]">
                    <Award size={14} className={m.achievedAt ? 'text-orange' : 'text-[#ccc]'} />
                    <span className={`flex-1 ${m.achievedAt ? 'font-semibold text-heading' : 'text-muted'}`}>
                      {m.name} <span className="text-[11px] text-muted">({m.target})</span>
                    </span>
                    <span className="text-[11px] text-muted">{m.achievedAt ? formatDate(m.achievedAt) : `${Math.round(m.progress * 100)}%`}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
    </div>
  )
}
