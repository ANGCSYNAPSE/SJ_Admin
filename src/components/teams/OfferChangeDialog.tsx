import { useMemo, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { apiErrorMessage } from '../../api/client'
import { bodyPath, offerChange, rupees, type Appointment, type Designation, type MembershipPlan, type OrgBody } from '../../api/teams'
import { useToast } from '../ui/Toast'

const input = 'w-full rounded-lg border border-card-border bg-white px-3 py-2 text-sm text-heading focus:border-orange focus:outline-none'

/**
 * Offers someone a new designation (an upgrade, a downgrade, or a move to another body). They see the price, less what they
 * already paid, and accept or decline; the designation changes only once it is paid (or waived).
 */
export function OfferChangeDialog({
  appointment,
  bodies,
  designations,
  plans,
  onClose,
  onDone,
}: {
  appointment: Appointment
  bodies: OrgBody[]
  designations: Designation[]
  plans: MembershipPlan[]
  onClose: () => void
  onDone: () => void
}) {
  const toast = useToast()
  const [bodyId, setBodyId] = useState(appointment.bodyId)
  const [designationId, setDesignationId] = useState('')
  const [planId, setPlanId] = useState('')
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const body = bodies.find((b) => b.id === bodyId)
  const options = useMemo(
    () => designations.filter((d) => d.isActive && body && d.teams.includes(body.team) && (!d.bodyTypes.length || d.bodyTypes.includes(body.type))),
    [designations, body],
  )
  const chosen = designations.find((d) => d.id === designationId)

  async function save() {
    setBusy(true)
    try {
      toast.success(
        await offerChange(appointment.id, {
          toDesignationId: designationId,
          ...(bodyId !== appointment.bodyId ? { toBodyId: bodyId } : {}),
          ...(planId ? { toPlanId: planId } : {}),
          ...(reason.trim() ? { reason: reason.trim() } : {}),
        }),
      )
      onDone()
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Could not offer the change.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="flex w-full max-w-lg flex-col gap-4 rounded-2xl bg-white p-6 shadow-xl">
        <div>
          <p className="text-lg font-semibold text-heading">Change {appointment.fullName}&apos;s designation</p>
          <p className="text-[12px] text-muted">
            Now: {appointment.designation}, {appointment.path}
          </p>
        </div>
        <label className="flex flex-col gap-1 text-[12px] font-semibold text-heading">
          Body
          <select value={bodyId} onChange={(e) => { setBodyId(e.target.value); setDesignationId('') }} className={input}>
            {bodies
              .filter((b) => b.team === appointment.team && b.isActive)
              .map((b) => (
                <option key={b.id} value={b.id}>
                  {bodyPath(bodies, b.id).map((x) => x.name).join(' / ')}
                </option>
              ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-[12px] font-semibold text-heading">
          New designation
          <select value={designationId} onChange={(e) => setDesignationId(e.target.value)} className={input}>
            <option value="">Choose…</option>
            {options.map((d) => (
              <option key={d.id} value={d.id} disabled={d.id === appointment.designationId && bodyId === appointment.bodyId}>
                {d.name} · {d.fee ? rupees(d.fee) : 'free'}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-[12px] font-semibold text-heading">
          Membership category
          <select value={planId} onChange={(e) => setPlanId(e.target.value)} className={input}>
            <option value="">Keep as it is</option>
            {plans.filter((p) => p.isActive).map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} · {p.fee ? rupees(p.fee) : 'free'}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-[12px] font-semibold text-heading">
          Reason (shown to them)
          <textarea rows={2} value={reason} onChange={(e) => setReason(e.target.value.slice(0, 1000))} className={`${input} resize-none`} />
        </label>
        {chosen && (
          <p className="rounded-lg bg-search-bg px-3 py-2 text-[12px] text-body">
            New fee {rupees(chosen.fee)} (was {rupees(appointment.designationFee)}). What they already paid is taken off; the server works out the rest and shows them.
          </p>
        )}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-lg px-4 py-2 text-sm font-semibold text-heading hover:bg-search-bg">
            Cancel
          </button>
          <button type="button" disabled={busy || !designationId} onClick={save} className="flex items-center gap-2 rounded-lg bg-orange px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
            {busy && <Loader2 size={13} className="animate-spin" />} Offer the change
          </button>
        </div>
      </div>
    </div>
  )
}
