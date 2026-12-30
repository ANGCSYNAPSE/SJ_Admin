import { useState } from 'react'
import { DateTimePicker } from '../ui/DateTimePicker'
import { Loader2, Repeat, UploadCloud, X } from 'lucide-react'
import { apiErrorMessage, resolveUploadUrl } from '../../api/client'
import { uploadFile } from '../../api/uploads'
import { SEVA_KINDS, saveActivity, type ActivityInput, type SevaActivity } from '../../api/sevaActivities'
import { FileDropZone } from '../ui/FileDropZone'
import { useToast } from '../ui/Toast'
import { addDays, countDays, indiaDay, longDay, rangeWords } from '../../lib/sevaSchedule'

const input = 'w-full rounded-lg border border-card-border bg-white px-3 py-2 text-sm text-heading focus:border-orange focus:outline-none'
const label = 'flex flex-col gap-1 text-[12px] font-semibold text-heading'

/** A moment as the value of a date-and-time field (the browser's own time zone), and back. */
const toLocal = (iso: string | null) => {
  if (!iso) return ''
  const d = new Date(iso)
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
}
const fromLocal = (value: string) => (value ? new Date(value).toISOString() : null)
/** Adds or edits a seva activity; a new open one can be announced to volunteers or to everyone. */
export function ActivityForm({ activity, onClose, onSaved }: { activity: SevaActivity | null; onClose: () => void; onSaved: () => void }) {
  const toast = useToast()
  const [form, setForm] = useState<ActivityInput>(() =>
    activity
      ? { title: activity.title, category: activity.category, description: activity.description, location: activity.location, city: activity.city, startsAt: activity.startsAt, endsAt: activity.endsAt, capacity: activity.capacity, points: activity.points, givesCertificate: activity.givesCertificate, imageUrl: activity.imageUrl, contact: activity.contact, status: activity.status, recurrence: activity.recurrence, announce: 'none' }
      : { title: '', category: 'annadan', description: '', location: '', city: '', startsAt: '', endsAt: null, capacity: null, points: 10, givesCertificate: true, imageUrl: null, contact: '', status: 'open', recurrence: null, announce: 'volunteers' },
  )
  const [busy, setBusy] = useState(false)
  const [uploading, setUploading] = useState(false)
  const set = (patch: Partial<ActivityInput>) => setForm((f) => ({ ...f, ...patch }))
  const recurrence = form.recurrence
  const startLocal = toLocal(form.startsAt)
  const startDate = form.startsAt && (recurrence ? indiaDay(form.startsAt) : startLocal.slice(0, 10))
  const [from, to] = (recurrence?.time ?? '12:00-15:00').split('-')
  const occurrences = recurrence?.occurrences ?? 0
  const validCount = Number.isInteger(occurrences) && occurrences >= 2 && occurrences <= 366
  const endDate = startDate && validCount ? addDays(startDate, occurrences - 1) : ''

  function setStartDate(day: string) {
    set({ startsAt: day ? `${day}T12:00:00+05:30` : '' })
  }

  function setRepeat(enabled: boolean) {
    if (enabled) {
      const lastDay = form.endsAt && toLocal(form.endsAt).slice(0, 10)
      const days = startDate && lastDay ? countDays(startDate, lastDay) : 2
      set({ recurrence: { frequency: 'daily', occurrences: Math.max(2, Math.min(366, days)), time: '12:00-15:00' }, startsAt: startDate ? `${startDate}T12:00:00+05:30` : '', endsAt: null })
    } else {
      set({ recurrence: null, startsAt: startDate ? `${startDate}T${from || '12:00'}:00+05:30` : '', endsAt: null })
    }
  }
  const willOpen = form.status === 'open' && activity?.status !== 'open'

  async function upload(file: File) {
    setUploading(true)
    try {
      set({ imageUrl: (await uploadFile(file, 'seva')).url })
    } catch (err) {
      toast.error(apiErrorMessage(err, 'The upload did not work.'))
    } finally {
      setUploading(false)
    }
  }

  async function save() {
    setBusy(true)
    try {
      const body: Partial<ActivityInput> = {
        ...form,
        endsAt: recurrence ? null : form.endsAt,
        description: form.description?.trim() || null,
        location: form.location?.trim() || null,
        city: form.city?.trim() || null,
        contact: form.contact?.trim() || null,
        announce: willOpen ? form.announce : undefined,
      }
      toast.success(await saveActivity(activity?.id ?? null, body))
      onSaved()
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Could not save the seva activity.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 p-4">
      <div className="my-6 flex w-full max-w-2xl flex-col gap-4 rounded-2xl bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between">
          <p className="text-lg font-semibold text-heading">{activity ? 'Edit seva activity' : 'New seva activity'}</p>
          <button type="button" onClick={onClose} title="Close" className="text-muted">
            <X size={18} />
          </button>
        </div>
        <label className={label}>
          Name
          <input value={form.title} onChange={(e) => set({ title: e.target.value.slice(0, 200) })} placeholder="e.g. Langar at Khatu Shyam Ji, Phalgun Mela" className={input} />
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className={label}>
            Kind of seva
            <select value={form.category} onChange={(e) => set({ category: e.target.value })} className={input}>
              {SEVA_KINDS.map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
          <label className={label}>
            Status
            <select value={form.status} onChange={(e) => set({ status: e.target.value as ActivityInput['status'] })} className={input}>
              <option value="draft">Draft (not shown)</option>
              <option value="open">Open to join</option>
              <option value="closed">Closed (no more people)</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </label>
          <label className="col-span-full flex items-center gap-2 text-[12px] font-semibold text-heading">
            <input type="checkbox" checked={Boolean(recurrence)} onChange={(e) => setRepeat(e.target.checked)} className="accent-orange" />
            <Repeat size={14} className="text-orange" /> Repeat this seva every day
          </label>
          {recurrence ? (
            <>
              <label className={label}>
                First day
                <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className={input} />
              </label>
              <label className={label}>
                Last day (inclusive)
                <input type="date" value={endDate} disabled={!startDate} min={startDate ? addDays(startDate, 1) : undefined}
                  max={startDate ? addDays(startDate, 365) : undefined}
                  onChange={(e) => set({ recurrence: { ...recurrence, occurrences: e.target.value ? countDays(startDate, e.target.value) : 0 } })} className={input} />
              </label>
              <label className={label}>
                Number of days
                <input type="number" min={2} max={366} value={occurrences || ''} onChange={(e) => set({ recurrence: { ...recurrence, occurrences: Number(e.target.value) } })} className={input} />
              </label>
              <p className="self-end pb-2 text-xs text-muted">The daily time window appears as booked on this Seva’s public calendar when the activity is open or closed.</p>
              <label className={label}>
                Daily start (IST)
                <input type="time" value={from} onChange={(e) => set({ recurrence: { ...recurrence, time: `${e.target.value}-${to}` } })} className={input} />
              </label>
              <label className={label}>
                Daily end (IST)
                <input type="time" value={to} onChange={(e) => set({ recurrence: { ...recurrence, time: `${from}-${e.target.value}` } })} className={input} />
              </label>
              {endDate && from && to && from < to && (
                <p className="col-span-full rounded-lg bg-[#fff7ec] px-3 py-2 text-[12px] text-[#7a5a3a]">
                  {occurrences} daily sessions · {rangeWords(recurrence.time)} IST · through {longDay(endDate)}
                </p>
              )}
            </>
          ) : (
            <>
              <label className={label}>
                Starts
                <DateTimePicker withTime clearable={false} value={startLocal} onChange={(v) => set({ startsAt: fromLocal(v) ?? '' })} />
              </label>
              <label className={label}>
                Ends (optional)
                <DateTimePicker withTime value={toLocal(form.endsAt)} onChange={(v) => set({ endsAt: fromLocal(v) })} />
              </label>
            </>
          )}
          <label className={label}>
            Place
            <input value={form.location ?? ''} onChange={(e) => set({ location: e.target.value.slice(0, 255) })} className={input} />
          </label>
          <label className={label}>
            City
            <input value={form.city ?? ''} onChange={(e) => set({ city: e.target.value.slice(0, 100) })} className={input} />
          </label>
          <label className={label}>
            People needed (empty: no limit)
            <input type="number" min={1} value={form.capacity ?? ''} onChange={(e) => set({ capacity: e.target.value ? Math.max(1, Number(e.target.value)) : null })} className={input} />
          </label>
          <label className={label}>
            Points for each verified person
            <input type="number" min={0} value={form.points} onChange={(e) => set({ points: Math.max(0, Number(e.target.value) || 0) })} className={input} />
          </label>
        </div>
        <label className={label}>
          What it is, and what to bring
          <textarea rows={3} value={form.description ?? ''} onChange={(e) => set({ description: e.target.value.slice(0, 5000) })} className={`${input} resize-y`} />
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className={label}>
            Contact (name and phone)
            <input value={form.contact ?? ''} onChange={(e) => set({ contact: e.target.value.slice(0, 160) })} className={input} />
          </label>
          <div className={label}>
            Picture (optional)
            <FileDropZone accept="image/*" label="Upload a picture" onFile={upload} disabled={uploading} className="flex items-center gap-3 rounded-lg border-dashed px-3 py-2">
              {form.imageUrl ? <img src={resolveUploadUrl(form.imageUrl) ?? undefined} alt="" className="h-9 w-14 rounded object-cover" /> : uploading ? <Loader2 size={16} className="animate-spin text-orange" /> : <UploadCloud size={16} className="text-orange" />}
              <span className="text-[12px] text-heading">{form.imageUrl ? 'Change picture' : 'Upload a picture'}</span>
            </FileDropZone>
          </div>
        </div>
        <label className="flex items-center gap-2 text-[13px] text-heading">
          <input type="checkbox" checked={form.givesCertificate} onChange={(e) => set({ givesCertificate: e.target.checked })} className="accent-orange" />
          Verified people get a Seva Participation certificate
        </label>
        {willOpen && (
          <label className={label}>
            Tell people about it
            <select value={form.announce} onChange={(e) => set({ announce: e.target.value as ActivityInput['announce'] })} className={input}>
              <option value="volunteers">Approved volunteers</option>
              <option value="everyone">Every account</option>
              <option value="none">Nobody (I will share it myself)</option>
            </select>
          </label>
        )}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-lg px-4 py-2 text-sm font-semibold text-heading hover:bg-search-bg">
            Cancel
          </button>
          <button type="button" disabled={busy || form.title.trim().length < 3 || !form.startsAt || Boolean(recurrence && (!endDate || !from || !to || from >= to))} onClick={save} className="flex items-center gap-2 rounded-lg bg-orange px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
            {busy && <Loader2 size={13} className="animate-spin" />} Save
          </button>
        </div>
      </div>
    </div>
  )
}
