import { useEffect, useMemo, useState } from 'react'
import { ArrowUpDown, Check, Eye, EyeOff, FileText, Gift, IndianRupee, Loader2, Percent, Search, StickyNote, X } from 'lucide-react'
import { apiErrorMessage, resolveUploadUrl } from '../../api/client'
import {
  PAYMENT_METHODS,
  TEAM_LABEL,
  decideAppointment,
  fetchAppointments,
  fetchBalance,
  makeComplimentary,
  recordPayment,
  rupees,
  setDiscount,
  type Designation,
  type MembershipPlan,
  type Appointment,
  type AppointmentStatus,
  type OrgBody,
  type PaymentInput,
  type Quote,
  type TeamKey,
} from '../../api/teams'
import { formatDate } from '../../lib/format'
import { useToast } from '../ui/Toast'
import { Loader } from '../ui/Loader'
import { OfferChangeDialog } from './OfferChangeDialog'
import { StatementDialog } from './StatementDialog'

const STATUS: Record<AppointmentStatus, { label: string; style: string }> = {
  pending_payment: { label: 'Payment due', style: 'bg-[#fff1e6] text-orange' },
  pending_approval: { label: 'Awaiting approval', style: 'bg-[#fff9e6] text-[#d39e00]' },
  approved: { label: 'Approved', style: 'bg-success/10 text-success' },
  rejected: { label: 'Not approved', style: 'bg-red-50 text-red-600' },
  withdrawn: { label: 'Withdrawn', style: 'bg-[#eef0f3] text-muted' },
  ended: { label: 'Ended', style: 'bg-[#eef0f3] text-muted' },
}
const FILTERS: (AppointmentStatus | 'all' | 'waiting')[] = ['waiting', 'pending_payment', 'pending_approval', 'approved', 'all']
const input = 'w-full rounded-lg border border-card-border bg-white px-3 py-2 text-sm text-heading focus:border-orange focus:outline-none'

