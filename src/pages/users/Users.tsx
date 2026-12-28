import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowUpRight, Check, ChevronDown, Minus, Home, MessageSquare, MoreHorizontal, Shield, SquarePen, Trash2, User, type LucideIcon } from 'lucide-react'
import { deleteUser, deleteUsers, fetchUsers, setUserBlocked } from '../../api/users'
import { apiErrorMessage, resolveUploadUrl } from '../../api/client'
import { useAuth } from '../../context/AuthContext'
import { formatDate } from '../../lib/format'
import { formatLastActive, roleLabel, standingLabel, userStatus, usersToCsv, type UserStatus } from '../../lib/users'
import { UserStatusBadge } from '../../components/users/UserStatusBadge'
import { DeleteUserDialog } from '../../components/users/DeleteUserDialog'
import { DeletedUsers } from '../../components/users/DeletedUsers'
import { MembershipEmailsBanner } from '../../components/users/MembershipEmailsBanner'
import type { AdminUser, ReferralPersonRow, UserRole } from '../../types/api'
import { Loader } from '../../components/ui/Loader'
import { fetchReferralOverview } from '../../api/referrals'

const PAGE_SIZE = 10

/** A tick box: an orange square with a white tick when on, a dash when only some rows are chosen. */
function TickBox({
  state,
  onToggle,
  label,
  disabled = false,
}: {
  state: 'on' | 'off' | 'some'
  onToggle: () => void
  label: string
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={state === 'some' ? 'mixed' : state === 'on'}
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onToggle}
      className={`flex size-[18px] items-center justify-center rounded border-2 transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
        state === 'off' ? 'border-[#999] bg-white hover:border-orange' : 'border-orange bg-orange text-white'
      }`}
    >
      {state === 'on' && <Check size={12} strokeWidth={3.5} />}
      {state === 'some' && <Minus size={12} strokeWidth={3.5} />}
    </button>
  )
}

/** A person's picture, fetched only when its row comes into view; the first letter shows until it arrives. */
function Avatar({ name, url }: { name: string; url?: string | null }) {
  const [failed, setFailed] = useState(false)
  const src = url ? resolveUploadUrl(url) : null
  return (
    <span className="relative flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#fde9c8] text-xs font-bold text-maroon">
      {name.trim().charAt(0).toUpperCase()}
      {src && !failed && (
        <img
          src={src}
          alt=""
          loading="lazy"
          decoding="async"
          width={32}
          height={32}
          onError={() => setFailed(true)}
          className="absolute inset-0 size-full object-cover"
        />
      )}
    </span>
  )
}
const DAY_MS = 86_400_000

/** One number in the slim strip above the list: a small icon, the number, what it is, and a short note. */
function StatCard({
  label,
  value,
  trend,
  trendTone = 'good',
  icon: Icon,
  iconBg,
}: {
  label: string
  value: string
  trend: string
  trendTone?: 'good' | 'bad'
  icon: LucideIcon
  iconBg: string
}) {
  return (
    <div className="flex min-w-0 items-center gap-3 px-4 py-3">
      <span className={`flex size-9 shrink-0 items-center justify-center rounded-xl ${iconBg}`}>
        <Icon size={16} className="text-white" />
      </span>
      <div className="min-w-0">
        <p className="flex items-baseline gap-2">
          <span className="text-xl font-bold leading-none text-heading">{value}</span>
          <span className="truncate text-[12px] font-medium text-body">{label}</span>
        </p>
        <p className={`mt-1 flex items-center gap-0.5 truncate text-[11px] font-semibold ${trendTone === 'good' ? 'text-success' : 'text-red-600'}`}>
          <ArrowUpRight size={12} className="shrink-0" />
          {trend}
        </p>
      </div>
    </div>
  )
}

