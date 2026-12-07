import { useState } from 'react'
import { ChevronDown, LogOut } from 'lucide-react'
import { NavLink, useLocation } from 'react-router-dom'
import brandLogo from '../../assets/logo-footer.png'
import { useAuth } from '../../context/AuthContext'
import { canSee, navBottom, navGroups, navTop, type NavPage } from './navConfig'
import { usePendingCounts } from './usePendingCounts'
import type { PendingCounts } from '../../api/pending'

const within = (pathname: string, path: string) => pathname === path || pathname.startsWith(`${path}/`)

function Badge({ count }: { count: number }) {
  if (count <= 0) return null
  return (
    <span aria-label={`${count} waiting for approval`} title={`${count} waiting for approval`} className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-red-500 px-1.5 text-[11px] font-bold leading-none text-white shadow-sm">
      {count > 99 ? '99+' : count}
    </span>
  )
}

/** A page that stands on its own: Dashboard and Settings. */
function Single({ entry }: { entry: NavPage }) {
  const Icon = entry.icon
  return (
    <NavLink
      to={entry.path}
      end={entry.path === '/'}
      className={({ isActive }) =>
        `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm transition-colors ${isActive ? 'bg-orange-active font-semibold text-white shadow-md' : 'font-medium text-white/90 hover:bg-white/5'}`
      }
    >
      <Icon size={18} className="shrink-0" />
      {entry.label}
    </NavLink>
  )
}

function Groups({ pathname, pending }: { pathname: string; pending: PendingCounts | null }) {
  const { user } = useAuth()
  // an admin with a role sees only the pages it allows (the server checks every action too)
  const groups = navGroups
    .map((g) => {
      const items = g.items.filter((i) => canSee(user?.admin, i))
      // the hint names what the group holds, so it follows what this admin sees
      return { ...g, items, hint: items.length === g.items.length ? g.hint : items.map((i) => i.label).join(' · ') }
    })
    .filter((g) => g.items.length > 0)
  const current = groups.find((g) => g.items.some((i) => within(pathname, i.path)))?.label ?? null
  // One group is open at a time. Moving to a page opens its group; the admin can open or close any other.
  const [state, setState] = useState({ at: current, open: current })
  const open = state.at === current ? state.open : current
  const countOf = (key?: keyof PendingCounts) => (key && pending ? (pending[key] ?? 0) : 0)

  return (
    <>
      {groups.map((group) => {
        const Icon = group.icon
        const expanded = open === group.label
        const here = current === group.label
        const waiting = group.items.reduce((sum, i) => sum + countOf(i.pending), 0)
        const id = `nav-${group.label.toLowerCase()}`
        return (
          <div key={group.label}>
            <button
              type="button"
              aria-expanded={expanded}
              aria-controls={id}
              onClick={() => setState({ at: current, open: expanded ? null : group.label })}
              className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2 text-left transition-colors hover:bg-white/5 ${expanded ? 'text-white' : 'text-white/90'}`}
            >
              <Icon size={18} className={`shrink-0 ${here ? 'text-[#ffb066]' : ''}`} />
              <span className="min-w-0 flex-1">
                <span className={`block text-sm ${here ? 'font-semibold' : 'font-medium'}`}>{group.label}</span>
                {!expanded && <span className="block text-[10.5px] leading-snug text-sidebar-text-dim">{group.hint}</span>}
              </span>
              {!expanded && <Badge count={waiting} />}
              <ChevronDown size={15} className={`shrink-0 text-sidebar-text-dim transition-transform ${expanded ? 'rotate-180' : ''}`} />
            </button>
            {expanded && (
              <div id={id} className="mt-1 mb-1.5 flex flex-col gap-0.5 rounded-xl bg-white/[0.06] p-1.5">
                {group.items.map((item) => (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    className={({ isActive }) =>
                      `flex items-center justify-between gap-2 rounded-lg py-2 pr-2.5 pl-9 text-[13px] transition-colors ${isActive ? 'bg-orange-active font-semibold text-white shadow' : 'text-white/80 hover:bg-white/10 hover:text-white'}`
                    }
                  >
                    <span className="truncate">{item.label}</span>
                    <Badge count={countOf(item.pending)} />
                  </NavLink>
                ))}
              </div>
            )}
          </div>
        )
      })}
    </>
  )
}

export function Sidebar() {
  const { logout } = useAuth()
  const pending = usePendingCounts()
  const { pathname } = useLocation()

  return (
    <aside className="fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-sidebar-border bg-sidebar">
      <div className="flex justify-center border-b border-sidebar-border px-5 py-2">
        <img src={brandLogo} alt="Shyam Jagat Foundation" className="h-24 w-28 object-cover" />
      </div>

      <nav aria-label="Admin menu" className="flex-1 space-y-0.5 overflow-y-auto px-3 py-3 scrollbar-none">
        <Single entry={navTop} />
        <p className="px-3.5 pt-3 pb-1 text-[10.5px] font-semibold tracking-widest text-sidebar-text-dim">MANAGEMENT</p>
        <Groups pathname={pathname} pending={pending} />
        <div className="!mt-3 border-t border-sidebar-border pt-3">
          <Single entry={navBottom} />
        </div>
      </nav>

      <div className="border-t border-sidebar-border px-3 py-2.5">
        <button type="button" onClick={logout} className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-sidebar-text transition-colors hover:bg-white/5 hover:text-white">
          <LogOut size={18} />
          Logout
        </button>
      </div>
    </aside>
  )
}
