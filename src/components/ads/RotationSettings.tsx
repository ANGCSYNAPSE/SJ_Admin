import { useEffect, useState } from 'react'
import { Check, Loader2, Timer } from 'lucide-react'
import { fetchAdRotation, saveAdRotation } from '../../api/ads'
import { apiErrorMessage } from '../../api/client'
import type { AdRotation } from '../../types/api'

const inputClass =
  'rounded-lg border border-card-border-alt bg-white px-3 py-2 text-[13px] text-heading focus:border-orange focus:outline-none'

/** The website scrolls its ads quickly: every 2 to 3 seconds. */
const TIMES = [2, 2.5, 3]
const nearest = (seconds: number) => TIMES.reduce((best, t) => (Math.abs(t - seconds) < Math.abs(best - seconds) ? t : best), TIMES[1])

/**
 * How the ad slots on the website rotate: how long each ad stays, and whether the next one fades or slides in.
 * It is one setting for the whole site; every ad slot that has more than one ad to show follows it.
 */
export function RotationSettings({ onChange }: { onChange?: (rules: AdRotation) => void }) {
  const [rules, setRules] = useState<AdRotation | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    let cancelled = false
    fetchAdRotation()
      .then((r) => {
        if (cancelled) return
        const shown = { ...r, seconds: nearest(r.seconds) }
        setRules(shown)
        onChange?.(shown)
      })
      .catch((err) => !cancelled && setError(`Could not load the rotation settings (${apiErrorMessage(err, 'no answer')}). The backend needs the latest version deployed for this card to work.`))
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function save() {
    if (!rules) return
    setError(null)
    setSaving(true)
    try {
      const next = await saveAdRotation(rules)
      setRules(next)
      onChange?.(next)
      setSaved(true)
      window.setTimeout(() => setSaved(false), 2500)
    } catch (err) {
      setError(apiErrorMessage(err, 'Could not save the rotation settings.'))
    } finally {
      setSaving(false)
    }
  }

  if (!rules) return error ? <p className="text-sm text-red-600">{error}</p> : null

  return (
    <div className="flex flex-col gap-4 rounded-xl border border-card-border-alt bg-white p-5">
      <div className="flex items-center gap-3">
        <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-orange/10">
          <Timer size={16} className="text-orange" />
        </div>
        <div>
          <p className="text-sm font-bold text-heading">Ad rotation</p>
          <p className="text-xs text-muted">When a page has more than one ad, they move along in a row. This is how.</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <label className="flex items-center gap-2 text-[13px] text-body">
          Move to the next ad every
          <select value={rules.seconds} onChange={(e) => setRules({ ...rules, seconds: Number(e.target.value) })} className={inputClass} aria-label="Time each ad stays">
            {TIMES.map((t) => (
              <option key={t} value={t}>{t} seconds</option>
            ))}
          </select>
        </label>

        <label className="flex items-center gap-2 text-[13px] text-body">
          Show ads as
          <select value={rules.transition} onChange={(e) => setRules({ ...rules, transition: e.target.value as AdRotation['transition'] })} className={inputClass}>
            <option value="tiles">a sliding row</option>
            <option value="fade">a row that fades over</option>
          </select>
        </label>

        <label className="flex cursor-pointer items-center gap-2 text-[13px] text-body">
          <input type="checkbox" checked={rules.pauseOnHover} onChange={(e) => setRules({ ...rules, pauseOnHover: e.target.checked })} className="size-4 accent-orange" />
          Stop while the visitor points at it
        </label>

        <label className="flex cursor-pointer items-center gap-2 text-[13px] text-body">
          <input type="checkbox" checked={rules.fill !== false} onChange={(e) => setRules({ ...rules, fill: e.target.checked })} className="size-4 accent-orange" />
          Let a page with few ads borrow from other pages
        </label>

        <button
          type="button"
          onClick={save}
          disabled={saving}
          className="ml-auto flex items-center gap-2 rounded-lg bg-orange px-5 py-2 text-[13px] font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
        >
          {saving ? <Loader2 size={13} className="animate-spin" /> : saved ? <Check size={13} /> : null}
          {saved ? 'Saved' : 'Save'}
        </button>
      </div>

      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  )
}
