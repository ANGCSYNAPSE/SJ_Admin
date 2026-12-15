import { useMemo, useState } from 'react'
import { Loader2, Pencil, Plus, Star, Trash2, UploadCloud, X } from 'lucide-react'
import { apiErrorMessage, resolveUploadUrl } from '../../api/client'
import { uploadFile } from '../../api/uploads'
import {
  DESIGN_LABEL,
  deleteTemplate,
  sampleCertificate,
  saveTemplate,
  type CertificateSetup,
  type CertificateTemplate,
  type Design,
  type Signatory,
  type TemplateInput,
} from '../../api/certificates'
import { FileDropZone } from '../ui/FileDropZone'
import { useToast } from '../ui/Toast'
import { CertificatePreviewFrame } from './CertificatePreviewFrame'

const input = 'w-full rounded-lg border border-card-border bg-white px-3 py-2 text-sm text-heading focus:border-orange focus:outline-none'
const label = 'flex flex-col gap-1 text-[12px] font-semibold text-heading'

/** How certificates look: a drawn design or an uploaded one, the logo, the seal, the QR code and who signs. */
export function TemplatesPanel({ setup, onChanged }: { setup: CertificateSetup; onChanged: () => void }) {
  const toast = useToast()
  const [editing, setEditing] = useState<CertificateTemplate | 'new' | null>(null)

  async function remove(t: CertificateTemplate) {
    if (!window.confirm(`Delete “${t.name}”? If it is in use it is switched off instead.`)) return
    try {
      toast.success(await deleteTemplate(t.id))
      onChanged()
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Could not delete it.'))
    }
  }

  async function makeDefault(t: CertificateTemplate) {
    try {
      await saveTemplate(t.id, { isDefault: true })
      toast.success(`“${t.name}” is now the default.`)
      onChanged()
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Could not change the default.'))
    }
  }

  if (editing) return <TemplateEditor setup={setup} template={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); onChanged() }} />

  const usedBy = (id: string) => setup.types.filter((t) => t.templateId === id).map((t) => t.names.en)

  return (
    <section className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <p className="text-[12px] text-muted">A type uses its own template, or the default. A certificate keeps the template it was issued with unless it is reissued.</p>
        <button type="button" onClick={() => setEditing('new')} className="flex items-center gap-1.5 rounded-lg bg-orange px-3 py-1.5 text-xs font-semibold text-white">
          <Plus size={13} /> Add a template
        </button>
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {setup.templates.map((t) => (
          <article key={t.id} className={`flex flex-col gap-3 rounded-xl border bg-white p-4 ${t.isDefault ? 'border-orange' : 'border-card-border-alt'} ${t.isActive ? '' : 'opacity-50'}`}>
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="flex items-center gap-1.5 font-semibold text-heading">
                  {t.name}
                  {t.isDefault && <span className="rounded bg-orange/10 px-1.5 py-0.5 text-[10px] font-semibold text-orange">Default</span>}
                </p>
                <p className="text-[11px] text-muted">
                  {t.backgroundUrl ? 'Uploaded design' : DESIGN_LABEL[t.design]}
                  {t.signatories.length ? ` · ${t.signatories.length} signator${t.signatories.length === 1 ? 'y' : 'ies'}` : ' · no signatures'}
                  {t.isActive ? '' : ' · switched off'}
                </p>
              </div>
              <div className="flex gap-2.5">
                {!t.isDefault && t.isActive && (
                  <button type="button" title="Make it the default" onClick={() => makeDefault(t)} className="text-muted hover:text-orange">
                    <Star size={14} />
                  </button>
                )}
                <button type="button" title="Edit" onClick={() => setEditing(t)} className="text-heading">
                  <Pencil size={14} />
                </button>
                {!t.isDefault && (
                  <button type="button" title="Delete" onClick={() => remove(t)} className="text-red-500">
                    <Trash2 size={14} />
                  </button>
                )}
              </div>
            </div>
            <p className="text-[11px] text-muted">
              {usedBy(t.id).length ? `Used by: ${usedBy(t.id).join(', ')}` : t.isDefault ? 'Used by every type without its own template.' : 'Not chosen by any type.'}
              {t.used ? ` · ${t.used} certificates` : ''}
            </p>
          </article>
        ))}
      </div>
    </section>
  )
}

