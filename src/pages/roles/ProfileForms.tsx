import { useAuth } from '../../context/AuthContext'
import { useEffect, useState } from 'react'
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react'
import { api, apiErrorMessage } from '../../api/client'
import { useToast } from '../../components/ui/Toast'

const types = {
  state: 'State', city: 'City by state', photo: 'Profile photo', work: 'Work samples', document: 'Document', bookings: 'Booked dates and times',
  section: 'Step heading', text: 'Short answer', textarea: 'Paragraph', email: 'Email', tel: 'Phone',
  number: 'Whole number', date: 'Date', url: 'Website link', choice: 'Single choice', checks: 'Multiple choices',
  checkbox: 'Checkbox', events: 'Event list', photos: 'Photo gallery', videos: 'Video gallery',
}
type Question = { half?: boolean; placeholder?: string; label: string; type: keyof typeof types; help?: string; required?: boolean; options?: string[] }
type ProfileForm = {
  artist_group?: boolean; id?: string; revision?: number; category?: string; name: string; description: string
  position: number; active: boolean; fields: Question[]
}
const endpoint = '/admin/roles/profile-forms'
const input = 'block w-full rounded-lg border border-card-border bg-white p-2 text-sm text-heading'
const button = 'rounded-lg border border-card-border px-3 py-2 text-xs font-semibold text-heading hover:border-orange disabled:opacity-40'
const blank = (): Question => ({ label: '', type: 'text' })

