import { indiaDay, longDay, rangeWords } from '../../lib/sevaSchedule'
import { useEffect, useState } from 'react'
import { Ban, Check, Loader2, Pencil, Plus, Search, Trash2, Undo2, Users } from 'lucide-react'
import { apiErrorMessage, resolveUploadUrl } from '../../api/client'
import {
  PARTICIPATION_STATUS,
  deleteActivity,
  fetchActivities,
  fetchParticipations,
  rejectSeva,
  sevaKind,
  undoSeva,
  verifySeva,
  type ParticipationStatus,
  type SevaActivity,
  type SevaParticipation,
} from '../../api/sevaActivities'
import { formatDate } from '../../lib/format'
import { Loader } from '../../components/ui/Loader'
import { useToast } from '../../components/ui/Toast'
import { ActivityForm } from '../../components/seva/ActivityForm'

type Tab = 'activities' | 'verify' | 'all'
const TABS: [Tab, string][] = [
  ['activities', 'Seva activities'],
  ['verify', 'To verify'],
  ['all', 'All seva'],
]
const PHASE: Record<SevaActivity['phase'], string> = { upcoming: 'Upcoming', live: 'On now', ended: 'Ended', cancelled: 'Cancelled' }
const when = (iso: string) => new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })

/**
 * Seva activities: time given to seva (seva donations are under Finance). The team announces activities, people join or
 * report seva they did, and the team verifies it; a verified seva earns its points and, where it gives one, a certificate.
 */
export function SevaActivities() {
  const [tab, setTab] = useState<Tab>(() => {
    const hash = window.location.hash.slice(1) as Tab
    return TABS.some(([t]) => t === hash) ? hash : 'activities'
  })
  const [activity, setActivity] = useState<SevaActivity | null>(null)
  const choose = (t: Tab) => {
    setTab(t)
    window.history.replaceState(null, '', `#${t}`)
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap gap-1 border-b border-card-border-alt">
        {TABS.map(([value, text]) => (
          <button
            key={value}
            type="button"
            onClick={() => {
              setActivity(null)
              choose(value)
            }}
            className={`border-b-2 px-4 pb-2.5 text-[13px] font-semibold ${tab === value ? 'border-orange text-orange' : 'border-transparent text-muted hover:text-heading'}`}
          >
            {text}
          </button>
        ))}
      </div>
      {tab === 'activities' && !activity && <ActivitiesPanel onPeople={(a) => setActivity(a)} />}
      {tab === 'activities' && activity && <ParticipationsPanel key={activity.id} activity={activity} onBack={() => setActivity(null)} />}
      {tab === 'verify' && <ParticipationsPanel key="verify" status="waiting" />}
      {tab === 'all' && <ParticipationsPanel key="all" />}
    </div>
  )
}

