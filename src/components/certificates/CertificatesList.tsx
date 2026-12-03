import { useEffect, useState } from 'react'
import { Ban, Check, ExternalLink, Loader2, RefreshCw, Search, X } from 'lucide-react'
import { apiErrorMessage } from '../../api/client'
import {
  STATUS_LABEL,
  approveCertificates,
  fetchCertificates,
  reissueCertificate,
  rejectCertificate,
  revokeCertificate,
  siteAddress,
  type CertificateSetup,
  type CertificateStatus,
  type IssuedCertificate,
} from '../../api/certificates'
import { formatDate } from '../../lib/format'
import { useToast } from '../ui/Toast'
import { Loader } from '../ui/Loader'

const input = 'w-full rounded-lg border border-card-border bg-white px-3 py-2 text-sm text-heading focus:border-orange focus:outline-none'
const PAGE = 50

/** Issued certificates (or those waiting for approval): search, open, approve, turn down, reissue and revoke. */
export function CertificatesList({ setup, pendingOnly = false, onChanged }: { setup: CertificateSetup; pendingOnly?: boolean; onChanged: () => void }) {
  const toast = useToast()
  const [status, setStatus] = useState<CertificateStatus | ''>(pendingOnly ? 'pending' : 'issued')
  const [typeId, setTypeId] = useState('')
  const [q, setQ] = useState('')
  const [search, setSearch] = useState('')
  const [rows, setRows] = useState<IssuedCertificate[] | null>(null)
  const [total, setTotal] = useState(0)
  const [limit, setLimit] = useState(PAGE)
  const [error, setError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [busy, setBusy] = useState<string | null>(null)
  const [chosen, setChosen] = useState<Set<string>>(new Set())
  const [reissuing, setReissuing] = useState<IssuedCertificate | null>(null)
  const site = siteAddress(setup.siteUrl)

  useEffect(() => {
    let cancelled = false
    fetchCertificates({ status: status || undefined, typeId: typeId || undefined, q: search || undefined, limit })
      .then((r) => {
        if (cancelled) return
        setRows(r.items)
        setTotal(r.total)
        setError(null)
      })
      .catch((err) => !cancelled && setError(apiErrorMessage(err, 'Could not load the certificates.')))
    return () => {
      cancelled = true
    }
  }, [status, typeId, search, limit, attempt])

  async function act(id: string, work: () => Promise<string>) {
    setBusy(id)
    try {
      toast.success(await work())
      setChosen(new Set())
      setAttempt((n) => n + 1)
      onChanged()
    } catch (err) {
      toast.error(apiErrorMessage(err, 'That did not work.'))
    } finally {
      setBusy(null)
    }
  }

  const ask = (question: string) => {
    const reason = window.prompt(question)
    if (reason === null) return null
    if (reason.trim().length < 3) {
      toast.error('Give a reason (a few words).')
      return null
    }
    return reason.trim()
  }

  const pending = rows?.filter((r) => r.status === 'pending') ?? []

  return (
    <section className="flex flex-col rounded-xl border border-card-border-alt bg-white">
      <div className="flex flex-wrap items-center gap-2 border-b border-card-border-alt px-5 py-3">
        {!pendingOnly &&
          (['issued', 'revoked', 'replaced', 'ended', 'rejected', ''] as const).map((s) => (
            <button
              key={s || 'all'}
              type="button"
              onClick={() => setStatus(s)}
              className={`rounded-full border px-3 py-1 text-xs font-semibold ${status === s ? 'border-orange bg-orange text-white' : 'border-header-border text-heading'}`}
            >
              {s ? STATUS_LABEL[s].label : 'All'}
            </button>
          ))}
        <select value={typeId} onChange={(e) => setTypeId(e.target.value)} className="rounded-lg border border-card-border bg-white px-2 py-1.5 text-xs text-heading">
          <option value="">Every type</option>
          {setup.types.map((t) => (
            <option key={t.id} value={t.id}>
              {t.names.en}
            </option>
          ))}
        </select>
        <form
          className="ml-auto flex items-center gap-1.5 rounded-lg border border-card-border px-2"
          onSubmit={(e) => {
            e.preventDefault()
            setSearch(q.trim())
            setLimit(PAGE)
          }}
        >
          <Search size={13} className="text-muted" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, mobile, number…" className="w-52 py-1.5 text-xs focus:outline-none" />
        </form>
      </div>

      {pendingOnly && pending.length > 0 && (
        <div className="flex flex-wrap items-center gap-3 border-b border-card-border-alt bg-[#fffbf0] px-5 py-2.5 text-[12px]">
          <label className="flex items-center gap-2 font-semibold text-heading">
            <input
              type="checkbox"
              checked={chosen.size === pending.length}
              onChange={(e) => setChosen(e.target.checked ? new Set(pending.map((p) => p.id)) : new Set())}
              className="accent-orange"
            />
            Choose all
          </label>
          <button
            type="button"
            disabled={!chosen.size || busy !== null}
            onClick={() => act('bulk', () => approveCertificates([...chosen]))}
            className="flex items-center gap-1.5 rounded-lg bg-success px-3 py-1.5 font-semibold text-white disabled:opacity-40"
          >
            <Check size={13} /> Approve and issue {chosen.size || ''}
          </button>
        </div>
      )}

      {error ? (
        <p className="m-5 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>
      ) : !rows ? (
        <Loader label="Loading certificates…" />
      ) : rows.length === 0 ? (
        <p className="px-5 py-10 text-center text-sm text-muted">{pendingOnly ? 'Nothing is waiting for approval.' : 'No certificates here.'}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-[13px]">
            <thead className="bg-[#faf6ee] text-[11px] uppercase text-[#666]">
              <tr>
                {[pendingOnly ? '' : null, 'Holder', 'Certificate', 'Number', 'Issued', 'Status', ''].filter((h) => h !== null).map((h, i) => (
                  <th key={`${h}-${i}`} className="px-4 py-2.5 font-semibold">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((c) => (
                <tr key={c.id} className="border-t border-card-border-alt align-top">
                  {pendingOnly && (
                    <td className="px-4 py-3">
                      <input
                        type="checkbox"
                        checked={chosen.has(c.id)}
                        onChange={(e) => {
                          const next = new Set(chosen)
                          if (e.target.checked) next.add(c.id)
                          else next.delete(c.id)
                          setChosen(next)
                        }}
                        className="accent-orange"
                      />
                    </td>
                  )}
                  <td className="px-4 py-3">
                    <p className="font-semibold text-heading">{c.holder}</p>
                    <p className="text-[11px] text-muted">{c.mobile || c.email}</p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="text-heading">{c.typeName}</p>
                    <p className="max-w-[320px] text-[11px] text-muted">{c.title}</p>
                  </td>
                  <td className="px-4 py-3 font-mono text-[12px]">
                    {c.number}
                    {c.replacedByNumber && <p className="font-sans text-[11px] text-muted">→ {c.replacedByNumber}</p>}
                  </td>
                  <td className="px-4 py-3 text-[12px]">{formatDate(c.issuedAt)}</td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex rounded-md px-2 py-0.5 text-[11px] font-semibold ${STATUS_LABEL[c.status].style}`}>{STATUS_LABEL[c.status].label}</span>
                    {c.revokeReason && c.status !== 'issued' && <p className="mt-1 max-w-[200px] text-[11px] text-muted">{c.revokeReason}</p>}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-2.5">
                      {busy === c.id && <Loader2 size={14} className="animate-spin text-orange" />}
                      <a href={`${site}/certificates/${c.number}`} target="_blank" rel="noreferrer" title="Open on the website" className="text-heading">
                        <ExternalLink size={14} />
                      </a>
                      {c.status === 'pending' && (
                        <>
                          <button type="button" title="Approve and issue" disabled={busy !== null} onClick={() => act(c.id, () => approveCertificates([c.id]))} className="text-success disabled:opacity-40">
                            <Check size={15} />
                          </button>
                          <button
                            type="button"
                            title="Turn down"
                            disabled={busy !== null}
                            onClick={() => {
                              const reason = ask(`Turn down ${c.typeName} for ${c.holder}? Reason:`)
                              if (reason) void act(c.id, () => rejectCertificate(c.id, reason))
                            }}
                            className="text-red-500 disabled:opacity-40"
                          >
                            <X size={15} />
                          </button>
                        </>
                      )}
                      {c.status === 'issued' && (
                        <>
                          <button type="button" title="Reissue (a new number)" disabled={busy !== null} onClick={() => setReissuing(c)} className="text-heading disabled:opacity-40">
                            <RefreshCw size={14} />
                          </button>
                          <button
                            type="button"
                            title="Revoke"
                            disabled={busy !== null}
                            onClick={() => {
                              const reason = ask(`Revoke ${c.number} (${c.holder})? It will show as no longer valid. Reason (kept in the audit log):`)
                              if (reason) void act(c.id, () => revokeCertificate(c.id, reason))
                            }}
                            className="text-red-500 disabled:opacity-40"
                          >
                            <Ban size={14} />
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {rows.length < total && (
            <div className="border-t border-card-border-alt p-3 text-center">
              <button type="button" onClick={() => setLimit((n) => n + PAGE)} className="text-xs font-semibold text-orange">
                Show more ({total - rows.length} left)
              </button>
            </div>
          )}
        </div>
      )}

      {reissuing && (
        <ReissueDialog
          certificate={reissuing}
          setup={setup}
          onClose={() => setReissuing(null)}
          onSave={(input) =>
            act(reissuing.id, async () => {
              const text = await reissueCertificate(reissuing.id, input)
              setReissuing(null)
              return text
            })
          }
        />
      )}
    </section>
  )
}

function ReissueDialog({
  certificate,
  setup,
  onClose,
  onSave,
}: {
  certificate: IssuedCertificate
  setup: CertificateSetup
  onClose: () => void
  onSave: (input: { reason: string; templateId?: string; lang?: string; title?: string }) => void
}) {
  const [templateId, setTemplateId] = useState('')
  const [lang, setLang] = useState('')
  const [title, setTitle] = useState(certificate.title)
  const [reason, setReason] = useState('')

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="flex w-full max-w-lg flex-col gap-4 rounded-2xl bg-white p-6 shadow-xl">
        <div>
          <p className="text-lg font-semibold text-heading">Reissue {certificate.number}</p>
          <p className="text-[12px] text-muted">
            {certificate.holder} gets a new certificate with a new number. The old number stays on record as replaced and points to the new one.
          </p>
        </div>
        <label className="flex flex-col gap-1 text-[12px] font-semibold text-heading">
          Template
          <select value={templateId} onChange={(e) => setTemplateId(e.target.value)} className={input}>
            <option value="">Keep as it is</option>
            {setup.templates
              .filter((t) => t.isActive)
              .map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-[12px] font-semibold text-heading">
          Opens in
          <select value={lang} onChange={(e) => setLang(e.target.value)} className={input}>
            <option value="">Keep as it is</option>
            {setup.languages.map((l) => (
              <option key={l.code} value={l.code}>
                {l.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-[12px] font-semibold text-heading">
          What it is for
          <input value={title} onChange={(e) => setTitle(e.target.value.slice(0, 255))} className={input} />
        </label>
        <label className="flex flex-col gap-1 text-[12px] font-semibold text-heading">
          Reason (kept in the audit log)
          <textarea rows={2} value={reason} onChange={(e) => setReason(e.target.value.slice(0, 500))} className={`${input} resize-none`} />
        </label>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-lg px-4 py-2 text-sm font-semibold text-heading hover:bg-search-bg">
            Cancel
          </button>
          <button
            type="button"
            disabled={reason.trim().length < 3 || !title.trim()}
            onClick={() =>
              onSave({
                reason: reason.trim(),
                ...(templateId ? { templateId } : {}),
                ...(lang ? { lang } : {}),
                ...(title.trim() !== certificate.title ? { title: title.trim() } : {}),
              })
            }
            className="rounded-lg bg-orange px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
          >
            Reissue
          </button>
        </div>
      </div>
    </div>
  )
}
