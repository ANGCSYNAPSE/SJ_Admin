import { useEffect, useMemo, useState } from 'react'
import { Plus, Search, Trash2 } from 'lucide-react'
import { apiErrorMessage } from '../../api/client'
import { fetchUsers } from '../../api/users'
import { fetchNames, saveLanguages, saveNames, type CertificateSetup, type InLanguages, type Language } from '../../api/certificates'
import type { AdminUser } from '../../types/api'
import { useToast } from '../ui/Toast'

const input = 'w-full rounded-lg border border-card-border bg-white px-3 py-2 text-sm text-heading focus:border-orange focus:outline-none'

/**
 * The languages certificates can be shown in, and how a person's name is written in each. A language needs words in each
 * type (Types tab) before certificates show it; until then they use English.
 */
export function LanguagesPanel({ setup, onChanged }: { setup: CertificateSetup; onChanged: () => void }) {
  const toast = useToast()
  const [list, setList] = useState<Language[]>(setup.languages)
  const [busy, setBusy] = useState(false)

  async function save() {
    setBusy(true)
    try {
      await saveLanguages(list.filter((l) => l.code.trim() && l.name.trim()).map((l) => ({ code: l.code.trim().toLowerCase(), name: l.name.trim() })))
      toast.success('Languages saved.')
      onChanged()
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Could not save the languages.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="grid gap-6 xl:grid-cols-2">
      <section className="flex flex-col gap-4 rounded-xl border border-card-border-alt bg-white p-5">
        <div>
          <p className="text-lg font-semibold text-heading">Languages</p>
          <p className="text-[12px] text-muted">
            A code (such as mr for Marathi or gu for Gujarati) and the name people see. Add the words for each type in the Types tab; a certificate offers a language once its type has words in it.
            The drawing has Devanagari and Latin letters; other scripts use the reader&apos;s own fonts.
          </p>
        </div>
        {list.map((l, i) => (
          <div key={i} className="flex items-center gap-2">
            <input value={l.code} disabled={l.code === 'en' && setup.languages.some((x) => x.code === 'en') && i === 0} onChange={(e) => setList(list.map((x, j) => (j === i ? { ...x, code: e.target.value.slice(0, 8) } : x)))} placeholder="code" className={`${input} w-24`} />
            <input value={l.name} onChange={(e) => setList(list.map((x, j) => (j === i ? { ...x, name: e.target.value.slice(0, 40) } : x)))} placeholder="Name" className={input} />
            {l.code !== 'en' && (
              <button type="button" title="Remove" onClick={() => setList(list.filter((_, j) => j !== i))} className="text-red-500">
                <Trash2 size={14} />
              </button>
            )}
          </div>
        ))}
        <div className="flex justify-between">
          <button type="button" onClick={() => setList([...list, { code: '', name: '' }])} className="flex items-center gap-1 text-xs font-semibold text-orange">
            <Plus size={12} /> Add a language
          </button>
          <button type="button" disabled={busy} onClick={save} className="rounded-lg bg-orange px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
            {busy ? 'Saving…' : 'Save'}
          </button>
        </div>
      </section>
      <PersonNames setup={setup} />
    </div>
  )
}

/** How one person's name is written in each language on their certificates. People can set this themselves in their profile. */
function PersonNames({ setup }: { setup: CertificateSetup }) {
  const toast = useToast()
  const [users, setUsers] = useState<AdminUser[] | null>(null)
  const [search, setSearch] = useState('')
  const [person, setPerson] = useState<AdminUser | null>(null)
  const [names, setNames] = useState<InLanguages | null>(null)
  const [busy, setBusy] = useState(false)
  const others = setup.languages.filter((l) => l.code !== 'en')

  useEffect(() => {
    let cancelled = false
    fetchUsers()
      .then((u) => !cancelled && setUsers(u))
      .catch(() => !cancelled && setUsers([]))
    return () => {
      cancelled = true
    }
  }, [])

  const matches = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q || !users) return []
    return users.filter((u) => [u.fullName, u.email, u.mobile].some((v) => v?.toLowerCase().includes(q))).slice(0, 8)
  }, [search, users])

  async function open(u: AdminUser) {
    setPerson(u)
    setSearch('')
    setNames(null)
    try {
      setNames((await fetchNames(u.id)).names)
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Could not load the names.'))
      setNames({})
    }
  }

  async function save() {
    if (!person || !names) return
    setBusy(true)
    try {
      setNames((await saveNames(person.id, names)).names)
      toast.success('Saved.')
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Could not save.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="flex flex-col gap-4 rounded-xl border border-card-border-alt bg-white p-5">
      <div>
        <p className="text-lg font-semibold text-heading">A person&apos;s name in other languages</p>
        <p className="text-[12px] text-muted">Certificates never spell a name by themselves. Without a saved spelling, a name is shown as it is written in English.</p>
      </div>
      <div className="relative">
        <div className="flex items-center gap-2 rounded-lg border border-card-border px-3">
          <Search size={14} className="text-muted" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name, mobile or email" className="w-full py-2 text-sm focus:outline-none" />
        </div>
        {matches.length > 0 && (
          <ul className="absolute z-10 mt-1 w-full overflow-hidden rounded-lg border border-card-border bg-white shadow-lg">
            {matches.map((u) => (
              <li key={u.id}>
                <button type="button" onClick={() => open(u)} className="flex w-full items-center justify-between px-3 py-2 text-left text-[13px] hover:bg-search-bg">
                  <span className="font-semibold text-heading">{u.fullName}</span>
                  <span className="text-[11px] text-muted">{u.mobile || u.email}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      {person && (
        <div className="flex flex-col gap-3 rounded-lg bg-search-bg p-4">
          <p className="text-sm font-semibold text-heading">{person.fullName}</p>
          {!names ? (
            <p className="text-[12px] text-muted">Loading…</p>
          ) : (
            <>
              {others.map((l) => (
                <label key={l.code} className="flex flex-col gap-1 text-[12px] font-semibold text-heading">
                  In {l.name}
                  <input value={names[l.code] ?? ''} onChange={(e) => setNames({ ...names, [l.code]: e.target.value.slice(0, 150) })} lang={l.code} className={input} />
                </label>
              ))}
              <div className="flex justify-end">
                <button type="button" disabled={busy} onClick={save} className="rounded-lg bg-orange px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
                  {busy ? 'Saving…' : 'Save'}
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </section>
  )
}