function ActivitiesPanel({ onPeople }: { onPeople: (a: SevaActivity) => void }) {
  const toast = useToast()
  const [rows, setRows] = useState<SevaActivity[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [editing, setEditing] = useState<SevaActivity | 'new' | null>(null)

  useEffect(() => {
    let cancelled = false
    fetchActivities()
      .then((r) => !cancelled && setRows(r))
      .catch((err) => !cancelled && setError(apiErrorMessage(err, 'Could not load the seva activities.')))
    return () => {
      cancelled = true
    }
  }, [attempt])

  async function remove(a: SevaActivity) {
    if (!window.confirm(`Delete “${a.title}”? If people joined it, it is cancelled instead (and they are told).`)) return
    try {
      toast.success(await deleteActivity(a.id))
      setAttempt((n) => n + 1)
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Could not delete it.'))
    }
  }

  if (error) return <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>
  if (!rows) return <Loader label="Loading seva activities…" />

  return (
    <section className="flex flex-col rounded-xl border border-card-border-alt bg-white">
      <div className="flex items-center justify-between border-b border-card-border-alt px-5 py-3">
        <p className="text-[12px] text-muted">Seva donations (money) are under Finance → Sevas &amp; Donations. These are seva people give their time to.</p>
        <button type="button" onClick={() => setEditing('new')} className="flex items-center gap-1.5 rounded-lg bg-orange px-3 py-1.5 text-xs font-semibold text-white">
          <Plus size={13} /> New seva activity
        </button>
      </div>
      {rows.length === 0 ? (
        <p className="px-5 py-10 text-center text-sm text-muted">No seva activities yet.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-left text-[13px]">
            <thead className="bg-[#faf6ee] text-[11px] uppercase text-[#666]">
              <tr>
                {['Seva', 'When', 'People', 'Points', 'Status', ''].map((h) => (
                  <th key={h} className="px-4 py-2.5 font-semibold">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((a) => (
                <tr key={a.id} className="border-t border-card-border-alt align-top">
                  <td className="px-4 py-3">
                    <div className="flex items-start gap-3">
                      {a.imageUrl && <img src={resolveUploadUrl(a.imageUrl) ?? undefined} alt="" className="h-10 w-14 shrink-0 rounded object-cover" />}
                      <div>
                        <p className="font-semibold text-heading">{a.title}</p>
                        <p className="text-[11px] text-muted">
                          {sevaKind(a.category)}
                          {a.location || a.city ? ` · ${[a.location, a.city].filter(Boolean).join(', ')}` : ''}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-[12px]">
                    {a.recurrence && a.endsAt ? (
                      <>
                        {longDay(indiaDay(a.startsAt))} – {longDay(indiaDay(a.endsAt))}
                        <p>{a.recurrence.occurrences} days · {rangeWords(a.recurrence.time)} IST</p>
                      </>
                    ) : when(a.startsAt)}
                    <p className="text-[11px] text-muted">{PHASE[a.phase]}</p>
                  </td>
                  <td className="px-4 py-3 text-[12px]">
                    {a.taken}
                    {a.capacity ? ` / ${a.capacity}` : ''} joined
                    <p className="text-[11px] text-success">{a.verified} verified</p>
                  </td>
                  <td className="px-4 py-3 text-[12px]">
                    {a.points}
                    {a.givesCertificate && <p className="text-[11px] text-muted">+ certificate</p>}
                  </td>
                  <td className="px-4 py-3 text-[12px] capitalize">{a.status}</td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-2.5">
                      <button type="button" title="People and verification" onClick={() => onPeople(a)} className="text-heading">
                        <Users size={14} />
                      </button>
                      <button type="button" title="Edit" onClick={() => setEditing(a)} className="text-heading">
                        <Pencil size={14} />
                      </button>
                      <button type="button" title="Delete" onClick={() => remove(a)} className="text-red-500">
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {editing && (
        <ActivityForm
          activity={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null)
            setAttempt((n) => n + 1)
          }}
        />
      )}
    </section>
  )
}

/** Seva people took part in or reported: verify (one or many), mark as not verified, or undo a verification. */
function ParticipationsPanel({ activity, status: initial, onBack }: { activity?: SevaActivity; status?: ParticipationStatus | 'waiting'; onBack?: () => void }) {
  const toast = useToast()
  const [status, setStatus] = useState<ParticipationStatus | 'waiting' | ''>(initial ?? '')
  const [q, setQ] = useState('')
  const [search, setSearch] = useState('')
  const [rows, setRows] = useState<SevaParticipation[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [chosen, setChosen] = useState<Set<string>>(new Set())
  const [busy, setBusy] = useState(false)
  const [verifying, setVerifying] = useState<string[] | null>(null)

  useEffect(() => {
    let cancelled = false
    fetchParticipations({ status: status || undefined, activityId: activity?.id, q: search || undefined, limit: 500 })
      .then((r) => {
        if (cancelled) return
        setRows(r.items)
        setError(null)
      })
      .catch((err) => !cancelled && setError(apiErrorMessage(err, 'Could not load the seva.')))
    return () => {
      cancelled = true
    }
  }, [status, search, activity, attempt])

  async function act(work: () => Promise<string>) {
    setBusy(true)
    try {
      toast.success(await work())
      setChosen(new Set())
      setVerifying(null)
      setAttempt((n) => n + 1)
    } catch (err) {
      toast.error(apiErrorMessage(err, 'That did not work.'))
    } finally {
      setBusy(false)
    }
  }
  const ask = (question: string) => {
    const note = window.prompt(question)
    if (note === null) return null
    if (note.trim().length < 3) {
      toast.error('Say why (a few words).')
      return null
    }
    return note.trim()
  }
  const open = (rows ?? []).filter((r) => r.status === 'joined' || r.status === 'reported')

  return (
    <section className="flex flex-col rounded-xl border border-card-border-alt bg-white">
      {activity && (
        <div className="flex flex-wrap items-center gap-3 border-b border-card-border-alt bg-[#faf6ee] px-5 py-3">
          <button type="button" onClick={onBack} className="text-xs font-semibold text-orange">
            ← All activities
          </button>
          <p className="font-semibold text-heading">{activity.title}</p>
          <p className="text-[12px] text-muted">
            {when(activity.startsAt)} · {activity.points} points{activity.givesCertificate ? ' + certificate' : ''}
          </p>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2 border-b border-card-border-alt px-5 py-3">
        {(['', 'waiting', 'joined', 'reported', 'verified', 'not_verified', 'cancelled'] as const).map((s) => (
          <button
            key={s || 'all'}
            type="button"
            onClick={() => setStatus(s)}
            className={`rounded-full border px-3 py-1 text-xs font-semibold ${status === s ? 'border-orange bg-orange text-white' : 'border-header-border text-heading'}`}
          >
            {s === 'waiting' ? 'Waiting (joined or reported)' : s ? PARTICIPATION_STATUS[s].label : 'All'}
          </button>
        ))}
        <form
          className="ml-auto flex items-center gap-1.5 rounded-lg border border-card-border px-2"
          onSubmit={(e) => {
            e.preventDefault()
            setSearch(q.trim())
          }}
        >
          <Search size={13} className="text-muted" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, mobile, seva…" className="w-48 py-1.5 text-xs focus:outline-none" />
        </form>
      </div>
      {open.length > 0 && (
        <div className="flex flex-wrap items-center gap-3 border-b border-card-border-alt bg-[#fffbf0] px-5 py-2.5 text-[12px]">
          <label className="flex items-center gap-2 font-semibold text-heading">
            <input type="checkbox" checked={chosen.size === open.length} onChange={(e) => setChosen(e.target.checked ? new Set(open.map((p) => p.id)) : new Set())} className="accent-orange" />
            Choose all waiting ({open.length})
          </label>
          <button type="button" disabled={!chosen.size || busy} onClick={() => setVerifying([...chosen])} className="flex items-center gap-1.5 rounded-lg bg-success px-3 py-1.5 font-semibold text-white disabled:opacity-40">
            <Check size={13} /> Verify {chosen.size || ''}
          </button>
        </div>
      )}

      {error ? (
        <p className="m-5 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>
      ) : !rows ? (
        <Loader label="Loading seva…" />
      ) : rows.length === 0 ? (
        <p className="px-5 py-10 text-center text-sm text-muted">{status === 'waiting' ? 'Nothing waiting to be verified.' : 'No seva here.'}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[920px] text-left text-[13px]">
            <thead className="bg-[#faf6ee] text-[11px] uppercase text-[#666]">
              <tr>
                {['', 'Person', 'Seva', 'Date', 'Status', ''].map((h, i) => (
                  <th key={`${h}${i}`} className="px-4 py-2.5 font-semibold">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => {
                const waiting = p.status === 'joined' || p.status === 'reported'
                return (
                  <tr key={p.id} className="border-t border-card-border-alt align-top">
                    <td className="px-4 py-3">
                      {waiting && (
                        <input
                          type="checkbox"
                          checked={chosen.has(p.id)}
                          onChange={(e) => {
                            const next = new Set(chosen)
                            if (e.target.checked) next.add(p.id)
                            else next.delete(p.id)
                            setChosen(next)
                          }}
                          className="accent-orange"
                        />
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-heading">{p.fullName}</p>
                      <p className="text-[11px] text-muted">{p.mobile || p.email}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-heading">{p.title}</p>
                      <p className="text-[11px] text-muted">
                        {sevaKind(p.category)}
                        {p.location ? ` · ${p.location}` : ''}
                        {p.hours ? ` · ${p.hours} h` : ''}
                        {p.activityId ? '' : ' · reported by them'}
                      </p>
                      {p.description && <p className="mt-1 max-w-[380px] text-[12px] text-body">{p.description}</p>}
                      {p.photos.length > 0 && (
                        <div className="mt-1.5 flex gap-1.5">
                          {p.photos.map((url) => (
                            <a key={url} href={resolveUploadUrl(url) ?? url} target="_blank" rel="noreferrer">
                              <img src={resolveUploadUrl(url) ?? url} alt="" className="h-10 w-10 rounded object-cover" />
                            </a>
                          ))}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-[12px]">{formatDate(p.sevaDate)}</td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex rounded-md px-2 py-0.5 text-[11px] font-semibold ${PARTICIPATION_STATUS[p.status].style}`}>{PARTICIPATION_STATUS[p.status].label}</span>
                      {p.status === 'verified' && (
                        <p className="mt-1 text-[11px] text-muted">
                          {p.points} points{p.certificateNumber ? ` · ${p.certificateNumber}` : ''}
                        </p>
                      )}
                      {p.adminNote && p.status !== 'verified' && <p className="mt-1 max-w-[200px] text-[11px] text-muted">{p.adminNote}</p>}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-2.5">
                        {(waiting || p.status === 'not_verified') && (
                          <button type="button" title="Verify" disabled={busy} onClick={() => setVerifying([p.id])} className="text-success disabled:opacity-40">
                            <Check size={15} />
                          </button>
                        )}
                        {waiting && (
                          <button
                            type="button"
                            title="Not verified"
                            disabled={busy}
                            onClick={() => {
                              const note = ask(`Mark ${p.fullName}'s seva as not verified? They are told why:`)
                              if (note) void act(() => rejectSeva(p.id, note))
                            }}
                            className="text-red-500 disabled:opacity-40"
                          >
                            <Ban size={14} />
                          </button>
                        )}
                        {p.status === 'verified' && (
                          <button
                            type="button"
                            title="Undo the verification"
                            disabled={busy}
                            onClick={() => {
                              const note = ask(`Undo the verification of ${p.fullName}'s seva? Its ${p.points} points are reversed and its certificate revoked. Reason:`)
                              if (note) void act(() => undoSeva(p.id, note))
                            }}
                            className="text-heading disabled:opacity-40"
                          >
                            <Undo2 size={14} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
      {verifying && <VerifyDialog count={verifying.length} activity={activity ?? null} busy={busy} onClose={() => setVerifying(null)} onVerify={(options) => act(() => verifySeva(verifying, options))} />}
    </section>
  )
}

function VerifyDialog({ count, activity, busy, onClose, onVerify }: { count: number; activity: SevaActivity | null; busy: boolean; onClose: () => void; onVerify: (o: { points?: number; certificate?: boolean; note?: string }) => void }) {
  // left as they are, each seva gets what its activity says (one reported on their own: no points, no certificate)
  const [points, setPoints] = useState('')
  const [certificate, setCertificate] = useState<'default' | 'yes' | 'no'>('default')
  const [note, setNote] = useState('')
  const input = 'w-full rounded-lg border border-card-border bg-white px-3 py-2 text-sm text-heading focus:border-orange focus:outline-none'
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="flex w-full max-w-md flex-col gap-4 rounded-2xl bg-white p-6 shadow-xl">
        <p className="text-lg font-semibold text-heading">
          Verify {count} seva{count === 1 ? '' : 's'}
        </p>
        {activity && (
          <p className="-mt-2 text-[12px] text-muted">
            This activity gives {activity.points} points{activity.givesCertificate ? ' and a certificate' : ', no certificate'}.
          </p>
        )}
        <label className="flex flex-col gap-1 text-[12px] font-semibold text-heading">
          Points for each
          <input type="number" min={0} value={points} placeholder="As the activity says" onChange={(e) => setPoints(e.target.value)} className={input} />
          <span className="font-normal text-muted">Left empty: the activity&apos;s points (seva reported on their own: none unless you give some).</span>
        </label>
        <label className="flex flex-col gap-1 text-[12px] font-semibold text-heading">
          Seva Participation certificate
          <select value={certificate} onChange={(e) => setCertificate(e.target.value as typeof certificate)} className={input}>
            <option value="default">As the activity says</option>
            <option value="yes">Yes, issue one</option>
            <option value="no">No certificate</option>
          </select>
        </label>
        <label className="flex flex-col gap-1 text-[12px] font-semibold text-heading">
          Note (optional)
          <input value={note} onChange={(e) => setNote(e.target.value.slice(0, 500))} className={input} />
        </label>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-lg px-4 py-2 text-sm font-semibold text-heading hover:bg-search-bg">
            Cancel
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              onVerify({
                ...(points.trim() !== '' ? { points: Math.max(0, Math.round(Number(points) || 0)) } : {}),
                ...(certificate !== 'default' ? { certificate: certificate === 'yes' } : {}),
                ...(note.trim() ? { note: note.trim() } : {}),
              })
            }
            className="flex items-center gap-2 rounded-lg bg-success px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
          >
            {busy && <Loader2 size={13} className="animate-spin" />} Verify
          </button>
        </div>
      </div>
    </div>
  )
}
