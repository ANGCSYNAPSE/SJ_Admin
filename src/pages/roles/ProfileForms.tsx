import { useEffect, useState } from 'react'
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react'
import { api, apiErrorMessage } from '../../api/client'
import { useToast } from '../../components/ui/Toast'

const types = {
  section: 'Section heading', text: 'Short answer', textarea: 'Paragraph', email: 'Email', tel: 'Phone',
  number: 'Whole number', date: 'Date', url: 'Website link', choice: 'Single choice', checks: 'Multiple choices',
  checkbox: 'Checkbox', events: 'Event list', photos: 'Photo gallery', videos: 'Video gallery',
}
type Question = { label: string; type: keyof typeof types; help?: string; required?: boolean; options?: string[] }
type ProfileForm = {
  id?: string; revision?: number; category?: string; name: string; description: string
  position: number; active: boolean; fields: Question[]
}
const endpoint = '/admin/roles/profile-forms'
const input = 'block w-full rounded-lg border border-card-border bg-white p-2 text-sm text-heading'
const button = 'rounded-lg border border-card-border px-3 py-2 text-xs font-semibold text-heading hover:border-orange disabled:opacity-40'
const blank = (): Question => ({ label: '', type: 'text' })

export function ProfileForms() {
  const [forms, setForms] = useState<ProfileForm[]>([])
  const [draft, setDraft] = useState<ProfileForm>()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const toast = useToast()
  useEffect(() => {
    api.get(endpoint).then(({ data }) => setForms(data.data)).catch(() => setError('Could not load profile forms. Check that migration 087 has run.'))
  }, [])

  function edit(form: ProfileForm) {
    setError('')
    setDraft(form)
  }

  async function save(form: ProfileForm) {
    const { id, revision, name, description, position, active } = form
    const fields = form.fields.map(field => ({
      ...field,
      options: field.options?.map(option => option.trim()).filter(Boolean),
    }))
    for (const field of fields) {
      if (field.type !== 'choice' && field.type !== 'checks') continue
      const options = field.options ?? []
      if (options.length < 2 || options.length > 50 || new Set(options).size !== options.length) {
        return setError('Enter 2 to 50 distinct choices for ' + field.label)
      }
    }
    if ((!form.category || fields.length) && !fields.some(f => f.type !== 'section')) return setError('Add at least one question.')
    setBusy(true)
    setError('')
    try {
      const response = await api.post(endpoint, { id, revision, name, description, position, active, fields })
      const saved: ProfileForm = response.data.data
      setForms(current => [...current.filter(f => f.id !== saved.id), saved].sort((a, b) => a.position - b.position || a.name.localeCompare(b.name)))
      setDraft(undefined)
      toast.success('Profile form saved.')
    } catch (err) {
      setError(apiErrorMessage(err, 'Could not save this form.'))
    } finally {
      setBusy(false)
    }
  }

  function patch(index: number, changes: Partial<Question>) {
    if (draft) setDraft({ ...draft, fields: draft.fields.map((f, i) => i === index ? { ...f, ...changes } : f) })
  }

  function move(index: number, offset: number) {
    if (!draft) return
    const fields = [...draft.fields]
    const [item] = fields.splice(index, 1)
    fields.splice(index + offset, 0, item)
    setDraft({ ...draft, fields })
  }

  return (
    <section className="rounded-xl border border-card-border-alt bg-white p-5 text-sm text-heading">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-semibold">Upgrade Profile forms</h2>
          <p className="mt-1 text-xs text-muted">Members fill these in. Review their answers under Verification → Profile upgrades.</p>
        </div>
        {!draft && <button className={button} onClick={() => edit({ name: '', description: '', position: forms.length + 1, active: false, fields: [blank()] })}>+ New profile role</button>}
      </div>
      {!draft ? (
        <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {forms.map(form => (
            <button key={form.id} className="rounded-lg border border-card-border p-3 text-left hover:border-orange" onClick={() => edit(form)}>
              <span className="block font-semibold">{form.name}</span>
              <span className="text-xs text-muted">{form.active ? 'Published' : 'Hidden'} · {form.fields.length ? form.fields.filter(f => f.type !== 'section').length + ' questions' : 'Standard registration'}</span>
            </button>
          ))}
        </div>
      ) : (
        <form onSubmit={e => { e.preventDefault(); void save(draft) }}>
          <fieldset disabled={busy} className="mt-5 flex min-w-0 flex-col gap-4">
            <div className="grid gap-3 sm:grid-cols-[1fr_120px]">
              <label>Role name<input required minLength={2} maxLength={80} className={input} value={draft.name} onChange={e => setDraft({ ...draft, name: e.target.value })} /></label>
              <label>Display order<input type="number" required min={0} max={9999} className={input} value={draft.position} onChange={e => setDraft({ ...draft, position: Number(e.target.value) })} /></label>
            </div>
            <label>Description<textarea className={input} maxLength={500} value={draft.description} onChange={e => setDraft({ ...draft, description: e.target.value })} /></label>
            <label><input type="checkbox" checked={draft.active} onChange={e => setDraft({ ...draft, active: e.target.checked })} /> Show in Upgrade Profile</label>
            {draft.category && <p className="rounded-lg bg-amber-50 p-3 text-xs">An empty question list uses the standard registration. Adding questions replaces it here with a profile request reviewed by the team. Approval records a profile role only.</p>}
            {draft.fields.map((f, i) => (
              <div key={i} className="grid gap-3 rounded-xl border border-card-border bg-page p-4 sm:grid-cols-2">
                <label>Label<input required maxLength={150} className={input} value={f.label} onChange={e => patch(i, { label: e.target.value })} /></label>
                <label>Type<select className={input} value={f.type} onChange={e => patch(i, { type: e.target.value as Question['type'], options: undefined, required: false })}>
                  {Object.entries(types).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
                </select></label>
                <label>Help text<input className={input} maxLength={500} value={f.help ?? ''} onChange={e => patch(i, { help: e.target.value })} /></label>
                {['choice','checks'].includes(f.type) && <label>Choices (one per line, at least two)<textarea required rows={4} className={input} value={f.options?.join('\n') ?? ''} onChange={e => patch(i, { options: e.target.value.split('\n') })} /></label>}
                <div className="flex items-center gap-3 sm:col-span-2">
                  {f.type !== 'section' && <label><input type="checkbox" checked={!!f.required} onChange={e => patch(i, { required: e.target.checked })} /> Required</label>}
                  <button type="button" className="ml-auto disabled:opacity-30" disabled={!i} aria-label="Move up" onClick={() => move(i,-1)}><ArrowUp size={17} /></button>
                  <button type="button" disabled={i === draft.fields.length - 1} className="disabled:opacity-30" aria-label="Move down" onClick={() => move(i,1)}><ArrowDown size={17} /></button>
                  <button type="button" aria-label="Remove field" onClick={() => setDraft({ ...draft, fields: draft.fields.filter((_, j) => j !== i) })}><Trash2 size={16} /></button>
                </div>
              </div>
            ))}
            <div className="sticky bottom-0 flex flex-wrap items-center gap-3 bg-white py-3">
              <button type="button" className={button} disabled={draft.fields.length >= 100} onClick={() => setDraft({ ...draft, fields: [...draft.fields, blank()] })}><Plus size={14} className="inline" /> Add field</button>
              <button type="button" className="ml-auto" onClick={() => { setDraft(undefined); setError('') }}>Cancel</button>
              <button className="rounded-lg bg-orange px-4 py-2 font-semibold text-white">{busy ? 'Saving…' : 'Save form'}</button>
            </div>
          </fieldset>
        </form>
      )}
      {error && <p role="alert" className="mt-3 text-red-700">{error}</p>}
    </section>
  )
}
