import { useCallback, useEffect, useMemo, useState } from 'react'
import { ExternalLink, Eye, EyeOff, Heart, Inbox, Loader2, Search, Share2, UserPlus, X } from 'lucide-react'
import { fetchArtistReactions, fetchArtistStats, type ArtistReaction, type ArtistStats } from '../../api/artistLikes'
import { addArtist, fetchArtistDirectory, setArtistListed, type DirectoryArtist } from '../../api/roleRequests'
import { fetchRoleForms, type RoleForm } from '../../api/roleManager'
import { fetchUsers } from '../../api/users'
import type { AdminUser } from '../../types/api'
import { roleIcon } from '../../lib/roleLook'

const SITE = ((import.meta.env.VITE_SITE_URL as string | undefined) || 'https://shyamjagat.com').replace(/\/+$/, '')
const errorText = (e: unknown) => (e as { response?: { data?: { message?: string } } })?.response?.data?.message ?? (e instanceof Error ? e.message : 'Something went wrong.')

/**
 * The website's Artists page as the team runs it: everyone who can be on it, with a button to take each one off the page or
 * put them back, and "Add an artist" to give an existing account an approved artist role.
 */
export function ArtistDirectoryManager() {
  const [rows, setRows] = useState<DirectoryArtist[] | null>(null)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [busy, setBusy] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const [note, setNote] = useState('')
  const [stats, setStats] = useState<Record<string, ArtistStats>>({})
  const [mostLiked, setMostLiked] = useState(true)
  const [who, setWho] = useState<DirectoryArtist | null>(null)

  const load = useCallback(async () => {
    try {
      setRows(await fetchArtistDirectory())
      setError('')
      // the numbers come from a newer part of the server: without it the list still shows
      fetchArtistStats().then(setStats).catch(() => setStats({}))
    } catch (e) {
      setError(errorText(e))
    }
  }, [])
  useEffect(() => void load(), [load])

  async function toggle(a: DirectoryArtist) {
    if (a.listed && !window.confirm(`Remove ${a.name} from the website’s Artists page? Their account and registration stay; you can show them again any time.`)) return
    setBusy(a.id)
    try {
      const res = await setArtistListed(a.id, !a.listed)
      setRows((list) => list?.map((r) => (r.id === a.id ? { ...r, listed: res.data.listed } : r)) ?? null)
      setNote(res.message ?? '')
    } catch (e) {
      setNote(errorText(e))
    } finally {
      setBusy(null)
    }
  }

  const q = query.trim().toLowerCase()
  const zero: ArtistStats = { likes: 0, memberLikes: 0, shares: 0, enquiries: 0, lastLikeAt: null }
  const statOf = (id: string) => stats[id] ?? zero
  const shown = (rows ?? [])
    .filter((a) => !q || [a.name, a.role, a.place].join(' ').toLowerCase().includes(q))
    .sort((a, b) => (mostLiked ? statOf(b.id).likes - statOf(a.id).likes : 0))
  const onPage = (rows ?? []).filter((a) => a.listed && a.roleListed).length

  return (
    <section className="rounded-xl border border-card-border-alt bg-white">
      <header className="flex flex-wrap items-center gap-3 border-b border-card-border-alt px-5 py-4">
        <div className="min-w-0 flex-1">
          <h2 className="font-semibold text-heading">On the website’s Artists page</h2>
          <p className="text-[12.5px] text-muted">{rows ? `${onPage} shown of ${rows.length}. Remove anyone from the page or show them again, and add an artist from an existing account.` : 'Loading…'}</p>
        </div>
        <label className="relative">
          <Search size={15} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search name, role, city" className="h-9 w-56 rounded-lg border border-card-border-alt pl-8 pr-3 text-[13px] focus:border-orange focus:outline-none" />
        </label>
        <button type="button" onClick={() => setMostLiked((m) => !m)} aria-pressed={mostLiked} className={`flex items-center gap-1.5 rounded-lg border px-3 py-2 text-[13px] font-semibold ${mostLiked ? 'border-pink-200 bg-pink-50 text-pink-700' : 'border-card-border-alt text-body'}`}>
          <Heart size={14} /> Most liked first
        </button>
        <button type="button" onClick={() => setAdding(true)} className="flex items-center gap-1.5 rounded-lg bg-orange px-3.5 py-2 text-[13px] font-semibold text-white">
          <UserPlus size={15} /> Add an artist
        </button>
      </header>
      {note && <p className="border-b border-card-border-alt bg-[#fff8ec] px-5 py-2 text-[12.5px] text-[#8a5a00]">{note}</p>}
      {error && (
        <p className="px-5 py-6 text-[13px] text-red-700">
          {error}{' '}
          <button type="button" onClick={load} className="underline">Try again</button>
        </p>
      )}
      {!rows && !error && (
        <div className="flex justify-center py-8"><Loader2 className="animate-spin text-orange" size={22} /></div>
      )}
      {rows && (
        <ul className="max-h-[420px] divide-y divide-card-border-alt overflow-auto">
          {shown.map((a) => {
            const visible = a.listed && a.roleListed
            return (
              <li key={a.id} className={`flex items-center gap-3 px-5 py-3 ${visible ? '' : 'bg-[#faf7f4]'}`}>
                {a.photo ? (
                  <img src={a.photo} alt="" className={`h-11 w-11 shrink-0 rounded-full object-cover ${visible ? '' : 'opacity-50 grayscale'}`} />
                ) : (
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#f4efe9] text-[13px] font-bold text-maroon">{a.name.slice(0, 1)}</span>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px] font-semibold text-heading">
                    {a.name}
                    {a.addedByTeam && <span className="ml-2 rounded-full bg-[#eef4ff] px-2 py-0.5 text-[10.5px] font-semibold text-[#1d4ed8]">Added by the team</span>}
                    {!a.listed && <span className="ml-2 rounded-full bg-red-50 px-2 py-0.5 text-[10.5px] font-semibold text-red-700">Removed</span>}
                  </p>
                  <p className="truncate text-[12.5px] text-muted">{[a.role, a.place, a.source === 'registration' ? 'Signup registration' : 'Role Manager role'].filter(Boolean).join(' · ')}</p>
                  {!a.roleListed && <p className="text-[11.5px] text-[#8a5a00]">Their role is switched off the Artists page in the Role Manager.</p>}
                </div>
                <button type="button" onClick={() => setWho(a)} title="See who liked and shared this page" className="flex items-center gap-3 rounded-lg border border-card-border-alt px-3 py-1.5 text-[12.5px] font-semibold text-body hover:border-pink-200 hover:bg-pink-50">
                  <span className="flex items-center gap-1 text-pink-600"><Heart size={14} fill="currentColor" /> {statOf(a.id).likes}</span>
                  <span className="flex items-center gap-1"><Share2 size={14} /> {statOf(a.id).shares}</span>
                  <span className="flex items-center gap-1"><Inbox size={14} /> {statOf(a.id).enquiries}</span>
                  <span className="text-orange max-sm:hidden">Who liked</span>
                </button>
                <a href={`${SITE}/artists/${a.id}`} target="_blank" rel="noopener noreferrer" title="Open their page" className="rounded-lg p-2 text-muted hover:bg-[#f4efe9] hover:text-heading">
                  <ExternalLink size={16} />
                </a>
                <button
                  type="button"
                  disabled={busy === a.id}
                  onClick={() => toggle(a)}
                  className={`flex w-[118px] items-center justify-center gap-1.5 rounded-lg border px-3 py-1.5 text-[12.5px] font-semibold disabled:opacity-60 ${a.listed ? 'border-red-200 text-red-700 hover:bg-red-50' : 'border-green-200 text-green-700 hover:bg-green-50'}`}
                >
                  {busy === a.id ? <Loader2 size={14} className="animate-spin" /> : a.listed ? <EyeOff size={14} /> : <Eye size={14} />}
                  {a.listed ? 'Remove' : 'Show again'}
                </button>
              </li>
            )
          })}
          {!shown.length && <li className="px-5 py-6 text-center text-[13px] text-muted">{rows.length ? 'No artist matches.' : 'No artists yet.'}</li>}
        </ul>
      )}
      {who && <WhoLiked artist={who} stats={statOf(who.id)} onClose={() => setWho(null)} />}
      {adding && (
        <AddArtist
          onClose={() => setAdding(false)}
          onAdded={(message) => {
            setAdding(false)
            setNote(message)
            void load()
          }}
        />
      )}
    </section>
  )
}

const when = (iso: string) => new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })

