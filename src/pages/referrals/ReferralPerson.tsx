import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Award, Check, Loader2, Pencil, Undo2, X } from 'lucide-react'
import { adjustReferralPoints, changeReferralCode, fetchUserReferrals, reverseLedgerEntry } from '../../api/referrals'
import { restorePoints } from '../../api/rewards'
import { apiErrorMessage, apiFieldErrors } from '../../api/client'
import { formatDate, formatDateTime } from '../../lib/format'
import { Loader } from '../../components/ui/Loader'
import { useToast } from '../../components/ui/Toast'
import { ReferralTree } from '../../components/referrals/ReferralTree'
import { BreakdownList, EntryTag, InfoTip, PointsLegend } from '../../components/referrals/PointsInfo'
import type { LedgerEntry, ReferralNode, ReferralPersonDetail } from '../../types/api'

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
  const [adjustKind, setAdjustKind] = useState<'adjustment' | 'promotion'>('adjustment')
  const [busy, setBusy] = useState<string | null>(null)
  const [newCode, setNewCode] = useState<string | null>(null)
  const [codeError, setCodeError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    fetchUserReferrals(userId)
      .then((d) => !cancelled && setData(d))
      .catch((err) => !cancelled && setError(apiErrorMessage(err, 'Could not load this person.')))
    return () => {
      cancelled = true
    }
  }, [userId, attempt])

  // their own card at the top of their tree
  const top = useMemo<ReferralNode | undefined>(
    () =>
      data
        ? {
            id: userId,
            name: data.name,
            photoUrl: null,
            location: null,
            isMember: false,
            verified: false,
            joinedAt: '',
            direct: data.levels[0] ?? data.count,
            network: data.network,
            points: data.points,
            isMain: data.isMain,
          }
        : undefined,
    [data, userId],
  )

  if (error) return <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>
  if (!data) return <Loader label="Loading…" />

  async function submitAdjustment() {
    const n = Number(points)
    if (!Number.isInteger(n) || n === 0) return toast.error('Give a whole number of points, other than 0 (use a minus sign to take away).')
    if (adjustKind === 'promotion' && n < 0) return toast.error('A promotional reward always adds points. Use a correction to take points away.')
    if (reason.trim().length < 5) return toast.error('Give a reason. It is shown to the person.')
    setBusy('adjust')
    try {
      await adjustReferralPoints(userId, n, reason.trim(), adjustKind)
      toast.success(adjustKind === 'promotion' ? `${n} promotional points given.` : n > 0 ? `${n} points added.` : `${-n} points taken away.`)
      setPoints('')
      setReason('')
      setAttempt((a) => a + 1)
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Could not adjust the points.'))
    } finally {
      setBusy(null)
    }
  }

  /** A payment made with points was cancelled outside the panel: give the points back (never more than were spent). */
  async function giveBack(entry: LedgerEntry) {
    if (!entry.orderService || !entry.orderId) return
    const why = window.prompt(`Give back the ${-entry.points} points used on this payment (order ${entry.orderId})? Give a reason:`)
    if (!why || why.trim().length < 5) return
    setBusy(entry.id)
    try {
      const done = await restorePoints(entry.orderService, entry.orderId, why.trim())
      toast.success(done.message)
      setAttempt((a) => a + 1)
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Could not give the points back.'))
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

  async function saveCode() {
    if (newCode === null) return
    setBusy('code')
    setCodeError(null)
    try {
      const result = await changeReferralCode(userId, newCode)
      toast.success(result.message || `Code changed to ${result.code}. The old code still works.`)
      setNewCode(null)
      setAttempt((a) => a + 1)
    } catch (err) {
      setCodeError(apiFieldErrors(err).code ?? apiErrorMessage(err, 'Could not change the code.'))
    } finally {
      setBusy(null)
    }
  }

  const stats = [
    { label: 'Points', value: data.points, tip: data.breakdown ? <BreakdownList breakdown={data.breakdown} /> : 'All their points.' },
    { label: 'Referred directly', value: data.count, tip: 'People who registered with their own code (level 1).' },
    {
      label: 'Whole network',
      value: data.network,
      tip: data.isMain
        ? 'The main account: everyone is below it. People who joined without a code are directly under it.'
        : 'Everyone below them at every level.',
    },
    { label: 'Milestones reached', value: data.milestones.filter((m) => m.achievedAt).length, tip: 'Network-size milestones they have reached.' },
  ]

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link to="/referrals" className="text-xs font-semibold text-muted hover:text-orange">
            ← Refer &amp; Earn
          </Link>
          <h1 className="mt-1 flex items-center gap-2 text-xl font-semibold text-heading">
            {data.name}
            {data.isMain && <span className="rounded bg-[#f3e8ff] px-2 py-0.5 text-[11px] font-bold text-[#6b21a8]">Main account · top of the tree</span>}
          </h1>
          {newCode === null ? (
            <p className="flex flex-wrap items-center gap-1.5 text-[13px] text-body">
              Code <span className="font-mono font-semibold tracking-wider text-heading">{data.code}</span>
              <button type="button" onClick={() => setNewCode(data.code)} title="Change their referral code" className="text-muted hover:text-orange">
                <Pencil size={13} />
              </button>
              {' · '}
              <Link to={`/users/${userId}`} className="text-orange hover:underline">
                Open account
              </Link>
            </p>
          ) : (
            <div className="mt-1 flex flex-col gap-1">
              <div className="flex items-center gap-2">
                <input
                  autoFocus
                  onFocus={(e) => e.currentTarget.select()}
                  value={newCode}
                  maxLength={20}
                  onChange={(e) => setNewCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                  onKeyDown={(e) => e.key === 'Enter' && saveCode()}
                  aria-label="New referral code"
                  className="w-44 rounded-lg border border-card-border px-3 py-1.5 font-mono text-sm tracking-wider focus:border-orange focus:outline-none"
                />
                <button type="button" onClick={saveCode} disabled={busy === 'code'} title="Save the code" className="flex size-8 items-center justify-center rounded-lg bg-orange text-white disabled:opacity-60">
                  {busy === 'code' ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
                </button>
                <button type="button" onClick={() => { setNewCode(null); setCodeError(null) }} title="Cancel" className="flex size-8 items-center justify-center rounded-lg border border-card-border text-muted">
                  <X size={14} />
                </button>
              </div>
              <p className={`text-[12px] ${codeError ? 'text-red-600' : 'text-muted'}`}>
                {codeError ?? '4 to 20 letters or numbers (a name or a mobile number). Their old code keeps working for them, and nobody else can take it.'}
              </p>
            </div>
          )}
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
            <p className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-muted">
              {s.label}
              <InfoTip label={`About “${s.label}”`}>{s.tip}</InfoTip>
            </p>
            <p className="text-xl font-semibold text-heading">{s.value.toLocaleString('en-IN')}</p>
          </div>
        ))}
      </div>

      {data.breakdown && (
        <section className="rounded-xl border border-card-border-alt bg-white p-5">
          <h2 className="mb-3 flex items-center gap-2 font-display text-lg font-bold text-maroon">
            Where the {data.points.toLocaleString('en-IN')} points came from
            <InfoTip label="What each kind of points means">
              <PointsLegend />
            </InfoTip>
          </h2>
          <div className="max-w-xl text-[13px]">
            <BreakdownList breakdown={data.breakdown} />
          </div>
        </section>
      )}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="flex flex-col gap-6">
          <section className="rounded-xl border border-card-border-alt bg-white p-5">
            <h2 className="mb-1 font-display text-lg font-bold text-maroon">Network</h2>
            {data.levels.length > 0 && (
              <p className="mb-3 text-[12px] text-muted">
                {data.levels.map((n, i) => `Level ${i + 1}: ${n}`).join(' · ')}
              </p>
            )}
            <ReferralTree top={top} />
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
                          <EntryTag kind={e.kind} level={e.level} />
                        </td>
                        <td className="px-4 py-2.5 text-body">
                          {e.reason}
                          {e.relatedName && (e.kind === 'referral' || e.kind === 'network') && (
                            <span className="block text-[11px] text-muted">
                              {e.relatedName}
                              {e.sourceName && e.level && e.level > 1 ? ` (via ${e.sourceName})` : ''}
                            </span>
                          )}
                          {e.adminName && <span className="block text-[11px] text-muted">By {e.adminName}</span>}
                          {e.status === 'reversed' && <span className="block text-[11px] text-red-600">Reversed: {e.reversedReason}</span>}
                          {e.status === 'credited' && !e.counts && <span className="block text-[11px] text-muted">Not counted: the person has left.</span>}
                          {e.status === 'reserved' && <span className="block text-[11px] text-orange">Held for a payment in progress</span>}
                          {e.status === 'released' && <span className="block text-[11px] text-muted">Payment did not go through: the points were kept</span>}
                          {e.orderId && <span className="block font-mono text-[10px] text-muted">{e.orderService} · {e.orderId}</span>}
                        </td>
                        <td className={`px-4 py-2.5 font-bold ${e.points < 0 ? 'text-red-600' : 'text-maroon'}`}>
                          {e.points > 0 ? '+' : ''}
                          {e.points}
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          {e.status === 'credited' && e.kind === 'redemption' && (
                            <button
                              type="button"
                              title="Give back the points used on this payment"
                              disabled={busy !== null}
                              onClick={() => giveBack(e)}
                              className="text-muted hover:text-success disabled:opacity-40"
                            >
                              {busy === e.id ? <Loader2 size={14} className="animate-spin" /> : <Undo2 size={14} />}
                            </button>
                          )}
                          {e.status === 'credited' && e.kind !== 'redemption' && e.kind !== 'refund' && (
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
                <div className="flex rounded-lg bg-search-bg p-1" role="group" aria-label="Kind of change">
                  {(
                    [
                      ['adjustment', 'Correction'],
                      ['promotion', 'Promotional reward'],
                    ] as const
                  ).map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      aria-pressed={adjustKind === value}
                      onClick={() => setAdjustKind(value)}
                      className={`flex-1 rounded-md px-3 py-1.5 text-[12px] font-semibold ${adjustKind === value ? 'bg-white text-heading shadow-sm' : 'text-muted hover:text-heading'}`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <input
                  type="number"
                  value={points}
                  onChange={(e) => setPoints(e.target.value)}
                  placeholder={adjustKind === 'promotion' ? 'e.g. 100' : 'e.g. 50, or -20 to take away'}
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
                  {adjustKind === 'promotion' ? 'Give reward' : 'Save adjustment'}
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
