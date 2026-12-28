import { useEffect, useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { fetchUpgrades, type UpgradeRow } from '../../api/upgrades'
import { apiErrorMessage } from '../../api/client'
import { formatDate } from '../../lib/format'
import { Loader } from '../ui/Loader'

const WAITING = new Set(['requested', 'pending_approval'])
const label = (r: UpgradeRow) => (r.status === 'pending_approval' ? 'Paid · to approve' : r.underReviewAt ? 'Under review' : 'New request')

/**
 * "Join Team": the requests to serve in a team that wait for the team's answer (new, or paid and waiting for approval).
 * The fee and the approval are set on Membership upgrades, which "Review" opens.
 */
export function JoinTeamRequests({ onCount }: { onCount?: (n: number) => void }) {
  const [rows, setRows] = useState<UpgradeRow[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    fetchUpgrades()
      .then((list) => {
        const waiting = list.items.filter((r) => WAITING.has(r.status))
        setRows(waiting)
        onCount?.(waiting.length)
      })
      .catch((e) => setError(apiErrorMessage(e, 'Could not load the requests.')))
  }, [onCount])

  if (error) return <p className="text-sm text-red-600">{error}</p>
  if (!rows) return <Loader />

  return (
    <div className="overflow-x-auto rounded-xl border border-card-border-alt bg-white">
      <table className="w-full min-w-[760px] text-left text-[13px]">
        <thead className="bg-search-bg text-[12px] uppercase tracking-wide text-muted">
          <tr>
            <th className="px-4 py-3">Person</th>
            <th className="px-4 py-3">Asked for</th>
            <th className="px-4 py-3">Status</th>
            <th className="px-4 py-3 text-right">Action</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} className="border-t border-card-border-alt align-top">
              <td className="px-4 py-3">
                <Link to={`/users/${r.user.id}/edit`} className="font-semibold text-heading hover:text-orange">
                  {r.user.name}
                </Link>
                <p className="text-muted">{r.user.email}</p>
                <p className="text-muted">{r.user.mobile}</p>
              </td>
              <td className="px-4 py-3">
                {r.designation && <span className="rounded-md bg-[#fbeee6] px-2 py-0.5 text-[12px] font-bold text-maroon">{r.designation}</span>}
                <p className="mt-1 font-semibold text-heading">{r.levelName}</p>
                {r.area && <p className="text-muted">{r.area}</p>}
                <p className="mt-1 text-[12px] text-muted">Asked {formatDate(r.createdAt)}</p>
              </td>
              <td className="px-4 py-3">
                <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">{label(r)}</span>
              </td>
              <td className="px-4 py-3 text-right">
                <Link to="/upgrades" className="inline-flex items-center gap-1.5 rounded-lg bg-orange px-3 py-1.5 font-semibold text-white">
                  Review <ArrowRight size={13} />
                </Link>
              </td>
            </tr>
          ))}
          {rows.length === 0 && (
            <tr>
              <td colSpan={4} className="px-4 py-12 text-center text-muted">
                No Join Team requests waiting. New ones show up here.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  )
}
