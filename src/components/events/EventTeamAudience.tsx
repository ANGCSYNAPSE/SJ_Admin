import { useEffect, useState } from 'react'
import { TEAM_LABEL, bodyPath, fetchBodies, fetchDesignations, type Designation, type OrgBody, type TeamKey } from '../../api/teams'
import type { EventTeamAudience as Value } from '../../types/api'

const select = 'w-full rounded-lg border border-card-border bg-white px-3 py-2 text-sm text-heading focus:border-orange focus:outline-none'

/**
 * Which team members to tell about an event: by team, by designation and by body (a state, district or department, with
 * everything below it). The three apply to the same appointment, so "Presidents in Rajasthan" works.
 */
export function EventTeamAudience({ value, onChange }: { value: Value; onChange: (v: Value) => void }) {
  const [data, setData] = useState<{ bodies: OrgBody[]; designations: Designation[] } | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let cancelled = false
    Promise.all([fetchBodies(), fetchDesignations()])
      .then(([b, designations]) => !cancelled && setData({ bodies: b.bodies, designations }))
      .catch(() => !cancelled && setFailed(true))
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <div className="flex flex-col gap-2.5 rounded-lg border border-card-border-alt bg-[#fffaf2] p-3">
      <p className="text-[12px] font-semibold text-heading">Which team members</p>
      <div className="flex flex-wrap gap-2">
        {(Object.keys(TEAM_LABEL) as TeamKey[]).map((t) => {
          const on = value.teams.includes(t)
          return (
            <button
              key={t}
              type="button"
              aria-pressed={on}
              onClick={() => onChange({ ...value, teams: on ? value.teams.filter((x) => x !== t) : [...value.teams, t] })}
              className={`rounded-full border px-3 py-1 text-xs font-semibold ${on ? 'border-orange bg-orange text-white' : 'border-header-border bg-white text-heading'}`}
            >
              {TEAM_LABEL[t]}
            </button>
          )
        })}
      </div>
      {failed ? (
        <p className="text-[12px] text-muted">Designations and bodies could not be loaded (the teams update may not be on the database yet).</p>
      ) : data ? (
        <div className="grid grid-cols-2 gap-2">
          <select
            value=""
            onChange={(e) => e.target.value && onChange({ ...value, designationIds: [...new Set([...value.designationIds, e.target.value])] })}
            className={select}
          >
            <option value="">Add a designation…</option>
            {data.designations
              .filter((d) => d.isActive && !value.designationIds.includes(d.id))
              .map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
          </select>
          <select value={value.bodyId ?? ''} onChange={(e) => onChange({ ...value, bodyId: e.target.value || null })} className={select}>
            <option value="">Any body</option>
            {data.bodies
              .filter((b) => b.isActive && (!value.teams.length || value.teams.includes(b.team)))
              .map((b) => (
                <option key={b.id} value={b.id}>
                  {bodyPath(data.bodies, b.id).map((x) => x.name).join(' / ')}
                </option>
              ))}
          </select>
        </div>
      ) : null}
      {value.designationIds.length > 0 && data && (
        <div className="flex flex-wrap gap-1.5">
          {value.designationIds.map((id) => (
            <button key={id} type="button" title="Remove" onClick={() => onChange({ ...value, designationIds: value.designationIds.filter((x) => x !== id) })} className="rounded-full bg-white px-2.5 py-1 text-[12px] text-heading">
              {data.designations.find((d) => d.id === id)?.name ?? 'Designation'} ×
            </button>
          ))}
        </div>
      )}
      <p className="text-[11px] text-muted">People holding an approved appointment that matches all that you choose.</p>
    </div>
  )
}
