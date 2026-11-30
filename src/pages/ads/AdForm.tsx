import { useEffect, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ChevronDown, ImagePlus, Loader2, X } from 'lucide-react'
import { createAd, fetchAd, fetchAds, updateAd, type AdInput } from '../../api/ads'
import { uploadFile } from '../../api/uploads'
import { apiErrorMessage, resolveUploadUrl } from '../../api/client'
import { Loader } from '../../components/ui/Loader'
import { AD_PAGES, ALL_PAGES } from '../../lib/adPages'
import { AdPreview, THEME_COLOURS, THEME_LABELS, defaultButtonColour } from '../../components/ads/AdPreview'
import type { AdItem, AdSlot, AdTemplate, AdTheme } from '../../types/api'
import { FileDropZone } from '../../components/ui/FileDropZone'

const labelClass = 'text-[13px] font-semibold text-heading'
const inputClass =
  'w-full rounded-lg border border-card-border bg-white px-3.5 py-2.5 text-sm text-heading placeholder:text-muted focus:border-orange focus:outline-none'

const adTypeOptions = ['Banner', 'Popup Banner', 'Sidebar Ad', 'Interstitial', 'Banner Card', 'Native Feed Ad']

// The record still carries a size; the page's own areas decide how an ad is drawn.
const SHAPES: { value: AdSlot; label: string }[] = [
  { value: 'leaderboard', label: 'Medium card' },
  { value: 'banner', label: 'Wide card' },
  { value: 'rectangle', label: 'Tall card' },
]

type FormStatus = 'draft' | 'active' | 'paused'

const priorityOptions: { value: NonNullable<AdItem['priority']>; label: string }[] = [
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
]

const statusOptions: { value: FormStatus; label: string }[] = [
  { value: 'draft', label: 'Draft' },
  { value: 'active', label: 'Active' },
  { value: 'paused', label: 'Paused' },
]

