import { useAuth } from '../../context/AuthContext'
import { resolveUploadUrl } from '../../api/client'
import { useCallback, useEffect, useState } from 'react'
import { Check, Eye, Loader2, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import { fetchRegistrations, runRegistrationAction } from '../../api/registrations'
import { decideCustomRole, fetchCustomRoles, type CustomRoleRequest } from '../../api/roleRequests'
import { apiErrorMessage } from '../../api/client'
import { formatDate } from '../../lib/format'
import { fieldLabel, typeLabel } from '../../lib/registrations'
import { RegistrationDrawer } from '../registrations/RegistrationDrawer'
import { ShowcaseReview } from './ShowcaseReview'
import { Loader } from '../ui/Loader'
import { useToast } from '../ui/Toast'
import type { RegistrationRow } from '../../types/api'

/**
 * "Profile upgrades": the roles people added from their profile (Artist, Temple, Dharamshala...) that wait for the team.
 * Each one is approved or declined here; "Open" shows the whole form first. Below them, roles not in the list ("Custom")
 * that people named themselves.
 */
export type RoleView = 'pending' | 'verified' | 'all'
export type RoleCounts = Record<RoleView, number>

const STATUS_CHIP: Record<string, [string, string]> = {
  pending: ['Pending', 'bg-amber-100 text-amber-800'],
  approved: ['Verified', 'bg-green-100 text-green-700'],
  rejected: ['Declined', 'bg-red-100 text-red-700'],
  blocked: ['Blocked', 'bg-red-100 text-red-700'],
}
const Chip = ({ status }: { status: string }) => {
  const [text, tone] = STATUS_CHIP[status] ?? [status, 'bg-gray-100 text-gray-600']
  return <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${tone}`}>{text}</span>
}
const inView = (status: string, view: RoleView) => view === 'all' || (view === 'pending' ? status === 'pending' : status === 'approved')

export function RoleRequests({ view = 'pending', onCounts, artistsOnly }: { artistsOnly?: boolean; view?: RoleView; onCounts?: (c: RoleCounts) => void }) {
  const { user } = useAuth()
  const toast = useToast()
  const [rows, setRows] = useState<RegistrationRow[] | null>(null)
  const [custom, setCustom] = useState<CustomRoleRequest[]>([])
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [openId, setOpenId] = useState<string | null>(null)
  const [reviewing, setReviewing] = useState<{ row: CustomRoleRequest; changes: boolean } | null>(null)

  const load = useCallback(() => {
    Promise.all([
      fetchRegistrations(),
      // a server without custom roles yet: just none
      fetchCustomRoles('all'),
    ])
      .then(([all, mine]) => {
        const regs = [...all].sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt))
        const asked = mine.filter((r) => r.status !== 'cancelled')
        setRows(regs)
        setCustom(asked)
        const statuses = [...regs.map((r) => r.status as string), ...asked.map((r) => r.status as string)]
        onCounts?.({ pending: statuses.filter((x) => x === 'pending').length + asked.filter((r) => r.status === 'approved' && r.submission?.showcaseDraft).length, verified: statuses.filter((x) => x === 'approved').length, all: statuses.length })
      })
      .catch((e) => setError(apiErrorMessage(e, 'Could not load the requests.')))
  }, [onCounts])

  async function decideCustom(row: CustomRoleRequest, action: 'approve' | 'decline') {
    let note: string | undefined
    if (action === 'decline') {
      const reason = window.prompt(`Decline ${row.fullName}'s request to be listed as ${row.role}? Write the reason they will see (optional).`)
      if (reason === null) return
      note = reason.trim() || undefined
    }
    setBusy(row.id)
    try {
      await decideCustomRole(row.id, action, note)
      toast.success(action === 'approve' ? `${row.fullName} is now listed as ${row.role}.` : 'Request declined.')
      load()
    } catch (e) {
      toast.error(apiErrorMessage(e, 'Could not update this request.'))
    } finally {
      setBusy(null)
    }
  }

  useEffect(load, [load])

  async function decide(row: RegistrationRow, action: 'verify' | 'reject') {
    let note: string | undefined
    if (action === 'reject') {
      const reason = window.prompt(`Decline ${row.fullName}'s ${typeLabel[row.type]} request? Write the reason they will see (optional).`)
      if (reason === null) return
      note = reason.trim() || undefined
    }
    setBusy(row.id)
    try {
      await runRegistrationAction(row.type, row.id, action, note)
      toast.success(action === 'verify' ? `${row.fullName} is now approved as ${typeLabel[row.type]}.` : 'Request declined.')
      load()
    } catch (e) {
      toast.error(apiErrorMessage(e, 'Could not update this request.'))
    } finally {
      setBusy(null)
    }
  }

  if (error) return <p className="text-sm text-red-600">{error}</p>
  if (!rows) return <Loader />
  const openRow = rows.find((r) => r.id === openId)
  const shownRows = artistsOnly ? [] : rows.filter((r) => inView(r.status, view))
  // approved people who changed their page wait among the pending ones too
  const shownCustom = custom.filter((r) => (!artistsOnly || r.artistGroup !== false) && (inView(r.status, view) || (view === 'pending' && !!r.submission?.showcaseDraft)))

  return (
    <div className="overflow-x-auto rounded-xl border border-card-border-alt bg-white">
      <table className="w-full min-w-[860px] text-left text-[13px]">
        <thead className="bg-search-bg text-[12px] uppercase tracking-wide text-muted">
          <tr>
            <th className="px-4 py-3">Person</th>
            <th className="px-4 py-3">Asked for</th>
            <th className="px-4 py-3">Form</th>
            <th className="px-4 py-3">Status</th>
            <th className="px-4 py-3 text-right">Action</th>
          </tr>
        </thead>
        <tbody>
          {shownRows.map((r) => (
            <tr key={r.id} className="border-t border-card-border-alt align-top">
              <td className="px-4 py-3">
                <Link to={`/users/${r.userId}/edit`} className="font-semibold text-heading hover:text-orange">
                  {r.fullName}
                </Link>
                <p className="text-muted">{r.email}</p>
                <p className="text-muted">{r.phone}</p>
              </td>
              <td className="px-4 py-3">
                <span className="rounded-md bg-[#fbeee6] px-2 py-0.5 text-[12px] font-bold text-maroon">{typeLabel[r.type]}</span>
                <p className="mt-1 text-[12px] text-muted">Asked {formatDate(r.createdAt)}</p>
              </td>
              <td className="px-4 py-3">
                {r.isComplete ? (
                  <span className="rounded-full bg-green-100 px-2 py-0.5 text-[11px] font-bold text-green-700">Complete</span>
                ) : (
                  <>
                    <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                      {r.missing.length} detail{r.missing.length === 1 ? '' : 's'} missing
                    </span>
                    <p className="mt-1 max-w-[260px] text-[12px] text-muted">{r.missing.map((k) => fieldLabel(k)).join(', ')}</p>
                  </>
                )}
              </td>
              <td className="px-4 py-3">
                <Chip status={r.status} />
              </td>
              <td className="px-4 py-3">
                <div className="flex justify-end gap-2">
                  <button type="button" onClick={() => setOpenId(r.id)} className="flex items-center gap-1.5 rounded-lg border border-card-border bg-white px-3 py-1.5 font-semibold text-heading">
                    <Eye size={13} /> Open
                  </button>
                  {r.status === 'pending' && <>
                  <button type="button" disabled={busy === r.id} onClick={() => decide(r, 'reject')} className="flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 py-1.5 font-semibold text-red-700 disabled:opacity-60">
                    <X size={13} /> Decline
                  </button>
                  <button type="button" disabled={busy === r.id} onClick={() => decide(r, 'verify')} className="flex items-center gap-1.5 rounded-lg bg-green-600 px-3 py-1.5 font-semibold text-white disabled:opacity-60">
                    {busy === r.id ? <Loader2 size={13} className="animate-spin" /> : <Check size={13} />} Approve
                  </button>
                  </>}
                </div>
              </td>
            </tr>
          ))}
          {shownCustom.map((r) => (
            <tr key={r.id} className="border-t border-card-border-alt align-top">
              <td className="px-4 py-3">
                <Link to={`/users/${r.userId}/edit`} className="font-semibold text-heading hover:text-orange">
                  {r.fullName}
                </Link>
                <p className="text-muted">{r.email}</p>
                {r.phone && <p className="text-muted">{r.phone}</p>}
              </td>
              <td className="px-4 py-3">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">{r.submission ? 'Applied for the role' : 'Asked for a new role'}</p>
                <p className="mt-0.5 text-[15px] font-bold text-heading">{r.role}</p>
                <span className={`mt-1 inline-block rounded-md px-2 py-0.5 text-[11px] font-bold ${r.submission ? 'bg-[#e8f6ee] text-[#17683a]' : 'bg-[#efe9fb] text-[#5b3aa6]'}`}>
                  {r.submission ? 'From its form' : r.assignedFormId ? 'Form sent to them' : 'Not in the Role Manager yet'}
                </span>
                <p className="mt-1 text-[12px] text-muted">Asked {formatDate(r.createdAt)}</p>
              </td>
              <td className="px-4 py-3">
                {r.submission?.showcaseDraft && (
                  <button type="button" onClick={() => setReviewing({ row: r, changes: true })} className="mb-1.5 flex items-center gap-1.5 rounded-lg bg-[#2456b5] px-3 py-1.5 text-[12px] font-semibold text-white hover:bg-[#1d4694]">
                    <Eye size={13} /> Review page changes
                  </button>
                )}
                {r.submission?.showcase && (
                  <button type="button" onClick={() => setReviewing({ row: r, changes: false })} className="mb-1.5 flex items-center gap-1.5 rounded-lg border border-orange/40 bg-[#fff7ec] px-3 py-1.5 text-[12px] font-semibold text-orange hover:bg-[#ffefd9]">
                    <Eye size={13} /> Review profile · {[r.submission.showcase.kinds.length && `${r.submission.showcase.kinds.length} kinds`, r.submission.showcase.events.length && `${r.submission.showcase.events.length} events`, (r.submission.showcase.photos.length + r.submission.showcase.videos.length) && `${r.submission.showcase.photos.length + r.submission.showcase.videos.length} media`].filter(Boolean).join(' · ') || 'links'}
                  </button>
                )}
                {r.submission ? <Submission data={r.submission} /> : (
                  <div className="max-w-[320px] text-[12px]">
                    <p className="font-semibold text-muted">What they do, in their words</p>
                    <p className="whitespace-pre-line text-body">{r.about || <span className="text-muted">Nothing written.</span>}</p>
                    {!r.assignedFormId && <p className="mt-1.5 text-muted">Approve to list them as “{r.role}”, or press Make it a role to give this role its own form first.</p>}
                  </div>
                )}
                {r.adminNote && <p className="mt-1 max-w-[320px] text-[12px] text-muted">Note: {r.adminNote}</p>}
              </td>
              <td className="px-4 py-3">
                <Chip status={r.status} />
              </td>
              <td className="px-4 py-3">
                <div className="flex justify-end gap-2">
                  {r.status === 'pending' && <>
                  <button type="button" disabled={busy === r.id} onClick={() => decideCustom(r, 'decline')} className="flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 py-1.5 font-semibold text-red-700 disabled:opacity-60">
                    <X size={13} /> Decline
                  </button>
                  {user?.admin?.superAdmin !== false && !r.submission && <Link className="rounded-lg bg-orange px-3 py-2 text-xs font-semibold text-white" to={`/role-manager?request=${r.id}&role=${encodeURIComponent(r.role)}`}>{r.assignedFormId ? 'Form sent · Edit' : 'Make it a role'}</Link>}
                  <button type="button" disabled={busy === r.id || !!r.assignedFormId} onClick={() => decideCustom(r, 'approve')} className="flex items-center gap-1.5 rounded-lg bg-green-600 px-3 py-1.5 font-semibold text-white disabled:opacity-60">
                    {busy === r.id ? <Loader2 size={13} className="animate-spin" /> : <Check size={13} />} Approve
                  </button>
                  </>}
                </div>
              </td>
            </tr>
          ))}
          {shownRows.length === 0 && shownCustom.length === 0 && (
            <tr>
              <td colSpan={5} className="px-4 py-12 text-center text-muted">
                {view === 'pending' ? 'No profile upgrades waiting. New ones show up here.' : view === 'verified' ? 'No verified profile upgrades yet.' : 'No profile upgrades yet.'}
              </td>
            </tr>
          )}
        </tbody>
      </table>

      {reviewing && <ShowcaseReview key={`${reviewing.row.id}${reviewing.changes}`} request={reviewing.row} changes={reviewing.changes} onClose={() => setReviewing(null)} onChange={(next) => setCustom((list) => list.map((x) => (x.id === next.id ? { ...x, submission: next.submission } : x)))} />}
      {openRow && <RegistrationDrawer row={openRow} onClose={() => setOpenId(null)} onRowChange={() => load()} onDeleted={() => { setOpenId(null); load() }} />}
    </div>
  )
}