/** Who liked one artist's page, and who shared it: a signed-in person by name, a visitor by the address and place. */
function WhoLiked({ artist, stats, onClose }: { artist: DirectoryArtist; stats: ArtistStats; onClose: () => void }) {
  const [data, setData] = useState<{ likes: ArtistReaction[]; shares: ArtistReaction[] } | null>(null)
  const [error, setError] = useState('')
  const [tab, setTab] = useState<'likes' | 'shares'>('likes')
  const [find, setFind] = useState('')
  useEffect(() => {
    fetchArtistReactions(artist.id)
      .then(setData)
      // the server not updated yet: say so, instead of "Route not found"
      .catch((e) => setError(/route not found/i.test(errorText(e)) ? 'The server does not have this list yet. It comes with the next backend update (run the deploy on the server).' : errorText(e)))
  }, [artist.id])
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', esc)
    return () => document.removeEventListener('keydown', esc)
  }, [onClose])
  const list = (data?.[tab] ?? []).filter((r) => !find.trim() || [r.name, r.email, r.mobile, r.ip, r.place].join(' ').toLowerCase().includes(find.trim().toLowerCase()))
  const members = (data?.[tab] ?? []).filter((r) => r.signedIn).length

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={`Who liked ${artist.name}`} className="flex max-h-[90vh] w-full max-w-[720px] flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        <header className="flex items-start gap-3 border-b border-card-border-alt px-5 py-4">
          <div className="min-w-0 flex-1">
            <h3 className="font-semibold text-heading">{artist.name}</h3>
            <p className="text-[12.5px] text-muted">{`${stats.likes} likes (${stats.memberLikes} signed in) · ${stats.shares} shares · ${stats.enquiries} booking requests`}</p>
          </div>
          <a href={`${SITE}/artists/${artist.id}`} target="_blank" rel="noopener noreferrer" className="rounded-lg p-2 text-muted hover:bg-[#f4efe9] hover:text-heading" title="Open their page"><ExternalLink size={16} /></a>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-lg p-2 text-muted hover:bg-[#f4efe9]"><X size={16} /></button>
        </header>
        <div className="flex flex-wrap items-center gap-2 border-b border-card-border-alt px-5 py-3">
          {(['likes', 'shares'] as const).map((t) => (
            <button key={t} type="button" onClick={() => setTab(t)} className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[13px] font-semibold ${tab === t ? 'bg-orange text-white' : 'text-body hover:bg-[#f4efe9]'}`}>
              {t === 'likes' ? <Heart size={14} /> : <Share2 size={14} />} {t === 'likes' ? `Likes (${data?.likes.length ?? stats.likes})` : `Shares (${data?.shares.length ?? stats.shares})`}
            </button>
          ))}
          <input value={find} onChange={(e) => setFind(e.target.value)} placeholder="Search name, mobile, IP, place" className="ml-auto h-8 w-56 rounded-lg border border-card-border-alt px-3 text-[13px] focus:border-orange focus:outline-none" />
        </div>
        {data && <p className="bg-[#faf7f4] px-5 py-2 text-[12px] text-muted">{`${members} signed in · ${(data[tab].length) - members} visitors (shown with the address and place they came from)`}</p>}
        <div className="min-h-0 flex-1 overflow-auto">
          {error && <p className="px-5 py-6 text-[13px] text-red-700">{error}</p>}
          {!data && !error && <div className="flex justify-center py-8"><Loader2 className="animate-spin text-orange" size={22} /></div>}
          {data && (
            <table className="w-full text-left text-[13px]">
              <thead className="sticky top-0 bg-white text-[11.5px] uppercase tracking-wide text-muted">
                <tr>
                  <th className="px-5 py-2 font-semibold">Who</th>
                  <th className="px-3 py-2 font-semibold">Contact</th>
                  <th className="px-3 py-2 font-semibold">Place / IP</th>
                  <th className="px-5 py-2 font-semibold">When</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-card-border-alt">
                {list.map((r) => (
                  <tr key={r.id} className="align-top">
                    <td className="px-5 py-2.5">
                      <p className="font-semibold text-heading">{r.name}</p>
                      <span className={`mt-0.5 inline-block rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${r.signedIn ? 'bg-green-50 text-green-700' : 'bg-[#f4efe9] text-muted'}`}>{r.signedIn ? 'Signed in' : 'Visitor'}</span>
                      {r.how && <span className="ml-1 text-[11px] text-muted">{r.how === 'app' ? 'Share sheet' : 'Copied link'}</span>}
                    </td>
                    <td className="px-3 py-2.5 text-body">{[r.mobile, r.email].filter(Boolean).join(' · ') || '—'}</td>
                    <td className="px-3 py-2.5 text-body">
                      <p>{r.place ?? '—'}</p>
                      {r.ip && <p className="font-mono text-[11.5px] text-muted">{r.ip}</p>}
                    </td>
                    <td className="whitespace-nowrap px-5 py-2.5 text-muted">{when(r.at)}</td>
                  </tr>
                ))}
                {!list.length && <tr><td colSpan={4} className="px-5 py-8 text-center text-muted">{find ? 'No one matches.' : tab === 'likes' ? 'No likes yet.' : 'No shares yet.'}</td></tr>}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  )
}

function AddArtist({ onClose, onAdded }: { onClose: () => void; onAdded: (message: string) => void }) {
  const [users, setUsers] = useState<AdminUser[] | null>(null)
  const [roles, setRoles] = useState<RoleForm[] | null>(null)
  const [find, setFind] = useState('')
  const [person, setPerson] = useState<AdminUser | null>(null)
  const [formId, setFormId] = useState('')
  const [kinds, setKinds] = useState<string[]>([])
  const [tagline, setTagline] = useState('')
  const [shareMedia, setShareMedia] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    fetchUsers().then(setUsers).catch((e) => setError(errorText(e)))
    fetchRoleForms()
      .then((list) => setRoles(list.filter((r) => r.active && r.id && (r.role_group ? r.role_group === 'artists' || r.role_group === 'services' : r.artist_group !== false))))
      .catch((e) => setError(errorText(e)))
  }, [])

  const role = roles?.find((r) => r.id === formId)
  const matches = useMemo(() => {
    const q = find.trim().toLowerCase()
    if (!users || q.length < 2) return []
    return users.filter((u) => !u.isBlocked && [u.fullName, u.email, u.mobile].join(' ').toLowerCase().includes(q)).slice(0, 8)
  }, [users, find])

  async function save() {
    if (!person || !formId) return
    setSaving(true)
    setError('')
    try {
      const res = await addArtist({ userId: person.id, formId, kinds, tagline: tagline.trim() || undefined, shareMedia })
      onAdded(res.message ?? `${person.fullName} is now on the Artists page.`)
    } catch (e) {
      setError(errorText(e))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label="Add an artist" className="flex max-h-[90vh] w-full max-w-[520px] flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        <header className="flex items-center justify-between border-b border-card-border-alt px-5 py-4">
          <h2 className="font-semibold text-heading">Add an artist</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="text-muted hover:text-heading"><X size={20} /></button>
        </header>
        <div className="flex flex-col gap-4 overflow-auto px-5 py-4 text-[13px]">
          <div>
            <p className="mb-1.5 font-semibold text-heading">1. Their account</p>
            {person ? (
              <div className="flex items-center gap-3 rounded-lg border border-card-border-alt px-3 py-2">
                {person.avatarUrl ? <img src={person.avatarUrl} alt="" className="h-9 w-9 rounded-full object-cover" /> : <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#f4efe9] font-bold text-maroon">{person.fullName.slice(0, 1)}</span>}
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-heading">{person.fullName}</p>
                  <p className="truncate text-muted">{person.email}</p>
                </div>
                <button type="button" onClick={() => setPerson(null)} className="text-[12px] font-semibold text-orange">Change</button>
              </div>
            ) : (
              <>
                <input value={find} onChange={(e) => setFind(e.target.value)} placeholder={users ? 'Type a name, email or mobile' : 'Loading accounts…'} className="h-10 w-full rounded-lg border border-card-border-alt px-3 focus:border-orange focus:outline-none" />
                {matches.length > 0 && (
                  <ul className="mt-1 divide-y divide-card-border-alt rounded-lg border border-card-border-alt">
                    {matches.map((u) => (
                      <li key={u.id}>
                        <button type="button" onClick={() => setPerson(u)} className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-[#faf7f4]">
                          <span className="min-w-0 flex-1 truncate font-semibold text-heading">{u.fullName}</span>
                          <span className="truncate text-muted">{u.email}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                <p className="mt-1 text-[11.5px] text-muted">The artist needs an account. To make one, use Users → Add user first.</p>
              </>
            )}
          </div>

          <div>
            <p className="mb-1.5 font-semibold text-heading">2. Their role</p>
            <div className="grid grid-cols-2 gap-2">
              {(roles ?? []).map((r) => {
                const Icon = roleIcon(r.icon, r.name)
                return (
                  <button key={r.id} type="button" onClick={() => { setFormId(r.id!); setKinds([]) }} className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-left ${formId === r.id ? 'border-orange bg-[#fff4e6]' : 'border-card-border-alt hover:bg-[#faf7f4]'}`}>
                    <Icon size={16} className="shrink-0 text-orange" />
                    <span className="truncate font-semibold text-heading">{r.name}</span>
                  </button>
                )
              })}
              {roles && !roles.length && <p className="col-span-2 text-muted">No active artist roles. Add one in the Role Manager.</p>}
            </div>
          </div>

          {role && (role.subtypes ?? []).length > 0 && (
            <div>
              <p className="mb-1.5 font-semibold text-heading">3. Their kinds</p>
              <div className="flex flex-wrap gap-1.5">
                {(role.subtypes ?? []).map((k) => {
                  const on = kinds.includes(k)
                  return (
                    <button key={k} type="button" onClick={() => setKinds((list) => (on ? list.filter((x) => x !== k) : [...list, k]))} className={`rounded-full border px-3 py-1 text-[12.5px] font-semibold ${on ? 'border-orange bg-orange text-white' : 'border-card-border-alt text-body'}`}>
                      {k}
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          <label className="block">
            <span className="mb-1.5 block font-semibold text-heading">The line under their name (optional)</span>
            <input value={tagline} maxLength={120} onChange={(e) => setTagline(e.target.value)} placeholder="Bhajan singer, kirtan and live jagran performer" className="h-10 w-full rounded-lg border border-card-border-alt px-3 focus:border-orange focus:outline-none" />
          </label>
          <label className="flex items-start gap-2">
            <input type="checkbox" checked={shareMedia} onChange={(e) => setShareMedia(e.target.checked)} className="mt-0.5" />
            <span className="text-body">They agreed that their photos and videos show on their page.</span>
          </label>
          <p className="rounded-lg bg-[#faf7f4] px-3 py-2 text-[12px] text-muted">They get a notification and add their photos, events and links from My artist page; those changes come to Role Requests for approval.</p>
          {error && <p className="text-[12.5px] text-red-700">{error}</p>}
        </div>
        <footer className="flex justify-end gap-2 border-t border-card-border-alt px-5 py-3">
          <button type="button" onClick={onClose} className="rounded-lg px-4 py-2 text-[13px] font-semibold text-body hover:bg-[#f4efe9]">Cancel</button>
          <button type="button" disabled={!person || !formId || saving} onClick={save} className="flex items-center gap-1.5 rounded-lg bg-orange px-4 py-2 text-[13px] font-semibold text-white disabled:opacity-50">
            {saving && <Loader2 size={14} className="animate-spin" />} Add to the Artists page
          </button>
        </footer>
      </div>
    </div>
  )
}
