import { useMemo, useState } from 'react'
import { Lock, Pencil, Plus, Trash2 } from 'lucide-react'
import { apiErrorMessage } from '../../api/client'
import {
  CATEGORY_LABEL,
  RULE_LABEL,
  deleteType,
  sampleCertificate,
  saveType,
  type CertificateCategory,
  type CertificateRule,
  type CertificateSetup,
  type CertificateType,
  type CertificateWords,
  type TypeInput,
} from '../../api/certificates'
import { useToast } from '../ui/Toast'
import { CertificatePreviewFrame } from './CertificatePreviewFrame'

const input = 'w-full rounded-lg border border-card-border bg-white px-3 py-2 text-sm text-heading focus:border-orange focus:outline-none'
const label = 'flex flex-col gap-1 text-[12px] font-semibold text-heading'
const EMPTY_WORDS: CertificateWords = { title: '', subtitle: '', presented: '', body: '' }
const PLACEHOLDERS = '{title} what it is for · {date} · {designation} · {place} · {team} · {count} people brought in'

/** What each certificate is for, who earns it, and its words in each language. */
export function TypesPanel({ setup, onChanged }: { setup: CertificateSetup; onChanged: () => void }) {
  const toast = useToast()
  const [editing, setEditing] = useState<CertificateType | 'new' | null>(null)
  const templateName = (id: string | null) => setup.templates.find((t) => t.id === id)?.name ?? `${setup.templates.find((t) => t.isDefault)?.name ?? 'Default'} (default)`

  async function remove(type: CertificateType) {
    if (!window.confirm(`Delete “${type.names.en}”? If certificates of this type exist it is switched off instead.`)) return
    try {
      toast.success(await deleteType(type.id))
      onChanged()
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Could not delete it.'))
    }
  }

  if (editing) return <TypeEditor setup={setup} type={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); onChanged() }} />

  return (
    <section className="flex flex-col rounded-xl border border-card-border-alt bg-white">
      <div className="flex items-center justify-between border-b border-card-border-alt px-5 py-3">
        <p className="text-[12px] text-muted">Built-in types are issued by the website itself (events, teams, membership): their words and look can change, not their rule.</p>
        <button type="button" onClick={() => setEditing('new')} className="flex items-center gap-1.5 rounded-lg bg-orange px-3 py-1.5 text-xs font-semibold text-white">
          <Plus size={13} /> Add a type
        </button>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[860px] text-left text-[13px]">
          <thead className="bg-[#faf6ee] text-[11px] uppercase text-[#666]">
            <tr>
              {['Certificate', 'Who earns it', 'Template', 'Languages', 'Issued', ''].map((h) => (
                <th key={h} className="px-4 py-2.5 font-semibold">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {setup.types.map((t) => (
              <tr key={t.id} className={`border-t border-card-border-alt align-top ${t.isActive ? '' : 'opacity-50'}`}>
                <td className="px-4 py-3">
                  <p className="flex items-center gap-1.5 font-semibold text-heading">
                    {t.isSystem && <Lock size={11} className="text-muted" />}
                    {t.names.en}
                  </p>
                  <p className="text-[11px] text-muted">
                    {CATEGORY_LABEL[t.category]}
                    {t.isActive ? '' : ' · switched off'}
                  </p>
                </td>
                <td className="px-4 py-3 text-[12px]">
                  {RULE_LABEL[t.rule]}
                  {t.rule === 'referrals' && t.ruleValue ? ` (at least ${t.ruleValue})` : ''}
                  {t.requiresApproval && <p className="text-[11px] text-[#d39e00]">Waits for approval</p>}
                </td>
                <td className="px-4 py-3 text-[12px]">{templateName(t.templateId)}</td>
                <td className="px-4 py-3 text-[12px]">{Object.keys(t.texts).filter((code) => t.texts[code]?.title).join(', ')}</td>
                <td className="px-4 py-3 text-[12px]">
                  {t.issued}
                  {t.pending ? <span className="text-[#d39e00]"> + {t.pending} waiting</span> : null}
                </td>
                <td className="px-4 py-3">
                  <div className="flex justify-end gap-2.5">
                    <button type="button" title="Edit" onClick={() => setEditing(t)} className="text-heading">
                      <Pencil size={14} />
                    </button>
                    {!t.isSystem && (
                      <button type="button" title="Delete" onClick={() => remove(t)} className="text-red-500">
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

function TypeEditor({ setup, type, onClose, onSaved }: { setup: CertificateSetup; type: CertificateType | null; onClose: () => void; onSaved: () => void }) {
  const toast = useToast()
  const [form, setForm] = useState<TypeInput>(() =>
    type
      ? { names: type.names, category: type.category, rule: type.rule, ruleValue: type.ruleValue, texts: type.texts, templateId: type.templateId, requiresApproval: type.requiresApproval, isActive: type.isActive, sortOrder: type.sortOrder, description: type.description }
      : {
          names: { en: '' },
          category: 'special',
          rule: 'manual',
          ruleValue: null,
          texts: { en: { title: 'CERTIFICATE', subtitle: 'OF RECOGNITION', presented: 'THIS CERTIFICATE IS PROUDLY PRESENTED TO', body: 'In recognition of {title}.' } },
          templateId: null,
          requiresApproval: false,
          isActive: true,
          sortOrder: (setup.types.at(-1)?.sortOrder ?? 0) + 10,
          description: null,
        },
  )
  const [lang, setLang] = useState('en')
  const [busy, setBusy] = useState(false)
  const words = form.texts[lang] ?? EMPTY_WORDS
  const set = (patch: Partial<TypeInput>) => setForm((f) => ({ ...f, ...patch }))
  const setWords = (patch: Partial<CertificateWords>) => set({ texts: { ...form.texts, [lang]: { ...words, ...patch } } })
  const template = setup.templates.find((t) => t.id === form.templateId) ?? null
  const sample = useMemo(() => sampleCertificate(setup, { key: type?.key ?? 'sample', names: form.names, texts: form.texts }, template), [setup, type, form.names, form.texts, template])

  async function save() {
    setBusy(true)
    try {
      // a language left empty is left out, so it falls back to English instead of showing blank words
      const texts = Object.fromEntries(Object.entries(form.texts).filter(([, w]) => w.title.trim()))
      const names = Object.fromEntries(Object.entries(form.names).filter(([, n]) => n.trim()))
      const body: Partial<TypeInput> = { ...form, texts, names, ruleValue: form.rule === 'referrals' ? form.ruleValue : null }
      if (type?.isSystem) {
        delete body.rule
        delete body.category
      }
      await saveType(type?.id ?? null, body)
      toast.success(type ? 'Saved.' : 'Certificate type added.')
      onSaved()
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Could not save.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="grid gap-6 rounded-xl border border-card-border-alt bg-white p-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <div className="flex flex-col gap-4">
        <p className="text-lg font-semibold text-heading">{type ? `Edit “${type.names.en}”` : 'New certificate type'}</p>
        <div className="grid gap-3 sm:grid-cols-2">
          {setup.languages.map((l) => (
            <label key={l.code} className={label}>
              Name ({l.name})
              <input value={form.names[l.code] ?? ''} onChange={(e) => set({ names: { ...form.names, [l.code]: e.target.value.slice(0, 120) } })} className={input} />
            </label>
          ))}
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className={label}>
            Category
            <select value={form.category} disabled={type?.isSystem} onChange={(e) => set({ category: e.target.value as CertificateCategory })} className={input}>
              {Object.entries(CATEGORY_LABEL).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
          <label className={label}>
            Who earns it
            <select value={form.rule} disabled={type?.isSystem} onChange={(e) => set({ rule: e.target.value as CertificateRule })} className={input}>
              {(type?.isSystem ? Object.keys(RULE_LABEL) : ['manual', 'membership', 'volunteer', 'referrals']).map((k) => (
                <option key={k} value={k}>
                  {RULE_LABEL[k as CertificateRule]}
                </option>
              ))}
            </select>
          </label>
          {form.rule === 'referrals' && (
            <label className={label}>
              People they must bring in
              <input type="number" min={1} value={form.ruleValue ?? ''} onChange={(e) => set({ ruleValue: e.target.value ? Math.max(1, Number(e.target.value)) : null })} className={input} />
            </label>
          )}
          <label className={label}>
            Template
            <select value={form.templateId ?? ''} onChange={(e) => set({ templateId: e.target.value || null })} className={input}>
              <option value="">The default template</option>
              {setup.templates
                .filter((t) => t.isActive || t.id === form.templateId)
                .map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
            </select>
          </label>
        </div>
        <div className="flex flex-wrap gap-5 text-[13px] text-heading">
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={form.requiresApproval} onChange={(e) => set({ requiresApproval: e.target.checked })} className="accent-orange" />
            Those made by its rule wait for approval
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={form.isActive} onChange={(e) => set({ isActive: e.target.checked })} className="accent-orange" />
            Switched on
          </label>
        </div>

        <div className="flex flex-col gap-3 rounded-lg border border-card-border-alt p-4">
          <div className="flex flex-wrap items-center gap-1">
            <p className="mr-2 text-[12px] font-semibold text-heading">Words on the certificate</p>
            {setup.languages.map((l) => (
              <button
                key={l.code}
                type="button"
                onClick={() => setLang(l.code)}
                className={`rounded-full border px-3 py-1 text-xs font-semibold ${lang === l.code ? 'border-orange bg-orange text-white' : 'border-header-border text-heading'}`}
              >
                {l.name}
                {!form.texts[l.code]?.title && l.code !== 'en' ? ' (uses English)' : ''}
              </button>
            ))}
          </div>
          <label className={label}>
            Title {lang === 'en' && <span className="font-normal text-muted">(capitals are spaced out, as on the designs)</span>}
            <input value={words.title} onChange={(e) => setWords({ title: e.target.value.slice(0, 80) })} className={input} />
          </label>
          <label className={label}>
            Line under the title
            <input value={words.subtitle} onChange={(e) => setWords({ subtitle: e.target.value.slice(0, 120) })} className={input} />
          </label>
          <label className={label}>
            Line before the name
            <input value={words.presented} onChange={(e) => setWords({ presented: e.target.value.slice(0, 160) })} className={input} />
          </label>
          <label className={label}>
            Words after the name
            <textarea rows={4} value={words.body} onChange={(e) => setWords({ body: e.target.value.slice(0, 700) })} className={`${input} resize-y`} />
          </label>
          <p className="text-[11px] text-muted">You can use: {PLACEHOLDERS}. The person&apos;s name is drawn on its own line, as they saved it for this language.</p>
        </div>

        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-lg px-4 py-2 text-sm font-semibold text-heading hover:bg-search-bg">
            Cancel
          </button>
          <button type="button" disabled={busy || !form.names.en?.trim() || !form.texts.en?.title?.trim()} onClick={save} className="rounded-lg bg-orange px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
            {busy ? 'Saving…' : 'Save'}
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-2 xl:sticky xl:top-4 xl:self-start">
        <p className="text-[12px] font-semibold text-heading">Preview ({setup.languages.find((l) => l.code === lang)?.name}), with a made-up person</p>
        <CertificatePreviewFrame siteUrl={setup.siteUrl} certificate={sample} lang={lang} />
      </div>
    </section>
  )
}
