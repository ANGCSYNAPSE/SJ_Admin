import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowDown, ArrowUp, Check, Crown, Loader2, Plus, Wallet, X } from 'lucide-react'
import { apiErrorMessage } from '../../api/client'
import { DEFAULT_LEVELS, approveUpgrade, declineUpgrade, fetchLevels, fetchUpgrades, recordUpgradePayment, saveLevels, type MemberLevel, type UpgradeList, type UpgradeRow, type UpgradeStatus } from '../../api/upgrades'
import { formatDateTime } from '../../lib/format'
import { Loader } from '../../components/ui/Loader'
import { useToast } from '../../components/ui/Toast'

const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`
const input = 'w-full rounded-lg border border-card-border bg-white px-3 py-2 text-sm text-heading focus:border-orange focus:outline-none'

const STATUS: Record<UpgradeStatus, { label: string; style: string }> = {
  pending_approval: { label: 'Paid · waiting for approval', style: 'bg-[#fff1d8] text-[#b45309]' },
  pending_payment: { label: 'Waiting for the fee', style: 'bg-[#fff9e6] text-[#8a6100]' },
  approved: { label: 'Approved', style: 'bg-[#e8f7ee] text-[#1e7b3a]' },
  rejected: { label: 'Declined', style: 'bg-red-50 text-red-700' },
  cancelled: { label: 'Cancelled', style: 'bg-[#eef0f3] text-[#4b5563]' },
}
const TABS: [UpgradeStatus | 'all', string][] = [
  ['pending_approval', 'Waiting for approval'],
  ['pending_payment', 'Waiting for the fee'],
  ['approved', 'Approved'],
  ['rejected', 'Declined'],
  ['all', 'All'],
]

/**
 * Member upgrades: members ask for a member level (National … Village), pay its fee (points may pay part of it), and the
 * team approves or declines here. Approving changes their level; declining gives the money and the points back. The levels
 * and their prices are set at the bottom.
 */
export function Upgrades() {
  const toast = useToast()
  const [tab, setTab] = useState<UpgradeStatus | 'all'>('pending_approval')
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

  async function act(row: UpgradeRow, kind: 'approve' | 'decline' | 'record') {
    let work: () => Promise<string | undefined>
    if (kind === 'approve') {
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
    setBusy(row.id)
    try {
      toast.success((await work()) ?? 'Done.')
      setAttempt((a) => a + 1)
      window.dispatchEvent(new Event('admin:pending-changed'))
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Could not do that.'))
    } finally {
      setBusy(null)
    }
  }

  const c = data?.counts
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="flex items-center gap-2 font-display text-2xl font-bold text-maroon">
          <Crown size={22} className="text-orange" /> Member upgrades
        </h1>
        <p className="text-[13px] text-body">
          Everyone joins as a member. Members can ask to be a National, State, District … Village member and pay its fee (points can pay part
          of it). Their level changes only when you approve. Declining refunds the money and gives the points back.
        </p>
      </div>

      {c && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[
            ['Waiting for approval', String(c.pendingApproval)],
            ['Waiting for the fee', String(c.pendingPayment)],
            ['Approved', String(c.approved)],
            ['Collected (approved)', `${inr(c.collected)}${c.points ? ` + ${c.points.toLocaleString('en-IN')} pts` : ''}`],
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
                  {['Member', 'Level asked for', 'Paid', 'Status', ''].map((h) => (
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
                      <span className="block text-[11px] text-muted">{r.user.mobile} · {r.user.email}</span>
                      <span className="block text-[11px] text-muted">Asked {formatDateTime(r.createdAt)}</span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="font-semibold text-heading">{r.levelName}</span>
                      {r.area && <span className="block text-[12px] text-body">{r.area}</span>}
                      {r.fromLevel && <span className="block text-[11px] text-muted">Now: {r.fromLevel}</span>}
                      {r.note && <span className="mt-1 block max-w-[260px] text-[11px] italic text-muted">“{r.note}”</span>}
                    </td>
                    <td className="px-4 py-3">
                      <span className="font-bold text-heading">{inr(r.payable)}</span>
                      {r.points > 0 && <span className="block text-[11px] text-muted">+ {r.points} points (−{inr(r.discount)})</span>}
                      {r.credit > 0 && <span className="block text-[11px] text-muted">{inr(r.price)} less {inr(r.credit)} for their level</span>}
                      <span className="block text-[11px] text-muted">
                        {r.payMethod === 'online' ? (r.paymentId ? `Online · ${r.paymentId}` : 'Online') : r.offlineReference ? `Offline · ${r.offlineReference}` : 'Offline'}
                      </span>
                      {r.refundedAmount > 0 && <span className="block text-[11px] text-red-600">Refund {inr(r.refundedAmount)} · {r.refundStatus === 'manual' ? 'to return by hand' : r.refundStatus}</span>}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`whitespace-nowrap rounded px-2 py-0.5 text-[11px] font-bold ${STATUS[r.status].style}`}>{STATUS[r.status].label}</span>
                      {r.decidedBy && <span className="mt-1 block text-[11px] text-muted">By {r.decidedBy}</span>}
                      {r.adminNote && <span className="block max-w-[220px] text-[11px] text-muted">{r.adminNote}</span>}
                      {r.failureReason && r.status === 'pending_payment' && <span className="block text-[11px] text-muted">{r.failureReason}</span>}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap justify-end gap-2">
                        {busy === r.id && <Loader2 size={16} className="animate-spin text-muted" />}
                        {r.status === 'pending_payment' && r.payMethod === 'offline' && (
                          <button type="button" disabled={busy !== null} onClick={() => act(r, 'record')} className="flex items-center gap-1 rounded-lg border border-header-border px-3 py-1.5 text-[12px] font-semibold text-heading hover:bg-search-bg disabled:opacity-50">
                            <Wallet size={13} /> Record payment
                          </button>
                        )}
                        {r.status === 'pending_approval' && (
                          <button type="button" disabled={busy !== null} onClick={() => act(r, 'approve')} className="flex items-center gap-1 rounded-lg bg-success px-3 py-1.5 text-[12px] font-semibold text-white hover:opacity-90 disabled:opacity-50">
                            <Check size={13} /> Approve
                          </button>
                        )}
                        {(r.status === 'pending_approval' || r.status === 'pending_payment') && (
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

      <LevelEditor />
    </div>
  )
}

/** The member levels, biggest first, with their prices. The admin may rename, reorder, add, switch off and reprice them. */
function LevelEditor() {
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
        <h2 className="font-display text-lg font-bold text-maroon">Member levels and prices</h2>
        <p className="text-[13px] text-body">
          Biggest first. A member can move only to a bigger level than the one they hold, and what they paid for their level counts towards
          the new one. New requests use these prices; requests already made keep theirs. Points can pay part of the fee (see Referrals →
          Rewards & redemption → “Member upgrade”).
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
          These are the starting levels and prices. The server could not be reached for member upgrades yet: once the backend
          is updated and its database update (migration 068) has run, they are already in place there, and any change you make
          here can be saved.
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