export function ProfileForms({ artistsOnly = false }: { artistsOnly?: boolean }) {
  const { user } = useAuth()
  const canEdit = user?.admin?.superAdmin !== false
  const [selected, select] = useState(0)
  const [preview, setPreview] = useState(false)
  const query = new URLSearchParams(location.search)
  const requestId = query.get('request')
  const requested = query.get('role')
  const [forms, setForms] = useState<ProfileForm[]>([])
  const [draft, setDraft] = useState<ProfileForm>()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const toast = useToast()
  useEffect(() => {
    api.get(endpoint).then(({ data }) => {
      const list: ProfileForm[] = data.data
      setForms(list)
      if (canEdit && requestId && requested) {
        const existing = list.find(f => f.name.toLowerCase() === requested.toLowerCase())
        const template = list.find(f => f.name === 'Kalakar')
        setDraft(existing ?? { name: requested, artist_group: true, position: list.length + 1, active: true, description: '', fields: template?.fields ?? [blank()] })
      }
    }).catch(() => setError('Could not load profile forms. Check the API connection and profile migrations.'))
  }, [requestId, requested, canEdit])

  function edit(form: ProfileForm) {
    setError('')
    select(0)
    setPreview(false)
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
    if (fields.some(f => !f.label.trim())) return setError("Give each question and step a label.")
    if ((!form.category || fields.length) && !fields.some(f => f.type !== 'section')) return setError('Add at least one question.')
    setBusy(true)
    setError('')
    try {
      const response = await api.post(endpoint, { artist_group: form.artist_group ?? true, id, revision, name, description, position, active, fields })
      const saved: ProfileForm = response.data.data
      setForms(current => [...current.filter(f => f.id !== saved.id), saved].sort((a, b) => a.position - b.position || a.name.localeCompare(b.name)))
      if (requestId && saved.active) {
        setDraft(saved)
        await api.post('/admin/verification/role-requests/' + requestId + '/assign/' + saved.id)
        window.location.assign('/artists')
        return
      }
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
    select(index + offset)
    setDraft({ ...draft, fields })
  }

  return (
    <section className="rounded-xl border border-card-border-alt bg-white p-5 text-sm text-heading">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-semibold">{artistsOnly ? 'Artist roles and forms' : 'Upgrade Profile forms'}</h2>
          <p className="mt-1 text-xs text-muted">Members fill these in. Review their answers under Verification → Profile upgrades.</p>
        </div>
        {canEdit && !draft && <button className={button} onClick={() => edit({ name: '', artist_group: artistsOnly, description: '', position: forms.length + 1, active: false, fields: [blank()] })}>+ New profile role</button>}
      </div>
      {!draft ? (
        <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {forms.filter(f => !artistsOnly || f.artist_group).map(form => (
            <button key={form.id} disabled={!canEdit} className="rounded-lg border border-card-border p-3 text-left hover:border-orange" onClick={() => edit(form)}>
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
            <label><input type="checkbox" checked={draft.artist_group ?? true} onChange={e => setDraft({ ...draft, artist_group: e.target.checked })} /> List under Artists</label>
            {requestId && <p className="rounded-lg bg-amber-50 p-3">Publish to send this form to the member requesting {requested}.</p>}
            <div className="flex gap-3">
              <button type="button" className={button} onClick={() => setPreview(!preview)}>{preview ? 'Edit questions' : 'Preview member form'}</button>
              <button type="button" className={button} onClick={() => {
                select(draft.fields.length)
                setDraft({ ...draft, fields: [...draft.fields, { label: 'New step', type: 'section' }] })
                setPreview(false)
              }}>+ Add step</button>
            </div>
            {preview ? <Preview fields={draft.fields} /> : (
            <div className="grid items-start gap-4 lg:grid-cols-[minmax(200px,1fr)_2fr]">
              <div className="max-h-[450px] overflow-auto rounded-xl border border-card-border">
                {draft.fields.map((f,i) => (
                  <button type="button" key={i} aria-pressed={selected === i} onClick={() => select(i)}
                    className={`block w-full border-b border-card-border p-3 text-left text-xs ${selected === i ? 'bg-orange/10 text-orange' : ''} ${f.type === 'section' ? 'bg-page font-bold' : 'pl-6'}`}>
                    {f.label || 'Untitled question'}{f.required ? ' *' : ''}
                  </button>
                ))}
              </div>
              {draft.fields.map((f, i) => selected !== i ? null : (
              <div key={i} className="grid gap-4 rounded-xl border border-card-border bg-page p-5 sm:grid-cols-2">
                <label>Label<input required maxLength={300} className={input} value={f.label} onChange={e => patch(i, { label: e.target.value })} /></label>
                <label>Type<select className={input} value={f.type} onChange={e => patch(i, { type: e.target.value as Question['type'], options: undefined, required: false })}>
                  {Object.entries(types).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
                </select></label>
                {f.type !== 'section' && <label>Placeholder<input className={input} maxLength={500} value={f.placeholder ?? ''} onChange={e => patch(i, { placeholder: e.target.value })} /></label>}
                {f.type !== 'section' && <label><input type="checkbox" checked={!!f.half} onChange={e => patch(i,{ half: e.target.checked })} /> Half width</label>}
                <label>Help text<input className={input} maxLength={500} value={f.help ?? ''} onChange={e => patch(i, { help: e.target.value })} /></label>
                {['choice','checks'].includes(f.type) && <label>Choices (one per line, at least two)<textarea required rows={4} className={input} value={f.options?.join('\n') ?? ''} onChange={e => patch(i, { options: e.target.value.split('\n') })} /></label>}
                <div className="flex items-center gap-3 sm:col-span-2">
                  {f.type !== 'section' && <label><input type="checkbox" checked={!!f.required} onChange={e => patch(i, { required: e.target.checked })} /> Required</label>}
                  <button type="button" className="ml-auto disabled:opacity-30" disabled={!i} aria-label="Move up" onClick={() => move(i,-1)}><ArrowUp size={17} /></button>
                  <button type="button" disabled={i === draft.fields.length - 1} className="disabled:opacity-30" aria-label="Move down" onClick={() => move(i,1)}><ArrowDown size={17} /></button>
                  <button type="button" aria-label="Remove field" onClick={() => { select(Math.max(0,i-1)); setDraft({ ...draft, fields: draft.fields.filter((_, j) => j !== i) }) }}><Trash2 size={16} /></button>
                </div>
              </div>
            ))}
            </div>)}
            <div className="sticky bottom-0 flex flex-wrap items-center gap-3 bg-white py-3">
              <button type="button" className={button} disabled={draft.fields.length >= 100} onClick={() => { select(draft.fields.length); setPreview(false); setDraft({ ...draft, fields: [...draft.fields, blank()] }) }}><Plus size={14} className="inline" /> Add field</button>
              <button type="button" className="ml-auto" onClick={() => { if (requestId) return window.location.assign("/artists"); setDraft(undefined); setError('') }}>Cancel</button>
              <button className="rounded-lg bg-orange px-4 py-2 font-semibold text-white">{busy ? 'Saving…' : requestId && draft.active ? 'Publish and send form' : 'Save form'}</button>
            </div>
          </fieldset>
        </form>
      )}
      {error && <p role="alert" className="mt-3 text-red-700">{error}</p>}
    </section>
  )
}


function Preview({ fields }: { fields: Question[] }) {
  return <div className="mx-auto grid w-full max-w-xl gap-4 rounded-2xl border border-card-border p-6 sm:grid-cols-2">
    {fields.map((field,i) => field.type === 'section' ?
      <h3 key={i} className="col-span-full font-serif text-xl font-bold text-maroon">{field.label}</h3> :
      <div key={i} className={field.half ? '' : 'col-span-full'}>
        <p className="mb-1 font-semibold text-maroon">{field.label}{field.required && ' *'}</p>
        {field.help && <p className="text-xs text-muted">{field.help}</p>}
        {field.type === 'choice' ? <select className={input}><option>Select…</option>{field.options?.map((o,j) => <option key={j}>{o}</option>)}</select>
          : field.type === 'checks' ? field.options?.map((o,j) => <label key={j} className="mr-3"><input type="checkbox" /> {o}</label>)
          : ['photo','document','work','photos','videos'].includes(field.type) ? <div className="rounded-xl border border-dashed border-orange-200 bg-orange-50 p-3 text-xs">Choose {types[field.type].toLowerCase()} · 4 MB per file</div>
          : field.type === 'bookings' ? <div className="grid gap-2"><input type="date" className={input} /><div className="flex gap-2"><input type="time" className={input} /><input type="time" className={input} /></div></div>
          : field.type === 'events' ? <p className="rounded-xl bg-orange-50 p-3">+ Add event · Name, date and place</p>
          : field.type === 'textarea' ? <textarea className={input} placeholder={field.placeholder} />
          : <input disabled className={input} type={field.type} placeholder={field.placeholder || types[field.type]} />}
      </div>)}
  </div>
}
