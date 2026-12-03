import { useEffect, useState } from 'react'
import { Ban, Check, Gift, IndianRupee, Loader2 } from 'lucide-react'
import { apiErrorMessage } from '../../api/client'
import { approveChange, cancelChange, fetchChanges, recordChangePayment, rupees, waiveChange, type ChangeRequest, type ChangeStatus, type PaymentInput } from '../../api/teams'
import { formatDate } from '../../lib/format'
import { useToast } from '../ui/Toast'
import { Loader } from '../ui/Loader'
import { PaymentForm } from './ApplicationsPanel'

const STATUS: Record<ChangeStatus, { label: string; style: string }> = {
  offered: { label: 'Offered, waiting for them', style: 'bg-[#f3e8ff] text-[#7c3aed]' },
  awaiting_payment: { label: 'Payment due', style: 'bg-[#fff1e6] text-orange' },
  awaiting_approval: { label: 'Awaiting approval', style: 'bg-[#fff9e6] text-[#d39e00]' },
  completed: { label: 'Done', style: 'bg-success/10 text-success' },
  declined: { label: 'Declined', style: 'bg-[#eef0f3] text-muted' },
  cancelled: { label: 'Withdrawn', style: 'bg-[#eef0f3] text-muted' },
}

/** Designation changes: offered by the team or asked for, with their price; approve, waive, take a payment or withdraw. */
export function ChangesPanel() {
  const toast = useToast()
  const [rows, setRows] = useState<ChangeRequest[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [filter, setFilter] = useState<'open' | 'all'>('open')
  const [attempt, setAttempt] = useState(0)
  const [busy, setBusy] = useState<string | null>(null)
  const [paying, setPaying] = useState<ChangeRequest | null>(null)
  const [payment, setPayment] = useState<PaymentInput>({ amount: 0, method: 'cash', reference: '', note: '' })

  useEffect(() => {
    let cancelled = false
    fetchChanges(filter === 'open' ? 'open' : undefined)
      .then((r) => !cancelled && setRows(r))
      .catch((err) => !cancelled && setError(apiErrorMessage(err, 'Could not load the changes.')))
    return () => {
      cancelled = true
    }
  }, [filter, attempt])

  async function act(id: string, work: () => Promise<string | undefined>) {
    setBusy(id)
    try {
      toast.success((await work()) ?? 'Saved.')
      setAttempt((n) => n + 1)
    } catch (err) {
      toast.error(apiErrorMessage(err, 'That did not work.'))
    } finally {
      setBusy(null)
    }
  }

  if (error) return <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>
  if (!rows) return <Loader label="Loading changes…" />

  return (
    <section className="flex flex-col rounded-xl border border-card-border-alt bg-white">
      <div className="flex flex-wrap items-center gap-2 border-b border-card-border-alt px-5 py-3">
        {(['open', 'all'] as const).map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFilter(f)}
            className={`rounded-full border px-3 py-1 text-xs font-semibold ${filter === f ? 'border-orange bg-orange text-white' : 'border-header-border text-heading'}`}
          >
            {f === 'open' ? 'Open' : 'All'}
          </button>
        ))}
        <p className="ml-auto text-[12px] text-muted">Offer a change from Members &amp; applications (on an active appointment).</p>
      </div>
      {rows.length === 0 ? (
        <p className="px-5 py-10 text-center text-sm text-muted">No designation changes.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-[13px]">
            <thead className="bg-[#faf6ee] text-[11px] uppercase text-[#666]">
              <tr>
                {['Person', 'Change', 'Price now', 'Status', ''].map((h) => (
                  <th key={h} className="px-4 py-2.5 font-semibold">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((c) => {
                const open = c.status === 'offered' || c.status === 'awaiting_payment' || c.status === 'awaiting_approval'
                return (
                  <tr key={c.id} className="border-t border-card-border-alt align-top">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-heading">{c.fullName}</p>
                      <p className="text-[11px] text-muted">{c.mobile}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p>
                        {c.fromDesignation} → <b className="text-heading">{c.toDesignation}</b>
                      </p>
                      <p className="text-[11px] text-muted">
                        {c.fromBody === c.toBody ? c.toBody : `${c.fromBody} → ${c.toBody}`}
                        {c.toPlan ? ` · membership ${c.toPlan}` : ''} · {c.initiatedBy === 'admin' ? 'offered by the team' : 'asked for'} · {formatDate(c.createdAt)}
                      </p>
                      {c.reason && <p className="text-[11px] text-body">“{c.reason}”</p>}
                    </td>
                    <td className="px-4 py-3 text-[12px]">
                      <p>
                        Fee {rupees(c.oldFee)} → {rupees(c.newFee)}
                      </p>
                      {c.quote && <p className={c.quote.due ? 'font-semibold text-orange' : 'text-success'}>{c.quote.due ? `Due ${rupees(c.quote.due)}` : 'Nothing due'}</p>}
                      {c.waived > 0 && <p className="text-muted">Waived {rupees(c.waived)}</p>}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex rounded-md px-2 py-0.5 text-[11px] font-semibold ${STATUS[c.status].style}`}>{STATUS[c.status].label}</span>
                    </td>
                    <td className="px-4 py-3">
                      {open && (
                        <div className="flex justify-end gap-2.5">
                          {busy === c.id && <Loader2 size={14} className="animate-spin text-orange" />}
                          {c.status !== 'offered' && (
                            <button type="button" title="Approve and make the change" disabled={busy !== null} onClick={() => act(c.id, () => approveChange(c.id))} className="text-success disabled:opacity-40">
                              <Check size={15} />
                            </button>
                          )}
                          {c.quote && c.quote.due > 0 && (
                            <>
                              <button
                                type="button"
                                title="Record a payment"
                                disabled={busy !== null}
                                onClick={() => {
                                  setPayment({ amount: c.quote!.due, method: 'cash', reference: '', note: '' })
                                  setPaying(c)
                                }}
                                className="text-heading disabled:opacity-40"
                              >
                                <IndianRupee size={14} />
                              </button>
                              <button
                                type="button"
                                title="Waive what is due"
                                disabled={busy !== null}
                                onClick={() => {
                                  const reason = window.prompt(`Waive ${rupees(c.quote!.due)} for ${c.fullName}? Reason:`)
                                  if (!reason || reason.trim().length < 5) return
                                  void act(c.id, () => waiveChange(c.id, reason.trim()))
                                }}
                                className="text-heading disabled:opacity-40"
                              >
                                <Gift size={14} />
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            title="Withdraw this change"
                            disabled={busy !== null}
                            onClick={() => {
                              const reason = window.prompt('Withdraw this change? Reason (shown to them, optional):')
                              if (reason === null) return
                              void act(c.id, () => cancelChange(c.id, reason.trim() || undefined))
                            }}
                            className="text-red-500 disabled:opacity-40"
                          >
                            <Ban size={14} />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
      {paying && (
        <PaymentForm
          title={`Payment from ${paying.fullName} for ${paying.toDesignation}`}
          balance={paying.quote}
          form={payment}
          setForm={setPayment}
          onClose={() => setPaying(null)}
          onSave={() =>
            act(paying.id, async () => {
              const message = await recordChangePayment(paying.userId, paying.id, { ...payment, reference: payment.reference || null, note: payment.note || null })
              setPaying(null)
              return message
            })
          }
        />
      )}
    </section>
  )
}
