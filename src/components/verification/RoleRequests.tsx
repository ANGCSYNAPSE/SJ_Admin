import { useCallback, useEffect, useState } from 'react'
import { Check, Eye, Loader2, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import { fetchRegistrations, runRegistrationAction } from '../../api/registrations'
import { decideCustomRole, fetchCustomRoles, type CustomRoleRequest } from '../../api/roleRequests'
import { apiErrorMessage } from '../../api/client'
import { formatDate } from '../../lib/format'
import { fieldLabel, typeLabel } from '../../lib/registrations'
import { RegistrationDrawer } from '../registrations/RegistrationDrawer'
import { Loader } from '../ui/Loader'
import { useToast } from '../ui/Toast'
import type { RegistrationRow } from '../../types/api'

/**
 * "Profile upgrades": the roles people added from their profile (Artist, Temple, Dharamshala...) that wait for the team.
 * Each one is approved or declined here; "Open" shows the whole form first. Below them, roles not in the list ("Custom")
 * that people named themselves.
 */
export function RoleRequests({ onCount }: { onCount?: (n: number) => void }) {
  const toast = useToast()
  const [rows, setRows] = useState<RegistrationRow[] | null>(null)
  const [custom, setCustom] = useState<CustomRoleRequest[]>([])
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [openId, setOpenId] = useState<string | null>(null)

  const load = useCallback(() => {
    Promise.all([
      fetchRegistrations(),
      // a server without custom roles yet: just none
      fetchCustomRoles('pending').catch(() => [] as CustomRoleRequest[]),
    ])
      .then(([all, mine]) => {
        const waiting = all.filter((r) => r.status === 'pending').sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt))
        setRows(waiting)
        setCustom(mine)
        onCount?.(waiting.length + mine.length)
      })
      .catch((e) => setError(apiErrorMessage(e, 'Could not load the requests.')))
  }, [onCount])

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

  return (
    <div className="overflow-x-auto rounded-xl border border-card-border-alt bg-white">
      <table className="w-full min-w-[860px] text-left text-[13px]">
        <thead className="bg-search-bg text-[12px] uppercase tracking-wide text-muted">
          <tr>
            <th className="px-4 py-3">Person</th>
            <th className="px-4 py-3">Asked for</th>
            <th className="px-4 py-3">Form</th>
            <th className="px-4 py-3 text-right">Action</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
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
                <div className="flex justify-end gap-2">
                  <button type="button" onClick={() => setOpenId(r.id)} className="flex items-center gap-1.5 rounded-lg border border-card-border bg-white px-3 py-1.5 font-semibold text-heading">
                    <Eye size={13} /> Open
                  </button>
                  <button type="button" disabled={busy === r.id} onClick={() => decide(r, 'reject')} className="flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 py-1.5 font-semibold text-red-700 disabled:opacity-60">
                    <X size={13} /> Decline
                  </button>
                  <button type="button" disabled={busy === r.id} onClick={() => decide(r, 'verify')} className="flex items-center gap-1.5 rounded-lg bg-green-600 px-3 py-1.5 font-semibold text-white disabled:opacity-60">
                    {busy === r.id ? <Loader2 size={13} className="animate-spin" /> : <Check size={13} />} Approve
                  </button>
                </div>
              </td>
            </tr>
          ))}
          {custom.map((r) => (
            <tr key={r.id} className="border-t border-card-border-alt align-top">
              <td className="px-4 py-3">
                <Link to={`/users/${r.userId}/edit`} className="font-semibold text-heading hover:text-orange">
                  {r.fullName}
                </Link>
                <p className="text-muted">{r.email}</p>
                {r.phone && <p className="text-muted">{r.phone}</p>}
              </td>
              <td className="px-4 py-3">
                <span className="rounded-md bg-[#efe9fb] px-2 py-0.5 text-[12px] font-bold text-[#5b3aa6]">Custom: {r.role}</span>
                <p className="mt-1 text-[12px] text-muted">Asked {formatDate(r.createdAt)}</p>
              </td>
              <td className="px-4 py-3">
                <p className="max-w-[320px] whitespace-pre-line text-[12px] text-body">{r.about || <span className="text-muted">No details given.</span>}</p>
              </td>
              <td className="px-4 py-3">
                <div className="flex justify-end gap-2">
                  <button type="button" disabled={busy === r.id} onClick={() => decideCustom(r, 'decline')} className="flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 py-1.5 font-semibold text-red-700 disabled:opacity-60">
                    <X size={13} /> Decline
                  </button>
                  <button type="button" disabled={busy === r.id} onClick={() => decideCustom(r, 'approve')} className="flex items-center gap-1.5 rounded-lg bg-green-600 px-3 py-1.5 font-semibold text-white disabled:opacity-60">
                    {busy === r.id ? <Loader2 size={13} className="animate-spin" /> : <Check size={13} />} Approve
                  </button>
                </div>
              </td>
            </tr>
          ))}
          {rows.length === 0 && custom.length === 0 && (
            <tr>
              <td colSpan={4} className="px-4 py-12 text-center text-muted">
                No profile upgrades waiting. New ones show up here.
              </td>
            </tr>
          )}
        </tbody>
      </table>

      {openRow && <RegistrationDrawer row={openRow} onClose={() => setOpenId(null)} onRowChange={() => load()} onDeleted={() => { setOpenId(null); load() }} />}
    </div>
  )
}
