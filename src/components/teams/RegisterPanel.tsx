import { useEffect, useMemo, useState } from 'react'
import { Loader2, UploadCloud, X } from 'lucide-react'
import { apiErrorMessage, resolveUploadUrl } from '../../api/client'
import { uploadFile } from '../../api/uploads'
import { fetchUsers } from '../../api/users'
import {
  PAYMENT_METHODS,
  TEAM_LABEL,
  bodyPath,
  fetchBalance,
  registerPerson,
  rupees,
  type Designation,
  type MembershipPlan,
  type OrgBody,
  type PaymentInput,
  type Quote,
  type TeamKey,
} from '../../api/teams'
import type { AdminUser } from '../../types/api'
import { useToast } from '../ui/Toast'
import { FileDropZone } from '../ui/FileDropZone'

const input = 'w-full rounded-lg border border-card-border bg-white px-3 py-2 text-sm text-heading focus:border-orange focus:outline-none'
type Pay = 'received' | 'complimentary' | 'later'

/**
 * The team registers a person directly: an existing account or a new one, into any team and body, with a designation and
 * a membership category, and the payment received (any method), complimentary with a reason, or still to come.
 */
export function RegisterPanel({
  teams,
  bodies,
  designations,
  plans,
  onDone,
}: {
  teams: { key: TeamKey; name: string; rootId: string | null }[]
  bodies: OrgBody[]
  designations: Designation[]
  plans: MembershipPlan[]
  onDone: () => void
}) {
  const toast = useToast()
  const [users, setUsers] = useState<AdminUser[]>([])
  const [who, setWho] = useState<'existing' | 'new'>('existing')
  const [search, setSearch] = useState('')
  const [user, setUser] = useState<AdminUser | null>(null)
  const [person, setPerson] = useState({ fullName: '', email: '', mobile: '', location: '' })
  const [photoUrl, setPhotoUrl] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)
  const [team, setTeam] = useState<TeamKey>('national')
  const [bodyId, setBodyId] = useState('')
  const [designationId, setDesignationId] = useState('')
  const [planId, setPlanId] = useState('')
  const [bio, setBio] = useState('')
  const [tags, setTags] = useState('')
  const [adminNote, setAdminNote] = useState('')
  const [pay, setPay] = useState<Pay>('received')
  const [payment, setPayment] = useState<PaymentInput>({ amount: 0, method: 'cash', reference: '', note: '' })
  const [reason, setReason] = useState('')
  const [approve, setApprove] = useState(true)
  const [isPublic, setIsPublic] = useState(true)
  const [balance, setBalance] = useState<Quote | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    fetchUsers()
      .then((list) => setUsers(list.filter((u) => u.role !== 'admin')))
      .catch(() => setUsers([]))
  }, [])

  useEffect(() => {
    if (!user) return
    let cancelled = false
    fetchBalance(user.id)
      .then((q) => !cancelled && setBalance(q))
      .catch(() => !cancelled && setBalance(null))
    return () => {
      cancelled = true
    }
  }, [user])

  const teamBodies = useMemo(() => bodies.filter((b) => b.team === team && b.isActive), [bodies, team])
  const body = bodies.find((b) => b.id === bodyId) ?? null
  const options = useMemo(
    () => designations.filter((d) => d.isActive && d.teams.includes(team) && (!body || !d.bodyTypes.length || d.bodyTypes.includes(body.type))),
    [designations, team, body],
  )
  const designation = designations.find((d) => d.id === designationId) ?? null
  const plan = plans.find((p) => p.id === planId) ?? null
  const fees = (designation?.fee ?? 0) + (plan?.fee ?? 0)
  const matches = search.trim()
    ? users.filter((u) => [u.fullName, u.email, u.mobile].some((v) => v?.toLowerCase().includes(search.trim().toLowerCase()))).slice(0, 8)
    : []

  async function upload(file: File) {
    setUploading(true)
    try {
      setPhotoUrl((await uploadFile(file)).url)
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Could not upload the photo.'))
    } finally {
      setUploading(false)
    }
  }

  async function submit() {
    if (who === 'existing' && !user) return toast.error('Choose the person.')
    if (!bodyId || !designationId) return toast.error('Choose the body and the designation.')
    if (pay === 'complimentary' && reason.trim().length < 5) return toast.error('Give a reason for the complimentary registration.')
    if (pay === 'received' && !payment.amount) return toast.error('Enter the amount received.')
    setBusy(true)
    try {
      const result = await registerPerson({
        ...(who === 'existing' ? { userId: user!.id } : { person: { ...person, location: person.location || undefined } }),
        ...(photoUrl ? { photoUrl } : {}),
        bodyId,
        designationId,
        planId: planId || null,
        bio: bio.trim() || null,
        tags: tags.split(',').map((t) => t.trim()).filter(Boolean),
        ...(adminNote.trim() ? { adminNote: adminNote.trim() } : {}),
        ...(pay === 'received' ? { payment: { ...payment, reference: payment.reference || null, note: payment.note || null } } : {}),
        ...(pay === 'complimentary' ? { complimentaryReason: reason.trim() } : {}),
        approve,
        isPublic,
      })
      toast.success(result.message)
      setUser(null)
      setPerson({ fullName: '', email: '', mobile: '', location: '' })
      setPhotoUrl(null)
      setDesignationId('')
      setBio('')
      setTags('')
      setAdminNote('')
      setReason('')
      setPayment({ amount: 0, method: 'cash', reference: '', note: '' })
      onDone()
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Could not register this person.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="flex flex-col gap-5 rounded-xl border border-card-border-alt bg-white p-5">
        <Step n={1} title="Person">
          <div className="flex gap-2">
            {(['existing', 'new'] as const).map((w) => (
              <button
                key={w}
                type="button"
                onClick={() => setWho(w)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${who === w ? 'border-orange bg-orange/10 text-orange' : 'border-card-border text-heading'}`}
              >
                {w === 'existing' ? 'Has an account' : 'New person'}
              </button>
            ))}
          </div>
          {who === 'existing' ? (
            user ? (
              <div className="flex items-center justify-between rounded-lg bg-search-bg px-3 py-2 text-[13px]">
                <span>
                  <b className="text-heading">{user.fullName}</b> · {user.mobile} · {user.email}
                </span>
                <button type="button" onClick={() => setUser(null)} aria-label="Choose someone else">
                  <X size={14} />
                </button>
              </div>
            ) : (
              <div className="relative">
                <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name, email or mobile" className={input} />
                {matches.length > 0 && (
                  <ul className="absolute z-10 mt-1 w-full rounded-lg border border-card-border bg-white shadow-lg">
                    {matches.map((u) => (
                      <li key={u.id}>
                        <button type="button" onClick={() => { setUser(u); setSearch('') }} className="w-full px-3 py-2 text-left text-[13px] hover:bg-search-bg">
                          <b>{u.fullName}</b> <span className="text-muted">· {u.mobile} · {u.email}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )
          ) : (
            <div className="grid gap-2 md:grid-cols-2">
              <input value={person.fullName} onChange={(e) => setPerson({ ...person, fullName: e.target.value })} placeholder="Full name" className={input} />
              <input value={person.mobile} onChange={(e) => setPerson({ ...person, mobile: e.target.value.replace(/\D/g, '').slice(0, 10) })} placeholder="Mobile (10 digits)" className={input} />
              <input value={person.email} onChange={(e) => setPerson({ ...person, email: e.target.value })} placeholder="Email" className={input} />
              <input value={person.location} onChange={(e) => setPerson({ ...person, location: e.target.value })} placeholder="City, State (optional)" className={input} />
              <p className="text-[11px] text-muted md:col-span-2">An account is made for them; they set a password with “Forgot password”.</p>
            </div>
          )}
          <FileDropZone accept="image/*" label="Upload a photo" onFile={upload} disabled={uploading} className="flex w-fit items-center gap-3 rounded-lg border-dashed px-3 py-2">
            {photoUrl ? <img src={resolveUploadUrl(photoUrl) ?? undefined} alt="" className="size-10 rounded-full object-cover" /> : uploading ? <Loader2 size={16} className="animate-spin text-orange" /> : <UploadCloud size={16} className="text-orange" />}
            <span className="text-[12px] text-heading">{photoUrl ? 'Change photo' : 'Photo (optional)'}</span>
          </FileDropZone>
        </Step>

        <Step n={2} title="Team and body">
          <div className="flex flex-wrap gap-2">
            {teams.map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => {
                  setTeam(t.key)
                  setBodyId(t.rootId ?? '')
                  setDesignationId('')
                }}
                className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${team === t.key ? 'border-orange bg-orange/10 text-orange' : 'border-card-border text-heading'}`}
              >
                {t.name}
              </button>
            ))}
          </div>
          <select value={bodyId} onChange={(e) => { setBodyId(e.target.value); setDesignationId('') }} className={input}>
            <option value="">Choose the body…</option>
            {teamBodies.map((b) => (
              <option key={b.id} value={b.id}>
                {bodyPath(bodies, b.id).map((x) => x.name).join(' / ')} ({b.type})
              </option>
            ))}
          </select>
        </Step>

        <Step n={3} title="Designation and membership">
          <div className="grid gap-2 md:grid-cols-2">
            <select value={designationId} onChange={(e) => setDesignationId(e.target.value)} className={input} disabled={!bodyId}>
              <option value="">Designation…</option>
              {options.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} · {d.fee ? rupees(d.fee) : 'free'}
                </option>
              ))}
            </select>
            <select value={planId} onChange={(e) => setPlanId(e.target.value)} className={input}>
              <option value="">Membership: keep as it is</option>
              {plans.filter((p) => p.isActive).map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} · {p.fee ? rupees(p.fee) : 'free'}
                </option>
              ))}
            </select>
          </div>
          <textarea rows={2} value={bio} onChange={(e) => setBio(e.target.value.slice(0, 1000))} placeholder="About them (shown on the directory card)" className={`${input} resize-none`} />
          <input value={tags} onChange={(e) => setTags(e.target.value)} placeholder="Tags, comma separated (e.g. Seva, Bhajan)" className={input} />
        </Step>

        <Step n={4} title="Payment">
          <div className="flex flex-wrap gap-2">
            {(
              [
                ['received', 'Payment received'],
                ['complimentary', 'Complimentary'],
                ['later', 'Not paid yet'],
              ] as [Pay, string][]
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() => setPay(value)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${pay === value ? 'border-orange bg-orange/10 text-orange' : 'border-card-border text-heading'}`}
              >
                {label}
              </button>
            ))}
          </div>
          {pay === 'received' && (
            <div className="grid gap-2 md:grid-cols-3">
              <input type="number" min={1} value={payment.amount || ''} onChange={(e) => setPayment({ ...payment, amount: Math.max(0, Math.floor(Number(e.target.value) || 0)) })} placeholder="Amount ₹" className={input} />
              <select value={payment.method} onChange={(e) => setPayment({ ...payment, method: e.target.value as PaymentInput['method'] })} className={input}>
                {PAYMENT_METHODS.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
              <input value={payment.reference ?? ''} onChange={(e) => setPayment({ ...payment, reference: e.target.value.slice(0, 120) })} placeholder="Transaction / reference no." className={input} />
              <input value={payment.note ?? ''} onChange={(e) => setPayment({ ...payment, note: e.target.value.slice(0, 1000) })} placeholder="Note (optional)" className={`${input} md:col-span-3`} />
            </div>
          )}
          {pay === 'complimentary' && <input value={reason} onChange={(e) => setReason(e.target.value.slice(0, 500))} placeholder="Reason (kept on the record)" className={input} />}
          {pay === 'later' && <p className="text-[12px] text-muted">It waits as “payment due” until a payment is recorded.</p>}
        </Step>

        <Step n={5} title="Publish">
          <label className="flex items-center gap-2 text-[13px] text-heading">
            <input type="checkbox" checked={approve} onChange={(e) => setApprove(e.target.checked)} className="size-4 accent-orange" /> Approve now (when nothing is due)
          </label>
          <label className="flex items-center gap-2 text-[13px] text-heading">
            <input type="checkbox" checked={isPublic} onChange={(e) => setIsPublic(e.target.checked)} className="size-4 accent-orange" /> Show in the public team directory
          </label>
          <textarea rows={2} value={adminNote} onChange={(e) => setAdminNote(e.target.value.slice(0, 1000))} placeholder="Internal note (only the team sees it)" className={`${input} resize-none`} />
        </Step>

        <button type="button" disabled={busy} onClick={submit} className="flex w-fit items-center gap-2 rounded-lg bg-orange px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50">
          {busy && <Loader2 size={14} className="animate-spin" />} Register
        </button>
      </div>

      <aside className="flex h-fit flex-col gap-2 rounded-xl border border-card-border-alt bg-white p-5 text-[13px]">
        <p className="font-display text-lg font-bold text-maroon">Summary</p>
        <p className="text-body">{who === 'existing' ? user?.fullName ?? '—' : person.fullName || '—'}</p>
        <p className="text-body">{TEAM_LABEL[team]}</p>
        <p className="text-body">{body ? bodyPath(bodies, body.id).map((b) => b.name).join(' / ') : '—'}</p>
        <p className="flex justify-between">
          <span>{designation?.name ?? 'Designation'}</span>
          <span>{rupees(designation?.fee ?? 0)}</span>
        </p>
        <p className="flex justify-between">
          <span>{plan ? `Membership: ${plan.name}` : 'Membership unchanged'}</span>
          <span>{rupees(plan?.fee ?? 0)}</span>
        </p>
        <p className="flex justify-between border-t border-card-border-alt pt-2 font-semibold text-heading">
          <span>Fees</span>
          <span>{pay === 'complimentary' ? 'Waived' : rupees(fees)}</span>
        </p>
        {balance && (
          <p className="text-[11px] text-muted">
            They have paid {rupees(balance.paid)} so far (verified); that is counted against these fees. Already owing: {rupees(balance.due)}.
          </p>
        )}
        <p className="text-[11px] text-muted">The server works out what is due; it is shown when you register.</p>
      </aside>
    </section>
  )
}

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <p className="flex items-center gap-2 text-[13px] font-semibold text-heading">
        <span className="flex size-5 items-center justify-center rounded-full bg-orange text-[11px] text-white">{n}</span>
        {title}
      </p>
      {children}
    </div>
  )
}
