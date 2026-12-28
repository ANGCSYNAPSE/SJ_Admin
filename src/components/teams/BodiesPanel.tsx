import { useMemo, useState } from 'react'
import { ChevronRight, Loader2, Pencil, Plus, Search, Trash2, Users } from 'lucide-react'
import { apiErrorMessage } from '../../api/client'
import { createBody, deleteBody, updateBody, bodyPath, TEAM_LABEL, type OrgBody, type TeamKey } from '../../api/teams'
import { useToast } from '../ui/Toast'
import { Combobox } from '../ui/Combobox'

const input = 'w-full rounded-lg border border-card-border bg-white px-3 py-2 text-sm text-heading focus:border-orange focus:outline-none'

/**
 * One team's tree (Management, National or International). Pick a body to see what is under it, add a body under it, or
 * edit, move, switch off or delete it (only when empty); "Members" opens the applications filtered to that body.
 */
export function BodiesPanel({
  team,
  teams,
  bodies,
  bodyTypes,
  onChanged,
  onShowMembers,
}: {
  team: TeamKey
  teams: { key: TeamKey; name: string; rootId: string | null }[]
  bodies: OrgBody[]
  bodyTypes: string[]
  onChanged: () => void
  onShowMembers: (body: OrgBody) => void
}) {
  const toast = useToast()
  const rootId = teams.find((t) => t.key === team)?.rootId ?? null
  const [selectedId, setSelectedId] = useState<string | null>(rootId)
  const [open, setOpen] = useState<Record<string, boolean>>(rootId ? { [rootId]: true } : {})
  const [editing, setEditing] = useState(false)
  const [query, setQuery] = useState('')
  const [busy, setBusy] = useState(false)
  const [childName, setChildName] = useState('')
  // blank = the suggestion: the kind of body that usually comes under this one
  const [childTypeInput, setChildType] = useState('')
  const [edit, setEdit] = useState<Partial<OrgBody> | null>(null)

  const children = useMemo(() => {
    const map = new Map<string | null, OrgBody[]>()
    for (const b of bodies) map.set(b.parentId, [...(map.get(b.parentId) ?? []), b])
    return map
  }, [bodies])

  // members in a body and everything under it
  const totals = useMemo(() => {
    const out = new Map<string, number>()
    const count = (id: string): number => {
      if (out.has(id)) return out.get(id)!
      const own = bodies.find((b) => b.id === id)?.members ?? 0
      const n = own + (children.get(id) ?? []).reduce((s, c) => s + count(c.id), 0)
      out.set(id, n)
      return n
    }
    bodies.forEach((b) => count(b.id))
    return out
  }, [bodies, children])

  const selected = bodies.find((b) => b.id === selectedId) ?? null
  // a union territory is listed with the states
  const kindKey = (type: string) => (type === 'Union Territory' ? 'State' : type)
  const NEXT: Record<string, string> = { Country: 'State', International: 'Country', Management: 'Department', State: 'District', 'Union Territory': 'District', District: 'City', City: 'Locality', Town: 'Locality', Department: 'Department' }
  const typeOptions = useMemo(() => bodyTypes.map((t) => ({ value: t, label: t })), [bodyTypes])
  const childType = childTypeInput || (selected ? NEXT[selected.type] ?? bodyTypes[bodyTypes.indexOf(selected.type) + 1] ?? 'Other' : 'Other')
  const matches = query.trim() ? bodies.filter((b) => b.team === team && b.name.toLowerCase().includes(query.trim().toLowerCase())).slice(0, 30) : []

  const choose = (b: OrgBody) => {
    setSelectedId(b.id)
    setEdit(null)
    setEditing(false)
    setChildType('')
    const path = bodyPath(bodies, b.id)
    // the path opens, and so does each kind-folder on it (States, Departments, ...)
    setOpen((o) => ({ ...o, ...Object.fromEntries(path.flatMap((x) => [[x.id, true], [`${x.parentId}:${kindKey(x.type)}`, true]])) }))
  }

  async function run(work: () => Promise<unknown>, success: string) {
    setBusy(true)
    try {
      await work()
      toast.success(success)
      onChanged()
    } catch (err) {
      toast.error(apiErrorMessage(err, 'That did not work.'))
    } finally {
      setBusy(false)
    }
  }

  const node = (b: OrgBody, depth: number): React.ReactNode => {
    const kids = children.get(b.id) ?? []
    const isOpen = open[b.id] ?? false
    return (
      <li key={b.id}>
        <div
          className={`flex items-center gap-1 rounded-md py-1 pr-2 ${selectedId === b.id ? 'bg-orange/10 text-orange' : 'hover:bg-search-bg'} ${b.isActive ? '' : 'opacity-50'}`}
          style={{ paddingLeft: depth * 14 }}
        >
          <button
            type="button"
            disabled={!kids.length}
            onClick={() => setOpen((o) => ({ ...o, [b.id]: !isOpen }))}
            aria-label={isOpen ? `Close ${b.name}` : `Open ${b.name}`}
            className="flex size-5 shrink-0 items-center justify-center text-muted disabled:opacity-0"
          >
            <ChevronRight size={13} className={`transition-transform ${isOpen ? 'rotate-90' : ''}`} />
          </button>
          <button type="button" onClick={() => choose(b)} title={b.name} className="min-w-0 flex-1 text-left text-[13px] leading-snug font-semibold break-words">
            {b.name}
            {b.type === 'Union Territory' && <span className="ml-1 text-[11px] font-semibold text-muted">(UT)</span>}
          </button>
          {b.type !== 'Union Territory' && <span className="shrink-0 text-[10px] text-muted">{b.type}</span>}
          {totals.get(b.id) ? <span className="ml-1 shrink-0 rounded-full bg-search-bg px-1.5 text-[10px] text-heading">{totals.get(b.id)}</span> : null}
        </div>
        {isOpen && kids.length > 0 && kidsList(b, kids, depth)}
      </li>
    )
  }

  /** The bodies under one body; when they are of more than one kind (States and Union Territories ...) each kind is a folder. */
  const kidsList = (b: OrgBody, kids: OrgBody[], depth: number): React.ReactNode => {
    const kinds = new Map<string, OrgBody[]>()
    // union territories sit in the one States list, A to Z, marked "(UT)"
    for (const k of kids) kinds.set(kindKey(k.type), [...(kinds.get(kindKey(k.type)) ?? []), k])
    const merged = kids.some((k) => k.type === 'Union Territory')
    if (kinds.size < 2 && !merged) return <ul>{kids.map((k) => node(k, depth + 1))}</ul>
    const groups = Array.from(kinds.entries())
      .map(([type, list]) => [type, type === 'State' ? [...list].sort((x, y) => x.name.localeCompare(y.name)) : list] as const)
      .sort(([x], [y]) => (x === 'State' ? -1 : y === 'State' ? 1 : 0))
    return (
      <ul>
        {groups.map(([type, list]) => {
          const id = `${b.id}:${type}`
          const isOpen = open[id] ?? false
          return (
            <li key={type}>
              <button
                type="button"
                onClick={() => setOpen((o) => ({ ...o, [id]: !isOpen }))}
                aria-expanded={isOpen}
                className="flex w-full items-center gap-1 rounded-md py-1 pr-2 text-left hover:bg-search-bg"
                style={{ paddingLeft: (depth + 1) * 14 }}
              >
                <span className="flex size-5 shrink-0 items-center justify-center text-muted">
                  <ChevronRight size={13} className={`transition-transform ${isOpen ? 'rotate-90' : ''}`} />
                </span>
                <span className="min-w-0 flex-1 text-[12px] font-bold tracking-wide text-heading uppercase">{plural(type)}</span>
                <span className="shrink-0 rounded-full bg-orange/10 px-1.5 text-[10px] font-bold text-orange">{list.length}</span>
              </button>
              {isOpen && <ul>{list.map((k) => node(k, depth + 2))}</ul>}
            </li>
          )
        })}
      </ul>
    )
  }

  const moveTargets = selected ? bodies.filter((b) => b.team === selected.team && b.id !== selected.id && !bodyPath(bodies, b.id).some((x) => x.id === selected.id)) : []

  return (
    <div className="grid gap-6 lg:grid-cols-[340px_minmax(0,1fr)]">
      <section className="flex max-h-[70vh] flex-col rounded-2xl border border-card-border-alt bg-white/95">
        <label className="m-3 flex items-center gap-2 rounded-lg border border-card-border bg-search-bg px-3 py-2">
          <Search size={14} className="text-muted" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Find a body" className="w-full bg-transparent text-[13px] focus:outline-none" />
        </label>
        <div className="flex-1 overflow-y-auto px-2 pb-3">
          {matches.length > 0 ? (
            <ul>
              {matches.map((b) => (
                <li key={b.id}>
                  <button type="button" onClick={() => { choose(b); setQuery('') }} className="w-full rounded-md px-2 py-1.5 text-left text-[13px] hover:bg-search-bg">
                    <span className="font-semibold text-heading">{b.name}</span>
                    <span className="block text-[11px] text-muted">{bodyPath(bodies, b.id).map((x) => x.name).join(' / ')}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            (() => {
              const root = bodies.find((b) => b.id === rootId)
              return root ? <ul>{node(root, 0)}</ul> : <p className="px-2 py-4 text-sm text-muted">This team has no bodies yet.</p>
            })()
          )}
        </div>
      </section>

      {selected ? (
        <section className="flex flex-col gap-5 rounded-2xl border border-card-border-alt bg-white/95 p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">{TEAM_LABEL[selected.team]}</p>
              <h2 className="text-xl font-semibold text-heading">{selected.name}</h2>
              <p className="text-[12px] text-muted">
                {bodyPath(bodies, selected.id).map((b) => b.name).join(' / ')} · {selected.type} · {totals.get(selected.id) ?? 0} members
                {selected.isActive ? '' : ' · switched off'}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setEditing((v) => !v)}
                aria-expanded={editing}
                className={`flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold ${editing ? 'border-orange bg-orange/10 text-orange' : 'border-header-border text-heading hover:bg-search-bg'}`}
              >
                <Pencil size={13} /> Edit
              </button>
              <button
                type="button"
                onClick={() => onShowMembers(selected)}
                className="flex items-center gap-1.5 rounded-lg border border-header-border px-3 py-2 text-xs font-semibold text-heading hover:bg-search-bg"
              >
                <Users size={13} /> Members
              </button>
            </div>
          </div>

          {/* edit, opened with the Edit button */}
          {editing && (
          <div className="grid gap-3 rounded-lg bg-search-bg/60 p-4 md:grid-cols-2">
            <label className="flex flex-col gap-1 text-[12px] font-semibold text-heading">
              Name
              <input value={edit?.name ?? selected.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} className={input} />
            </label>
            <label className="flex flex-col gap-1 text-[12px] font-semibold text-heading">
              Type
              <Combobox value={edit?.type ?? selected.type} onChange={(v) => setEdit({ ...edit, type: v })} options={typeOptions} allowCustom placeholder="Kind of body" />
            </label>
            <label className="flex flex-col gap-1 text-[12px] font-semibold text-heading md:col-span-2">
              Description
              <textarea
                rows={2}
                value={edit?.description ?? selected.description ?? ''}
                onChange={(e) => setEdit({ ...edit, description: e.target.value })}
                className={`${input} resize-none`}
              />
            </label>
            {selected.parentId && (
              <label className="flex flex-col gap-1 text-[12px] font-semibold text-heading">
                Comes under
                <Combobox
                  value={edit?.parentId ?? selected.parentId}
                  onChange={(v) => setEdit({ ...edit, parentId: v })}
                  options={moveTargets.map((b) => ({ value: b.id, label: bodyPath(bodies, b.id).map((x) => x.name).join(' / '), hint: b.type }))}
                />
              </label>
            )}
            <label className="flex flex-col gap-1 text-[12px] font-semibold text-heading">
              Order
              <input
                type="number"
                min={0}
                value={edit?.sortOrder ?? selected.sortOrder}
                onChange={(e) => setEdit({ ...edit, sortOrder: Math.max(0, Number(e.target.value) || 0) })}
                className={input}
              />
            </label>
            <div className="flex flex-wrap items-center gap-2 md:col-span-2">
              <button
                type="button"
                disabled={busy || !edit}
                onClick={() => run(() => updateBody(selected.id, edit!).then(() => { setEdit(null); setEditing(false) }), 'Saved.')}
                className="flex items-center gap-2 rounded-lg bg-orange px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
              >
                {busy && <Loader2 size={13} className="animate-spin" />} Save
              </button>
              {selected.parentId && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => run(() => updateBody(selected.id, { isActive: !selected.isActive }), selected.isActive ? 'Switched off.' : 'Switched on.')}
                  className="rounded-lg border border-header-border px-4 py-2 text-sm font-semibold text-heading hover:bg-white"
                >
                  {selected.isActive ? 'Switch off' : 'Switch on'}
                </button>
              )}
              {selected.parentId && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    if (!window.confirm(`Delete ${selected.name}? Only an empty body can be deleted.`)) return
                    void run(async () => {
                      await deleteBody(selected.id)
                      setSelectedId(selected.parentId)
                    }, 'Deleted.')
                  }}
                  className="ml-auto flex items-center gap-1 text-sm font-semibold text-red-600 hover:underline"
                >
                  <Trash2 size={13} /> Delete
                </button>
              )}
            </div>
          </div>
          )}

          {/* add under */}
          <div className="flex flex-col gap-2">
            <p className="text-[13px] font-semibold text-heading">Add a body under {selected.name}</p>
            <div className="flex flex-wrap gap-2">
              <input value={childName} onChange={(e) => setChildName(e.target.value)} placeholder="e.g. Jaipur" className={`${input} max-w-[260px]`} />
              <Combobox value={childType} onChange={setChildType} options={typeOptions} allowCustom placeholder="Kind of body" className="w-[200px]" />
              <button
                type="button"
                disabled={busy || !childName.trim() || !childType.trim()}
                onClick={() =>
                  run(async () => {
                    await createBody({ parentId: selected.id, name: childName.trim(), type: childType.trim() })
                    setChildName('')
                    setOpen((o) => ({ ...o, [selected.id]: true }))
                  }, 'Body added.')
                }
                className="flex items-center gap-1 rounded-lg bg-orange px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
              >
                <Plus size={14} /> Add
              </button>
            </div>
          </div>

          {(children.get(selected.id) ?? []).length > 0 && (
            <div>
              <p className="mb-2 text-[13px] font-semibold text-heading">Under {selected.name}</p>
              <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                {(children.get(selected.id) ?? []).map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => choose(b)}
                    className={`flex items-center justify-between rounded-lg border border-card-border-alt px-3 py-2 text-left hover:border-orange ${b.isActive ? '' : 'opacity-50'}`}
                  >
                    <span>
                      <span className="block text-[13px] font-semibold text-heading">{b.name}</span>
                      <span className="text-[11px] text-muted">
                        {b.type} · {totals.get(b.id) ?? 0} members
                      </span>
                    </span>
                    <ChevronRight size={14} className="text-muted" />
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>
      ) : (
        <p className="text-sm text-muted">Choose a body.</p>
      )}
    </div>
  )
}

const plural = (type: string) => (/y$/i.test(type) ? `${type.slice(0, -1)}ies` : /s$/i.test(type) ? type : `${type}s`)
