import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, Check, Copy, Eye, EyeOff, Image as ImageIcon, Loader2, IdCard, Plus, Search, UserRoundPlus, X } from 'lucide-react'
import { apiErrorMessage } from '../../api/client'
import { fetchRoleForms, fetchRolePeople, saveRoleForm, sendRoleForm, type Question, type RoleForm } from '../../api/roleManager'
import { fetchCustomRoles, type CustomRoleRequest } from '../../api/roleRequests'
import { QuestionBuilder } from '../../components/roles/QuestionBuilder'
import { Loader } from '../../components/ui/Loader'
import { useToast } from '../../components/ui/Toast'
import { useAuth } from '../../context/AuthContext'
import { DEFAULT_SHOWCASE, ROLE_GROUPS, ROLE_ICONS, ROLE_THEMES, SHOWCASE_PARTS, roleIcon, roleTheme, type RoleGroup, type Showcase } from '../../lib/roleLook'

/**
 * Role Manager: every role a person can take in "Upgrade profile" (Singer, Musician, Temple, Sound ...), in one place. For each
 * the team sets its names, icon and colour theme, the kinds people choose from (Bhajan singer, Kirtan singer ...), the form
 * they fill, and what an approved profile shows on the website. A role someone asks for that is not in the list waits at the
 * top, to be made into a role in one click.
 */

const input = 'block w-full rounded-lg border border-card-border bg-white px-3 py-2 text-[13px] text-heading focus:border-orange focus:outline-none'

/** The questions a new role starts with. Their kinds, events, gallery, links, playlist and achievements are asked after these
 * on their own (see the Public page tab), so a form does not need questions for them. */
const STARTER: Question[] = [
  { type: 'section', label: 'About you' },
  { type: 'text', label: 'Display or stage name', required: true, half: true },
  { type: 'city', label: 'City', required: true, half: true },
  { type: 'state', label: 'State', required: true, half: true },
  { type: 'choice', label: 'Years of experience', half: true, options: ['0-1 Years', '1-3 Years', '3-5 Years', '5-10 Years', '10+ Years'] },
  { type: 'textarea', label: 'About your work', required: true, placeholder: 'Your journey, your training, what inspires you' },
  { type: 'photo', label: 'Profile photo', required: true },
  { type: 'section', label: 'Agreement' },
  { type: 'checkbox', label: 'I confirm these details are true and may be shown on Shyam Jagat once approved.', required: true },
]

const TABS = [
  ['basics', 'Basics'],
  ['look', 'Icon & colours'],
  ['kinds', 'Kinds'],
  ['form', 'Form'],
  ['page', 'Public page'],
] as const
type Tab = (typeof TABS)[number][0]

const groupOf = (f: RoleForm): RoleGroup => f.role_group ?? (f.artist_group === false ? 'places' : 'artists')
const questionCount = (f: RoleForm) => f.fields.filter((q) => q.type !== 'section').length