function Upload({ value, onChange, text }: { value: string | null | undefined; onChange: (url: string | null) => void; text: string }) {
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  async function upload(file: File) {
    setBusy(true)
    try {
      onChange((await uploadFile(file, 'certificates')).url)
    } catch (err) {
      toast.error(apiErrorMessage(err, 'The upload did not work.'))
    } finally {
      setBusy(false)
    }
  }
  return (
    <FileDropZone accept="image/png,image/jpeg,image/webp" label={text} onFile={upload} disabled={busy} className="flex items-center gap-3 rounded-lg border-dashed px-3 py-2">
      {value ? <img src={resolveUploadUrl(value) ?? undefined} alt="" className="h-10 max-w-[90px] object-contain" /> : busy ? <Loader2 size={16} className="animate-spin text-orange" /> : <UploadCloud size={16} className="text-orange" />}
      <span className="flex-1 text-[12px] text-heading">{value ? `Change ${text.toLowerCase()}` : text}</span>
      {value && (
        <button
          type="button"
          title="Remove"
          onClick={(e) => {
            e.preventDefault()
            onChange(null)
          }}
          className="text-red-500"
        >
          <X size={14} />
        </button>
      )}
    </FileDropZone>
  )
}

function TemplateEditor({ setup, template, onClose, onSaved }: { setup: CertificateSetup; template: CertificateTemplate | null; onClose: () => void; onSaved: () => void }) {
  const toast = useToast()
  const [form, setForm] = useState<TemplateInput>(() =>
    template
      ? { name: template.name, design: template.design, backgroundUrl: template.backgroundUrl, logoUrl: template.logoUrl, showLogo: template.showLogo, showSeal: template.showSeal, showQr: template.showQr, signatories: template.signatories, isDefault: template.isDefault, isActive: template.isActive }
      : { name: '', design: 'shyam', backgroundUrl: null, logoUrl: null, showLogo: true, showSeal: true, showQr: true, signatories: [], isDefault: false, isActive: true },
  )
  const [sampleTypeId, setSampleTypeId] = useState(setup.types.find((t) => t.templateId === template?.id)?.id ?? setup.types[0]?.id ?? '')
  const [lang, setLang] = useState('en')
  const [busy, setBusy] = useState(false)
  const set = (patch: Partial<TemplateInput>) => setForm((f) => ({ ...f, ...patch }))
  const setSignatory = (i: number, patch: Partial<Signatory>) => set({ signatories: form.signatories.map((s, j) => (j === i ? { ...s, ...patch } : s)) })
  const sampleType = setup.types.find((t) => t.id === sampleTypeId) ?? setup.types[0]
  const sample = useMemo(
    () => (sampleType ? sampleCertificate(setup, sampleType, { ...form, backgroundUrl: resolveUploadUrl(form.backgroundUrl), logoUrl: resolveUploadUrl(form.logoUrl), signatories: form.signatories.map((s) => ({ ...s, signatureUrl: resolveUploadUrl(s.signatureUrl) })) }) : null),
    [setup, sampleType, form],
  )

  async function save() {
    setBusy(true)
    try {
      const body: Partial<TemplateInput> = { ...form, signatories: form.signatories.filter((s) => s.name.en?.trim()) }
      if (template?.isDefault) delete body.isActive
      await saveTemplate(template?.id ?? null, body)
      toast.success(template ? 'Saved.' : 'Template added.')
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
        <p className="text-lg font-semibold text-heading">{template ? `Edit “${template.name}”` : 'New template'}</p>
        <label className={label}>
          Name
          <input value={form.name} onChange={(e) => set({ name: e.target.value.slice(0, 120) })} className={input} />
        </label>
        <div className="flex flex-col gap-1.5">
          <p className="text-[12px] font-semibold text-heading">Design {form.backgroundUrl && <span className="font-normal text-muted">(its colours and seal; the uploaded design replaces its ornaments)</span>}</p>
          <div className="flex flex-wrap gap-2">
            {setup.designs.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => set({ design: d as Design })}
                className={`rounded-full border px-3 py-1 text-xs font-semibold ${form.design === d ? 'border-orange bg-orange text-white' : 'border-header-border text-heading'}`}
              >
                {DESIGN_LABEL[d as Design]}
              </button>
            ))}
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className={label}>
            Your own design (A4 landscape, 3508 × 2480 is best)
            <Upload value={form.backgroundUrl} onChange={(url) => set({ backgroundUrl: url })} text="Upload a background" />
          </div>
          <div className={label}>
            Logo (the Shyam Jagat Foundation logo if none)
            <Upload value={form.logoUrl} onChange={(url) => set({ logoUrl: url })} text="Upload a logo" />
          </div>
        </div>
        <div className="flex flex-wrap gap-5 text-[13px] text-heading">
          {(
            [
              ['showLogo', 'Logo'],
              ['showSeal', 'Seal'],
              ['showQr', 'QR code to check it'],
            ] as const
          ).map(([key, text]) => (
            <label key={key} className="flex items-center gap-2">
              <input type="checkbox" checked={form[key]} onChange={(e) => set({ [key]: e.target.checked })} className="accent-orange" />
              {text}
            </label>
          ))}
          {!template?.isDefault && (
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={form.isActive} onChange={(e) => set({ isActive: e.target.checked })} className="accent-orange" />
              Switched on
            </label>
          )}
        </div>

        <div className="flex flex-col gap-3 rounded-lg border border-card-border-alt p-4">
          <div className="flex items-center justify-between">
            <p className="text-[12px] font-semibold text-heading">Signatories ({form.signatories.length}/3)</p>
            {form.signatories.length < 3 && (
              <button type="button" onClick={() => set({ signatories: [...form.signatories, { name: { en: '' }, title: { en: '' }, signatureUrl: null }] })} className="flex items-center gap-1 text-xs font-semibold text-orange">
                <Plus size={12} /> Add
              </button>
            )}
          </div>
          {form.signatories.length === 0 && <p className="text-[12px] text-muted">None: the date and number stand along the foot instead.</p>}
          {form.signatories.map((s, i) => (
            <div key={i} className="flex flex-col gap-2 rounded-lg bg-search-bg p-3">
              <div className="grid gap-2 sm:grid-cols-2">
                {setup.languages.map((l) => (
                  <div key={l.code} className="flex flex-col gap-2">
                    <input placeholder={`Name (${l.name})`} value={s.name[l.code] ?? ''} onChange={(e) => setSignatory(i, { name: { ...s.name, [l.code]: e.target.value.slice(0, 80) } })} className={input} />
                    <input placeholder={`Title (${l.name})`} value={s.title[l.code] ?? ''} onChange={(e) => setSignatory(i, { title: { ...s.title, [l.code]: e.target.value.slice(0, 120) } })} className={input} />
                  </div>
                ))}
              </div>
              <div className="flex items-center gap-2">
                <div className="flex-1">
                  <Upload value={s.signatureUrl} onChange={(url) => setSignatory(i, { signatureUrl: url })} text="Upload a signature (PNG with a clear background)" />
                </div>
                <button type="button" title="Remove" onClick={() => set({ signatories: form.signatories.filter((_, j) => j !== i) })} className="text-red-500">
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-lg px-4 py-2 text-sm font-semibold text-heading hover:bg-search-bg">
            Cancel
          </button>
          <button type="button" disabled={busy || form.name.trim().length < 2} onClick={save} className="rounded-lg bg-orange px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
            {busy ? 'Saving…' : 'Save'}
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-2 xl:sticky xl:top-4 xl:self-start">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-[12px] font-semibold text-heading">Preview as</p>
          <select value={sampleTypeId} onChange={(e) => setSampleTypeId(e.target.value)} className="rounded-lg border border-card-border bg-white px-2 py-1 text-xs">
            {setup.types.map((t) => (
              <option key={t.id} value={t.id}>
                {t.names.en}
              </option>
            ))}
          </select>
          <select value={lang} onChange={(e) => setLang(e.target.value)} className="rounded-lg border border-card-border bg-white px-2 py-1 text-xs">
            {setup.languages.map((l) => (
              <option key={l.code} value={l.code}>
                {l.name}
              </option>
            ))}
          </select>
        </div>
        {sample && <CertificatePreviewFrame siteUrl={setup.siteUrl} certificate={sample} lang={lang} />}
      </div>
    </section>
  )
}
