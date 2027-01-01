import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Loader2, Pencil, Plus, ShieldCheck, Trash2 } from 'lucide-react'
import { apiErrorMessage } from '../../api/client'
import { assignRole, deleteRole, fetchRoles, saveRole, type AdminRole, type Permission, type RoleInput, type RolesData } from '../../api/roles'
import { useAuth } from '../../context/AuthContext'
import { Loader } from '../../components/ui/Loader'
import { useToast } from '../../components/ui/Toast'

const input = 'w-full rounded-lg border border-card-border bg-white px-3 py-2 text-sm text-heading focus:border-orange focus:outline-none'

/**
 * Who in the team may do what. An admin without a role is a full admin and may do everything (as every admin did before
 * roles); giving them a role limits them to its permissions. Only full admins change roles, and one always remains.
 */
export function AdminRoles() {
  const toast = useToast()
  const { user, refreshUser } = useAuth()
  const [data, setData] = useState<RolesData | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [editing, setEditing] = useState<AdminRole | 'new' | null>(null)
  const [busy, setBusy] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    fetchRoles()
      .then((d) => !cancelled && setData(d))
      .catch((err) => !cancelled && setError(apiErrorMessage(err, 'Could not load the roles.')))
    return () => {
      cancelled = true
    }
  }, [attempt])

  const groups = useMemo(() => {
    const out = new Map<string, Permission[]>()
    for (const p of data?.permissions ?? []) out.set(p.group, [...(out.get(p.group) ?? []), p])
    return [...out.entries()]
  }, [data])

  async function act(id: string, work: () => Promise<string>) {
    setBusy(id)
    try {
      toast.success(await work())
      setAttempt((n) => n + 1)
      if (id === user?.id) await refreshUser()
    } catch (err) {
      toast.error(apiErrorMessage(err, 'That did not work.'))
    } finally {
      setBusy(null)
    }
  }

  if (error) return <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>
  if (!data) return <Loader label="Loading roles…" />

  const full = data.me.superAdmin
  const label = (key: string) => data.permissions.find((p) => p.key === key)?.label ?? key

  return (
    <div className="flex flex-col gap-6">
      <section className="flex items-start gap-3 rounded-xl border border-card-border-alt bg-white p-5">
        <ShieldCheck size={22} className="mt-0.5 shrink-0 text-orange" />
        <div className="text-[13px] text-body">
          {full ? (
            <p>
              <b className="text-heading">You are a full admin.</b> An admin without a role may do everything. Give an admin a role to limit them to its permissions. The server checks every action, not only the
              menu.
            </p>
          ) : (
            <>
              <p>
                <b className="text-heading">Your role: {data.me.role?.name}.</b> Only a full admin can change roles.
              </p>
              <ul className="mt-1.5 list-disc pl-5">
                {data.me.permissions.map((k) => (
                  <li key={k}>{label(k)}</li>
                ))}
              </ul>
            </>
          )}
        </div>
      </section>

      {full && (
        <p className="flex flex-wrap items-center gap-2 rounded-xl border border-card-border-alt bg-white px-5 py-3 text-[13px] text-body">
          This page sets what each admin may do. The roles people take in Upgrade profile (Singer, Temple, Sound …) are in the Role Manager.
          <Link to="/role-manager" className="ml-auto rounded-lg bg-orange px-3 py-1.5 text-[12px] font-semibold text-white">Open Role Manager</Link>
        </p>
      )}
      {data.accountRoles && data.accountRoles.length > 0 && (
        <section className="flex flex-col rounded-xl border border-card-border-alt bg-white">
          <p className="border-b border-card-border-alt px-5 py-3 font-semibold text-heading">Account roles</p>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-[13px]">
              <thead className="bg-[#faf6ee] text-[11px] uppercase text-[#666]">
                <tr>
                  {['Role', 'Who it is for', 'People'].map((h) => (
                    <th key={h} className="px-4 py-2.5 font-semibold">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.accountRoles.map((r) => (
                  <tr key={r.key} className="border-t border-card-border-alt">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-heading">
                        {r.name}
                        {r.isDefault && <span className="ml-1.5 text-[11px] font-normal text-muted">(new accounts)</span>}
                      </p>
                      <p className="text-[11px] text-muted">{r.nameHi}</p>
                    </td>
                    <td className="px-4 py-3 text-body">{r.description}</td>
                    <td className="px-4 py-3 font-semibold text-heading">{r.people.toLocaleString('en-IN')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section className="flex flex-col rounded-xl border border-card-border-alt bg-white">
        <div className="flex items-center justify-between border-b border-card-border-alt px-5 py-3">
          <p className="font-semibold text-heading">Admins</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-[13px]">
            <thead className="bg-[#faf6ee] text-[11px] uppercase text-[#666]">
              <tr>
                {['Admin', 'Role', ''].map((h) => (
                  <th key={h} className="px-4 py-2.5 font-semibold">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.admins.map((a) => (
                <tr key={a.id} className="border-t border-card-border-alt">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-heading">
                      {a.fullName}
                      {a.id === user?.id && <span className="ml-1.5 text-[11px] font-normal text-muted">(you)</span>}
                    </p>
                    <p className="text-[11px] text-muted">{a.email || a.mobile}</p>
                  </td>
                  <td className="px-4 py-3">
                    {full ? (
                      <select
                        value={a.adminRoleId ?? ''}
                        disabled={busy !== null}
                        onChange={(e) => {
                          const roleId = e.target.value || null
                          if (a.id === user?.id && roleId && !window.confirm('Give yourself a role? You will lose full-admin access, and only another full admin can give it back.')) return
                          void act(a.id, () => assignRole(a.id, roleId))
                        }}
                        className={`${input} max-w-[260px]`}
                      >
                        <option value="">Full admin (everything)</option>
                        {data.roles.map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.name}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <span className="text-heading">{data.roles.find((r) => r.id === a.adminRoleId)?.name ?? 'Full admin'}</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">{busy === a.id && <Loader2 size={14} className="inline animate-spin text-orange" />}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="border-t border-card-border-alt px-5 py-2.5 text-[11px] text-muted">To make someone an admin, change their account type in Users (full admins only). They start as a full admin.</p>
      </section>

      <section className="flex flex-col rounded-xl border border-card-border-alt bg-white">
        <div className="flex items-center justify-between border-b border-card-border-alt px-5 py-3">
          <p className="font-semibold text-heading">Admin roles (what a limited admin may do)</p>
          {full && (
            <button type="button" onClick={() => setEditing('new')} className="flex items-center gap-1.5 rounded-lg bg-orange px-3 py-1.5 text-xs font-semibold text-white">
              <Plus size={13} /> Add a role
            </button>
          )}
        </div>
        <div className="grid gap-3 p-5 md:grid-cols-2">
          {data.roles.map((r) => (
            <article key={r.id} className="flex flex-col gap-2 rounded-lg border border-card-border-alt p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-semibold text-heading">{r.name}</p>
                  <p className="text-[11px] text-muted">
                    {r.holders} admin{r.holders === 1 ? '' : 's'}
                    {r.description ? ` · ${r.description}` : ''}
                  </p>
                </div>
                {full && (
                  <div className="flex gap-2.5">
                    <button type="button" title="Edit" onClick={() => setEditing(r)} className="text-heading">
                      <Pencil size={14} />
                    </button>
                    <button
                      type="button"
                      title="Delete"
                      disabled={busy !== null}
                      onClick={() => window.confirm(`Delete the role “${r.name}”?`) && void act(r.id, () => deleteRole(r.id))}
                      className="text-red-500 disabled:opacity-40"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                )}
              </div>
              <ul className="list-disc pl-5 text-[12px] text-body">
                {r.permissions.map((k) => (
                  <li key={k}>{label(k)}</li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </section>

      {editing && (
        <RoleEditor
          role={editing === 'new' ? null : editing}
          groups={groups}
          onClose={() => setEditing(null)}
          onSave={async (value) => {
            await act(editing === 'new' ? 'new' : editing.id, () => saveRole(editing === 'new' ? null : editing.id, value))
            setEditing(null)
          }}
        />
      )}
    </div>
  )
}

function RoleEditor({ role, groups, onClose, onSave }: { role: AdminRole | null; groups: [string, Permission[]][]; onClose: () => void; onSave: (value: RoleInput) => Promise<void> }) {
  const [name, setName] = useState(role?.name ?? '')
  const [description, setDescription] = useState(role?.description ?? '')
  const [chosen, setChosen] = useState<Set<string>>(new Set(role?.permissions ?? []))
  const [saving, setSaving] = useState(false)
  const toggle = (key: string) => {
    const next = new Set(chosen)
    if (next.has(key)) next.delete(key)
    else next.add(key)
    setChosen(next)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 p-4">
      <div className="my-6 flex w-full max-w-2xl flex-col gap-4 rounded-2xl bg-white p-6 shadow-xl">
        <p className="text-lg font-semibold text-heading">{role ? `Edit “${role.name}”` : 'New role'}</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-[12px] font-semibold text-heading">
            Name
            <input value={name} onChange={(e) => setName(e.target.value.slice(0, 80))} className={input} />
          </label>
          <label className="flex flex-col gap-1 text-[12px] font-semibold text-heading">
            What it is for
            <input value={description} onChange={(e) => setDescription(e.target.value.slice(0, 300))} className={input} />
          </label>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {groups.map(([group, permissions]) => (
            <fieldset key={group} className="flex flex-col gap-1.5 rounded-lg border border-card-border-alt p-3">
              <legend className="px-1 text-[12px] font-semibold text-heading">{group}</legend>
              {permissions.map((p) => (
                <label key={p.key} className="flex items-start gap-2 text-[12.5px] text-body">
                  <input type="checkbox" checked={chosen.has(p.key)} onChange={() => toggle(p.key)} className="mt-0.5 accent-orange" />
                  {p.label}
                </label>
              ))}
            </fieldset>
          ))}
        </div>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-lg px-4 py-2 text-sm font-semibold text-heading hover:bg-search-bg">
            Cancel
          </button>
          <button
            type="button"
            disabled={saving || name.trim().length < 2 || chosen.size === 0}
            onClick={async () => {
              setSaving(true)
              await onSave({ name: name.trim(), description: description.trim() || null, permissions: [...chosen] })
              setSaving(false)
            }}
            className="flex items-center gap-2 rounded-lg bg-orange px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
          >
            {saving && <Loader2 size={13} className="animate-spin" />} Save
          </button>
        </div>
      </div>
    </div>
  )
}
