import { useEffect, useState } from 'react'
import { DateTimePicker } from '../ui/DateTimePicker'
import { Loader2, Search, X } from 'lucide-react'
import { apiErrorMessage } from '../../api/client'
import { fetchUsers } from '../../api/users'
import { RULE_LABEL, fetchEligible, issueCertificates, sampleCertificate, type CertificateSetup, type EligiblePerson, type IssueResult } from '../../api/certificates'
import type { AdminUser } from '../../types/api'
import { useToast } from '../ui/Toast'
import { CertificatePreviewFrame } from './CertificatePreviewFrame'

const input = 'w-full rounded-lg border border-card-border bg-white px-3 py-2 text-sm text-heading focus:border-orange focus:outline-none'
const label = 'flex flex-col gap-1 text-[12px] font-semibold text-heading'
type Person = { id: string; name: string; contact: string }

/**
 * Issues a certificate to one person or many. A type with a rule (paid members, volunteers, referrals) lists who meets it;
 * one the team gives by hand (recognition, achievements) goes to the people chosen, for what the team writes. Event and
 * team certificates are issued by their own pages and appointments, so here they need a reason to be issued anyway.
 */
export function IssuePanel({ setup, onIssued }: { setup: CertificateSetup; onIssued: () => void }) {
  const toast = useToast()
  const types = setup.types.filter((t) => t.isActive)
  const [typeId, setTypeId] = useState(types.find((t) => t.rule === 'manual')?.id ?? types[0]?.id ?? '')
  const type = types.find((t) => t.id === typeId)
  const byRule = type ? ['membership', 'volunteer', 'referrals'].includes(type.rule) : false
  const automatic = type ? ['event', 'team', 'seva'].includes(type.rule) : false

  const [eligible, setEligible] = useState<{ typeId: string; people: EligiblePerson[] } | null>(null)
  const [eligibleError, setEligibleError] = useState<string | null>(null)
  const [users, setUsers] = useState<AdminUser[] | null>(null)
  const [search, setSearch] = useState('')
  const [chosen, setChosen] = useState<Person[]>([])
  const [title, setTitle] = useState('')
  const [titleHi, setTitleHi] = useState('')
  const [date, setDate] = useState('')
  const [templateId, setTemplateId] = useState('')
  const [lang, setLang] = useState('en')
  const [override, setOverride] = useState('')
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<IssueResult | null>(null)

  useEffect(() => {
    let cancelled = false
    fetchUsers()
      .then((u) => !cancelled && setUsers(u))
      .catch(() => !cancelled && setUsers([]))
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (!byRule) return
    let cancelled = false
    fetchEligible(typeId)
      .then((r) => !cancelled && setEligible({ typeId, people: r.people }))
      .catch((err) => !cancelled && setEligibleError(apiErrorMessage(err, 'Could not find who is eligible.')))
    return () => {
      cancelled = true
    }
  }, [typeId, byRule])

  const people = byRule && eligible?.typeId === typeId ? eligible.people : null
  const query = search.trim().toLowerCase()
  const matches = !query || !users ? [] : users.filter((u) => [u.fullName, u.email, u.mobile].some((v) => v?.toLowerCase().includes(query)) && !chosen.some((c) => c.id === u.id)).slice(0, 8)

  const first = chosen[0]
  // (the React Compiler keeps these from being remade on every render)
  const sample = !type
    ? null
    : sampleCertificate(setup, type, setup.templates.find((t) => t.id === (templateId || type.templateId)) ?? null, {
      ...(first ? { holder: first.name, holderNames: {} } : {}),
      title: title || type.names.en,
        titles: titleHi.trim() ? { en: title, hi: titleHi.trim() } : null,
      })

  function choose(next: string) {
    setTypeId(next)
    setChosen([])
    setResult(null)
    setOverride('')
  }

  async function issue() {
    if (!type) return
    setBusy(true)
    setResult(null)
    try {
      const { message, result: done } = await issueCertificates({
        typeId: type.id,
        userIds: chosen.map((c) => c.id),
        ...(title.trim() ? { title: title.trim() } : {}),
        ...(titleHi.trim() ? { titles: { en: title.trim(), hi: titleHi.trim() } } : {}),
        ...(date ? { date } : {}),
        ...(templateId ? { templateId } : {}),
        ...(lang !== 'en' ? { lang } : {}),
        ...(override.trim() ? { override: override.trim() } : {}),
      })
      setResult(done)
      if (done.issued) toast.success(message)
      else toast.error(message)
      setChosen([])
      if (byRule) setEligible(null)
      onIssued()
      if (byRule) fetchEligible(type.id).then((r) => setEligible({ typeId: type.id, people: r.people })).catch(() => undefined)
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Could not issue the certificates.'))
    } finally {
      setBusy(false)
    }
  }

  const ready = type && chosen.length > 0 && (type.rule !== 'manual' || title.trim()) && (!automatic || override.trim().length >= 5)

  return (
    <section className="grid gap-6 rounded-xl border border-card-border-alt bg-white p-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <div className="flex flex-col gap-4">
        <label className={label}>
          Certificate
          <select value={typeId} onChange={(e) => choose(e.target.value)} className={input}>
            {types.map((t) => (
              <option key={t.id} value={t.id}>
                {t.names.en} · {RULE_LABEL[t.rule]}
              </option>
            ))}
          </select>
        </label>

        {automatic && (
          <p className="rounded-lg bg-[#fff9e6] px-3 py-2 text-[12px] text-[#7a5a00]">
            {type?.rule === 'event'
              ? "Event certificates are issued from the event's page (Events → Manage → Certificates), by the event's rule."
              : type?.rule === 'team'
                ? 'Team certificates are issued by themselves when an appointment is approved, and replaced when the designation changes.'
                : 'Seva certificates will follow verified seva.'}{' '}
            To issue one here anyway, say why below.
          </p>
        )}

        {byRule ? (
          <div className="flex flex-col gap-2">
            <p className="text-[12px] font-semibold text-heading">
              Who meets the rule and does not hold it yet{type?.rule === 'referrals' && type.ruleValue ? ` (at least ${type.ruleValue} people brought in)` : ''}
            </p>
            {eligibleError && !people ? (
              <p className="text-[12px] text-red-600">{eligibleError}</p>
            ) : !people ? (
              <Loader2 size={16} className="animate-spin text-orange" />
            ) : people.length === 0 ? (
              <p className="text-[12px] text-muted">Nobody: everyone who meets it holds it already.</p>
            ) : (
              <div className="max-h-72 overflow-y-auto rounded-lg border border-card-border-alt">
                <label className="flex items-center gap-2 border-b border-card-border-alt bg-[#faf6ee] px-3 py-2 text-[12px] font-semibold text-heading">
                  <input
                    type="checkbox"
                    checked={chosen.length === people.length}
                    onChange={(e) => setChosen(e.target.checked ? people.map((p) => ({ id: p.userId, name: p.fullName, contact: p.mobile ?? p.email ?? '' })) : [])}
                    className="accent-orange"
                  />
                  Everyone ({people.length})
                </label>
                {people.map((p) => (
                  <label key={p.userId} className="flex items-center gap-2 border-b border-card-border-alt px-3 py-2 text-[12px] last:border-0">
                    <input
                      type="checkbox"
                      checked={chosen.some((c) => c.id === p.userId)}
                      onChange={(e) => setChosen(e.target.checked ? [...chosen, { id: p.userId, name: p.fullName, contact: p.mobile ?? '' }] : chosen.filter((c) => c.id !== p.userId))}
                      className="accent-orange"
                    />
                    <span className="font-semibold text-heading">{p.fullName}</span>
                    <span className="text-muted">{p.mobile || p.email}</span>
                    {type?.rule === 'referrals' && <span className="ml-auto text-muted">{p.referrals} brought in</span>}
                  </label>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            <p className="text-[12px] font-semibold text-heading">People</p>
            <div className="relative">
              <div className="flex items-center gap-2 rounded-lg border border-card-border px-3">
                <Search size={14} className="text-muted" />
                <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={users ? 'Search by name, mobile or email' : 'Loading people…'} className="w-full py-2 text-sm focus:outline-none" />
              </div>
              {matches.length > 0 && (
                <ul className="absolute z-10 mt-1 w-full overflow-hidden rounded-lg border border-card-border bg-white shadow-lg">
                  {matches.map((u) => (
                    <li key={u.id}>
                      <button
                        type="button"
                        onClick={() => {
                          setChosen([...chosen, { id: u.id, name: u.fullName, contact: u.mobile || u.email }])
                          setSearch('')
                        }}
                        className="flex w-full items-center justify-between px-3 py-2 text-left text-[13px] hover:bg-search-bg"
                      >
                        <span className="font-semibold text-heading">{u.fullName}</span>
                        <span className="text-[11px] text-muted">{u.mobile || u.email}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            {chosen.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {chosen.map((c) => (
                  <span key={c.id} className="flex items-center gap-1 rounded-full bg-search-bg px-2.5 py-1 text-[12px] text-heading">
                    {c.name}
                    <button type="button" title="Remove" onClick={() => setChosen(chosen.filter((x) => x.id !== c.id))}>
                      <X size={12} />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        {type?.rule === 'manual' && (
          <div className="grid gap-3 sm:grid-cols-2">
            <label className={label}>
              What it is for (English)
              <input value={title} onChange={(e) => setTitle(e.target.value.slice(0, 255))} placeholder="e.g. outstanding seva at Phalgun Mela 2026" className={input} />
            </label>
            <label className={label}>
              The same in Hindi (optional)
              <input value={titleHi} onChange={(e) => setTitleHi(e.target.value.slice(0, 255))} lang="hi" className={input} />
            </label>
          </div>
        )}

        <div className="grid gap-3 sm:grid-cols-3">
          <label className={label}>
            Date it records
            <DateTimePicker clearable={false} value={date} onChange={setDate} />
          </label>
          <label className={label}>
            Template
            <select value={templateId} onChange={(e) => setTemplateId(e.target.value)} className={input}>
              <option value="">The type&apos;s own</option>
              {setup.templates
                .filter((t) => t.isActive)
                .map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
            </select>
          </label>
          <label className={label}>
            Opens in
            <select value={lang} onChange={(e) => setLang(e.target.value)} className={input}>
              {setup.languages.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.name}
                </option>
              ))}
            </select>
          </label>
        </div>

        {(automatic || byRule) && (
          <label className={label}>
            {automatic ? 'Why issue it here (kept in the audit log)' : 'Issue even to those who do not meet the rule? Say why (optional)'}
            <input value={override} onChange={(e) => setOverride(e.target.value.slice(0, 300))} className={input} />
          </label>
        )}

        <div className="flex items-center justify-end gap-3">
          {chosen.length > 0 && <p className="text-[12px] text-muted">{chosen.length} chosen</p>}
          <button type="button" disabled={!ready || busy} onClick={issue} className="flex items-center gap-2 rounded-lg bg-orange px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
            {busy && <Loader2 size={13} className="animate-spin" />} Issue {chosen.length > 1 ? `${chosen.length} certificates` : 'the certificate'}
          </button>
        </div>

        {result && result.skipped.length > 0 && (
          <div className="rounded-lg bg-search-bg px-3 py-2 text-[12px] text-body">
            <p className="font-semibold text-heading">Not issued ({result.skipped.length})</p>
            <ul className="mt-1 list-disc pl-4">
              {result.skipped.slice(0, 20).map((s) => (
                <li key={s.userId}>
                  {s.name ?? s.userId}: {s.reason}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <div className="flex flex-col gap-2 xl:sticky xl:top-4 xl:self-start">
        <p className="text-[12px] font-semibold text-heading">Preview{first ? ` for ${first.name}` : ''}</p>
        {sample && <CertificatePreviewFrame siteUrl={setup.siteUrl} certificate={sample} lang={lang} />}
        <p className="text-[11px] text-muted">Each person&apos;s own name is used, as they saved it for each language.</p>
      </div>
    </section>
  )
}
