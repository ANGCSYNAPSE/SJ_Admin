import { useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import {
  Award,
  Building2,
  Check,
  ExternalLink,
  Gift,
  KeyRound,
  Loader2,
  LogOut,
  Megaphone,
  MonitorPlay,
  Share2,
  ShieldCheck,
  type LucideIcon,
} from 'lucide-react'
import { apiErrorMessage, apiFieldErrors } from '../../api/client'
import { CERTIFICATE_DESIGNS, fetchSiteSettings, saveSiteSettings, signOutEverywhere, type SettingsSection, type SiteSettings } from '../../api/settings'
import { fetchReferralRules } from '../../api/referrals'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../components/ui/Toast'
import { Loader } from '../../components/ui/Loader'
import { formatDateTime } from '../../lib/format'
import type { ReferralRules } from '../../types/api'

const input =
  'w-full rounded-lg border border-card-border bg-search-bg px-3 py-2.5 text-sm text-heading focus:border-orange focus:bg-white focus:outline-none'

const SECTIONS: { id: string; label: string; icon: LucideIcon }[] = [
  { id: 'organisation', label: 'Organisation & contact', icon: Building2 },
  { id: 'social', label: 'Social media', icon: Share2 },
  { id: 'announcement', label: 'Website notice', icon: Megaphone },
  { id: 'darshan', label: 'Live darshan', icon: MonitorPlay },
  { id: 'certificate', label: 'Certificate design', icon: Award },
  { id: 'referrals', label: 'Referral network', icon: Gift },
  { id: 'security', label: 'Account & security', icon: ShieldCheck },
]

const TONES: Record<SiteSettings['announcement']['tone'], { label: string; style: string }> = {
  info: { label: 'Information (saffron)', style: 'bg-[#e47105] text-white' },
  festival: { label: 'Festival (maroon and gold)', style: 'bg-gradient-to-r from-[#6b1f1f] to-[#9b2335] text-[#ffe9b0]' },
  alert: { label: 'Important (red)', style: 'bg-[#b91c1c] text-white' },
}

function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5 text-[13px] font-semibold text-heading">
      {label}
      {children}
      {error ? <span className="text-[12px] font-normal text-red-600">{error}</span> : hint && <span className="text-[12px] font-normal text-muted">{hint}</span>}
    </label>
  )
}

function Card({ id, icon: Icon, title, text, children }: { id: string; icon: LucideIcon; title: string; text: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-24 rounded-xl border border-card-border-alt bg-white">
      <header className="flex items-start gap-3 border-b border-card-border-alt px-6 py-4">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-icon-tint text-orange">
          <Icon size={17} />
        </span>
        <div>
          <h2 className="font-display text-lg font-bold text-maroon">{title}</h2>
          <p className="text-[13px] text-body">{text}</p>
        </div>
      </header>
      <div className="flex flex-col gap-4 px-6 py-5">{children}</div>
    </section>
  )
}

function SaveButton({ busy, onClick, label = 'Save' }: { busy: boolean; onClick: () => void; label?: string }) {
  return (
    <div>
      <button
        type="button"
        disabled={busy}
        onClick={onClick}
        className="flex items-center gap-2 rounded-lg bg-orange px-5 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
      >
        {busy && <Loader2 size={14} className="animate-spin" />}
        {label}
      </button>
    </div>
  )
}

/**
 * The admin's Settings: what the website shows about Shyam Jagat Foundation (contact details, social links, a notice across the top,
 * the live darshan channel), the referral network's main account, and this admin's own sign-ins.
 */