function Submission({ data }: { data: NonNullable<CustomRoleRequest['submission']> }) {
  return (
    <details className="min-w-64 max-w-md whitespace-normal break-words text-sm">
      <summary className="cursor-pointer font-semibold text-orange">View submitted form</summary>
      {data.fields.map((f, index) => {
        const answer = data.answers[index]
        if (f.type === 'section') return <h4 key={index} className="mt-4 border-b font-bold">{f.label}</h4>
        return (
          <div key={index} className="mt-3">
            <p className="font-semibold">{f.label}</p>
            {Array.isArray(answer) ? answer.map((value, i) => {
              if (typeof value !== 'string' && value.start) return <p key={i}>{value.date} · {value.start} – {value.end} IST</p>
              if (typeof value !== 'string') return <p key={i}>{value.date} · {value.name} · {value.place}</p>
              if (['photo','photos','work','videos','document'].includes(f.type)) {
                return <a key={i} className="block underline" target="_blank" rel="noreferrer" href={resolveUploadUrl(value) ?? undefined}>Open file {i + 1}</a>
              }
              return <p key={i}>{value}</p>
            }) : <p className="whitespace-pre-wrap">{answer === true ? 'Yes' : answer || '—'}</p>}
          </div>
        )
      })}
      <p className="mt-3 font-semibold">Website media sharing · {data.shareMedia ? 'Allowed after review' : 'No permission'}</p>
    </details>
  )
}
