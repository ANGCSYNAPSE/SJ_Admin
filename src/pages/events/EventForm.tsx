import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Check, Loader2, Plus, UploadCloud, X } from 'lucide-react'
import { createEvent, fetchEvent, updateEvent, type EventInput } from '../../api/events'
import { uploadFile } from '../../api/uploads'
import { apiErrorMessage, resolveUploadUrl } from '../../api/client'
import { slugify } from '../../lib/slug'
import { stripHtml } from '../../lib/html'
import { RichTextEditor } from '../../components/ui/RichTextEditor'
import { TagInput } from '../../components/ui/TagInput'
import type { CertificateRule, EventAudience, EventItem, EventTeamAudience as TeamAudienceValue } from '../../types/api'
import { EventTeamAudience } from '../../components/events/EventTeamAudience'
import { Loader } from '../../components/ui/Loader'
import { FileDropZone } from '../../components/ui/FileDropZone'

const labelClass = 'text-[13px] font-semibold text-heading'
const requiredMark = <span className="text-[#dc3545]">*</span>
const inputClass =
  'w-full rounded-lg border border-card-border bg-white px-3.5 py-2.5 text-sm text-heading placeholder:text-muted focus:border-orange focus:outline-none'

function SectionCard({ title, description, children }: { title: string; description: string; children: React.ReactNode }) {
  return (
    <div className="flex w-full flex-col gap-5 rounded-2xl border border-header-border bg-white p-6 shadow-[0_6px_8px_rgba(61,16,16,0.04)]">
      <div className="flex flex-col gap-1">
        <p className="text-lg font-semibold text-heading">{title}</p>
        <p className="text-[13px] text-muted">{description}</p>
      </div>
      <div className="flex flex-col gap-4">{children}</div>
    </div>
  )
}

function Toggle({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: React.ReactNode }) {
  return (
    <label className="flex items-center gap-3 text-[13px] text-heading">
      <button
        type="button"
        onClick={() => onChange(!checked)}
        aria-pressed={checked}
        className={`flex size-5 shrink-0 items-center justify-center rounded-md ${checked ? 'bg-orange' : 'border border-card-border bg-white'}`}
      >
        {checked && <Check size={12} className="text-white" />}
      </button>
      <span>{children}</span>
    </label>
  )
}

const AUDIENCE_OPTIONS: { value: EventAudience; label: string; hint: string }[] = [
  { value: 'all', label: 'Everyone', hint: 'Every account on the website' },
  { value: 'members', label: 'Members', hint: 'Paid members' },
  { value: 'volunteers', label: 'Volunteers', hint: 'Registered volunteers' },
  { value: 'artists', label: 'Artists', hint: 'Artists, dancers and musicians' },
  { value: 'team', label: 'Team members', hint: 'By team, designation or body' },
]

const CERTIFICATE_RULES: { value: CertificateRule; label: string }[] = [
  { value: 'none', label: 'No certificate' },
  { value: 'enrolled', label: 'Everyone approved (enrolment certificate)' },
  { value: 'participated', label: 'Volunteers and artists who were approved' },
  { value: 'attended', label: 'Everyone marked present' },
  { value: 'completed', label: 'Volunteers and artists marked present' },
]