export function RoleManager() {
  const { user } = useAuth()
  const canEdit = user?.admin?.superAdmin !== false
  const toast = useToast()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const [roles, setRoles] = useState<RoleForm[] | null>(null)
  const [people, setPeople] = useState<Record<string, { approved: number; pending: number }>>({})
  const [asked, setAsked] = useState<CustomRoleRequest[]>([])
  const [error, setError] = useState('')
  const [group, setGroup] = useState<RoleGroup | ''>('')
  const [search, setSearch] = useState('')
  const [draft, setDraft] = useState<RoleForm | null>(null)
  const [forRequest, setForRequest] = useState<CustomRoleRequest | { id: string; role: string } | null>(null)

  const load = useCallback(() => {
    fetchRoleForms()
      .then((list) => setRoles(list))
      .catch((e) => setError(apiErrorMessage(e, 'Could not load the roles.')))
    fetchRolePeople()
      .then(setPeople)
      .catch(() => setPeople({}))
    fetchCustomRoles('pending')
      .then((list) => setAsked(list.filter((r) => !r.submission && !r.assignedFormId)))
      .catch(() => setAsked([]))
  }, [])
  useEffect(load, [load])

  const blank = useCallback(
    (name = ''): RoleForm => {
      const starter = roles?.find((r) => r.name === 'Singer')?.fields
      return {
        name,
        name_hi: '',
        description: '',
        position: (roles?.length ?? 0) + 1,
        active: true,
        role_group: 'artists',
        icon: 'star',
        theme: 'saffron',
        subtypes: [],
        showcase: { ...DEFAULT_SHOWCASE },
        fields: starter?.length ? starter : STARTER,
      }
    },
    [roles],
  )

  // opened from Verification for a role someone asked for (?request=…&role=…)
  useEffect(() => {
    const requestId = params.get('request')
    const role = params.get('role')
    if (!roles || !requestId || !role || draft) return
    const existing = roles.find((r) => r.name.toLowerCase() === role.toLowerCase())
    setForRequest({ id: requestId, role })
    setDraft(existing ?? blank(role))
  }, [params, roles, draft, blank])

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase()
    return (roles ?? []).filter((r) => (!group || groupOf(r) === group) && (!q || [r.name, r.name_hi ?? '', ...(r.subtypes ?? [])].some((v) => v.toLowerCase().includes(q))))
  }, [roles, group, search])

  function close() {
    setDraft(null)
    setForRequest(null)
    if (params.get('request')) setParams({}, { replace: true })
  }

  async function saved(role: RoleForm) {
    setRoles((list) => [...(list ?? []).filter((r) => r.id !== role.id), role].sort((a, b) => a.position - b.position || a.name.localeCompare(b.name)))
    if (forRequest && role.active && role.id) {
      try {
        await sendRoleForm(forRequest.id, role.id)
        toast.success(`Role saved, and its form was sent to the person who asked for ${forRequest.role}.`)
        setAsked((list) => list.filter((r) => r.id !== forRequest.id))
      } catch (e) {
        toast.error(apiErrorMessage(e, 'The role was saved, but its form could not be sent.'))
      }
      close()
      if (params.get('request')) navigate('/verification')
      return
    }
    toast.success('Role saved.')
    close()
  }

  async function toggle(role: RoleForm) {
    try {
      const next = await saveRoleForm({ ...role, active: !role.active })
      setRoles((list) => list?.map((r) => (r.id === next.id ? next : r)) ?? null)
      toast.success(next.active ? `${next.name} is shown in Upgrade profile.` : `${next.name} is hidden from Upgrade profile.`)
    } catch (e) {
      toast.error(apiErrorMessage(e, 'Could not change it.'))
    }
  }

  if (error && !roles) return <p className="text-sm text-red-600">{error}</p>
  if (!roles) return <Loader label="Loading roles…" />

  if (draft) return <RoleEditor key={draft.id ?? 'new'} role={draft} forRequest={forRequest?.role} canEdit={canEdit} onClose={close} onSaved={saved} />

  const count = (g: RoleGroup | '') => roles.filter((r) => !g || groupOf(r) === g).length

  return (
    <div className="flex flex-col gap-5">
      <section className="flex flex-wrap items-center gap-4 rounded-2xl border border-card-border-alt bg-gradient-to-r from-[#fff7ec] via-white to-[#f7f0ff] p-5">
        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-orange text-white shadow">
          <IdCard size={20} />
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-xl font-bold text-maroon">Role Manager</h1>
          <p className="text-[13px] text-body">
            The roles people can take in <b>Upgrade profile</b>. Set each role’s icon and colours, its kinds, its form, and what an approved profile shows on the website.
          </p>
        </div>
        {canEdit && (
          <button type="button" onClick={() => setDraft(blank())} className="flex items-center gap-2 rounded-lg bg-orange px-4 py-2.5 text-[13px] font-semibold text-white shadow-sm hover:opacity-90">
            <Plus size={15} /> New role
          </button>
        )}
      </section>

      {canEdit && asked.length > 0 && (
        <section className="rounded-2xl border border-[#f1d58a] bg-[#fffaf0] p-4">
          <p className="flex items-center gap-2 text-[13px] font-semibold text-[#7a5300]">
            <UserRoundPlus size={16} /> {asked.length === 1 ? 'One person asked for a role that is not in the list' : `${asked.length} people asked for roles that are not in the list`}
          </p>
          <ul className="mt-3 flex flex-wrap gap-2">
            {asked.map((r) => (
              <li key={r.id} className="flex items-center gap-3 rounded-xl border border-[#f1d58a] bg-white py-2 pl-3 pr-2 text-[12px]">
                <span className="min-w-0">
                  <b className="text-heading">{r.role}</b>
                  <span className="block text-muted">{r.fullName}</span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const existing = roles.find((x) => x.name.toLowerCase() === r.role.toLowerCase())
                    setForRequest(r)
                    setDraft(existing ?? blank(r.role))
                  }}
                  className="rounded-lg bg-orange px-3 py-1.5 font-semibold text-white hover:opacity-90"
                >
                  Make it a role
                </button>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[11px] text-[#8a6b2a]">Making it a role sends its form to them. You can also approve or decline them under Verification.</p>
        </section>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {([['', 'All roles'], ...ROLE_GROUPS.map((g) => [g.key, g.label])] as [RoleGroup | '', string][]).map(([key, label]) => (
          <button key={key || 'all'} type="button" onClick={() => setGroup(key)} className={`rounded-full border px-3.5 py-1.5 text-[12px] font-semibold ${group === key ? 'border-orange bg-orange text-white' : 'border-card-border-alt bg-white text-heading hover:border-orange'}`}>
            {label} <span className="opacity-70">{count(key)}</span>
          </button>
        ))}
        <label className="ml-auto flex w-60 items-center gap-2 rounded-lg border border-card-border-alt bg-white px-3 py-2">
          <Search size={14} className="text-muted" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Find a role or kind…" className="w-full bg-transparent text-[13px] focus:outline-none" />
        </label>
      </div>

      {shown.length === 0 ? (
        <p className="rounded-xl border border-dashed border-card-border-alt bg-white p-10 text-center text-[13px] text-muted">No roles here yet.</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {shown.map((r) => (
            <RoleCard
              key={r.id}
              role={r}
              people={r.id ? people[r.id] : undefined}
              canEdit={canEdit}
              onEdit={() => setDraft(r)}
              onCopy={() => setDraft({ ...r, id: undefined, revision: undefined, category: null, name: `${r.name} (copy)`, active: false, position: roles.length + 1 })}
              onToggle={() => toggle(r)}
            />
          ))}
        </div>
      )}
    </div>
  )
}

function RoleCard({ role, people, canEdit, onEdit, onCopy, onToggle }: { role: RoleForm; people?: { approved: number; pending: number }; canEdit: boolean; onEdit: () => void; onCopy: () => void; onToggle: () => void }) {
  const theme = roleTheme(role.theme)
  const Icon = roleIcon(role.icon, role.name)
  const kinds = role.subtypes ?? []
  const group = ROLE_GROUPS.find((g) => g.key === groupOf(role))
  return (
    <article className={`group flex flex-col overflow-hidden rounded-2xl border border-card-border-alt bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-lg ${role.active ? '' : 'opacity-70'}`}>
      <button type="button" onClick={onEdit} disabled={!canEdit} className="relative flex h-28 items-end gap-3 overflow-hidden p-4 text-left" style={{ background: `linear-gradient(135deg, ${theme.from}, ${theme.to})`, color: theme.ink }}>
        <span aria-hidden className="absolute -right-6 -top-8 h-32 w-32 rounded-full opacity-30 blur-2xl" style={{ background: theme.accent }} />
        <span className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-white/25 bg-white/15 shadow-lg backdrop-blur" style={{ color: theme.accent }}>
          <Icon size={24} />
        </span>
        <span className="relative min-w-0">
          <span className="block truncate font-display text-lg font-bold leading-tight">{role.name}</span>
          {role.name_hi && <span className="block truncate text-[13px] opacity-80">{role.name_hi}</span>}
        </span>
        <span className={`absolute right-3 top-3 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${role.active ? 'bg-[#22c55e] text-white' : 'bg-black/40 text-white'}`}>{role.active ? 'Shown' : 'Hidden'}</span>
      </button>
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          <span className="rounded-md bg-page px-2 py-0.5 font-semibold text-heading">{group?.label}</span>
          <span className="text-muted">{role.fields.length ? `${questionCount(role)} questions` : 'Signup steps'}</span>
          <span className="text-muted">·</span>
          <span className="text-muted">{theme.name}</span>
        </div>
        <div className="flex min-h-[26px] flex-wrap gap-1.5">
          {kinds.length === 0 ? (
            <span className="text-[11px] text-muted">No kinds yet</span>
          ) : (
            <>
              {kinds.slice(0, 4).map((k) => (
                <span key={k} className="rounded-full border px-2 py-0.5 text-[11px] text-heading" style={{ borderColor: `${theme.accent}66`, background: `${theme.accent}14` }}>
                  {k}
                </span>
              ))}
              {kinds.length > 4 && <span className="rounded-full bg-page px-2 py-0.5 text-[11px] text-muted">+{kinds.length - 4}</span>}
            </>
          )}
        </div>
        <div className="mt-auto flex items-center gap-2 border-t border-card-border-alt pt-3 text-[12px]">
          <span className="text-heading">
            <b>{people?.approved ?? 0}</b> approved
          </span>
          {(people?.pending ?? 0) > 0 && <span className="rounded-full bg-[#fff4dc] px-2 py-0.5 font-semibold text-[#8a5a00]">{people?.pending} waiting</span>}
          {canEdit && (
            <span className="ml-auto flex items-center gap-1">
              <button type="button" title={role.active ? 'Hide from Upgrade profile' : 'Show in Upgrade profile'} onClick={onToggle} className="rounded-lg p-1.5 text-muted hover:bg-page hover:text-heading">
                {role.active ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
              <button type="button" title="Copy as a new role" onClick={onCopy} className="rounded-lg p-1.5 text-muted hover:bg-page hover:text-heading">
                <Copy size={15} />
              </button>
              <button type="button" onClick={onEdit} className="rounded-lg border border-card-border-alt px-3 py-1 font-semibold text-heading hover:border-orange">
                Edit
              </button>
            </span>
          )}
        </div>
      </div>
    </article>
  )
}

function RoleEditor({ role, forRequest, canEdit, onClose, onSaved }: { role: RoleForm; forRequest?: string; canEdit: boolean; onClose: () => void; onSaved: (r: RoleForm) => void }) {
  const [draft, setDraft] = useState<RoleForm>({ ...role, subtypes: role.subtypes ?? [], showcase: { ...DEFAULT_SHOWCASE, ...(role.showcase ?? {}) }, role_group: groupOf(role) })
  const [tab, setTab] = useState<Tab>('basics')
  const [kind, setKind] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const set = (change: Partial<RoleForm>) => setDraft((d) => ({ ...d, ...change }))
  const setShow = (change: Partial<Showcase>) => setDraft((d) => ({ ...d, showcase: { ...(d.showcase ?? DEFAULT_SHOWCASE), ...change } }))
  const theme = roleTheme(draft.theme)
  const show = draft.showcase ?? DEFAULT_SHOWCASE
  const kinds = draft.subtypes ?? []
  const legacy = Boolean(role.category) && (role.revision ?? 1) === 1

  function addKind() {
    const k = kind.trim()
    if (!k) return
    if (kinds.some((x) => x.toLowerCase() === k.toLowerCase())) return setError(`“${k}” is already there.`)
    set({ subtypes: [...kinds, k] })
    setKind('')
    setError('')
  }

  async function save() {
    setError('')
    if (draft.name.trim().length < 2) {
      setTab('basics')
      return setError('Give the role a name.')
    }
    const fields = draft.fields.map((f) => ({ ...f, label: f.label.trim(), options: f.options?.map((o) => o.trim()).filter(Boolean) }))
    const bad = fields.find((f) => !f.label) ?? fields.find((f) => (f.type === 'choice' || f.type === 'checks') && ((f.options?.length ?? 0) < 2 || new Set(f.options).size !== f.options?.length))
    if (bad) {
      setTab('form')
      return setError(bad.label ? `Give “${bad.label}” at least two different choices.` : 'Every step and question needs a name.')
    }
    if ((!draft.category || fields.length) && !fields.some((f) => f.type !== 'section')) {
      setTab('form')
      return setError('Add at least one question to the form.')
    }
    setBusy(true)
    try {
      onSaved(await saveRoleForm({ ...draft, name: draft.name.trim(), fields }))
    } catch (e) {
      setError(apiErrorMessage(e, 'Could not save the role.'))
    } finally {
      setBusy(false)
    }
  }

  const Icon = roleIcon(draft.icon, draft.name)

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={onClose} className="flex items-center gap-1.5 rounded-lg border border-card-border-alt bg-white px-3 py-2 text-[13px] font-semibold text-heading hover:border-orange">
          <ArrowLeft size={15} /> All roles
        </button>
        <h1 className="font-display text-xl font-bold text-maroon">{role.id ? `Edit ${role.name}` : 'New role'}</h1>
        {forRequest && <span className="rounded-full bg-[#fff4dc] px-3 py-1 text-[12px] font-semibold text-[#8a5a00]">Asked for by a member: {forRequest}</span>}
      </div>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-card-border-alt bg-white">
          <nav className="flex gap-1 overflow-x-auto border-b border-card-border-alt px-3" aria-label="Role settings">
            {TABS.map(([key, label], i) => (
              <button key={key} type="button" onClick={() => setTab(key)} className={`flex shrink-0 items-center gap-2 border-b-2 px-3 py-3 text-[13px] font-semibold ${tab === key ? 'text-heading' : 'border-transparent text-muted hover:text-heading'}`} style={tab === key ? { borderColor: theme.accent } : undefined}>
                <span className="flex h-5 w-5 items-center justify-center rounded-full text-[10px] text-white" style={{ background: tab === key ? theme.accent : '#c9bfb2' }}>
                  {i + 1}
                </span>
                {label}
              </button>
            ))}
          </nav>

          <fieldset disabled={!canEdit || busy} className="min-w-0 p-5">
            {tab === 'basics' && (
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="flex flex-col gap-1 text-[12px] font-semibold text-heading">
                  Role name *
                  <input maxLength={80} className={input} value={draft.name} onChange={(e) => set({ name: e.target.value })} placeholder="e.g. Singer" />
                </label>
                <label className="flex flex-col gap-1 text-[12px] font-semibold text-heading">
                  Name in Hindi
                  <input maxLength={80} className={input} value={draft.name_hi ?? ''} onChange={(e) => set({ name_hi: e.target.value })} placeholder="e.g. गायक" />
                </label>
                <label className="flex flex-col gap-1 text-[12px] font-semibold text-heading sm:col-span-2">
                  One line about it (shown in Upgrade profile)
                  <textarea rows={2} maxLength={500} className={input} value={draft.description} onChange={(e) => set({ description: e.target.value })} placeholder="e.g. Share your voice and your bhajans with devotees." />
                </label>
                <div className="sm:col-span-2">
                  <p className="mb-1.5 text-[12px] font-semibold text-heading">Where it is listed</p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {ROLE_GROUPS.map((g) => (
                      <button key={g.key} type="button" onClick={() => set({ role_group: g.key })} className={`rounded-xl border p-3 text-left ${draft.role_group === g.key ? 'border-orange bg-[#fff7ec]' : 'border-card-border-alt hover:border-orange'}`}>
                        <span className="flex items-center gap-2 text-[13px] font-semibold text-heading">
                          {draft.role_group === g.key && <Check size={14} className="text-orange" />}
                          {g.label}
                        </span>
                        <span className="text-[11px] text-muted">{g.hint}</span>
                      </button>
                    ))}
                  </div>
                </div>
                <label className="flex items-center gap-2 text-[13px] text-heading">
                  <input type="checkbox" className="h-4 w-4 accent-orange" checked={draft.active} onChange={(e) => set({ active: e.target.checked })} />
                  Show it in Upgrade profile
                </label>
                <label className="flex items-center gap-2 text-[12px] font-semibold text-heading">
                  Order in the list
                  <input type="number" min={0} max={9999} className={`${input} w-24`} value={draft.position} onChange={(e) => set({ position: Number(e.target.value) || 0 })} />
                </label>
              </div>
            )}

            {tab === 'look' && (
              <div className="flex flex-col gap-5">
                <div>
                  <p className="mb-2 text-[12px] font-semibold text-heading">Icon</p>
                  <div className="grid grid-cols-6 gap-2 sm:grid-cols-10">
                    {Object.entries(ROLE_ICONS).map(([key, { icon: I, label }]) => (
                      <button key={key} type="button" title={label} onClick={() => set({ icon: key })} className={`flex aspect-square flex-col items-center justify-center gap-1 rounded-xl border text-[9px] ${draft.icon === key ? 'text-white shadow' : 'border-card-border-alt text-heading hover:border-orange'}`} style={draft.icon === key ? { background: theme.accent, borderColor: theme.accent } : undefined}>
                        <I size={18} />
                        <span className="truncate">{label}</span>
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="mb-2 text-[12px] font-semibold text-heading">Colour theme</p>
                  <p className="mb-2 text-[11px] text-muted">Used for their form, their page on the website and their profile once approved.</p>
                  <div className="grid gap-2 sm:grid-cols-3">
                    {Object.entries(ROLE_THEMES).map(([key, t]) => (
                      <button key={key} type="button" onClick={() => set({ theme: key })} className={`overflow-hidden rounded-xl border text-left ${draft.theme === key ? 'ring-2 ring-offset-2' : 'border-card-border-alt hover:border-orange'}`} style={draft.theme === key ? ({ '--tw-ring-color': t.accent } as React.CSSProperties) : undefined}>
                        <span className="relative block h-14" style={{ background: `linear-gradient(135deg, ${t.from}, ${t.to})` }}>
                          <span className="absolute bottom-2 right-2 h-5 w-5 rounded-full border-2 border-white/70" style={{ background: t.accent }} />
                        </span>
                        <span className="block px-3 py-2">
                          <span className="block text-[12px] font-semibold text-heading">{t.name}</span>
                          <span className="block text-[11px] text-muted">{t.hint}</span>
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {tab === 'kinds' && (
              <div className="flex flex-col gap-4">
                <p className="text-[13px] text-body">
                  The kinds of <b>{draft.name || 'this role'}</b> a person can choose, one or more. They show as tags on their profile, and people can filter by them on the website.
                </p>
                <div className="flex gap-2">
                  <input
                    className={input}
                    maxLength={60}
                    value={kind}
                    onChange={(e) => setKind(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault()
                        addKind()
                      }
                    }}
                    placeholder={draft.name === 'Singer' ? 'e.g. Bhajan singer' : 'Type a kind and press Enter'}
                  />
                  <button type="button" onClick={addKind} disabled={!kind.trim() || kinds.length >= 30} className="shrink-0 rounded-lg px-4 text-[13px] font-semibold text-white disabled:opacity-40" style={{ background: theme.accent }}>
                    Add
                  </button>
                </div>
                {kinds.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-card-border-alt p-6 text-center text-[12px] text-muted">No kinds yet. Without kinds, people only choose the role.</p>
                ) : (
                  <ul className="flex flex-wrap gap-2">
                    {kinds.map((k, i) => (
                      <li key={k} className="flex items-center gap-1 rounded-full border py-1 pl-3 pr-1 text-[12px] font-semibold text-heading" style={{ borderColor: `${theme.accent}77`, background: `${theme.accent}14` }}>
                        {k}
                        <button type="button" title="Move left" disabled={!i} onClick={() => set({ subtypes: kinds.map((x, j) => (j === i - 1 ? k : j === i ? kinds[i - 1] : x)) })} className="rounded-full px-1 text-muted hover:text-heading disabled:opacity-30">
                          ‹
                        </button>
                        <button type="button" title={`Remove ${k}`} onClick={() => set({ subtypes: kinds.filter((x) => x !== k) })} className="rounded-full p-0.5 text-muted hover:bg-white hover:text-red-600">
                          <X size={13} />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            {tab === 'form' && (
              <div className="flex flex-col gap-3">
                {legacy && (
                  <p className="rounded-xl bg-[#fff7ec] p-3 text-[12px] text-[#8a5a00]">
                    People register as {role.name} with the signup steps for now. When you save a change to these questions, {role.name} uses this form instead.
                  </p>
                )}
                <p className="rounded-xl bg-page p-3 text-[12px] text-body">
                  People answer these questions first. After them they are asked, on their own steps, for their <b>kinds</b>, <b>events</b>, <b>gallery</b>, <b>links</b>, <b>playlist</b> and <b>achievements</b>, as switched on in the <b>Public page</b> tab. So there is no need to add questions for those here. Everything is checked by the team before it shows.
                </p>
                <QuestionBuilder fields={draft.fields} onChange={(fields) => set({ fields })} accent={theme.accent} />
              </div>
            )}

            {tab === 'page' && (
              <div className="flex flex-col gap-4">
                <p className="text-[13px] text-body">What an approved {draft.name || 'profile'} shows on the website. Turn a part off to hide it for everyone in this role.</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {SHOWCASE_PARTS.map((p) => (
                    <label key={p.key} className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 ${show[p.key] ? 'bg-white' : 'bg-page'}`} style={show[p.key] ? { borderColor: `${theme.accent}88` } : undefined}>
                      <span className="relative mt-0.5 inline-flex h-5 w-9 shrink-0 items-center">
                        <input type="checkbox" className="peer sr-only" checked={show[p.key]} onChange={(e) => setShow({ [p.key]: e.target.checked })} />
                        <span className="absolute inset-0 rounded-full bg-[#d8cfc4] transition" style={show[p.key] ? { background: theme.accent } : undefined} />
                        <span className={`absolute h-4 w-4 rounded-full bg-white shadow transition ${show[p.key] ? 'left-[18px]' : 'left-0.5'}`} />
                      </span>
                      <span>
                        <span className="block text-[13px] font-semibold text-heading">{p.label}</span>
                        <span className="block text-[11px] text-muted">{p.hint}</span>
                      </span>
                    </label>
                  ))}
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="flex flex-col gap-1 text-[12px] font-semibold text-heading">
                    Photos each person may add
                    <input type="number" min={0} max={12} className={input} value={show.photos} onChange={(e) => setShow({ photos: Math.min(12, Math.max(0, Number(e.target.value) || 0)) })} />
                  </label>
                  <label className="flex flex-col gap-1 text-[12px] font-semibold text-heading">
                    Videos each person may add
                    <input type="number" min={0} max={6} className={input} value={show.clips} onChange={(e) => setShow({ clips: Math.min(6, Math.max(0, Number(e.target.value) || 0)) })} />
                  </label>
                </div>
              </div>
            )}
          </fieldset>

          <footer className="sticky bottom-0 flex flex-wrap items-center gap-3 border-t border-card-border-alt bg-white px-5 py-3">
            {error && <p role="alert" className="text-[12px] text-red-600">{error}</p>}
            <button type="button" onClick={onClose} className="ml-auto rounded-lg border border-card-border-alt px-4 py-2 text-[13px] font-semibold text-heading hover:bg-page">
              Cancel
            </button>
            {canEdit && (
              <button type="button" onClick={save} disabled={busy} className="flex items-center gap-2 rounded-lg px-5 py-2 text-[13px] font-semibold text-white shadow-sm disabled:opacity-60" style={{ background: theme.accent, color: theme.dark ? '#1a1206' : '#fff' }}>
                {busy && <Loader2 size={14} className="animate-spin" />}
                {forRequest && draft.active ? 'Save and send the form' : 'Save role'}
              </button>
            )}
          </footer>
        </div>

        {/* what people will see, as it is changed */}
        <aside className="sticky top-4 flex flex-col gap-3">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">Preview on the website</p>
          <div className="overflow-hidden rounded-2xl shadow-xl" style={{ background: `linear-gradient(160deg, ${theme.from}, ${theme.to})`, color: theme.ink }}>
            <div className="relative h-40 overflow-hidden">
              <span aria-hidden className="absolute -left-10 top-6 h-40 w-40 rounded-full opacity-40 blur-3xl" style={{ background: theme.accent }} />
              <span aria-hidden className="absolute -right-8 -top-10 h-36 w-36 rounded-full opacity-25 blur-2xl" style={{ background: theme.accent }} />
              <span className="absolute left-4 top-4 flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-widest backdrop-blur" style={{ color: theme.accent }}>
                <Icon size={12} /> {draft.name || 'Role'}
              </span>
              <span className="absolute bottom-3 left-4 flex h-16 w-16 items-center justify-center rounded-2xl border-2 bg-white/10 backdrop-blur" style={{ borderColor: theme.accent }}>
                <ImageIcon size={22} className="opacity-60" />
              </span>
            </div>
            <div className="flex flex-col gap-2 px-4 pb-4">
              <p className="font-display text-xl font-bold">Their name</p>
              <div className="flex flex-wrap gap-1.5">
                {(kinds.length ? kinds.slice(0, 3) : ['Their kind']).map((k) => (
                  <span key={k} className="rounded-full border border-white/20 bg-white/10 px-2 py-0.5 text-[10px] backdrop-blur">
                    {k}
                  </span>
                ))}
              </div>
              <div className="mt-1 grid grid-cols-3 gap-1.5">
                {[show.events && 'Events', show.gallery && 'Gallery', show.videos && 'Videos', show.socials && 'Links', show.playlist && 'Playlist', show.achievements && 'Awards'].filter(Boolean).map((p) => (
                  <span key={p as string} className="rounded-lg border border-white/15 bg-white/10 px-2 py-2 text-center text-[10px] font-semibold backdrop-blur">
                    {p}
                  </span>
                ))}
              </div>
              <span className="mt-1 w-fit rounded-full px-3 py-1.5 text-[11px] font-bold" style={{ background: theme.accent, color: theme.dark ? '#1a1206' : '#fff' }}>
                View profile
              </span>
            </div>
          </div>
          {!show.listed && <p className="rounded-lg bg-page p-2 text-[11px] text-muted">Not listed: approved people in this role do not appear on the website.</p>}
        </aside>
      </div>
    </div>
  )
}
