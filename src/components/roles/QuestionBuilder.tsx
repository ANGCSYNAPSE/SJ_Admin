import { useState } from 'react'
import { ArrowDown, ArrowUp, Copy, Eye, GripVertical, Pencil, Plus, Trash2 } from 'lucide-react'
import { QUESTION_TYPES, type Question } from '../../api/roleManager'

const input = 'block w-full rounded-lg border border-card-border bg-white px-3 py-2 text-[13px] text-heading focus:border-orange focus:outline-none'
const media = ['photo', 'document', 'work', 'photos', 'videos']

/** The questions of a role's form, step by step: pick one on the left, change it on the right, or see the form as people do. */
export function QuestionBuilder({ fields, onChange, accent }: { fields: Question[]; onChange: (fields: Question[]) => void; accent: string }) {
  const [selected, select] = useState(0)
  const [preview, setPreview] = useState(false)
  const patch = (i: number, change: Partial<Question>) => onChange(fields.map((f, j) => (j === i ? { ...f, ...change } : f)))
  const add = (q: Question, at = fields.length) => {
    onChange([...fields.slice(0, at), q, ...fields.slice(at)])
    select(at)
    setPreview(false)
  }
  const move = (i: number, by: number) => {
    const next = [...fields]
    const [item] = next.splice(i, 1)
    next.splice(i + by, 0, item)
    onChange(next)
    select(i + by)
  }
  const f = fields[selected]
  const steps = fields.filter((x) => x.type === 'section').length
  const questions = fields.length - steps

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-[12px] text-muted">{`${steps} step${steps === 1 ? '' : 's'} · ${questions} question${questions === 1 ? '' : 's'}`}</p>
        <div className="ml-auto flex gap-2">
          <button type="button" onClick={() => add({ label: 'New step', type: 'section' })} className="rounded-lg border border-card-border px-3 py-1.5 text-[12px] font-semibold text-heading hover:border-orange">
            + Step
          </button>
          <button type="button" disabled={fields.length >= 100} onClick={() => add({ label: '', type: 'text' }, f ? selected + 1 : fields.length)} className="flex items-center gap-1 rounded-lg border border-card-border px-3 py-1.5 text-[12px] font-semibold text-heading hover:border-orange disabled:opacity-40">
            <Plus size={13} /> Question
          </button>
          <button type="button" onClick={() => setPreview(!preview)} className="flex items-center gap-1 rounded-lg px-3 py-1.5 text-[12px] font-semibold text-white" style={{ background: accent }}>
            {preview ? (
              <>
                <Pencil size={13} /> Edit
              </>
            ) : (
              <>
                <Eye size={13} /> Preview
              </>
            )}
          </button>
        </div>
      </div>

      {preview ? (
        <Preview fields={fields} accent={accent} />
      ) : (
        <div className="grid items-start gap-3 lg:grid-cols-[minmax(220px,1fr)_2fr]">
          <ol className="max-h-[520px] overflow-auto rounded-xl border border-card-border bg-white">
            {fields.length === 0 && <li className="p-4 text-center text-[12px] text-muted">No questions yet.</li>}
            {fields.map((q, i) => (
              <li key={i}>
                <button
                  type="button"
                  onClick={() => select(i)}
                  className={`flex w-full items-center gap-2 border-b border-card-border px-3 py-2.5 text-left text-[12px] ${selected === i ? 'bg-orange/10 text-orange' : 'text-heading hover:bg-page'} ${q.type === 'section' ? 'font-bold uppercase tracking-wide' : 'pl-6'}`}
                >
                  <GripVertical size={12} className="shrink-0 text-muted" />
                  <span className="min-w-0 flex-1 truncate">{q.label || 'Untitled question'}</span>
                  {q.required && <span className="text-red-500">*</span>}
                  {q.type !== 'section' && <span className="shrink-0 rounded bg-page px-1.5 text-[10px] font-normal normal-case text-muted">{QUESTION_TYPES[q.type]}</span>}
                </button>
              </li>
            ))}
          </ol>

          {f ? (
            <div className="grid gap-3 rounded-xl border border-card-border bg-page p-4 sm:grid-cols-2">
              <label className="flex flex-col gap-1 text-[12px] font-semibold text-heading sm:col-span-2">
                {f.type === 'section' ? 'Step name' : 'Question'}
                <input maxLength={300} className={input} value={f.label} onChange={(e) => patch(selected, { label: e.target.value })} placeholder={f.type === 'section' ? 'e.g. Your music' : 'e.g. Which languages do you sing in?'} />
              </label>
              <label className="flex flex-col gap-1 text-[12px] font-semibold text-heading">
                Kind of answer
                <select className={input} value={f.type} onChange={(e) => patch(selected, { type: e.target.value as Question['type'], options: undefined, required: false })}>
                  {Object.entries(QUESTION_TYPES).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </label>
              {f.type !== 'section' && (
                <label className="flex flex-col gap-1 text-[12px] font-semibold text-heading">
                  Hint inside the box
                  <input maxLength={500} className={input} value={f.placeholder ?? ''} onChange={(e) => patch(selected, { placeholder: e.target.value })} />
                </label>
              )}
              <label className="flex flex-col gap-1 text-[12px] font-semibold text-heading sm:col-span-2">
                Help under it (optional)
                <input maxLength={500} className={input} value={f.help ?? ''} onChange={(e) => patch(selected, { help: e.target.value })} />
              </label>
              {(f.type === 'choice' || f.type === 'checks') && (
                <label className="flex flex-col gap-1 text-[12px] font-semibold text-heading sm:col-span-2">
                  Choices, one per line (at least two)
                  <textarea rows={4} className={input} value={f.options?.join('\n') ?? ''} onChange={(e) => patch(selected, { options: e.target.value.split('\n') })} />
                </label>
              )}
              <div className="flex flex-wrap items-center gap-4 text-[12px] text-heading sm:col-span-2">
                {f.type !== 'section' && (
                  <>
                    <label className="flex items-center gap-1.5">
                      <input type="checkbox" className="accent-orange" checked={!!f.required} onChange={(e) => patch(selected, { required: e.target.checked })} /> Must be answered
                    </label>
                    <label className="flex items-center gap-1.5">
                      <input type="checkbox" className="accent-orange" checked={!!f.half} onChange={(e) => patch(selected, { half: e.target.checked })} /> Half width
                    </label>
                  </>
                )}
                <span className="ml-auto flex items-center gap-1">
                  <button type="button" title="Move up" disabled={!selected} onClick={() => move(selected, -1)} className="rounded p-1.5 hover:bg-white disabled:opacity-30">
                    <ArrowUp size={15} />
                  </button>
                  <button type="button" title="Move down" disabled={selected >= fields.length - 1} onClick={() => move(selected, 1)} className="rounded p-1.5 hover:bg-white disabled:opacity-30">
                    <ArrowDown size={15} />
                  </button>
                  <button type="button" title="Copy" onClick={() => add({ ...f }, selected + 1)} className="rounded p-1.5 hover:bg-white">
                    <Copy size={15} />
                  </button>
                  <button
                    type="button"
                    title="Remove"
                    onClick={() => {
                      onChange(fields.filter((_, j) => j !== selected))
                      select(Math.max(0, selected - 1))
                    }}
                    className="rounded p-1.5 text-red-600 hover:bg-white"
                  >
                    <Trash2 size={15} />
                  </button>
                </span>
              </div>
            </div>
          ) : (
            <p className="rounded-xl border border-dashed border-card-border p-6 text-center text-[12px] text-muted">Add a step or a question to begin.</p>
          )}
        </div>
      )}
    </div>
  )
}