/** ISO string -> the local "YYYY-MM-DDTHH:mm" value a datetime-local input needs. */
function toLocalInputValue(iso: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function toIso(localValue: string): string {
  return new Date(localValue).toISOString()
}

export function EventForm() {
  const { id } = useParams()
  const isEdit = Boolean(id)
  const navigate = useNavigate()

  const [event, setEvent] = useState<EventItem | null>(null)
  const [isLoading, setIsLoading] = useState(isEdit)

  const [title, setTitle] = useState('')
  const [type, setType] = useState('')
  const [location, setLocation] = useState('')
  const [venueAddress, setVenueAddress] = useState('')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [registrationLimit, setRegistrationLimit] = useState('')
  const [stateName, setStateName] = useState('')
  const [city, setCity] = useState('')
  const [area, setArea] = useState('')

  // who may join, and when
  const [registrationOpensAt, setRegistrationOpensAt] = useState('')
  const [registrationClosesAt, setRegistrationClosesAt] = useState('')
  const [allowAttendees, setAllowAttendees] = useState(true)
  const [approvalMode, setApprovalMode] = useState<'manual' | 'auto'>('manual')
  const [volunteersNeeded, setVolunteersNeeded] = useState('')
  const [artistsNeeded, setArtistsNeeded] = useState('')
  const [eligibility, setEligibility] = useState('')
  const [instructions, setInstructions] = useState('')

  // after it
  const [gallery, setGallery] = useState<string[]>([])
  const [isUploadingGallery, setIsUploadingGallery] = useState(false)
  const [customFields, setCustomFields] = useState<{ label: string; value: string }[]>([])
  const [certificateRule, setCertificateRule] = useState<CertificateRule>('none')
  const [reviewsEnabled, setReviewsEnabled] = useState(true)

  // who is told, and from when it shows
  const [audience, setAudience] = useState<EventAudience[]>(['all'])
  const [audienceTeam, setAudienceTeam] = useState<TeamAudienceValue>({ teams: [], designationIds: [], bodyId: null })
  const [publishAt, setPublishAt] = useState('')

  const [description, setDescription] = useState('')
  const [image, setImage] = useState<string | null>(null)

  const [organizerName, setOrganizerName] = useState('')
  const [contactNumber, setContactNumber] = useState('')

  const [slug, setSlug] = useState('')
  const [slugTouched, setSlugTouched] = useState(isEdit)
  const [metaTitle, setMetaTitle] = useState('')
  const [metaDescription, setMetaDescription] = useState('')
  const [focusKeywords, setFocusKeywords] = useState<string[]>([])
  const [isIndexed, setIsIndexed] = useState(true)

  const [isUploading, setIsUploading] = useState(false)
  // when the form was opened: a 'show from' time after it means publishing waits for it
  const [openedAt] = useState(() => Date.now())
  const [submittingAction, setSubmittingAction] = useState<'publish' | 'draft' | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!isEdit || !id) return
    let cancelled = false

    fetchEvent(id)
      .then((found) => {
        if (cancelled) return
        setEvent(found)
        setTitle(found.title)
        setType(found.type)
        setLocation(found.location)
        setVenueAddress(found.venueAddress ?? '')
        setStartDate(toLocalInputValue(found.startDate))
        setEndDate(toLocalInputValue(found.endDate))
        setRegistrationLimit(found.registrationLimit != null ? String(found.registrationLimit) : '')
        setDescription(found.description)
        setImage(found.image)
        setOrganizerName(found.organizerName ?? '')
        setContactNumber(found.contactNumber ?? '')
        setSlug(found.slug ?? '')
        setMetaTitle(found.metaTitle ?? '')
        setMetaDescription(found.metaDescription ?? '')
        setFocusKeywords(found.focusKeywords)
        setIsIndexed(found.isIndexed)
        setStateName(found.state ?? '')
        setCity(found.city ?? '')
        setArea(found.area ?? '')
        setRegistrationOpensAt(toLocalInputValue(found.registrationOpensAt ?? null))
        setRegistrationClosesAt(toLocalInputValue(found.registrationClosesAt ?? null))
        setAllowAttendees(found.allowAttendees ?? true)
        setApprovalMode(found.approvalMode ?? 'manual')
        setVolunteersNeeded(found.volunteersNeeded ? String(found.volunteersNeeded) : '')
        setArtistsNeeded(found.artistsNeeded ? String(found.artistsNeeded) : '')
        setEligibility(found.eligibility ?? '')
        setInstructions(found.instructions ?? '')
        setGallery(found.gallery ?? [])
        setCustomFields(found.customFields ?? [])
        setCertificateRule(found.certificateRule ?? 'none')
        setReviewsEnabled(found.reviewsEnabled ?? true)
        setAudience(found.audience?.length ? found.audience : ['all'])
        if (found.audienceTeam) setAudienceTeam(found.audienceTeam)
        setPublishAt(toLocalInputValue(found.publishAt ?? null))
      })
      .catch((err) => setError(apiErrorMessage(err, 'Failed to load this event.')))
      .finally(() => {
        if (!cancelled) setIsLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [id, isEdit])

  function handleTitleChange(value: string) {
    setTitle(value)
    if (!slugTouched) setSlug(slugify(value))
  }

  async function handleFile(file: File) {
    setIsUploading(true)
    setError(null)
    try {
      const uploaded = await uploadFile(file)
      setImage(uploaded.url)
    } catch (err) {
      setError(apiErrorMessage(err, 'Failed to upload image.'))
    } finally {
      setIsUploading(false)
    }
  }

  async function addGalleryFile(file: File) {
    setIsUploadingGallery(true)
    try {
      const uploaded = await uploadFile(file)
      setGallery((prev) => [...prev, uploaded.url].slice(0, 30))
    } catch (err) {
      setError(apiErrorMessage(err, 'Failed to upload this picture.'))
    } finally {
      setIsUploadingGallery(false)
    }
  }

  function toggleAudience(value: EventAudience) {
    setAudience((prev) => {
      if (value === 'all') return ['all']
      const rest = prev.filter((a) => a !== 'all')
      const next = rest.includes(value) ? rest.filter((a) => a !== value) : [...rest, value]
      return next.length ? next : ['all']
    })
  }

  const isCancelled = event?.status === 'cancelled'
  const scheduledLater = Boolean(publishAt) && new Date(publishAt).getTime() > openedAt

  async function submit(publish: boolean) {
    setError(null)

    if (!title.trim()) return setError('Event name is required.')
    if (!type.trim()) return setError('Event type is required.')
    if (!location.trim()) return setError('Location is required.')
    if (!startDate) return setError('Start date & time is required.')
    if (!endDate) return setError('End date & time is required.')
    if (new Date(endDate) < new Date(startDate)) return setError('End date must be after the start date.')
    if (!stripHtml(description)) return setError('Description is required.')
    if (registrationOpensAt && registrationClosesAt && new Date(registrationClosesAt) < new Date(registrationOpensAt)) {
      return setError('Registration cannot close before it opens.')
    }
    if (!allowAttendees && !Number(volunteersNeeded) && !Number(artistsNeeded)) {
      // nobody could join: allowed (an announcement only), but say so plainly
      if (!window.confirm('Nobody can join this event: attendees are off and no volunteers or artists are needed. Save anyway?')) return
    }
    const teamChosen = audience.includes('team')
    if (teamChosen && !audienceTeam.teams.length && !audienceTeam.designationIds.length && !audienceTeam.bodyId) {
      return setError('Choose which team members to tell (a team, a designation or a body).')
    }
    const fields = customFields.filter((f) => f.label.trim())

    setSubmittingAction(publish ? 'publish' : 'draft')
    try {
      const blank = (v: string) => v.trim() || null
      const payload: EventInput = {
        title: title.trim(),
        description,
        location: location.trim(),
        venueAddress: blank(venueAddress),
        state: blank(stateName),
        city: blank(city),
        area: blank(area),
        startDate: toIso(startDate),
        endDate: toIso(endDate),
        type: type.trim(),
        registrationLimit: registrationLimit ? Number(registrationLimit) : null,
        registrationOpensAt: registrationOpensAt ? toIso(registrationOpensAt) : null,
        registrationClosesAt: registrationClosesAt ? toIso(registrationClosesAt) : null,
        allowAttendees,
        approvalMode,
        volunteersNeeded: Number(volunteersNeeded) || 0,
        artistsNeeded: Number(artistsNeeded) || 0,
        eligibility: blank(eligibility),
        instructions: blank(instructions),
        gallery,
        customFields: fields.map((f) => ({ label: f.label.trim(), value: f.value.trim() })),
        certificateRule,
        reviewsEnabled,
        audience,
        audienceTeam: teamChosen ? audienceTeam : null,
        publishAt: publishAt ? toIso(publishAt) : null,
        organizerName: blank(organizerName),
        contactNumber: blank(contactNumber),
        image: image ?? null,
        slug: slug || slugify(title),
        metaTitle: blank(metaTitle),
        metaDescription: blank(metaDescription),
        focusKeywords,
        isIndexed,
        // a cancelled event stays cancelled when it is edited (it is reopened from its manage page)
        status: isCancelled ? 'cancelled' : publish ? 'published' : 'draft',
      }

      if (isEdit && event) {
        await updateEvent(event.id, payload)
        navigate(`/events/${event.id}/manage`)
      } else {
        const created = await createEvent(payload)
        navigate(`/events/${created.id}/manage`)
      }
    } catch (err) {
      setError(apiErrorMessage(err, 'Failed to save this event.'))
    } finally {
      setSubmittingAction(null)
    }
  }

  if (isLoading) {
    return <Loader label="Loading event…" />
  }

  return (
    <div className="flex flex-col gap-6">
      <SectionCard title="Event Details" description="Core information, timing, and capacity details for the event.">
        <div className="flex flex-col gap-1.5">
          <label className={`flex items-center gap-1 ${labelClass}`} htmlFor="event-title">
            Event Name {requiredMark}
          </label>
          <input
            id="event-title"
            value={title}
            onChange={(e) => handleTitleChange(e.target.value)}
            className={inputClass}
            placeholder="e.g. Phalguna Mela Grand Bhajan Sandhya"
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="flex flex-col gap-1.5">
            <label className={`flex items-center gap-1 ${labelClass}`} htmlFor="event-type">
              Event Type {requiredMark}
            </label>
            <input
              id="event-type"
              value={type}
              onChange={(e) => setType(e.target.value)}
              className={inputClass}
              placeholder="Select Event Type"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label className={`flex items-center gap-1 ${labelClass}`} htmlFor="event-location">
              Location {requiredMark}
            </label>
            <input
              id="event-location"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className={inputClass}
              placeholder="e.g. Khatu Dham, Sikar"
            />
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className={labelClass} htmlFor="event-venue">
            Venue Address
          </label>
          <textarea
            id="event-venue"
            value={venueAddress}
            onChange={(e) => setVenueAddress(e.target.value)}
            rows={3}
            className={`${inputClass} h-[100px] resize-none`}
            placeholder="Provide complete physical address and landmark details..."
          />
        </div>

        <div className="grid grid-cols-3 gap-4">
          <div className="flex flex-col gap-1.5">
            <label className={labelClass} htmlFor="event-state">
              State
            </label>
            <input id="event-state" value={stateName} onChange={(e) => setStateName(e.target.value)} className={inputClass} placeholder="e.g. Rajasthan" />
          </div>
          <div className="flex flex-col gap-1.5">
            <label className={labelClass} htmlFor="event-city">
              City / District
            </label>
            <input id="event-city" value={city} onChange={(e) => setCity(e.target.value)} className={inputClass} placeholder="e.g. Sikar" />
          </div>
          <div className="flex flex-col gap-1.5">
            <label className={labelClass} htmlFor="event-area">
              Area
            </label>
            <input id="event-area" value={area} onChange={(e) => setArea(e.target.value)} className={inputClass} placeholder="e.g. Khatu" />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="flex flex-col gap-1.5">
            <label className={`flex items-center gap-1 ${labelClass}`} htmlFor="event-start">
              Date &amp; Time - Start {requiredMark}
            </label>
            <input
              id="event-start"
              type="datetime-local"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className={inputClass}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label className={`flex items-center gap-1 ${labelClass}`} htmlFor="event-end">
              Date &amp; Time - End {requiredMark}
            </label>
            <input
              id="event-end"
              type="datetime-local"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className={inputClass}
            />
          </div>
        </div>

      </SectionCard>

      <SectionCard title="Who Can Join" description="Attendees, volunteers and artists, the registration window, and how attendees are approved.">
        <Toggle checked={allowAttendees} onChange={setAllowAttendees}>
          Devotees can register to attend
        </Toggle>

        {allowAttendees && (
          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <label className={labelClass} htmlFor="event-limit">
                Attendee Seats
              </label>
              <input
                id="event-limit"
                type="number"
                min={1}
                value={registrationLimit}
                onChange={(e) => setRegistrationLimit(e.target.value)}
                className={inputClass}
                placeholder="Leave blank for unlimited"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <span className={labelClass}>Attendee Approval</span>
              <div className="flex gap-2">
                {(['manual', 'auto'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setApprovalMode(mode)}
                    className={`flex-1 rounded-lg border px-3 py-2.5 text-[13px] font-semibold ${
                      approvalMode === mode ? 'border-orange bg-orange/10 text-orange' : 'border-card-border bg-white text-heading'
                    }`}
                  >
                    {mode === 'manual' ? 'Team approves each' : 'Confirm at once'}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 gap-4">
          <div className="flex flex-col gap-1.5">
            <label className={labelClass} htmlFor="event-volunteers">
              Volunteers Needed
            </label>
            <input
              id="event-volunteers"
              type="number"
              min={0}
              value={volunteersNeeded}
              onChange={(e) => setVolunteersNeeded(e.target.value)}
              className={inputClass}
              placeholder="0 = not asking for volunteers"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label className={labelClass} htmlFor="event-artists">
              Artists Needed
            </label>
            <input
              id="event-artists"
              type="number"
              min={0}
              value={artistsNeeded}
              onChange={(e) => setArtistsNeeded(e.target.value)}
              className={inputClass}
              placeholder="0 = not asking for artists"
            />
          </div>
        </div>
        <p className="-mt-2 text-[11px] text-muted">Volunteers and artists are always approved by the team.</p>

        <div className="grid grid-cols-2 gap-4">
          <div className="flex flex-col gap-1.5">
            <label className={labelClass} htmlFor="event-reg-open">
              Registration Opens
            </label>
            <input
              id="event-reg-open"
              type="datetime-local"
              value={registrationOpensAt}
              onChange={(e) => setRegistrationOpensAt(e.target.value)}
              className={inputClass}
            />
            <p className="text-[11px] text-muted">Blank: as soon as the event is published.</p>
          </div>
          <div className="flex flex-col gap-1.5">
            <label className={labelClass} htmlFor="event-reg-close">
              Registration Closes
            </label>
            <input
              id="event-reg-close"
              type="datetime-local"
              value={registrationClosesAt}
              onChange={(e) => setRegistrationClosesAt(e.target.value)}
              className={inputClass}
            />
            <p className="text-[11px] text-muted">Blank: until the event ends.</p>
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className={labelClass} htmlFor="event-eligibility">
            Eligibility
          </label>
          <textarea
            id="event-eligibility"
            value={eligibility}
            onChange={(e) => setEligibility(e.target.value)}
            rows={2}
            className={`${inputClass} resize-none`}
            placeholder="e.g. Volunteers aged 18+; artists with stage experience"
          />
        </div>
      </SectionCard>

      <SectionCard title="Description & Media" description="Rich description and featured image for the event listing.">
        <div className="flex flex-col gap-1.5">
          <label className={labelClass}>Description</label>
          <RichTextEditor
            value={description}
            onChange={setDescription}
            placeholder="Provide event program breakdown, spiritual significance, and general guidelines..."
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <span className={labelClass}>Featured Image</span>
          <FileDropZone
            accept="image/*"
            label="Upload the featured image"
            onFile={handleFile}
            disabled={isUploading}
            className="relative flex w-full flex-col items-center justify-center gap-2 rounded-xl border-dashed p-6 text-center transition-colors"
          >
            {image ? (
              <>
                <img src={resolveUploadUrl(image) ?? undefined} alt="" className="h-32 w-full rounded-lg object-cover" />
                <button
                  type="button"
                  onClick={() => setImage(null)}
                  className="absolute right-2 top-2 flex size-6 items-center justify-center rounded-full bg-white text-heading shadow"
                  aria-label="Remove image"
                >
                  <X size={14} />
                </button>
              </>
            ) : (
              <>
                {isUploading ? (
                  <Loader2 size={22} className="animate-spin text-orange" />
                ) : (
                  <UploadCloud size={22} className="text-orange" />
                )}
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
                <p className="text-[11px] text-muted">PNG, JPG or WEBP up to 5MB (Recommended: 1200x630px)</p>
              </>
            )}
          </FileDropZone>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className={labelClass} htmlFor="event-instructions">
            Instructions for those who join
          </label>
          <textarea
            id="event-instructions"
            value={instructions}
            onChange={(e) => setInstructions(e.target.value)}
            rows={3}
            className={`${inputClass} resize-none`}
            placeholder="Reporting time, what to bring, dress code..."
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <span className={labelClass}>Gallery</span>
          <div className="grid grid-cols-6 gap-3">
            {gallery.map((url) => (
              <div key={url} className="relative">
                <img src={resolveUploadUrl(url) ?? undefined} alt="" className="aspect-square w-full rounded-lg object-cover" />
                <button
                  type="button"
                  onClick={() => setGallery((prev) => prev.filter((u) => u !== url))}
                  className="absolute right-1 top-1 flex size-5 items-center justify-center rounded-full bg-white text-heading shadow"
                  aria-label="Remove picture"
                >
                  <X size={12} />
                </button>
              </div>
            ))}
            {gallery.length < 30 && (
              <FileDropZone
                accept="image/*"
                label="Add a gallery picture"
                onFile={addGalleryFile}
                disabled={isUploadingGallery}
                className="flex aspect-square w-full flex-col items-center justify-center gap-1 rounded-lg border-dashed text-center"
              >
                {isUploadingGallery ? <Loader2 size={18} className="animate-spin text-orange" /> : <Plus size={18} className="text-orange" />}
                <span className="text-[11px] text-muted">Add</span>
              </FileDropZone>
            )}
          </div>
          <p className="text-[11px] text-muted">Pictures shown on the event page (add them after the event too).</p>
        </div>
      </SectionCard>

      <SectionCard title="Publishing & Follow-up" description="Who is told when it is published, when it shows, certificates, reviews and extra details.">
        <div className="flex flex-col gap-1.5">
          <span className={labelClass}>Tell these people when it is published</span>
          <div className="grid grid-cols-5 gap-2">
            {AUDIENCE_OPTIONS.map((option) => {
              const on = audience.includes(option.value)
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => toggleAudience(option.value)}
                  aria-pressed={on}
                  className={`flex flex-col items-start rounded-lg border px-3 py-2 text-left ${on ? 'border-orange bg-orange/10' : 'border-card-border bg-white'}`}
                >
                  <span className={`text-[13px] font-semibold ${on ? 'text-orange' : 'text-heading'}`}>{option.label}</span>
                  <span className="text-[11px] text-muted">{option.hint}</span>
                </button>
              )
            })}
          </div>
          {audience.includes('team') && <EventTeamAudience value={audienceTeam} onChange={setAudienceTeam} />}
          <p className="text-[11px] text-muted">
            Each person is told once, by a notification on the website. Volunteers and artists are invited to help when they are needed.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="flex flex-col gap-1.5">
            <label className={labelClass} htmlFor="event-publish-at">
              Show on the website from
            </label>
            <input id="event-publish-at" type="datetime-local" value={publishAt} onChange={(e) => setPublishAt(e.target.value)} className={inputClass} />
            <p className="text-[11px] text-muted">Blank: as soon as you publish.</p>
          </div>
          <div className="flex flex-col gap-1.5">
            <label className={labelClass} htmlFor="event-certificate">
              Certificates
            </label>
            <select
              id="event-certificate"
              value={certificateRule}
              onChange={(e) => setCertificateRule(e.target.value as CertificateRule)}
              className={inputClass}
            >
              {CERTIFICATE_RULES.map((rule) => (
                <option key={rule.value} value={rule.value}>
                  {rule.label}
                </option>
              ))}
            </select>
            <p className="text-[11px] text-muted">Issued from the event's manage page, after it.</p>
          </div>
        </div>

        <Toggle checked={reviewsEnabled} onChange={setReviewsEnabled}>
          Those who took part can review the event after it ends (shown once you publish each review)
        </Toggle>

        <div className="flex flex-col gap-2">
          <span className={labelClass}>Extra details</span>
          {customFields.map((field, index) => (
            <div key={index} className="grid grid-cols-[1fr_2fr_auto] items-center gap-2">
              <input
                value={field.label}
                onChange={(e) => setCustomFields((prev) => prev.map((f, i) => (i === index ? { ...f, label: e.target.value.slice(0, 80) } : f)))}
                className={inputClass}
                placeholder="e.g. Parking"
              />
              <input
                value={field.value}
                onChange={(e) => setCustomFields((prev) => prev.map((f, i) => (i === index ? { ...f, value: e.target.value.slice(0, 500) } : f)))}
                className={inputClass}
                placeholder="e.g. Free parking near Gate 2"
              />
              <button
                type="button"
                onClick={() => setCustomFields((prev) => prev.filter((_, i) => i !== index))}
                className="text-red-500 hover:text-red-700"
                aria-label="Remove detail"
              >
                <X size={16} />
              </button>
            </div>
          ))}
          {customFields.length < 20 && (
            <button
              type="button"
              onClick={() => setCustomFields((prev) => [...prev, { label: '', value: '' }])}
              className="flex w-fit items-center gap-1 text-[13px] font-semibold text-orange hover:underline"
            >
              <Plus size={14} /> Add a detail
            </button>
          )}
        </div>
      </SectionCard>

      <SectionCard title="Organizer & Contact" description="Public-facing organizer details and contact information.">
        <div className="grid grid-cols-2 gap-4">
          <div className="flex flex-col gap-1.5">
            <label className={labelClass} htmlFor="event-organizer">
              Organizer Name
            </label>
            <input
              id="event-organizer"
              value={organizerName}
              onChange={(e) => setOrganizerName(e.target.value)}
              className={inputClass}
              placeholder="e.g. Shree Shyam Committee"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label className={labelClass} htmlFor="event-contact">
              Contact Number
            </label>
            <input
              id="event-contact"
              value={contactNumber}
              onChange={(e) => setContactNumber(e.target.value)}
              className={inputClass}
              placeholder="e.g. +91 98765 43210"
            />
          </div>
        </div>
      </SectionCard>

      <SectionCard title="SEO & Meta Information" description="Search engine optimization metadata for the event page.">
        <div className="flex flex-col gap-1.5">
          <label className={labelClass} htmlFor="event-meta-title">
            Meta Title
          </label>
          <input
            id="event-meta-title"
            value={metaTitle}
            onChange={(e) => setMetaTitle(e.target.value.slice(0, 60))}
            className={inputClass}
            placeholder="e.g. Phalguna Mela Grand Bhajan Sandhya"
          />
          <p className="text-[11px] text-muted">{metaTitle.length} / 60</p>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className={labelClass} htmlFor="event-meta-description">
            Meta Description
          </label>
          <textarea
            id="event-meta-description"
            value={metaDescription}
            onChange={(e) => setMetaDescription(e.target.value.slice(0, 160))}
            rows={4}
            className={`${inputClass} h-24 resize-none`}
            placeholder="Briefly describe the event, its spiritual significance, and what attendees can expect..."
          />
          <p className="text-[11px] text-muted">{metaDescription.length} / 160</p>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className={labelClass}>Focus Keywords</label>
          <TagInput tags={focusKeywords} onChange={setFocusKeywords} placeholder="Add keyword" />
        </div>

        <div className="flex flex-col gap-1.5">
          <label className={labelClass} htmlFor="event-slug">
            URL Slug
          </label>
          <div className="flex items-center gap-2">
            <span className="shrink-0 rounded-lg border border-card-border bg-search-bg px-3 py-2.5 text-[13px] text-maroon">
              shyamjagat.com/events/
            </span>
            <input
              id="event-slug"
              value={slug}
              onChange={(e) => {
                setSlugTouched(true)
                setSlug(e.target.value)
              }}
              className={`${inputClass} flex-1`}
              placeholder="phalguna-mela-grand-bhajan-sandhya"
            />
          </div>
        </div>

        <label className="flex items-center gap-3 text-[13px] text-heading">
          <button
            type="button"
            onClick={() => setIsIndexed((v) => !v)}
            aria-pressed={isIndexed}
            className={`flex size-5 shrink-0 items-center justify-center rounded-md ${isIndexed ? 'bg-orange' : 'border border-card-border bg-white'}`}
          >
            {isIndexed && <Check size={12} className="text-white" />}
          </button>
          Index this page on search engines
        </label>
      </SectionCard>

      {isCancelled && (
        <p className="rounded-lg bg-red-50 px-4 py-3 text-xs text-red-700">
          This event is cancelled. Changes are saved without reopening it; reopen it from its manage page.
        </p>
      )}
      {error && <p className="text-xs text-red-600">{error}</p>}

      <div className="flex items-center gap-4">
        <button
          type="button"
          disabled={submittingAction !== null || isUploading || isUploadingGallery}
          onClick={() => submit(true)}
          className="flex items-center gap-2 rounded-lg bg-orange px-6 py-3 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
        >
          {submittingAction === 'publish' && <Loader2 size={14} className="animate-spin" />}
          {isCancelled ? 'Save Changes' : scheduledLater ? 'Publish on schedule' : isEdit ? 'Save & Publish' : 'Publish Event'}
        </button>
        {!isCancelled && (
        <button
          type="button"
          disabled={submittingAction !== null || isUploading}
          onClick={() => submit(false)}
          className="flex items-center gap-2 rounded-lg border border-header-border bg-search-bg px-6 py-3 text-sm font-semibold text-heading transition-colors hover:bg-white disabled:opacity-60"
        >
          {submittingAction === 'draft' && <Loader2 size={14} className="animate-spin" />}
          Save as Draft
        </button>
        )}
        <button
          type="button"
          onClick={() => navigate(isEdit && event ? `/events/${event.id}/manage` : '/events')}
          className="text-sm font-semibold text-maroon hover:underline"
        >
          Cancel
        </button>
      </div>
    </div>
  )
}