/** Everyone who applied or was appointed: approve, turn down, end, show or hide in the directory, record payments, waive fees. */
export function ApplicationsPanel({
  body,
  onClearBody,
  bodies,
  designations,
  plans,
}: {
  body: OrgBody | null
  onClearBody: () => void
  bodies: OrgBody[]
  designations: Designation[]
  plans: MembershipPlan[]
}) {
  const toast = useToast()
  const [rows, setRows] = useState<Appointment[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>(body ? 'all' : 'waiting')
  const [team, setTeam] = useState<TeamKey | ''>('')
  const [query, setQuery] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [busy, setBusy] = useState<string | null>(null)
  const [paying, setPaying] = useState<Appointment | null>(null)
  const [statement, setStatement] = useState<Appointment | null>(null)
  const [changing, setChanging] = useState<Appointment | null>(null)

  useEffect(() => {
    let cancelled = false
    fetchAppointments({ ...(team ? { team } : {}), ...(body ? { bodyId: body.id } : {}) })
      .then((r) => !cancelled && setRows(r))
      .catch((err) => !cancelled && setError(apiErrorMessage(err, 'Could not load applications.')))
    return () => {
      cancelled = true
    }
  }, [team, body, attempt])

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    return (rows ?? []).filter((a) => {
      if (filter === 'waiting' && a.status !== 'pending_payment' && a.status !== 'pending_approval') return false
      if (filter !== 'all' && filter !== 'waiting' && a.status !== filter) return false
      return !q || [a.fullName, a.email, a.mobile, a.designation, a.path].some((v) => v?.toLowerCase().includes(q))
    })
  }, [rows, filter, query])

  const count = (f: (typeof FILTERS)[number]) =>
    (rows ?? []).filter((a) => (f === 'all' ? true : f === 'waiting' ? a.status === 'pending_payment' || a.status === 'pending_approval' : a.status === f)).length

  async function act(key: string, work: () => Promise<string | undefined>) {
    setBusy(key)
    try {
      const message = await work()
      toast.success(message ?? 'Saved.')
      setAttempt((n) => n + 1)
    } catch (err) {
      toast.error(apiErrorMessage(err, 'That did not work.'))
    } finally {
      setBusy(null)
    }
  }

  if (error) return <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>
  if (!rows) return <Loader label="Loading applications…" />

  return (
    <section className="flex flex-col rounded-xl border border-card-border-alt bg-white">
      <div className="flex flex-wrap items-center gap-2 border-b border-card-border-alt px-5 py-3">
        {FILTERS.map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFilter(f)}
            className={`rounded-full border px-3 py-1 text-xs font-semibold ${filter === f ? 'border-orange bg-orange text-white' : 'border-header-border text-heading'}`}
          >
            {f === 'all' ? 'All' : f === 'waiting' ? 'Needs action' : STATUS[f].label} ({count(f)})
          </button>
        ))}
        {body && (
          <span className="flex items-center gap-1 rounded-full bg-search-bg px-3 py-1 text-xs font-semibold text-heading">
            In {body.name}
            <button type="button" onClick={onClearBody} aria-label="Show all bodies">
              <X size={12} />
            </button>
          </span>
        )}
        <select value={team} onChange={(e) => setTeam(e.target.value as TeamKey | '')} className="ml-auto rounded-md border border-header-border bg-search-bg px-2 py-1.5 text-xs">
          <option value="">All teams</option>
          {(Object.keys(TEAM_LABEL) as TeamKey[]).map((k) => (
            <option key={k} value={k}>
              {TEAM_LABEL[k]}
            </option>
          ))}
        </select>
        <label className="flex items-center gap-2 rounded-md border border-header-border bg-search-bg px-2 py-1.5">
          <Search size={12} className="text-muted" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search" className="w-40 bg-transparent text-xs focus:outline-none" />
        </label>
      </div>

      {shown.length === 0 ? (
        <p className="px-5 py-10 text-center text-sm text-muted">Nothing here.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[980px] text-left text-[13px]">
            <thead className="bg-[#faf6ee] text-[11px] uppercase text-[#666]">
              <tr>
                {['Person', 'Designation & body', 'Membership', 'Fees', 'Status', ''].map((h) => (
                  <th key={h} className="px-4 py-2.5 font-semibold">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {shown.map((a) => (
                <tr key={a.id} className="border-t border-card-border-alt align-top">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      {a.avatarUrl ? (
                        <img src={resolveUploadUrl(a.avatarUrl) ?? undefined} alt="" className="size-8 rounded-full object-cover" />
                      ) : (
                        <span className="flex size-8 items-center justify-center rounded-full bg-[#fde9c8] text-xs font-bold text-maroon">{a.fullName.charAt(0)}</span>
                      )}
                      <div className="min-w-0">
                        <p className="font-semibold text-heading">{a.fullName}</p>
                        <p className="text-[11px] text-muted">{a.mobile} · {a.email}</p>
                      </div>
                    </div>
                    {a.note && <p className="mt-1 text-[11px] text-body">“{a.note}”</p>}
                    {a.adminNote && <p className="mt-1 text-[11px] text-[#7c3aed]">Team: {a.adminNote}</p>}
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-heading">{a.designation}</p>
                    <p className="text-[11px] text-muted">{a.path}</p>
                    <p className="text-[11px] text-muted">
                      {a.teamName ?? TEAM_LABEL[a.team]} · {a.source === 'admin' ? 'added by the team' : 'applied'} · {formatDate(a.createdAt)}
                    </p>
                    {a.documents.length > 0 && (
                      <p className="mt-1 flex flex-wrap gap-2 text-[11px]">
                        {a.documents.map((d) => (
                          <a key={d.url} href={resolveUploadUrl(d.url) ?? d.url} target="_blank" rel="noreferrer" className="text-orange hover:underline">
                            {d.label}
                          </a>
                        ))}
                      </p>
                    )}
                  </td>
                  <td className="px-4 py-3 text-body">{a.planName ?? '—'}</td>
                  <td className="px-4 py-3 text-[12px] text-body">
                    {a.complimentary ? (
                      <span className="font-semibold text-success" title={a.complimentaryReason ?? undefined}>
                        Complimentary
                      </span>
                    ) : (
                      <>
                        <p>Fees {rupees(a.planFee + a.designationFee)}</p>
                        {a.discount ? <p className="text-[#7c3aed]" title={a.discountReason ?? undefined}>Discount {rupees(a.discount)}</p> : null}
                        {a.recorded > 0 && <p className="text-success">Received {rupees(a.recorded)}</p>}
                        {a.amountDue > 0 && a.status === 'pending_payment' && <p className="font-semibold text-orange">Due {rupees(a.amountDue)}</p>}
                      </>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex rounded-md px-2 py-0.5 text-[11px] font-semibold ${STATUS[a.status].style}`}>{STATUS[a.status].label}</span>
                    {a.status === 'approved' && !a.isPublic && <p className="mt-1 text-[10px] text-muted">Hidden from directory</p>}
                    {a.validUntil && <p className="mt-1 text-[10px] text-muted">Until {formatDate(a.validUntil)}</p>}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-2.5">
                      {busy === a.id && <Loader2 size={14} className="animate-spin text-orange" />}
                      {(a.status === 'pending_payment' || a.status === 'pending_approval') && (
                        <>
                          <Icon title="Approve" className="text-success" disabled={busy !== null} onClick={() => act(a.id, () => decideAppointment(a.id, { status: 'approved' }))}>
                            <Check size={15} />
                          </Icon>
                          <Icon
                            title="Turn down"
                            className="text-red-500"
                            disabled={busy !== null}
                            onClick={() => {
                              const note = window.prompt('Turn down this application? A note for the record (optional):')
                              if (note === null) return
                              void act(a.id, () => decideAppointment(a.id, { status: 'rejected', ...(note.trim() ? { adminNote: note.trim() } : {}) }))
                            }}
                          >
                            <X size={15} />
                          </Icon>
                        </>
                      )}
                      {(a.status === 'pending_payment' || a.status === 'pending_approval' || a.status === 'approved') && !a.complimentary && (
                        <>
                          <Icon title="Record a payment" className="text-heading" disabled={busy !== null} onClick={() => setPaying(a)}>
                            <IndianRupee size={14} />
                          </Icon>
                          <Icon
                            title="Make complimentary (no fee)"
                            className="text-heading"
                            disabled={busy !== null}
                            onClick={() => {
                              const reason = window.prompt(`Waive the fees for ${a.fullName}? Reason (kept on the record):`)
                              if (!reason || reason.trim().length < 5) return
                              void act(a.id, () => makeComplimentary(a.id, reason.trim()))
                            }}
                          >
                            <Gift size={14} />
                          </Icon>
                        </>
                      )}
                      {a.status === 'approved' && (
                        <>
                          <Icon
                            title={a.isPublic ? 'Hide from the directory' : 'Show in the directory'}
                            className="text-heading"
                            disabled={busy !== null}
                            onClick={() => act(a.id, () => decideAppointment(a.id, { isPublic: !a.isPublic }))}
                          >
                            {a.isPublic ? <EyeOff size={14} /> : <Eye size={14} />}
                          </Icon>
                          <button
                            type="button"
                            disabled={busy !== null}
                            onClick={() => window.confirm(`End ${a.fullName}'s appointment as ${a.designation}?`) && act(a.id, () => decideAppointment(a.id, { status: 'ended' }))}
                            className="text-[11px] font-semibold text-red-600 hover:underline"
                          >
                            End
                          </button>
                        </>
                      )}
                      {a.status === 'approved' && (
                        <Icon title="Offer a designation change" className="text-heading" disabled={busy !== null} onClick={() => setChanging(a)}>
                          <ArrowUpDown size={14} />
                        </Icon>
                      )}
                      {(a.status === 'pending_payment' || a.status === 'pending_approval' || a.status === 'approved') && !a.complimentary && a.designationFee > 0 && (
                        <Icon
                          title="Discount on the designation fee"
                          className="text-heading"
                          disabled={busy !== null}
                          onClick={() => {
                            const amount = Math.floor(Number(window.prompt(`Discount for ${a.fullName} (₹, at most ${rupees(a.designationFee)}; 0 removes it):`, String(a.discount ?? 0))))
                            if (Number.isNaN(amount) || amount < 0) return
                            const reason = window.prompt('Reason (kept on the record):')
                            if (!reason || reason.trim().length < 5) return
                            void act(a.id, () => setDiscount(a.id, amount, reason.trim()))
                          }}
                        >
                          <Percent size={14} />
                        </Icon>
                      )}
                      <Icon title="Account: payments, refunds, what was paid for" className="text-heading" disabled={busy !== null} onClick={() => setStatement(a)}>
                        <FileText size={14} />
                      </Icon>
                      <Icon
                        title="Team note"
                        className="text-heading"
                        disabled={busy !== null}
                        onClick={() => {
                          const note = window.prompt('Team note (only the team sees it):', a.adminNote ?? '')
                          if (note === null) return
                          void act(a.id, () => decideAppointment(a.id, { adminNote: note.trim() }))
                        }}
                      >
                        <StickyNote size={14} />
                      </Icon>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {statement && <StatementDialog userId={statement.userId} name={statement.fullName} onClose={() => { setStatement(null); setAttempt((n) => n + 1) }} />}
      {changing && (
        <OfferChangeDialog
          appointment={changing}
          bodies={bodies}
          designations={designations}
          plans={plans}
          onClose={() => setChanging(null)}
          onDone={() => {
            setChanging(null)
            setAttempt((n) => n + 1)
          }}
        />
      )}
      {paying && (
        <PaymentDialog
          appointment={paying}
          onClose={() => setPaying(null)}
          onSave={(payment) =>
            act(paying.id, async () => {
              const message = await recordPayment(paying.userId, paying.id, payment)
              setPaying(null)
              return message
            })
          }
        />
      )}
    </section>
  )
}

function Icon({ children, title, onClick, disabled, className }: { children: React.ReactNode; title: string; onClick: () => void; disabled?: boolean; className: string }) {
  return (
    <button type="button" title={title} aria-label={title} onClick={onClick} disabled={disabled} className={`${className} hover:opacity-70 disabled:opacity-40`}>
      {children}
    </button>
  )
}

/** Record money the team received. Shows what the person owes in all, worked out by the server. */
function PaymentDialog({ appointment, onClose, onSave }: { appointment: Appointment; onClose: () => void; onSave: (p: PaymentInput) => void }) {
  const [balance, setBalance] = useState<Quote | null>(null)
  const [form, setForm] = useState<PaymentInput>({ amount: appointment.amountDue || 0, method: 'cash', reference: '', note: '' })

  useEffect(() => {
    fetchBalance(appointment.userId)
      .then((q) => {
        setBalance(q)
        setForm((f) => ({ ...f, amount: f.amount || q.due }))
      })
      .catch(() => setBalance(null))
  }, [appointment.userId])

  return (
    <PaymentForm
      title={`Payment from ${appointment.fullName}`}
      balance={balance}
      form={form}
      setForm={setForm}
      onClose={onClose}
      onSave={() => onSave({ ...form, reference: form.reference || null, note: form.note || null })}
    />
  )
}

export function PaymentForm({
  title,
  balance,
  form,
  setForm,
  onClose,
  onSave,
}: {
  title: string
  balance: Quote | null
  form: PaymentInput
  setForm: (f: PaymentInput) => void
  onClose: () => void
  onSave: () => void
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="flex w-full max-w-md flex-col gap-4 rounded-2xl bg-white p-6 shadow-xl">
        <p className="text-lg font-semibold text-heading">{title}</p>
        {balance && (
          <div className="rounded-lg bg-search-bg p-3 text-[12px] text-body">
            {balance.lines.map((l) => (
              <p key={l.key} className="flex justify-between">
                <span>{l.label}</span>
                <span className={l.amount < 0 ? 'text-success' : ''}>{l.amount < 0 ? `−${rupees(-l.amount)}` : rupees(l.amount)}</span>
              </p>
            ))}
            <p className="mt-1 flex justify-between border-t border-card-border pt-1 font-semibold text-heading">
              <span>Still due</span>
              <span>{rupees(balance.due)}</span>
            </p>
          </div>
        )}
        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1 text-[12px] font-semibold text-heading">
            Amount (₹)
            <input type="number" min={1} value={form.amount || ''} onChange={(e) => setForm({ ...form, amount: Math.max(0, Math.floor(Number(e.target.value) || 0)) })} className={input} />
          </label>
          <label className="flex flex-col gap-1 text-[12px] font-semibold text-heading">
            Method
            <select value={form.method} onChange={(e) => setForm({ ...form, method: e.target.value as PaymentInput['method'] })} className={input}>
              {PAYMENT_METHODS.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label className="col-span-2 flex flex-col gap-1 text-[12px] font-semibold text-heading">
            Transaction / reference no.
            <input value={form.reference ?? ''} onChange={(e) => setForm({ ...form, reference: e.target.value.slice(0, 120) })} className={input} />
          </label>
          <label className="col-span-2 flex flex-col gap-1 text-[12px] font-semibold text-heading">
            Note
            <textarea rows={2} value={form.note ?? ''} onChange={(e) => setForm({ ...form, note: e.target.value.slice(0, 1000) })} className={`${input} resize-none`} />
          </label>
        </div>
        <p className="text-[11px] text-muted">Recorded as a manual payment by you, apart from verified online payments.</p>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-lg px-4 py-2 text-sm font-semibold text-heading hover:bg-search-bg">
            Cancel
          </button>
          <button type="button" disabled={!form.amount} onClick={onSave} className="rounded-lg bg-orange px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
            Record payment
          </button>
        </div>
      </div>
    </div>
  )
}