export function Settings() {
  const toast = useToast()
  const { logout } = useAuth()
  const [saved, setSaved] = useState<SiteSettings | null>(null)
  const [draft, setDraft] = useState<SiteSettings | null>(null)
  const [rules, setRules] = useState<ReferralRules | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [errors, setErrors] = useState<Record<string, string>>({})

  useEffect(() => {
    let cancelled = false
    fetchSiteSettings()
      .then((s) => {
        if (cancelled) return
        setSaved(s)
        setDraft(s)
      })
      .catch((err) => !cancelled && setError(apiErrorMessage(err, 'Could not load the settings. The backend may need its latest version.')))
    fetchReferralRules()
      .then((r) => !cancelled && setRules(r))
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [])

  if (error) return <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>
  if (!draft || !saved) return <Loader label="Loading settings…" />

  function set<K extends SettingsSection>(section: K, patch: Partial<SiteSettings[K]>) {
    setDraft((d) => (d ? { ...d, [section]: { ...d[section], ...patch } } : d))
  }

  async function save(section: SettingsSection) {
    if (!draft) return
    setBusy(section)
    setErrors({})
    try {
      const { settings, message } = await saveSiteSettings(section, draft[section])
      setSaved(settings)
      setDraft((d) => (d ? { ...d, [section]: settings[section], updatedAt: settings.updatedAt } : d))
      toast.success(message ?? 'Saved.')
    } catch (err) {
      // field errors come back as "organisation.contactEmail"
      setErrors(Object.fromEntries(Object.entries(apiFieldErrors(err)).map(([k, v]) => [k.split('.').pop() ?? k, v])))
      toast.error(apiErrorMessage(err, 'Could not save.'))
    } finally {
      setBusy(null)
    }
  }

  async function endEverywhere() {
    if (!window.confirm('Sign out of the admin panel and the website on every device, including this one? You will need to sign in again.')) return
    setBusy('security')
    try {
      await signOutEverywhere()
      toast.success('Signed out on every device.')
      await logout().catch(() => undefined)
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Could not sign out everywhere.'))
      setBusy(null)
    }
  }

  const o = draft.organisation
  const social = draft.social
  const notice = draft.announcement
  const darshan = draft.darshan
  // an older backend sends no certificate section: Royal Blue, as the website shows then
  const design = draft.certificate?.design ?? 'sapphire'

  return (
    <div className="grid gap-6 lg:grid-cols-[220px_minmax(0,1fr)]">
      <nav className="h-fit rounded-xl border border-card-border-alt bg-white p-2 lg:sticky lg:top-24" aria-label="Settings sections">
        {SECTIONS.map((s) => (
          <a key={s.id} href={`#${s.id}`} className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-semibold text-heading hover:bg-search-bg">
            <s.icon size={15} className="text-orange" />
            {s.label}
          </a>
        ))}
        {saved.updatedAt && <p className="px-3 pb-1 pt-3 text-[11px] text-muted">Last saved {formatDateTime(saved.updatedAt)}</p>}
      </nav>

      <div className="flex min-w-0 flex-col gap-6">
        <Card id="organisation" icon={Building2} title="Organisation & contact" text="Shown in the website's footer, on the Contact page and on membership cards.">
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Organisation name" error={errors.name}>
              <input value={o.name} onChange={(e) => set('organisation', { name: e.target.value })} className={input} />
            </Field>
            <Field label="Tagline" error={errors.tagline}>
              <input value={o.tagline} onChange={(e) => set('organisation', { tagline: e.target.value })} className={input} />
            </Field>
            <Field label="Contact email" error={errors.contactEmail}>
              <input type="email" value={o.contactEmail} onChange={(e) => set('organisation', { contactEmail: e.target.value })} className={input} />
            </Field>
            <Field label="Phone" error={errors.phone}>
              <input value={o.phone} onChange={(e) => set('organisation', { phone: e.target.value })} className={input} />
            </Field>
            <Field label="WhatsApp number" hint="Visitors can message this number from the website." error={errors.whatsapp}>
              <input value={o.whatsapp} onChange={(e) => set('organisation', { whatsapp: e.target.value })} className={input} />
            </Field>
            <Field label="Office address" error={errors.office}>
              <textarea rows={2} value={o.office} onChange={(e) => set('organisation', { office: e.target.value })} className={input} />
            </Field>
          </div>
          <SaveButton busy={busy === 'organisation'} onClick={() => save('organisation')} />
        </Card>

        <Card id="social" icon={Share2} title="Social media" text="The icons in the website's footer. Leave a link empty to hide that icon.">
          <div className="grid gap-4 md:grid-cols-2">
            {(
              [
                ['facebook', 'Facebook page'],
                ['instagram', 'Instagram'],
                ['youtube', 'YouTube channel'],
                ['twitter', 'X (Twitter)'],
              ] as [keyof SiteSettings['social'], string][]
            ).map(([key, label]) => (
              <Field key={key} label={label} error={errors[key]}>
                <input value={social[key]} placeholder="https://" onChange={(e) => set('social', { [key]: e.target.value })} className={input} />
              </Field>
            ))}
          </div>
          <SaveButton busy={busy === 'social'} onClick={() => save('social')} />
        </Card>

        <Card id="announcement" icon={Megaphone} title="Website notice" text="A short line across the top of every page of the website, for a festival, an event or an important message.">
          <label className="flex w-fit cursor-pointer items-center gap-2.5 text-[13px] font-semibold text-heading">
            <input type="checkbox" checked={notice.enabled} onChange={(e) => set('announcement', { enabled: e.target.checked })} className="size-4 accent-orange" />
            Show the notice on the website
          </label>
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Notice" hint={`${notice.text.length}/200`} error={errors.text}>
              <input value={notice.text} maxLength={200} placeholder="e.g. Phalgun Mela: special darshan timings from 10 March" onChange={(e) => set('announcement', { text: e.target.value })} className={input} />
            </Field>
            <Field label="Link (optional)" hint="A page of the website, e.g. /events, or a full web address." error={errors.link}>
              <input value={notice.link} placeholder="/events" onChange={(e) => set('announcement', { link: e.target.value })} className={input} />
            </Field>
            <Field label="Colour">
              <select value={notice.tone} onChange={(e) => set('announcement', { tone: e.target.value as SiteSettings['announcement']['tone'] })} className={input}>
                {Object.entries(TONES).map(([value, t]) => (
                  <option key={value} value={value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <div>
            <p className="mb-1.5 text-[12px] font-semibold text-muted">Preview</p>
            <div className={`rounded-lg px-4 py-2 text-center text-[13px] font-semibold ${TONES[notice.tone].style} ${notice.enabled ? '' : 'opacity-50'}`}>
              {notice.text || 'Your notice will look like this.'}
              {notice.link && <span className="ml-2 underline">Know more</span>}
            </div>
            {!notice.enabled && <p className="mt-1 text-[11px] text-muted">Switched off: the website does not show it.</p>}
          </div>
          <SaveButton busy={busy === 'announcement'} onClick={() => save('announcement')} />
        </Card>

        <Card id="darshan" icon={MonitorPlay} title="Live darshan" text="The temple's YouTube channel for the daily aarti, linked from the website's darshan section.">
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Live stream address" hint="The channel's /live address opens whatever aarti is streaming now." error={errors.liveUrl}>
              <input value={darshan.liveUrl} onChange={(e) => set('darshan', { liveUrl: e.target.value })} className={input} />
            </Field>
            <Field label="Channel address" error={errors.channelUrl}>
              <input value={darshan.channelUrl} onChange={(e) => set('darshan', { channelUrl: e.target.value })} className={input} />
            </Field>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <SaveButton busy={busy === 'darshan'} onClick={() => save('darshan')} />
            {saved.darshan.liveUrl && (
              <a href={saved.darshan.liveUrl} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 text-[13px] font-semibold text-orange hover:underline">
                Open the live aarti <ExternalLink size={13} />
              </a>
            )}
          </div>
        </Card>

        <Card id="certificate" icon={Award} title="Certificate design" text="Members do not choose a design: every certificate of appreciation on the website is drawn in the one chosen here.">
          <div role="radiogroup" aria-label="Certificate design" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {CERTIFICATE_DESIGNS.map((d) => {
              const on = design === d.id
              return (
                <button
                  key={d.id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => set('certificate', { design: d.id })}
                  className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-left transition-colors ${on ? 'border-orange bg-orange/5 ring-2 ring-orange/30' : 'border-card-border hover:bg-search-bg'}`}
                >
                  <span className="flex h-10 w-14 shrink-0 overflow-hidden rounded-md border border-card-border" aria-hidden>
                    {d.colours.map((c) => (
                      <span key={c} className="flex-1" style={{ background: c }} />
                    ))}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-heading">{d.name}</span>
                    {d.id === 'sapphire' && <span className="block text-[11px] text-muted">Default</span>}
                  </span>
                  {on && <Check size={16} className="shrink-0 text-orange" />}
                </button>
              )
            })}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <SaveButton busy={busy === 'certificate'} onClick={() => save('certificate')} />
            {(saved.certificate?.design ?? 'sapphire') !== design && <span className="text-[12px] text-muted">Not saved yet: members still see {CERTIFICATE_DESIGNS.find((d) => d.id === (saved.certificate?.design ?? 'sapphire'))?.name}.</span>}
          </div>
        </Card>

        <Card id="referrals" icon={Gift} title="Referral network" text="Who sits at the top of the tree and what each referral is worth.">
          {rules ? (
            <dl className="grid gap-3 text-[13px] sm:grid-cols-2 lg:grid-cols-4">
              {[
                ['New person', `${rules.welcomePoints ?? 0} welcome + ${rules.referralBonusPoints ?? 0} with a code`],
                ['Owner of the code', `${rules.levelPoints[0] ?? 0} points`],
                [
                  'Up the chain',
                  [...(rules.uplinePercents ?? []).map((p, i) => `L${i + 2}: ${p}%`), ...(rules.deeperPercent ? [`then ${rules.deeperPercent}%`] : [])].join(' · ') || 'None (direct only)',
                ],
                ['Main account, per registration', `${rules.rootPoints ?? 0} points (${rules.masterPercent ?? 0}%)`],
              ].map(([label, value]) => (
                <div key={label} className="rounded-lg bg-search-bg px-3 py-2.5">
                  <dt className="text-[11px] text-muted">{label}</dt>
                  <dd className="font-semibold text-heading">{value}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="text-[13px] text-muted">The referral rules could not be read.</p>
          )}
          <div>
            <Link to="/referrals?tab=settings" className="inline-flex items-center gap-2 rounded-lg border border-header-border px-4 py-2.5 text-sm font-semibold text-heading hover:bg-search-bg">
              Change points and the main account
            </Link>
          </div>
        </Card>

        <Card id="security" icon={ShieldCheck} title="Account & security" text="Your own sign-in to the admin panel.">
          <div className="flex flex-wrap gap-3">
            <Link to="/profile" className="flex items-center gap-2 rounded-lg border border-header-border px-4 py-2.5 text-sm font-semibold text-heading hover:bg-search-bg">
              <KeyRound size={15} className="text-orange" />
              Change my password
            </Link>
            <button
              type="button"
              disabled={busy === 'security'}
              onClick={endEverywhere}
              className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm font-semibold text-red-700 hover:bg-red-100 disabled:opacity-60"
            >
              {busy === 'security' ? <Loader2 size={15} className="animate-spin" /> : <LogOut size={15} />}
              Sign out on every device
            </button>
          </div>
          <p className="text-[12px] text-muted">
            Use this if you signed in on a shared or lost device. Every sign-in of your account ends at once, here and elsewhere.
          </p>
        </Card>
      </div>
    </div>
  )
}