function toDateInput(iso: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

function SelectField({
  id,
  value,
  onChange,
  children,
}: {
  id: string
  value: string
  onChange: (value: string) => void
  children: React.ReactNode
}) {
  return (
    <div className="relative">
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className={`${inputClass} appearance-none pr-9`}>
        {children}
      </select>
      <ChevronDown size={12} className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-muted" />
    </div>
  )
}

export function AdForm() {
  const { id } = useParams()
  const isEdit = Boolean(id)
  const navigate = useNavigate()

  const [isLoading, setIsLoading] = useState(isEdit)

  const [title, setTitle] = useState('')
  const [advertiser, setAdvertiser] = useState('')
  const [adType, setAdType] = useState('')
  // "New ad for this page" on the Advertisement screen arrives with the page already chosen.
  const [query] = useSearchParams()
  const [placement, setPlacement] = useState(() => (isEdit ? '' : (query.get('page') ?? '')))
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [budget, setBudget] = useState('')
  const [imageUrl, setImageUrl] = useState<string | null>(null)
  const [linkUrl, setLinkUrl] = useState('')
  const [priority, setPriority] = useState<NonNullable<AdItem['priority']>>('medium')
  const [status, setStatus] = useState<FormStatus>('draft')
  const [description, setDescription] = useState('')
  const [existingSlot, setExistingSlot] = useState<AdSlot | null>(null)
  // Only for the preview, and stored on the record: any page can show any shape.
  const [slotChoice, setSlotChoice] = useState<AdSlot | ''>('')
  const [otherAds, setOtherAds] = useState<AdItem[]>([])
  // How the ad is drawn: a picture on its own, or a coloured panel with a headline, text and button beside a picture.
  const [template, setTemplate] = useState<AdTemplate>('split')
  const [headline, setHeadline] = useState('')
  const [subline, setSubline] = useState('')
  const [ctaLabel, setCtaLabel] = useState('')
  const [theme, setTheme] = useState<AdTheme>('maroon')
  const [bgFrom, setBgFrom] = useState('#7a1f1f')
  const [bgTo, setBgTo] = useState('#4a1010')
  // Empty = the colour scheme's own button colour.
  const [ctaColor, setCtaColor] = useState('')

  const [isUploading, setIsUploading] = useState(false)
  const [submittingAction, setSubmittingAction] = useState<'publish' | 'draft' | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!isEdit || !id) return
    let cancelled = false

    fetchAd(id)
      .then((ad) => {
        if (cancelled) return
        setTitle(ad.title ?? '')
        setAdvertiser(ad.advertiser ?? '')
        setAdType(ad.adType ?? '')
        setPlacement(ad.page ?? '')
        setStartDate(toDateInput(ad.startsAt))
        setEndDate(toDateInput(ad.endsAt))
        setBudget(Number(ad.revenueRupees) ? String(Number(ad.revenueRupees)) : '')
        setImageUrl(ad.imageUrl)
        setLinkUrl(ad.linkUrl ?? '')
        setPriority(ad.priority ?? 'medium')
        setStatus(ad.isDraft ? 'draft' : ad.isActive ? 'active' : 'paused')
        setDescription(ad.description ?? '')
        setExistingSlot(ad.placement)
        setSlotChoice(ad.placement)
        setTemplate(ad.template ?? 'image')
        setHeadline(ad.headline ?? '')
        setSubline(ad.subline ?? '')
        setCtaLabel(ad.ctaLabel ?? '')
        setTheme(ad.theme ?? 'maroon')
        if (ad.bgFrom) setBgFrom(ad.bgFrom)
        if (ad.bgTo) setBgTo(ad.bgTo)
        setCtaColor(ad.ctaColor ?? '')
      })
      .catch((err) => setError(apiErrorMessage(err, 'Failed to load this advertisement.')))
      .finally(() => {
        if (!cancelled) setIsLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [id, isEdit])

  useEffect(() => {
    let cancelled = false
    fetchAds()
      .then((list) => !cancelled && setOtherAds(list))
      .catch(() => undefined) // the note is a courtesy; the form works without it
    return () => {
      cancelled = true
    }
  }, [])

  async function handleFile(file: File) {
    if (!file.type.startsWith('image/')) return setError('Upload a PNG, JPG or WEBP image.')
    if (file.size > 10 * 1024 * 1024) return setError('The creative must be 10MB or smaller.')
    setIsUploading(true)
    setError(null)
    try {
      setImageUrl((await uploadFile(file)).url)
    } catch (err) {
      setError(apiErrorMessage(err, 'Failed to upload the creative.'))
    } finally {
      setIsUploading(false)
    }
  }

  async function submit(action: 'publish' | 'draft') {
    setError(null)
    const name = title.trim() || (template === 'split' ? headline.trim() : '')
    if (!name) return setError('Ad title is required.')
    if (template === 'split' && !headline.trim()) return setError('Write the headline that shows on the ad.')
    if (template === 'image' && !imageUrl) return setError('Upload the ad creative image.')
    if (linkUrl.trim() && !/^https?:\/\//i.test(linkUrl.trim())) return setError('The destination link must start with https://')
    if (startDate && endDate && endDate < startDate) return setError('End date must be on or after the start date.')
    if (budget && Number(budget) < 0) return setError('Budget cannot be negative.')

    // Editing honours the Status select; on create, "Publish Ad" always goes live unless paused.
    const isDraft = action === 'draft' || (isEdit && status === 'draft')
    const payload: AdInput = {
      title: name,
      advertiser: advertiser.trim() || undefined,
      adType: adType || undefined,
      placement: slotChoice || existingSlot || 'leaderboard',
      page: placement || undefined,
      // When editing, an empty value is sent so a removed picture / link / text is really cleared.
      imageUrl: imageUrl ?? (isEdit ? '' : undefined),
      linkUrl: linkUrl.trim() || (isEdit ? '' : undefined),
      template,
      headline: headline.trim() || (isEdit ? '' : undefined),
      subline: subline.trim() || (isEdit ? '' : undefined),
      ctaLabel: ctaLabel.trim() || (isEdit ? '' : undefined),
      theme,
      bgFrom: theme === 'custom' ? bgFrom : undefined,
      bgTo: theme === 'custom' ? bgTo : undefined,
      ctaColor: ctaColor || (isEdit ? '' : undefined),
      // Spot numbers are no longer used; an old one is cleared when the ad is saved again.
      slotPosition: isEdit ? null : undefined,
      isActive: isDraft ? false : status !== 'paused',
      isDraft,
      startsAt: startDate ? new Date(`${startDate}T00:00:00`).toISOString() : undefined,
      endsAt: endDate ? new Date(`${endDate}T23:59:59`).toISOString() : undefined,
      revenueRupees: budget ? Number(budget) : undefined,
      priority,
      description: description.trim() || undefined,
    }

    setSubmittingAction(action)
    try {
      if (isEdit && id) await updateAd(id, payload)
      else await createAd(payload)
      navigate('/advertisement')
    } catch (err) {
      setError(apiErrorMessage(err, `Failed to ${isEdit ? 'update' : 'create'} this advertisement.`))
    } finally {
      setSubmittingAction(null)
    }
  }

  if (isLoading) return <Loader label="Loading advertisement…" />

  const busy = submittingAction !== null || isUploading
  // Keep a page the admin chose earlier selectable even if it is no longer in the list.
  const bookedHere = otherAds.filter((a) => a.id !== id && !a.isDraft && a.isActive && (a.page ?? '') === placement).length
  const placementChoices = [{ value: ALL_PAGES, label: 'Every page' }, ...AD_PAGES.map((p) => ({ value: p.value, label: p.label }))]
  if (placement && !placementChoices.some((o) => o.value === placement)) placementChoices.unshift({ value: placement, label: placement })
  const previewShape: AdSlot = slotChoice || existingSlot || 'leaderboard'
  const typeChoices = adType && !adTypeOptions.includes(adType) ? [adType, ...adTypeOptions] : adTypeOptions

  return (
    <div className="flex flex-col gap-6 rounded-2xl border border-header-border bg-white p-8">
      <div className="flex items-start gap-6">
        <div className="flex flex-1 flex-col gap-5">
          <div className="flex flex-col gap-1.5">
            <label className={labelClass} htmlFor="ad-title">
              Ad Title
            </label>
            <input id="ad-title" value={title} onChange={(e) => setTitle(e.target.value)} className={inputClass} placeholder="e.g. Phalguna Mela VIP Darshan Passes" />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className={labelClass} htmlFor="ad-advertiser">
              Advertiser Name
            </label>
            <input id="ad-advertiser" value={advertiser} onChange={(e) => setAdvertiser(e.target.value)} className={inputClass} placeholder="e.g. Shree Shyam Mandir Committee" />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className={labelClass} htmlFor="ad-type">
              Ad Type
            </label>
            <SelectField id="ad-type" value={adType} onChange={setAdType}>
              <option value="">Select Ad Type</option>
              {typeChoices.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </SelectField>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className={labelClass} htmlFor="ad-placement">
              Page it shows on
            </label>
            <SelectField id="ad-placement" value={placement} onChange={setPlacement}>
              <option value="">Select the page</option>
              {placementChoices.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </SelectField>
            <div className="rounded-lg border border-dashed border-card-border bg-search-bg/60 p-3 text-xs leading-relaxed text-muted">
              <p className="font-semibold text-heading">How this works</p>
              <ul className="mt-1 list-disc space-y-1 pl-4">
                <li>The ad shows on the page you pick, in its moving rows. It is never shown twice on the same page.</li>
                <li>“High” priority ads come first, nearer the top of the page.</li>
                <li>To show a company on more pages, open Advertisement → By page and choose “Show an existing ad here”.</li>
              </ul>
              {placement && bookedHere > 0 && (
                <p className="mt-2 rounded-md bg-white px-2.5 py-1.5 font-medium text-heading">
                  {bookedHere} other live {bookedHere === 1 ? 'ad is' : 'ads are'} booked on this page.
                </p>
              )}
            </div>
          </div>

          <div className="flex gap-4">
            <div className="flex flex-1 flex-col gap-1.5">
              <label className={labelClass} htmlFor="ad-start">
                Start Date
              </label>
              <input id="ad-start" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className={inputClass} />
            </div>
            <div className="flex flex-1 flex-col gap-1.5">
              <label className={labelClass} htmlFor="ad-end">
                End Date
              </label>
              <input id="ad-end" type="date" min={startDate || undefined} value={endDate} onChange={(e) => setEndDate(e.target.value)} className={inputClass} />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className={labelClass} htmlFor="ad-budget">
              Budget / Cost
            </label>
            <div className="relative">
              <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-sm text-muted">₹</span>
              <input
                id="ad-budget"
                type="number"
                min={0}
                value={budget}
                onChange={(e) => setBudget(e.target.value)}
                className={`${inputClass} pl-8`}
                placeholder="e.g. 50000"
              />
            </div>
          </div>
        </div>

        <div className="flex flex-1 flex-col gap-5">
          <div className="flex flex-col gap-1.5">
            <span className={labelClass}>Ad Creative</span>
            {isEdit && imageUrl ? (
              <FileDropZone
                accept="image/png,image/jpeg,image/webp"
                label="Change the ad creative"
                onFile={handleFile}
                disabled={isUploading}
                className="flex flex-col gap-3 rounded-xl p-3"
              >
                <img src={resolveUploadUrl(imageUrl) ?? undefined} alt="Ad creative" className="h-[130px] w-full rounded-lg object-cover" />
                <div className="flex items-center justify-between gap-3 text-xs">
                  <p className="min-w-0 truncate text-muted">{decodeURIComponent(imageUrl.split('?')[0].split('/').pop() ?? '')}</p>
                  <span className="shrink-0 font-semibold text-orange">{isUploading ? 'Uploading…' : 'Change'}</span>
                </div>
              </FileDropZone>
            ) : (
            <FileDropZone
              accept="image/png,image/jpeg,image/webp"
              label="Upload the ad creative"
              onFile={handleFile}
              disabled={isUploading}
              className="relative flex h-[180px] w-full flex-col items-center justify-center gap-2 overflow-hidden rounded-xl border-dashed text-center transition-colors"
            >
              {imageUrl ? (
                <>
                  <img src={resolveUploadUrl(imageUrl) ?? undefined} alt="Ad creative" className="size-full object-contain" />
                  <button
                    type="button"
                    onClick={() => setImageUrl(null)}
                    className="absolute right-2 top-2 flex size-6 items-center justify-center rounded-full bg-white text-heading shadow"
                    aria-label="Remove creative"
                  >
                    <X size={14} />
                  </button>
                </>
              ) : (
                <>
                  {isUploading ? <Loader2 size={24} className="animate-spin text-orange" /> : <ImagePlus size={24} className="text-orange" />}
                  <p className="text-[13px] font-semibold text-heading">
                    {isUploading ? (
                      'Uploading…'
                    ) : (
                      <>
                        Drag &amp; drop or{' '}
                        <span className="text-orange underline-offset-2 hover:underline">browse</span>
                      </>
                    )}
                  </p>
                  <p className="text-[11px] text-muted">PNG, JPG or WEBP up to 10MB (Recommended: 1200x630px)</p>
                </>
              )}
            </FileDropZone>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <label className={labelClass} htmlFor="ad-link">
              Destination URL
            </label>
            <input id="ad-link" type="url" value={linkUrl} onChange={(e) => setLinkUrl(e.target.value)} className={inputClass} placeholder="https://example.com/landing-page" />
          </div>

          <div className="flex gap-4">
            <div className="flex flex-1 flex-col gap-1.5">
              <label className={labelClass} htmlFor="ad-priority">
                Priority
              </label>
              <SelectField id="ad-priority" value={priority} onChange={(v) => setPriority(v as NonNullable<AdItem['priority']>)}>
                {priorityOptions.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </SelectField>
            </div>
            <div className="flex flex-1 flex-col gap-1.5">
              <label className={labelClass} htmlFor="ad-status">
                Status
              </label>
              <SelectField id="ad-status" value={status} onChange={(v) => setStatus(v as FormStatus)}>
                {statusOptions.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </SelectField>
            </div>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-5 rounded-xl border border-card-border bg-search-bg/50 p-6">
        <div>
          <p className="text-[15px] font-bold text-heading">Ad design</p>
          <p className="mt-0.5 text-xs text-muted">Choose how the ad looks. The picture you upload above is used by both designs.</p>
        </div>

        <div className="grid grid-cols-2 gap-4">
          {(
            [
              { value: 'split', title: 'Text + picture', note: 'A coloured panel with your headline, a line of text and a button, and the picture beside it. Best for company ads.' },
              { value: 'image', title: 'Picture only', note: 'The picture you upload is the whole ad. Use this when you already have a finished banner.' },
            ] as { value: AdTemplate; title: string; note: string }[]
          ).map((o) => (
            <button
              key={o.value}
              type="button"
              onClick={() => setTemplate(o.value)}
              className={`rounded-xl border p-4 text-left transition-colors ${template === o.value ? 'border-orange bg-orange/5 ring-1 ring-orange' : 'border-card-border bg-white hover:border-orange/60'}`}
            >
              <p className="text-sm font-semibold text-heading">{o.title}</p>
              <p className="mt-1 text-xs leading-relaxed text-muted">{o.note}</p>
            </button>
          ))}
        </div>

        {template === 'split' && (
          <div className="grid grid-cols-2 gap-5">
            <div className="flex flex-col gap-1.5">
              <label className={labelClass} htmlFor="ad-headline">
                Headline
              </label>
              <input id="ad-headline" value={headline} maxLength={160} onChange={(e) => setHeadline(e.target.value)} className={inputClass} placeholder="e.g. Software that grows your business" />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className={labelClass} htmlFor="ad-subline">
                Line under the headline <span className="font-normal text-muted">(optional)</span>
              </label>
              <input id="ad-subline" value={subline} maxLength={200} onChange={(e) => setSubline(e.target.value)} className={inputClass} placeholder="e.g. ANGC Synapse · IT services & AI development" />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className={labelClass} htmlFor="ad-cta">
                Button text <span className="font-normal text-muted">(shown when there is a link)</span>
              </label>
              <input id="ad-cta" value={ctaLabel} maxLength={40} onChange={(e) => setCtaLabel(e.target.value)} className={inputClass} placeholder="Learn more" />
            </div>
            <div className="flex flex-col gap-1.5">
              <span className={labelClass}>Colour</span>
              <div className="flex flex-wrap items-center gap-2.5">
                {(Object.keys(THEME_COLOURS) as (keyof typeof THEME_COLOURS)[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    title={THEME_LABELS[key]}
                    aria-label={THEME_LABELS[key]}
                    onClick={() => setTheme(key)}
                    className={`size-8 rounded-full border-2 transition-transform hover:scale-110 ${theme === key ? 'border-orange ring-2 ring-orange/40' : 'border-white shadow'}`}
                    style={{ background: `linear-gradient(135deg, ${THEME_COLOURS[key][0]}, ${THEME_COLOURS[key][1]})` }}
                  />
                ))}
                <button
                  type="button"
                  onClick={() => setTheme('custom')}
                  className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${theme === 'custom' ? 'border-orange bg-orange/10 text-orange' : 'border-card-border bg-white text-heading'}`}
                >
                  Custom
                </button>
              </div>
              {theme === 'custom' && (
                <div className="mt-1 flex items-center gap-3 text-xs text-muted">
                  <label className="flex items-center gap-2">
                    From
                    <input type="color" value={bgFrom} onChange={(e) => setBgFrom(e.target.value)} className="h-8 w-12 cursor-pointer rounded border border-card-border bg-white" />
                  </label>
                  <label className="flex items-center gap-2">
                    To
                    <input type="color" value={bgTo} onChange={(e) => setBgTo(e.target.value)} className="h-8 w-12 cursor-pointer rounded border border-card-border bg-white" />
                  </label>
                </div>
              )}
              <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-muted">
                <label className="flex items-center gap-2">
                  Button colour
                  <input
                    type="color"
                    value={ctaColor || defaultButtonColour(theme)}
                    onChange={(e) => setCtaColor(e.target.value)}
                    className="h-8 w-12 cursor-pointer rounded border border-card-border bg-white"
                  />
                </label>
                {ctaColor ? (
                  <button type="button" onClick={() => setCtaColor('')} className="font-semibold text-orange hover:underline">
                    Match the colour scheme
                  </button>
                ) : (
                  <span>matches the colour scheme</span>
                )}
              </div>
            </div>
          </div>
        )}

        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className={labelClass}>Preview</span>
            <div className="flex gap-1" role="group" aria-label="Preview shape">
              {SHAPES.map((shape) => (
                <button key={shape.value} type="button" aria-pressed={previewShape === shape.value} onClick={() => setSlotChoice(shape.value)} className={`rounded-md px-3 py-1 text-xs font-semibold ${previewShape === shape.value ? 'bg-maroon text-white' : 'border border-card-border bg-white text-body'}`}>
                  {shape.label}
                </button>
              ))}
            </div>
          </div>
          <div className="overflow-hidden rounded-xl bg-[#f7f7f7] p-4">
            <AdPreview size={previewShape} ad={{ template, imageUrl, headline, subline, ctaLabel, hasLink: Boolean(linkUrl.trim()), theme, bgFrom, bgTo, ctaColor }} />
          </div>
          <p className="text-xs text-muted">The website uses all three shapes, depending on the area of the page. On a phone the card is narrower.</p>
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <label className={labelClass} htmlFor="ad-notes">
          Description / Notes
        </label>
        <textarea
          id="ad-notes"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          maxLength={2000}
          className={`${inputClass} h-[100px] resize-none`}
          placeholder="Add internal notes or a short description for this campaign…"
        />
      </div>

      {error && <p className="text-xs text-red-600">{error}</p>}

      <div className="h-px w-full bg-header-border" />

      <div className="flex items-center gap-4">
        <button
          type="button"
          disabled={busy}
          onClick={() => submit('publish')}
          className="flex items-center gap-2 rounded-lg bg-orange px-6 py-3 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
        >
          {submittingAction === 'publish' && <Loader2 size={14} className="animate-spin" />}
          {isEdit ? 'Update Ad' : 'Publish Ad'}
        </button>
        {!isEdit && (
          <button
            type="button"
            disabled={busy}
            onClick={() => submit('draft')}
            className="flex items-center gap-2 rounded-lg border border-orange bg-white px-6 py-3 text-sm font-semibold text-orange transition-colors hover:bg-orange/5 disabled:opacity-60"
          >
            {submittingAction === 'draft' && <Loader2 size={14} className="animate-spin" />}
            Save as Draft
          </button>
        )}
        <button
          type="button"
          onClick={() => navigate('/advertisement')}
          className={
            isEdit
              ? 'text-sm font-semibold text-maroon hover:underline'
              : 'rounded-lg border border-header-border bg-search-bg px-6 py-3 text-sm font-semibold text-heading transition-colors hover:bg-white'
          }
        >
          Cancel
        </button>
      </div>
    </div>
  )
}
