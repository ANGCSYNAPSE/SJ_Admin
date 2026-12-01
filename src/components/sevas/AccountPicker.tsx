import { useMemo, useState } from 'react'
import { Link2, Search, X } from 'lucide-react'
import type { AdminUser } from '../../types/api'

/** Chooses the account a seva belongs to, by name, email or mobile. */
export function AccountPicker({ users, value, fallbackName, onChoose }: { users: AdminUser[] | null; value: string | null; fallbackName?: string | null; onChoose: (user: AdminUser | null) => void }) {
  const [q, setQ] = useState('')
  const chosen = users?.find((u) => u.id === value)
  const found = useMemo(() => {
    const term = q.trim().toLowerCase()
    if (term.length < 2 || !users) return []
    return users.filter((u) => `${u.fullName} ${u.email} ${u.mobile}`.toLowerCase().includes(term)).slice(0, 6)
  }, [q, users])

  if (value) {
    return (
      <div className="flex items-center gap-3 rounded-lg border border-orange/40 bg-icon-tint px-3 py-2">
        <Link2 size={15} className="shrink-0 text-orange" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] font-semibold text-heading">{chosen?.fullName ?? fallbackName ?? 'Linked account'}</p>
          {chosen && <p className="truncate text-[11px] text-muted">{chosen.email} · {chosen.mobile}</p>}
        </div>
        <button type="button" onClick={() => onChoose(null)} aria-label="Remove the link to this account" className="text-muted hover:text-heading">
          <X size={16} />
        </button>
      </div>
    )
  }

  return (
    <div>
      <div className="flex items-center gap-2 rounded-lg border border-card-border-alt bg-white px-3 py-2 focus-within:border-orange">
        <Search size={14} className="shrink-0 text-muted" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={users ? 'Search a user by name, email or mobile…' : 'Loading users…'}
          aria-label="Search a user account"
          className="w-full bg-transparent text-[13px] text-heading placeholder:text-muted focus:outline-none"
        />
      </div>
      {q.trim().length >= 2 && users && (
        <ul className="mt-1 overflow-hidden rounded-lg border border-card-border-alt bg-white">
          {found.length === 0 && <li className="px-3 py-2 text-[12px] text-muted">No account found. You can still record the seva by name.</li>}
          {found.map((u) => (
            <li key={u.id}>
              <button
                type="button"
                onClick={() => {
                  onChoose(u)
                  setQ('')
                }}
                className="block w-full px-3 py-2 text-left hover:bg-search-bg"
              >
                <span className="block text-[13px] font-semibold text-heading">{u.fullName}</span>
                <span className="block text-[11px] text-muted">{u.email} · {u.mobile}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
