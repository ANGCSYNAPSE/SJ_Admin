import { useEffect, useState } from 'react'
import { apiErrorMessage } from '../../api/client'
import { fetchSetup, type CertificateSetup } from '../../api/certificates'
import { Loader } from '../../components/ui/Loader'
import { CertificatesList } from '../../components/certificates/CertificatesList'
import { IssuePanel } from '../../components/certificates/IssuePanel'
import { TypesPanel } from '../../components/certificates/TypesPanel'
import { TemplatesPanel } from '../../components/certificates/TemplatesPanel'
import { LanguagesPanel } from '../../components/certificates/LanguagesPanel'

type Tab = 'issued' | 'pending' | 'issue' | 'types' | 'templates' | 'languages'
const TABS: [Tab, string][] = [
  ['issued', 'Issued'],
  ['pending', 'Waiting for approval'],
  ['issue', 'Issue certificates'],
  ['types', 'Types & words'],
  ['templates', 'Templates'],
  ['languages', 'Languages & names'],
]

/** Every certificate: issued, waiting, revoked and replaced; issuing them; and the types, templates and languages they use. */
export function Certificates() {
  const [setup, setSetup] = useState<CertificateSetup | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [tab, setTab] = useState<Tab>(() => {
    const hash = window.location.hash.slice(1) as Tab
    return TABS.some(([t]) => t === hash) ? hash : 'issued'
  })

  useEffect(() => {
    let cancelled = false
    fetchSetup()
      .then((s) => !cancelled && setSetup(s))
      .catch((err) => !cancelled && setError(apiErrorMessage(err, 'Could not load the certificates.')))
    return () => {
      cancelled = true
    }
  }, [attempt])

  const choose = (t: Tab) => {
    setTab(t)
    window.history.replaceState(null, '', `#${t}`)
  }
  const reload = () => setAttempt((n) => n + 1)

  if (error) return <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>
  if (!setup) return <Loader label="Loading certificates…" />

  const waiting = setup.types.reduce((n, t) => n + t.pending, 0)

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap gap-1 border-b border-card-border-alt">
        {TABS.map(([value, label]) => (
          <button
            key={value}
            type="button"
            onClick={() => choose(value)}
            className={`border-b-2 px-4 pb-2.5 text-[13px] font-semibold ${tab === value ? 'border-orange text-orange' : 'border-transparent text-muted hover:text-heading'}`}
          >
            {label}
            {value === 'pending' && waiting > 0 && <span className="ml-1.5 rounded-full bg-orange px-1.5 py-0.5 text-[10px] text-white">{waiting}</span>}
          </button>
        ))}
      </div>

      {tab === 'issued' && <CertificatesList key="issued" setup={setup} onChanged={reload} />}
      {tab === 'pending' && <CertificatesList key="pending" setup={setup} pendingOnly onChanged={reload} />}
      {tab === 'issue' && <IssuePanel setup={setup} onIssued={reload} />}
      {tab === 'types' && <TypesPanel setup={setup} onChanged={reload} />}
      {tab === 'templates' && <TemplatesPanel setup={setup} onChanged={reload} />}
      {tab === 'languages' && <LanguagesPanel key={attempt} setup={setup} onChanged={reload} />}
    </div>
  )
}