function pageList(current: number, total: number): (number | 'gap')[] {
  if (total <= 5) return Array.from({ length: total }, (_, i) => i + 1)
  const pages = new Set([1, 2, 3, total, current - 1, current, current + 1].filter((p) => p >= 1 && p <= total))
  const sorted = [...pages].sort((a, b) => a - b)
  const out: (number | 'gap')[] = []
  sorted.forEach((p, i) => {
    if (i > 0 && p - sorted[i - 1] > 1) out.push('gap')
    out.push(p)
  })
  return out
}

export function Users() {
  const { user: currentUser } = useAuth()
  const navigate = useNavigate()
  const [users, setUsers] = useState<AdminUser[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [roleFilter, setRoleFilter] = useState<'all' | 'pending' | UserRole>('all')
  const [statusFilter, setStatusFilter] = useState<'all' | UserStatus>('all')
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [menuFor, setMenuFor] = useState<string | null>(null)
  const [userToDelete, setUserToDelete] = useState<AdminUser | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  // the main list, the accounts that were deleted, or those of them who held a post in a team
  const [view, setView] = useState<'users' | 'deleted' | 'designated'>('users')
  const menuRef = useRef<HTMLDivElement>(null)
  // Referral code and points by account. An extra: the list works without it (an older backend has none).
  const [referrals, setReferrals] = useState<Map<string, ReferralPersonRow>>(new Map())

  // The referral codes are an extra: they are asked for only once the list itself has arrived, so the two
  // never compete and the list shows first.
  useEffect(() => {
    if (isLoading) return
    let cancelled = false
    fetchReferralOverview()
      .then((d) => !cancelled && setReferrals(new Map(d.people.map((p) => [p.userId, p]))))
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [isLoading])

  useEffect(() => {
    let cancelled = false
    fetchUsers()
      .then((items) => {
        if (!cancelled) setUsers(items)
      })
      .catch((err) => {
        if (!cancelled) setError(apiErrorMessage(err, 'Failed to load users.'))
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (!menuFor) return
    function onClick(e: MouseEvent) {
      if (!menuRef.current?.contains(e.target as Node)) setMenuFor(null)
    }
    document.addEventListener('mousedown', onClick)
    return () => document.removeEventListener('mousedown', onClick)
  }, [menuFor])

  const stats = useMemo(() => {
    const now = Date.now()
    const total = users.length
    const activeThisMonth = users.filter((u) => u.lastLoginAt && now - new Date(u.lastLoginAt).getTime() <= 30 * DAY_MS).length
    const newThisWeek = users.filter((u) => now - new Date(u.createdAt).getTime() <= 7 * DAY_MS).length
    const suspended = users.filter((u) => u.isBlocked).length
    const pct = (n: number) => (total === 0 ? '0%' : `${((n / total) * 100).toFixed(n / total < 0.1 ? 2 : 1)}%`)
    return { total, activeThisMonth, newThisWeek, suspended, pct }
  }, [users])

  const filtered = useMemo(
    () =>
      users.filter((u) => {
        if (roleFilter === 'pending' ? !(u.role === 'devotee' && u.isDevotee === false) : roleFilter !== 'all' && u.role !== roleFilter) return false
        if (statusFilter !== 'all' && userStatus(u) !== statusFilter) return false
        return true
      }),
    [users, roleFilter, statusFilter],
  )

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const currentPage = Math.min(page, totalPages)
  const pageItems = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)
  const rangeStart = filtered.length === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1
  const rangeEnd = Math.min(currentPage * PAGE_SIZE, filtered.length)
  // The admin's own account can never be chosen for deletion.
  const selectable = (u: AdminUser) => u.id !== currentUser?.id
  const pageSelectable = pageItems.filter(selectable)
  const allOnPageSelected = pageSelectable.length > 0 && pageSelectable.every((u) => selected.has(u.id))
  const someOnPageSelected = pageSelectable.some((u) => selected.has(u.id))
  const allFiltered = filtered.filter(selectable)
  const allFilteredSelected = allFiltered.length > 0 && allFiltered.every((u) => selected.has(u.id))
  const selectedUsers = users.filter((u) => selected.has(u.id))

  function toggleSelected(id: string) {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function togglePage() {
    setSelected((prev) => {
      const next = new Set(prev)
      pageSelectable.forEach((u) => (allOnPageSelected ? next.delete(u.id) : next.add(u.id)))
      return next
    })
  }

  function replaceUser(updated: AdminUser) {
    setUsers((prev) => prev.map((u) => (u.id === updated.id ? { ...u, ...updated, lastLoginAt: u.lastLoginAt } : u)))
  }

  async function toggleBlocked(target: AdminUser) {
    setMenuFor(null)
    try {
      replaceUser(await setUserBlocked(target.id, !target.isBlocked))
    } catch (err) {
      alert(apiErrorMessage(err, 'Failed to update this user.'))
    }
  }

  async function confirmDelete() {
    if (!userToDelete) return
    setIsDeleting(true)
    try {
      await deleteUser(userToDelete.id)
      setUsers((prev) => prev.filter((x) => x.id !== userToDelete.id))
      setSelected((prev) => {
        const next = new Set(prev)
        next.delete(userToDelete.id)
        return next
      })
      setNotice(`${userToDelete.fullName} was deleted and signed out.`)
      setUserToDelete(null)
    } catch (err) {
      alert(apiErrorMessage(err, 'Failed to delete this user.'))
    } finally {
      setIsDeleting(false)
    }
  }

  function selectAllFiltered() {
    setSelected(new Set(allFiltered.map((u) => u.id)))
  }

  async function confirmBulkDelete() {
    const ids = selectedUsers.filter(selectable).map((u) => u.id)
    if (ids.length === 0) return
    setIsDeleting(true)
    try {
      const { deleted } = await deleteUsers(ids)
      const gone = new Set(deleted)
      setUsers((prev) => prev.filter((x) => !gone.has(x.id)))
      setSelected(new Set())
      setBulkDeleteOpen(false)
      const missed = ids.length - deleted.length
      setNotice(
        `${deleted.length.toLocaleString('en-IN')} account${deleted.length === 1 ? '' : 's'} deleted and signed out.` +
          (missed > 0 ? ` ${missed} could not be deleted (already removed).` : ''),
      )
    } catch (err) {
      alert(apiErrorMessage(err, 'Failed to delete the selected users.'))
    } finally {
      setIsDeleting(false)
    }
  }

  function exportUsers() {
    const rows = selected.size > 0 ? users.filter((u) => selected.has(u.id)) : filtered
    const blob = new Blob([usersToCsv(rows)], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'users.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

  if (isLoading) return <Loader label="Loading users…" />
  if (error) return <p className="text-sm text-red-600">{error}</p>

  const tabs = (
    <div className="flex w-fit gap-1 rounded-lg border border-card-border-alt bg-white p-1" role="tablist">
      {([['users', 'Users'], ['deleted', 'Deleted users'], ['designated', 'Deleted designated members']] as const).map(([key, label]) => (
        <button
          key={key}
          type="button"
          role="tab"
          aria-selected={view === key}
          onClick={() => setView(key)}
          className={`rounded-md px-5 py-2 text-[13px] font-semibold ${view === key ? 'bg-maroon text-white' : 'text-body hover:bg-search-bg'}`}
        >
          {label}
        </button>
      ))}
    </div>
  )

  if (view !== 'users') {
    return (
      <div className="flex flex-col gap-6">
        {tabs}
        <DeletedUsers key={view} designated={view === 'designated'} />
      </div>
    )
  }

  const selectClass =
    'appearance-none rounded-md border border-card-border-alt bg-[#f7f5ee] py-2 pl-3 pr-8 text-[13px] text-heading focus:border-orange focus:outline-none'

  return (
    <div className="flex flex-col gap-6">
      {tabs}
      <MembershipEmailsBanner />
      <div className="grid grid-cols-2 divide-card-border-alt rounded-xl border border-card-border-alt bg-white lg:grid-cols-4 lg:divide-x">
        <StatCard label="users" value={stats.total.toLocaleString('en-IN')} trend={`${stats.newThisWeek.toLocaleString('en-IN')} new this week`} icon={User} iconBg="bg-orange" />
        <StatCard
          label="active this month"
          value={stats.activeThisMonth.toLocaleString('en-IN')}
          trend={`${stats.total === 0 ? '0' : ((stats.activeThisMonth / stats.total) * 100).toFixed(1)}% engagement rate`}
          icon={MessageSquare}
          iconBg="bg-maroon"
        />
        <StatCard
          label="new this week"
          value={stats.newThisWeek.toLocaleString('en-IN')}
          trend={`${stats.pct(stats.newThisWeek)} of total directory`}
          icon={Home}
          iconBg="bg-orange"
        />
        <StatCard
          label="suspended"
          value={stats.suspended.toLocaleString('en-IN')}
          trend={`${stats.pct(stats.suspended)} of total directory`}
          trendTone="bad"
          icon={Shield}
          iconBg="bg-maroon"
        />
      </div>

      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="relative">
            <select
              value={roleFilter}
              onChange={(e) => {
                setRoleFilter(e.target.value as 'all' | 'pending' | UserRole)
                setPage(1)
              }}
              className={selectClass}
            >
              <option value="all">Role: All Roles</option>
              {(Object.keys(roleLabel) as UserRole[]).map((key) => (
                <option key={key} value={key}>
                  Role: {roleLabel[key]}
                </option>
              ))}
              <option value="pending">Devotee: fee not paid yet</option>
            </select>
            <ChevronDown size={12} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted" />
          </div>
          <div className="relative">
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as 'all' | UserStatus)
                setPage(1)
              }}
              className={selectClass}
            >
              <option value="all">Status: All Statuses</option>
              <option value="active">Status: Active</option>
              <option value="suspended">Status: Suspended</option>
              <option value="unverified">Status: Unverified</option>
            </select>
            <ChevronDown size={12} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted" />
          </div>
        </div>

        <div className="flex items-center gap-3">
          <Link to="/users/new" className="rounded-lg bg-orange px-4 py-2.5 text-[13px] font-semibold text-white transition-opacity hover:opacity-90">
            Add User
          </Link>
          <button
            type="button"
            onClick={exportUsers}
            className="rounded-lg border border-card-border-alt bg-white px-4 py-2.5 text-[13px] font-semibold text-heading hover:bg-search-bg"
          >
            Export Users
          </button>
        </div>
      </div>

      {notice && (
        <div role="status" className="flex items-center justify-between rounded-lg border border-[#bfe3c8] bg-[#f0faf2] px-4 py-2.5 text-[13px] text-[#1f6b33]">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice(null)} className="font-semibold hover:underline">
            Dismiss
          </button>
        </div>
      )}

      {selected.size > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-orange/40 bg-[#fff7ea] px-4 py-2.5">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-heading">
            <span className="font-semibold">{selected.size.toLocaleString('en-IN')} selected</span>
            {!allFilteredSelected && (
              <button type="button" onClick={selectAllFiltered} className="font-semibold text-orange hover:underline">
                Select all {allFiltered.length.toLocaleString('en-IN')} users{roleFilter !== 'all' || statusFilter !== 'all' ? ' in this filter' : ''}
              </button>
            )}
            <button type="button" onClick={() => setSelected(new Set())} className="text-muted hover:underline">
              Clear selection
            </button>
          </div>
          <button
            type="button"
            onClick={() => setBulkDeleteOpen(true)}
            className="flex items-center gap-2 rounded-lg bg-[#ef4444] px-4 py-2 text-[13px] font-semibold text-white transition-opacity hover:opacity-90"
          >
            <Trash2 size={14} />
            {allFilteredSelected && selected.size > 1 ? 'Delete all' : 'Delete selected'} ({selected.size.toLocaleString('en-IN')})
          </button>
        </div>
      )}

      <div className="w-full rounded-xl border border-card-border-alt bg-white">
        <div className="flex items-center rounded-md bg-[#faf6ee] px-6 py-3">
          <div className="flex w-10 shrink-0 items-center">
            <TickBox
              state={allOnPageSelected ? 'on' : someOnPageSelected ? 'some' : 'off'}
              onToggle={togglePage}
              label={allOnPageSelected ? 'Unselect everyone on this page' : 'Select everyone on this page'}
              disabled={pageSelectable.length === 0}
            />
          </div>
          <p className="min-w-0 flex-1 text-[13px] font-semibold text-[#666]">USER NAME</p>
          <p className="w-[200px] shrink-0 text-[13px] font-semibold text-[#666]">EMAIL</p>
          <p className="w-[115px] shrink-0 text-[13px] font-semibold text-[#666]">PHONE</p>
          <p className="w-[100px] shrink-0 text-[13px] font-semibold text-[#666]">ROLE</p>
          <p className="w-[105px] shrink-0 text-[13px] font-semibold text-[#666]">JOINED DATE</p>
          <p className="w-[105px] shrink-0 text-[13px] font-semibold text-[#666]">LAST ACTIVE</p>
          <p className="w-[100px] shrink-0 text-[13px] font-semibold text-[#666]">STATUS</p>
          <p className="w-[100px] shrink-0 text-right text-[13px] font-semibold text-[#666]">ACTIONS</p>
        </div>

        {pageItems.length === 0 ? (
          <p className="px-6 py-10 text-center text-sm text-muted">No users match these filters.</p>
        ) : (
          pageItems.map((u) => (
            <div
              key={u.id}
              role="link"
              tabIndex={0}
              title="Open this person's profile"
              onClick={(e) => !(e.target as HTMLElement).closest('button, a, input') && navigate(`/users/${u.id}`)}
              onKeyDown={(e) => e.key === 'Enter' && !(e.target as HTMLElement).closest('button, a, input') && navigate(`/users/${u.id}`)}
              className="flex cursor-pointer items-center border-b border-card-border-alt px-6 py-3 transition-colors hover:bg-[#fffbf3] focus:bg-[#fffbf3] focus:outline-none"
            >
              <div className="flex w-10 shrink-0 items-center">
                <TickBox
                  state={selected.has(u.id) ? 'on' : 'off'}
                  onToggle={() => toggleSelected(u.id)}
                  label={selectable(u) ? `Select ${u.fullName}` : 'Your own account cannot be selected'}
                  disabled={!selectable(u)}
                />
              </div>
              <div className="flex min-w-0 flex-1 items-center gap-3 pr-3">
                <Avatar name={u.fullName} url={u.avatarUrl} />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-heading">{u.fullName}</p>
                  {u.membershipId && (
                    <p className="truncate text-[11px] font-semibold text-maroon" title="Membership ID">
                      <span className="font-mono tracking-wide">{u.membershipId}</span>
                    </p>
                  )}
                  {referrals.get(u.id) && (
                    <p className="truncate text-[11px] text-muted">
                      <span className="font-mono tracking-wide">{referrals.get(u.id)!.code}</span> · {referrals.get(u.id)!.points.toLocaleString('en-IN')} points
                    </p>
                  )}
                  {u.tags && u.tags.length > 0 && (
                    <div className="mt-1 flex flex-wrap gap-1">
                      {u.tags.map((t) => (
                        <span key={t.kind + t.label} className="max-w-full truncate rounded-full bg-[#fdf1dc] px-2 py-0.5 text-[10px] font-semibold text-[#8a4b12]">
                          {t.label}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
              <p className="w-[200px] shrink-0 truncate pr-3 text-sm text-[#444]">{u.email}</p>
              <p className="w-[115px] shrink-0 text-sm text-[#444]">{u.mobile}</p>
              <p className={`w-[100px] shrink-0 text-sm ${standingLabel(u) === 'Fee pending' ? 'font-semibold text-[#b45309]' : 'text-heading'}`}>{standingLabel(u)}</p>
              <p className="w-[105px] shrink-0 text-sm text-[#666]">{formatDate(u.createdAt)}</p>
              <p className="w-[105px] shrink-0 text-sm text-[#666]">{formatLastActive(u.lastLoginAt)}</p>
              <div className="w-[100px] shrink-0">
                <UserStatusBadge status={userStatus(u)} />
              </div>
              <div className="relative flex w-[100px] shrink-0 items-center justify-end gap-2">
                <Link to={`/users/${u.id}/edit`} title="Edit user" className="flex size-7 items-center justify-center rounded-md border border-card-border-alt bg-[#fcfaf2] text-orange hover:bg-white">
                  <SquarePen size={14} />
                </Link>
                <button
                  type="button"
                  onClick={() => setUserToDelete(u)}
                  disabled={u.id === currentUser?.id}
                  title={u.id === currentUser?.id ? 'You cannot delete your own account' : 'Delete user'}
                  className="flex size-7 items-center justify-center rounded-md border border-card-border-alt bg-[#fcfaf2] text-[#ef4444] hover:bg-white disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Trash2 size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => setMenuFor(menuFor === u.id ? null : u.id)}
                  title="More actions"
                  className="flex size-7 items-center justify-center rounded-md border border-card-border-alt bg-[#fcfaf2] text-maroon hover:bg-white"
                >
                  <MoreHorizontal size={14} />
                </button>
                {menuFor === u.id && (
                  <div
                    ref={menuRef}
                    className="absolute right-0 top-9 z-10 w-40 overflow-hidden rounded-lg border border-card-border-alt bg-white py-1 shadow-lg"
                  >
                    <button
                      type="button"
                      disabled={u.id === currentUser?.id}
                      onClick={() => toggleBlocked(u)}
                      className="block w-full px-3 py-2 text-left text-[13px] text-heading hover:bg-search-bg disabled:cursor-not-allowed disabled:opacity-50"
                      title={u.id === currentUser?.id ? 'You cannot suspend your own account' : undefined}
                    >
                      {u.isBlocked ? 'Reactivate account' : 'Suspend account'}
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))
        )}

        <div className="flex items-center justify-between px-6 py-4">
          <p className="text-sm text-[#999]">
            {filtered.length === 0 ? 'No users found' : `Showing ${rangeStart}-${rangeEnd} of ${filtered.length.toLocaleString('en-IN')} users`}
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={currentPage === 1}
              onClick={() => setPage(currentPage - 1)}
              className="rounded-md border border-card-border-alt px-3 py-1.5 text-[13px] font-semibold text-[#444] hover:bg-search-bg disabled:opacity-50"
            >
              Previous
            </button>
            <div className="flex items-center gap-1">
              {pageList(currentPage, totalPages).map((p, i) =>
                p === 'gap' ? (
                  <span key={`gap-${i}`} className="px-1 text-[13px] text-[#999]">
                    ...
                  </span>
                ) : (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPage(p)}
                    className={`rounded-md px-3 py-1.5 text-[13px] ${p === currentPage ? 'bg-orange font-bold text-white' : 'font-medium text-[#666] hover:bg-search-bg'}`}
                  >
                    {p}
                  </button>
                ),
              )}
            </div>
            <button
              type="button"
              disabled={currentPage === totalPages}
              onClick={() => setPage(currentPage + 1)}
              className="rounded-md border border-card-border-alt px-3 py-1.5 text-[13px] font-semibold text-[#444] hover:bg-search-bg disabled:opacity-50"
            >
              Next
            </button>
          </div>
        </div>
      </div>


      {bulkDeleteOpen && (
        <DeleteUserDialog
          count={selected.size}
          userName={
            selectedUsers
              .slice(0, 3)
              .map((u) => u.fullName)
              .join(', ') + (selectedUsers.length > 3 ? ` and ${selectedUsers.length - 3} more` : '')
          }
          isDeleting={isDeleting}
          onConfirm={confirmBulkDelete}
          onCancel={() => setBulkDeleteOpen(false)}
        />
      )}

      {userToDelete && (
        <DeleteUserDialog
          userName={userToDelete.fullName}
          isDeleting={isDeleting}
          onConfirm={confirmDelete}
          onCancel={() => setUserToDelete(null)}
        />
      )}
    </div>
  )
}
