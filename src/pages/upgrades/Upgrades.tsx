import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowDown, ArrowUp, Check, Crown, Eye, EyeOff, Loader2, Mail, MessageCircle, Phone, Plus, Wallet, X } from 'lucide-react'
import { apiErrorMessage } from '../../api/client'
import { DEFAULT_LEVELS, acceptUpgrade, approveUpgrade, declineUpgrade, reviewUpgrade, fetchLevels, fetchUpgrades, recordUpgradePayment, saveLevels, type MemberLevel, type UpgradeApplication, type UpgradeList, type UpgradeRow, type UpgradeStatus } from '../../api/upgrades'
import { formatDateTime } from '../../lib/format'
import { Loader } from '../../components/ui/Loader'
import { useToast } from '../../components/ui/Toast'

const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`
const input = 'w-full rounded-lg border border-card-border bg-white px-3 py-2 text-sm text-heading focus:border-orange focus:outline-none'

const STATUS: Record<UpgradeStatus, { label: string; style: string }> = {
  requested: { label: 'New request', style: 'bg-[#e8f0ff] text-[#1d4ed8]' },
  pending_approval: { label: 'Paid · waiting for approval', style: 'bg-[#fff1d8] text-[#b45309]' },
  pending_payment: { label: 'Approved · waiting for the fee', style: 'bg-[#fff9e6] text-[#8a6100]' },
  approved: { label: 'Approved', style: 'bg-[#e8f7ee] text-[#1e7b3a]' },
  rejected: { label: 'Declined', style: 'bg-red-50 text-red-700' },
  cancelled: { label: 'Cancelled', style: 'bg-[#eef0f3] text-[#4b5563]' },
}
/** A phone number as WhatsApp wants it: digits only, with India's 91 in front of a 10-digit number. */
const waNumber = (mobile: string) => {
  const digits = mobile.replace(/\D/g, '').replace(/^0+/, '')
  return digits.length === 10 ? `91${digits}` : digits
}
const postOf = (r: UpgradeRow) => `${r.designation && r.designation !== 'Member' ? `${r.designation}, ` : ''}${r.levelName}${r.area ? ` (${r.area})` : ''}`
const waText = (r: UpgradeRow) => `Jai Shri Shyam ${r.user.name} ji. This is the Shyam Jagat Foundation team, about your Join Team request to serve as ${postOf(r)}.`

const TABS: [UpgradeStatus | 'all', string][] = [
  ['requested', 'New requests'],
  ['pending_payment', 'Waiting for the fee'],
  ['pending_approval', 'Paid · to approve'],
  ['approved', 'Approved'],
  ['rejected', 'Declined'],
  ['all', 'All'],
]

/**
 * Member upgrades: members ask to serve at a place (National … Village, which gives the member level) as a designation
 * (President … Member). The team approves a request here and sets its fee; the member then pays it (points may pay part of
 * it) and the upgrade is done. Declining gives back anything paid. The levels and their suggested prices are set at the bottom.
 */
export function Upgrades({ embedded = false }: { /** shown inside Teams → Members & applications, without its own heading */ embedded?: boolean } = {}) {
  const toast = useToast()
  const [tab, setTab] = useState<UpgradeStatus | 'all'>('requested')
  const [accepting, setAccepting] = useState<UpgradeRow | null>(null)
  const [data, setData] = useState<UpgradeList | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let live = true
    fetchUpgrades(tab === 'all' ? undefined : tab)
      .then((d) => live && (setData(d), setError(null)))
      .catch((e) => live && setError(apiErrorMessage(e, 'Could not load the upgrade requests. The backend needs its latest version and database update (migration 068).')))
    return () => {
      live = false
    }
  }, [tab, attempt])

  async function run(id: string, work: () => Promise<string | undefined>) {
    setBusy(id)
    try {
      toast.success((await work()) ?? 'Done.')
      setAttempt((a) => a + 1)
      window.dispatchEvent(new Event('admin:pending-changed'))
      return true
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Could not do that.'))
      return false
    } finally {
      setBusy(null)
    }
  }

  async function act(row: UpgradeRow, kind: 'approve' | 'decline' | 'record' | 'review') {
    let work: () => Promise<string | undefined>
    if (kind === 'review') {
      const on = !row.underReviewAt
      work = () => reviewUpgrade(row.id, on)
    } else if (kind === 'approve') {
      if (!window.confirm(`Approve ${row.user.name} as ${row.levelName}${row.area ? ` (${row.area})` : ''}? Their level changes now and they are told.`)) return
      work = () => approveUpgrade(row.id)
    } else if (kind === 'decline') {
      const paidNote = row.status === 'pending_approval' && row.payable > 0 ? (row.payMethod === 'online' ? ` ${inr(row.payable)} is refunded through Razorpay` : ` ${inr(row.payable)} paid offline must be returned by hand`) : ''
      const reason = window.prompt(`Decline ${row.user.name}'s ${row.levelName} request?${paidNote}${row.points ? ` and ${row.points} points go back` : ''}. Give a reason (shown to them):`)
      if (!reason || reason.trim().length < 5) return
      work = () => declineUpgrade(row.id, reason.trim())
    } else {
      const ref = window.prompt(`Record the ${inr(row.payable)} fee ${row.user.name} paid offline. How was it paid (cash, UPI reference, cheque no.)?`)
      if (!ref || ref.trim().length < 2) return
      work = () => recordUpgradePayment(row.id, ref.trim())
    }
    await run(row.id, work)
  }

  const c = data?.counts
  return (
    <div className="flex flex-col gap-6">
      {!embedded && <div>
        <h1 className="flex items-center gap-2 font-display text-2xl font-bold text-maroon">
          <Crown size={22} className="text-orange" /> Membership upgrades
        </h1>
        <p className="text-[13px] text-body">
          Approve a request and set its fee; they pay and join the team. Declining refunds anything paid.
        </p>
      </div>}

      {c && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[
            ['New requests', String((c.requested ?? 0) + c.pendingApproval)],
            ['Waiting for the fee', String(c.pendingPayment)],
            ['Approved', String(c.approved)],
            ['Collected', `${inr(c.collected)}${c.points ? ` + ${c.points.toLocaleString('en-IN')} pts` : ''}${c.toCollect ? ` · ${inr(c.toCollect)} to collect` : ''}`],
          ].map(([label, value]) => (
            <div key={label} className="rounded-xl border border-card-border-alt bg-white p-4">
              <p className="text-[12px] text-muted">{label}</p>
              <p className="mt-1 text-2xl font-bold text-heading">{value}</p>
            </div>
          ))}
        </div>
      )}

      <section className="rounded-xl border border-card-border-alt bg-white">
        <div className="flex flex-wrap gap-1 border-b border-card-border-alt px-4 pt-3">
          {TABS.map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => setTab(value)}
              className={`border-b-2 px-3 pb-2.5 text-[13px] font-semibold ${tab === value ? 'border-orange text-orange' : 'border-transparent text-muted hover:text-heading'}`}
            >
              {label}
              {value === 'requested' && c?.requested ? <span className="ml-1.5 rounded-full bg-orange px-1.5 text-[10px] text-white">{c.requested}</span> : null}
              {value === 'pending_approval' && c?.pendingApproval ? <span className="ml-1.5 rounded-full bg-orange px-1.5 text-[10px] text-white">{c.pendingApproval}</span> : null}
            </button>
          ))}
        </div>
        {error ? (
          <p className="m-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>
        ) : !data ? (
          <Loader label="Loading requests…" />
        ) : data.items.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-muted">Nothing here.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-left text-[13px]">
              <thead className="text-[11px] uppercase text-[#666]">
                <tr>
                  {['Devotee', 'Asked for', 'Fee', 'Status', ''].map((h) => (
                    <th key={h} className="px-4 py-2.5 font-semibold">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.items.map((r) => (
                  <tr key={r.id} className="border-t border-card-border-alt align-top">
                    <td className="px-4 py-3">
                      <Link to={`/users/${r.user.id}`} className="font-semibold text-heading hover:underline">
                        {r.user.name}
                      </Link>
                      <span className="mt-1 flex flex-col items-start gap-1">
                        {r.user.mobile && (
                          <a href={`tel:${r.user.mobile}`} className="inline-flex items-center gap-1 rounded-md bg-[#e8f0ff] px-1.5 py-0.5 font-mono text-[12px] font-bold tracking-wide text-[#1d4ed8] hover:underline">
                            <Phone size={11} /> {r.user.mobile}
                          </a>
                        )}
                        {r.user.email && (
                          <a href={`mailto:${r.user.email}`} className="inline-flex max-w-[240px] items-center gap-1 truncate rounded-md bg-[#fff1d8] px-1.5 py-0.5 text-[12px] font-semibold text-[#b45309] hover:underline">
                            <Mail size={11} className="shrink-0" /> <span className="truncate">{r.user.email}</span>
                          </a>
                        )}
                      </span>
                      {r.user.mobile && (
                        <span className="mt-1.5 flex gap-1.5">
                          <a href={`tel:${r.user.mobile}`} title={`Call ${r.user.name}`} className="inline-flex items-center gap-1 rounded-lg border border-[#bfd3ff] bg-white px-2.5 py-1 text-[11.5px] font-semibold text-[#1d4ed8] hover:bg-[#e8f0ff]">
                            <Phone size={12} /> Call
                          </a>
                          <a href={`https://wa.me/${waNumber(r.user.mobile)}?text=${encodeURIComponent(waText(r))}`} target="_blank" rel="noreferrer" title={`Message ${r.user.name} on WhatsApp`} className="inline-flex items-center gap-1 rounded-lg bg-[#25d366] px-2.5 py-1 text-[11.5px] font-semibold text-white hover:bg-[#1ebe5a]">
                            <MessageCircle size={12} /> WhatsApp
                          </a>
                        </span>
                      )}
                      <span className="mt-1 block text-[11px] text-muted">Asked {formatDateTime(r.createdAt)}</span>
                    </td>
                    <td className="px-4 py-3">
                      {r.designation && <span className="mb-0.5 inline-block rounded bg-maroon/10 px-1.5 py-0.5 text-[11px] font-bold text-maroon">{r.designation}</span>}
                      <span className="block font-semibold text-heading">{r.levelName}</span>
                      {r.area && <span className="block text-[12px] text-body">{r.area}</span>}
                      {r.fromLevel && <span className="block text-[11px] text-muted">Now: {r.fromLevel}</span>}
                      {r.application?.requestedDesignation && r.application.requestedDesignation !== r.designation && (
                        <span className="block text-[11px] text-muted">Asked for: {r.application.requestedDesignation}</span>
                      )}
                      {r.note && <span className="mt-1 block max-w-[260px] whitespace-pre-line text-[11px] italic text-muted">“{r.note}”</span>}
                      {r.application && (
                        <details className="mt-1.5 max-w-[320px] text-[12px]">
                          <summary className="cursor-pointer font-semibold text-orange">Read the application</summary>
                          <Answers application={r.application} />
                        </details>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {r.status === 'requested' ? (
                        <>
                          <span className="text-[12px] text-muted">Not set yet</span>
                          <span className="block text-[11px] text-muted">Suggested {inr(r.suggested)}</span>
                        </>
                      ) : (
                      <>
                      <span className="font-bold text-heading">{inr(r.payable)}</span>
                      {r.points > 0 && <span className="block text-[11px] text-muted">+ {r.points} points (−{inr(r.discount)})</span>}
                      {r.credit > 0 && <span className="block text-[11px] text-muted">{inr(r.price)} less {inr(r.credit)} for their level</span>}
                      <span className="block text-[11px] text-muted">
                        {r.payMethod === 'online' ? (r.paymentId ? `Online · ${r.paymentId}` : 'Online') : r.offlineReference ? `Offline · ${r.offlineReference}` : 'Offline'}
                      </span>
                      {r.status === 'approved' && !r.paidAt && r.amount > 0 && <span className="mt-0.5 block text-[11px] font-semibold text-[#b45309]">Payment skipped · to collect</span>}
                      {r.refundedAmount > 0 && <span className="block text-[11px] text-red-600">Refund {inr(r.refundedAmount)} · {r.refundStatus === 'manual' ? 'to return by hand' : r.refundStatus}</span>}
                      </>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {r.status === 'requested' && r.underReviewAt ? (
                        <>
                          <span className="whitespace-nowrap rounded bg-[#f3e8ff] px-2 py-0.5 text-[11px] font-bold text-[#7e22ce]">Under review</span>
                          <span className="mt-1 block text-[11px] text-muted">Since {formatDateTime(r.underReviewAt)}</span>
                        </>
                      ) : (
                        <span className={`whitespace-nowrap rounded px-2 py-0.5 text-[11px] font-bold ${STATUS[r.status].style}`}>{STATUS[r.status].label}</span>
                      )}
                      {r.decidedBy && <span className="mt-1 block text-[11px] text-muted">By {r.decidedBy}</span>}
                      {r.adminNote && <span className="block max-w-[220px] text-[11px] text-muted">{r.adminNote}</span>}
                      {r.failureReason && r.status === 'pending_payment' && <span className="block text-[11px] text-muted">{r.failureReason}</span>}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap justify-end gap-2">
                        {busy === r.id && <Loader2 size={16} className="animate-spin text-muted" />}
                        {r.status === 'requested' && (
                          <button
                            type="button"
                            disabled={busy !== null}
                            onClick={() => act(r, 'review')}
                            title={r.underReviewAt ? 'Take off the under review mark' : 'Tell them their request is being looked at'}
                            className={`flex items-center gap-1 rounded-lg px-3 py-1.5 text-[12px] font-semibold disabled:opacity-50 ${r.underReviewAt ? 'border border-[#e9d5ff] text-[#7e22ce] hover:bg-[#faf5ff]' : 'bg-[#7e22ce] text-white hover:opacity-90'}`}
                          >
                            {r.underReviewAt ? <EyeOff size={13} /> : <Eye size={13} />} {r.underReviewAt ? 'Not under review' : 'Mark under review'}
                          </button>
                        )}
                        {r.status === 'requested' && (
                          <button type="button" disabled={busy !== null} onClick={() => setAccepting(r)} className="flex items-center gap-1 rounded-lg bg-success px-3 py-1.5 text-[12px] font-semibold text-white hover:opacity-90 disabled:opacity-50">
                            <Check size={13} /> Approve & set fee
                          </button>
                        )}
                        {((r.status === 'pending_payment' && !r.orderId) || (r.status === 'approved' && !r.paidAt && r.amount > 0 && r.acceptedAt)) && (
                          <button type="button" disabled={busy !== null} onClick={() => act(r, 'record')} className="flex items-center gap-1 rounded-lg border border-header-border px-3 py-1.5 text-[12px] font-semibold text-heading hover:bg-search-bg disabled:opacity-50">
                            <Wallet size={13} /> Record payment
                          </button>
                        )}
                        {r.status === 'pending_approval' && (
                          <button type="button" disabled={busy !== null} onClick={() => act(r, 'approve')} className="flex items-center gap-1 rounded-lg bg-success px-3 py-1.5 text-[12px] font-semibold text-white hover:opacity-90 disabled:opacity-50">
                            <Check size={13} /> Approve
                          </button>
                        )}
                        {(r.status === 'requested' || r.status === 'pending_approval' || r.status === 'pending_payment') && (
                          <button type="button" disabled={busy !== null} onClick={() => act(r, 'decline')} className="flex items-center gap-1 rounded-lg border border-red-200 px-3 py-1.5 text-[12px] font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50">
                            <X size={13} /> Decline
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <p className="text-[12.5px] text-muted">
        The levels and their prices are set in{' '}
        <Link to="/teams#membership" className="font-semibold text-orange hover:underline">
          Teams → Membership &amp; rules
        </Link>
        .
      </p>

      {accepting && (
        <AcceptDialog
          row={accepting}
          busy={busy === accepting.id}
          onClose={() => setAccepting(null)}
          onAccept={async (amount, note, designation) => {
            if (await run(accepting.id, () => acceptUpgrade(accepting.id, amount, note, designation))) setAccepting(null)
          }}
        />
      )}
    </div>
  )
}

/** What the member wrote on the application form. */
function Answers({ application: a }: { application: UpgradeApplication }) {
  const rows: [string, string | undefined][] = [
    ['Occupation', a.occupation],
    ['Organisation / business', a.organisation],
    ['Earlier social work', a.experience],
    ['About them', a.about],
    ['Why they want to join', a.why],
  ]
  return (
    <dl className="mt-1.5 flex flex-col gap-1.5 rounded-lg bg-search-bg p-2.5">
      {rows.map(([label, value]) =>
        value ? (
          <div key={label}>
            <dt className="text-[11px] font-semibold text-muted">{label}</dt>
            <dd className="whitespace-pre-line break-words text-heading">{value}</dd>
          </div>
        ) : null,
      )}
    </dl>
  )
}

/** Approving a new request: the team sets the fee the member will pay (the level's price is suggested). */
function AcceptDialog({ row, busy, onClose, onAccept }: { row: UpgradeRow; busy: boolean; onClose: () => void; onAccept: (amount: number, note?: string, designation?: string) => void }) {
  const [amount, setAmount] = useState(String(row.suggested))
  const [note, setNote] = useState('')
  const [post, setPost] = useState(row.designation ?? '')
  const given = post.trim() && post.trim() !== row.designation ? post.trim() : undefined
  const fee = Math.max(0, Math.floor(Number(amount) || 0))
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label="Approve and set the fee" onClick={(e) => e.stopPropagation()} className="max-h-[92vh] w-full max-w-[440px] overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-maroon">Approve and set the fee</h2>
            <p className="mt-0.5 text-[13px] text-body">
              <b className="text-heading">{row.user.name}</b> asked to serve as{' '}
              <b className="text-heading">
                {row.designation ? `${row.designation}, ` : ''}
                {row.levelName}
              </b>
              {row.area ? ` · ${row.area}` : ''}
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="text-muted hover:text-heading">
            <X size={18} />
          </button>
        </div>
        {row.application && <Answers application={row.application} />}
        {row.designation && (
          <label className="mt-4 flex flex-col gap-1.5 text-[13px] font-semibold text-heading">
            Post to give
            <input value={post} onChange={(e) => setPost(e.target.value.slice(0, 40))} className={input} />
            <span className="text-[11px] font-normal text-muted">They asked for {row.designation}. Change it to give another post.</span>
          </label>
        )}
        <label className="mt-4 flex flex-col gap-1.5 text-[13px] font-semibold text-heading">
          Fee they will pay (₹)
          <input type="number" min={0} inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} className={input} autoFocus />
          <span className="text-[11px] font-normal text-muted">
            Suggested {inr(row.suggested)}
            {row.credit > 0 ? ` (${inr(row.price)} less ${inr(row.credit)} paid for their current level)` : ' (the level’s price)'}. Enter 0 to approve with no fee.
          </span>
        </label>
        <label className="mt-3 flex flex-col gap-1.5 text-[13px] font-semibold text-heading">
          A note for them <span className="text-[11px] font-normal text-muted">(optional, shown to the devotee)</span>
          <textarea value={note} onChange={(e) => setNote(e.target.value.slice(0, 1000))} rows={2} className={`${input} resize-none`} />
        </label>
        <p className="mt-3 rounded-lg bg-[#fff9e6] px-3 py-2 text-[12px] text-[#8a6100]">
          {fee > 0 ? `They are told to pay ${inr(fee)}. Their level changes once it is paid.` : 'No fee: their level changes now and they are told.'}
        </p>
        <div className="mt-4 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-lg border border-header-border px-4 py-2 text-sm font-semibold text-heading hover:bg-search-bg">
            Cancel
          </button>
          <button type="button" disabled={busy || amount.trim() === ''} onClick={() => onAccept(fee, note.trim() || undefined, given)} className="flex items-center gap-2 rounded-lg bg-success px-4 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-60">
            {busy && <Loader2 size={14} className="animate-spin" />}
            {fee > 0 ? `Approve · ask for ${inr(fee)}` : 'Approve with no fee'}
          </button>
        </div>
      </div>
    </div>
  )
}

/** The member levels, biggest first, with their prices. The admin may rename, reorder, add, switch off and reprice them. */
export function LevelEditor() {
  const toast = useToast()
  const [levels, setLevels] = useState<MemberLevel[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [offline, setOffline] = useState(false)

  useEffect(() => {
    fetchLevels()
      .then((list) => setLevels(list.length ? list : DEFAULT_LEVELS.map((l) => ({ ...l }))))
      .catch(() => {
        // the server does not have member upgrades yet: show the starting levels so they can be checked and saved later
        setOffline(true)
        setLevels(DEFAULT_LEVELS.map((l) => ({ ...l })))
      })
  }, [])
  if (!levels) return <Loader label="Loading levels…" />

  const edit = (i: number, patch: Partial<MemberLevel>) => setLevels(levels.map((l, j) => (j === i ? { ...l, ...patch } : l)))
  const move = (i: number, by: number) => {
    const next = [...levels]
    const [l] = next.splice(i, 1)
    next.splice(i + by, 0, l)
    setLevels(next)
  }
  const outOfOrder = levels.some((l, i) => i > 0 && l.enabled && levels.slice(0, i).some((b) => b.enabled && b.price < l.price))

  async function save() {
    if (!levels) return
    setBusy(true)
    try {
      const saved = await saveLevels(levels)
      setLevels(saved.levels)
      setOffline(false)
      toast.success(saved.message ?? 'Saved.')
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Could not save the levels.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="flex flex-col gap-4 rounded-xl border border-card-border-alt bg-white p-5">
      <div>
        <h2 className="font-display text-lg font-bold text-maroon">Membership levels and prices</h2>
        <p className="text-[13px] text-body">
          Suggested prices, biggest first. You set the final fee when approving.
        </p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] text-left text-[13px]">
          <thead className="text-[11px] uppercase text-[#666]">
            <tr>
              {['Order', 'Name', 'Hindi', 'Price (₹)', 'Open', 'Key', ''].map((h) => (
                <th key={h} className="px-2 py-2 font-semibold">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {levels.map((l, i) => (
              <tr key={i} className="border-t border-card-border-alt">
                <td className="w-20 px-2 py-1.5">
                  <span className="flex gap-1">
                    <button type="button" disabled={i === 0} onClick={() => move(i, -1)} className="text-muted hover:text-orange disabled:opacity-30" aria-label="Move up">
                      <ArrowUp size={14} />
                    </button>
                    <button type="button" disabled={i === levels.length - 1} onClick={() => move(i, 1)} className="text-muted hover:text-orange disabled:opacity-30" aria-label="Move down">
                      <ArrowDown size={14} />
                    </button>
                  </span>
                </td>
                <td className="min-w-[190px] px-2 py-1.5">
                  <input value={l.name} onChange={(e) => edit(i, { name: e.target.value.slice(0, 80) })} className={input} />
                </td>
                <td className="px-2 py-1.5">
                  <input value={l.hindi ?? ''} onChange={(e) => edit(i, { hindi: e.target.value.slice(0, 80) || null })} className={input} />
                </td>
                <td className="w-32 px-2 py-1.5">
                  <input type="number" min={0} value={l.price} onChange={(e) => edit(i, { price: Math.max(0, Math.floor(Number(e.target.value) || 0)) })} className={input} />
                </td>
                <td className="px-2 py-1.5 text-center">
                  <input type="checkbox" checked={l.enabled} onChange={(e) => edit(i, { enabled: e.target.checked })} className="size-4 accent-orange" />
                </td>
                <td className="w-32 px-2 py-1.5">
                  <input value={l.key} onChange={(e) => edit(i, { key: e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 30) })} className={`${input} font-mono text-[12px]`} />
                </td>
                <td className="px-2 py-1.5">
                  <button type="button" onClick={() => setLevels(levels.filter((_, j) => j !== i))} className="text-muted hover:text-red-600" aria-label="Remove level" title="Remove (people who hold it keep it)">
                    <X size={14} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {offline && (
        <p className="rounded-lg bg-[#fff9e6] px-3 py-2 text-[12px] text-[#8a6100]">
          Starting levels and prices. Saving works once the backend is updated.
        </p>
      )}
      {outOfOrder && <p className="rounded-lg bg-[#fff9e6] px-3 py-2 text-[12px] text-[#8a6100]">A smaller level costs more than a bigger one above it. That is allowed, but check it is what you mean.</p>}
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => setLevels([...levels, { key: `level${levels.length + 1}`, name: 'New Member level', hindi: null, price: 0, enabled: false, description: null }])}
          className="flex items-center gap-1 rounded-lg border border-dashed border-card-border px-3 py-2 text-[13px] font-semibold text-orange hover:bg-search-bg"
        >
          <Plus size={14} /> Add level
        </button>
        <button type="button" disabled={busy} onClick={save} className="flex items-center gap-2 rounded-lg bg-orange px-4 py-2.5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-60">
          {busy && <Loader2 size={14} className="animate-spin" />}
          Save levels
        </button>
      </div>
    </section>
  )
}
