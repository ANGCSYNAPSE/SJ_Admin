import { useEffect, useState } from 'react'
import { Loader2, Undo2, X } from 'lucide-react'
import { apiErrorMessage, resolveUploadUrl } from '../../api/client'
import { PAYMENT_METHODS, fetchStatement, refundPayment, rupees, type Statement } from '../../api/teams'
import { formatDate } from '../../lib/format'
import { useToast } from '../ui/Toast'

const METHOD = Object.fromEntries([...PAYMENT_METHODS, ['complimentary', 'Complimentary'], ['recorded', 'Recorded']]) as Record<string, string>
const CHARGE = { membership: 'Membership', designation: 'Designation', credit: 'Credit on account' }

/**
 * One person's team account: what they owe or have spare, every payment (with refunds), which payment paid for what, and
 * their designation changes. A team payment can be refunded here (an online one through Razorpay).
 */
export function StatementDialog({ userId, name, onClose }: { userId: string; name: string; onClose: () => void }) {
  const toast = useToast()
  const [data, setData] = useState<Statement | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let cancelled = false
    fetchStatement(userId)
      .then((d) => !cancelled && setData(d))
      .catch((err) => !cancelled && setError(apiErrorMessage(err, 'Could not load the statement.')))
    return () => {
      cancelled = true
    }
  }, [userId, attempt])

  async function refund(id: string, left: number) {
    const amount = Math.floor(Number(window.prompt(`Refund how much? (at most ${rupees(left)})`, String(left))))
    if (!amount || amount < 1) return
    const reason = window.prompt('Reason for the refund (shown to the person and kept on record):')
    if (!reason || reason.trim().length < 5) return
    setBusy(id)
    try {
      toast.success(await refundPayment(id, amount, reason.trim()))
      setAttempt((n) => n + 1)
    } catch (err) {
      toast.error(apiErrorMessage(err, 'The refund was not made.'))
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 p-4">
      <div className="my-8 flex w-full max-w-3xl flex-col gap-5 rounded-2xl bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between">
          <p className="text-lg font-semibold text-heading">Account of {name}</p>
          <button type="button" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>
        {error ? (
          <p className="text-sm text-red-600">{error}</p>
        ) : !data ? (
          <p className="flex items-center gap-2 text-sm text-muted">
            <Loader2 size={14} className="animate-spin" /> Loading…
          </p>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                ['Charges', rupees(data.balance.total)],
                ['Paid (net)', rupees(data.balance.paid)],
                ['Due', rupees(data.balance.due)],
                ['Spare credit', rupees(data.balance.spare ?? 0)],
              ].map(([label, value]) => (
                <div key={label} className="rounded-lg bg-search-bg px-3 py-2">
                  <p className="text-[11px] font-semibold uppercase text-muted">{label}</p>
                  <p className="text-lg font-semibold text-heading">{value}</p>
                </div>
              ))}
            </div>

            <section>
              <p className="mb-2 text-[13px] font-semibold text-heading">Payments</p>
              <table className="w-full text-left text-[12px]">
                <thead className="text-[10px] uppercase text-muted">
                  <tr>
                    {['Date', 'What', 'Method', 'Amount', 'Refunded', ''].map((h) => (
                      <th key={h} className="py-1.5 font-semibold">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.payments.map((p) => (
                    <tr key={p.id} className="border-t border-card-border-alt align-top">
                      <td className="py-2">{formatDate(p.at)}</td>
                      <td className="py-2">
                        {p.label}
                        {p.reference && <span className="block text-muted">{p.reference}</span>}
                        {p.note && p.source === 'team' && <span className="block text-muted">{p.note}</span>}
                        {p.proofUrl && (
                          <a href={resolveUploadUrl(p.proofUrl) ?? p.proofUrl} target="_blank" rel="noreferrer" className="block text-orange hover:underline">
                            Proof
                          </a>
                        )}
                      </td>
                      <td className="py-2">
                        {METHOD[p.method] ?? p.method}
                        {p.manual ? <span className="block text-muted">recorded by the team</span> : p.source === 'team' ? <span className="block text-muted">online, verified</span> : null}
                        {p.status !== 'verified' && <span className="block text-orange">{p.status}</span>}
                      </td>
                      <td className="py-2 font-semibold">{p.method === 'complimentary' ? '—' : rupees(p.amount)}</td>
                      <td className="py-2 text-red-600" title={p.refundReason ?? undefined}>
                        {p.refunded ? rupees(p.refunded) : ''}
                      </td>
                      <td className="py-2 text-right">
                        {p.source === 'team' && p.method !== 'complimentary' && ['verified', 'refunded'].includes(p.status) && p.amount - p.refunded > 0 && (
                          <button
                            type="button"
                            title="Refund"
                            disabled={busy !== null}
                            onClick={() => refund(p.id, p.amount - p.refunded)}
                            className="text-muted hover:text-red-600 disabled:opacity-40"
                          >
                            {busy === p.id ? <Loader2 size={13} className="animate-spin" /> : <Undo2 size={13} />}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {data.payments.length === 0 && <p className="text-[12px] text-muted">No payments.</p>}
              <p className="mt-1 text-[11px] text-muted">The joining fee is refunded from Payments, where it was taken.</p>
            </section>

            {data.allocations.length > 0 && (
              <section>
                <p className="mb-2 text-[13px] font-semibold text-heading">What the payments paid for</p>
                <ul className="flex flex-col gap-1 text-[12px]">
                  {data.allocations.map((a, i) => (
                    <li key={i} className="flex justify-between rounded bg-search-bg/60 px-2 py-1">
                      <span>
                        <b>{CHARGE[a.charge]}</b> · {a.label}
                        <span className="text-muted"> · from {a.source === 'joining' ? 'the joining fee' : `payment ${a.paymentId.slice(0, 8)}`}</span>
                      </span>
                      <span>{rupees(a.amount)}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {data.changes.length > 0 && (
              <section>
                <p className="mb-2 text-[13px] font-semibold text-heading">Designation changes</p>
                <ul className="flex flex-col gap-1 text-[12px]">
                  {data.changes.map((c) => (
                    <li key={c.id} className="flex justify-between rounded bg-search-bg/60 px-2 py-1">
                      <span>
                        {c.fromDesignation} → <b>{c.toDesignation}</b> ({c.toBody}) · {c.initiatedBy === 'admin' ? 'offered by the team' : 'asked for'}
                      </span>
                      <span className="text-muted">{c.status.replace('_', ' ')}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </>
        )}
      </div>
    </div>
  )
}
