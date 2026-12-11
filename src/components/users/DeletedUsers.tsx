import { useEffect, useState } from 'react'
import { Search, UserX } from 'lucide-react'
import { fetchDeletedDesignated, fetchDeletedUsers, type DeletedPost, type DeletedUser } from '../../api/users'
import { apiErrorMessage, resolveUploadUrl } from '../../api/client'
import { formatDate } from '../../lib/format'
import { roleLabel } from '../../lib/users'
import type { UserRole } from '../../types/api'
import { Loader } from '../ui/Loader'

const PAGE_SIZE = 25

type Row = DeletedUser & { posts?: DeletedPost[] }

/**
 * The "Deleted users" tab: everyone who was deleted, newest first, with who deleted them and when. With `designated`, the
 * "Deleted designated members" tab: only those who held a post in a team, with the post. View only.
 */
export function DeletedUsers({ designated = false }: { designated?: boolean }) {
  const [q, setQ] = useState('')
  const [page, setPage] = useState(1)
  const [data, setData] = useState<{ ready?: boolean; total: number; items: Row[] } | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setError(null)
    const timer = window.setTimeout(() => {
      const fetchPage: (params: { q?: string; limit?: number; offset?: number }) => Promise<{ ready?: boolean; total: number; items: Row[] }> = designated ? fetchDeletedDesignated : fetchDeletedUsers
      fetchPage({ q: q.trim(), limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE })
        .then((d) => !cancelled && setData(d))
        .catch((err) => !cancelled && setError(apiErrorMessage(err, 'Failed to load deleted users.')))
    }, q ? 300 : 0)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [q, page, designated])

  const pages = Math.max(1, Math.ceil((data?.total ?? 0) / PAGE_SIZE))

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-[13px] text-muted">
          {designated
            ? 'Deleted people who held a post in a team (President, Secretary and so on), with the post they held.'
            : 'Deleted accounts are kept here. They are gone from users, teams and the site; their payments and points history stay.'}
        </p>
        <label className="flex w-full max-w-xs items-center gap-2 rounded-md border border-card-border-alt bg-[#f7f5ee] px-3 py-2">
          <Search size={14} className="text-muted" />
          <input
            value={q}
            onChange={(e) => {
              setQ(e.target.value.slice(0, 80))
              setPage(1)
            }}
            placeholder={designated ? 'Search name, mobile, post, place' : 'Search name, email, mobile'}
            className="w-full bg-transparent text-[13px] focus:outline-none"
          />
        </label>
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}
      {!data && !error && <Loader label="Loading deleted users…" />}

      {data?.ready === false && (
        <p className="rounded-lg bg-[#fff8e6] px-4 py-3 text-sm text-[#8a6100]">{'This list needs a database update first: run `npm run migrate` on the backend.'}</p>
      )}

      {data && data.ready !== false && (
        <div className="w-full overflow-x-auto rounded-xl border border-card-border-alt bg-white">
          <table className="w-full min-w-[860px] text-left text-[13px]">
            <thead className="bg-[#faf6ee] text-[12px] font-semibold uppercase tracking-wide text-muted">
              <tr>
                <th className="px-6 py-3">User</th>
                <th className="px-4 py-3">Mobile</th>
                {designated ? <th className="px-4 py-3">Post held</th> : <th className="px-4 py-3">Role</th>}
                <th className="px-4 py-3">Joined</th>
                <th className="px-4 py-3">Deleted</th>
                <th className="px-4 py-3">Deleted by</th>
                <th className="px-4 py-3">Referred by</th>
              </tr>
            </thead>
            <tbody>
              {data.items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-12 text-center text-muted">
                    <UserX size={22} className="mx-auto mb-2 text-[#c9b9a0]" />
                    {q ? 'No deleted user matches this search.' : designated ? 'No one who held a post has been deleted.' : 'No one has been deleted.'}
                  </td>
                </tr>
              ) : (
                data.items.map((u) => (
                  <tr key={u.id} className="border-t border-card-border-alt">
                    <td className="px-6 py-3">
                      <div className="flex items-center gap-3">
                        <Avatar name={u.fullName} url={u.avatarUrl} />
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-heading">{u.fullName}</p>
                          <p className="truncate text-[12px] text-muted">{u.email ?? '—'}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-heading">{u.mobile ?? '—'}</td>
                    {u.posts ? (
                      <td className="px-4 py-3">
                        <Posts posts={u.posts} />
                      </td>
                    ) : (
                      <td className="px-4 py-3 text-heading">{(u.role && roleLabel[u.role as UserRole]) ?? u.role ?? '—'}</td>
                    )}
                    <td className="px-4 py-3 text-heading">{u.joinedAt ? formatDate(u.joinedAt) : '—'}</td>
                    <td className="px-4 py-3">
                      <span className="rounded-full bg-[#fdf2f2] px-2.5 py-1 text-[12px] font-semibold text-[#b91c1c]">{formatDate(u.deletedAt)}</span>
                    </td>
                    <td className="px-4 py-3 text-heading">{u.deletedBy ?? '—'}</td>
                    <td className="px-4 py-3 text-heading">{u.referredBy ?? '—'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
          {pages > 1 && (
            <div className="flex items-center justify-between border-t border-card-border-alt px-6 py-3 text-[13px] text-muted">
              <span>{`${data.total.toLocaleString('en-IN')} deleted · page ${page} of ${pages}`}</span>
              <div className="flex gap-2">
                <button type="button" disabled={page === 1} onClick={() => setPage(page - 1)} className="rounded-md border border-card-border-alt px-3 py-1.5 font-semibold text-heading disabled:opacity-40">
                  Previous
                </button>
                <button type="button" disabled={page >= pages} onClick={() => setPage(page + 1)} className="rounded-md border border-card-border-alt px-3 py-1.5 font-semibold text-heading disabled:opacity-40">
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function Posts({ posts }: { posts: DeletedPost[] }) {
  return (
    <ul className="flex min-w-[220px] flex-col gap-2">
      {posts.map((p) => {
        const notes = [
          p.since && `${p.status === 'ended' ? 'From' : 'Since'} ${formatDate(p.since)}`,
          p.status === 'ended' && 'ended before the account was deleted',
          p.status === 'unconfirmed' && 'fee payment not confirmed',
          p.fromLog && 'from the activity log',
        ].filter(Boolean)
        return (
          <li key={p.id}>
            <p className="font-semibold text-heading">
              {p.designation}
              {p.place && `, ${p.place}`}
            </p>
            <p className="text-[12px] text-muted">{[p.teamName, p.path !== p.place && p.path].filter(Boolean).join(' · ')}</p>
            {notes.length > 0 && <p className="text-[12px] text-muted">{notes.join(' · ')}</p>}
          </li>
        )
      })}
    </ul>
  )
}

function Avatar({ name, url }: { name: string; url: string | null }) {
  const [failed, setFailed] = useState(false)
  const src = url ? resolveUploadUrl(url) : null
  return (
    <span className="relative flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#f3e9dc] text-xs font-bold text-[#8a6a4a] grayscale">
      {name.trim().charAt(0).toUpperCase()}
      {src && !failed && <img src={src} alt="" loading="lazy" onError={() => setFailed(true)} className="absolute inset-0 size-full object-cover" />}
    </span>
  )
}