function Preview({ fields, accent }: { fields: Question[]; accent: string }) {
  return (
    <div className="mx-auto grid w-full max-w-xl gap-4 rounded-2xl border border-card-border bg-white p-6 sm:grid-cols-2">
      {fields.map((field, i) =>
        field.type === 'section' ? (
          <h3 key={i} className="col-span-full border-b pb-1 font-serif text-lg font-bold" style={{ color: accent, borderColor: `${accent}33` }}>
            {field.label}
          </h3>
        ) : (
          <div key={i} className={field.half ? '' : 'col-span-full'}>
            <p className="mb-1 text-[13px] font-semibold text-heading">
              {field.label}
              {field.required && ' *'}
            </p>
            {field.help && <p className="mb-1 text-[11px] text-muted">{field.help}</p>}
            {field.type === 'choice' ? (
              <select className={input}>
                <option>Select…</option>
                {field.options?.map((o, j) => <option key={j}>{o}</option>)}
              </select>
            ) : field.type === 'checks' ? (
              <div className="flex flex-wrap gap-1.5">
                {field.options?.filter(Boolean).map((o, j) => (
                  <span key={j} className="rounded-full border px-2.5 py-1 text-[11px]" style={{ borderColor: `${accent}55` }}>
                    {o}
                  </span>
                ))}
              </div>
            ) : media.includes(field.type) ? (
              <div className="rounded-xl border border-dashed p-3 text-[11px] text-muted" style={{ borderColor: `${accent}66`, background: `${accent}0d` }}>
                Choose {QUESTION_TYPES[field.type].toLowerCase()}
              </div>
            ) : field.type === 'events' ? (
              <p className="rounded-xl p-3 text-[12px]" style={{ background: `${accent}12` }}>+ Add an event · name, date and place</p>
            ) : field.type === 'bookings' ? (
              <p className="rounded-xl p-3 text-[12px]" style={{ background: `${accent}12` }}>+ Add a booked date and time</p>
            ) : field.type === 'textarea' ? (
              <textarea className={input} placeholder={field.placeholder} />
            ) : field.type === 'checkbox' ? (
              <label className="flex items-center gap-2 text-[12px]">
                <input type="checkbox" /> Yes
              </label>
            ) : (
              <input disabled className={input} placeholder={field.placeholder || QUESTION_TYPES[field.type]} />
            )}
          </div>
        ),
      )}
    </div>
  )
}
