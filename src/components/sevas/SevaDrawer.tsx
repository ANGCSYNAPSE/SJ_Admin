import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { DateTimePicker } from '../ui/DateTimePicker'
import { CalendarCheck, Loader2, Lock, X } from 'lucide-react'
import { editSeva, recordSeva, scheduleSeva, type Seva, type SevaChanges, type SevaMethod, type SevaSlot, type SevaSlots } from '../../api/sevas'
import { SEVA_SLOTS, addDays, countDays, indiaDay, longDay, rangeWords, whenOf } from '../../lib/sevaSchedule'

const STARTER: SevaSlot[] = SEVA_SLOTS.map((time) => ({ time, label: '', capacity: 0 }))
import { apiErrorMessage, apiFieldErrors } from '../../api/client'
import type { AdminUser } from '../../types/api'
import { METHODS, amountOf, dateOf, kindTitle, websiteCard, type SevaKind } from '../../lib/sevas'
import { formatDate } from '../../lib/format'
import { useToast } from '../ui/Toast'
import { AccountPicker } from './AccountPicker'

const today = () => indiaDay(new Date().toISOString())
const input = 'w-full rounded-lg border border-card-border-alt bg-white px-3 py-2 text-[13px] text-heading placeholder:text-muted focus:border-orange focus:outline-none disabled:bg-search-bg disabled:text-muted'

const startWith = (s: Seva | null) => ({
  userId: s?.userId ?? null,
  donorName: s?.donorName ?? '',
  email: s?.email ?? '',
  phone: s?.phone ?? '',
  cause: s?.cause ?? '',
  sevaType: s?.sevaType ?? '',
  message: s?.message ?? '',
  dedicatedTo: s?.dedicatedTo ?? '',
  city: s?.city ?? '',
  anonymous: s?.anonymous ?? false,
  showOnSite: s?.showOnSite !== false,
  publicTitle: s?.publicTitle ?? '',
  publicName: s?.publicName ?? '',
  publicWish: s?.publicWish ?? '',
  adminNote: s?.adminNote ?? '',
  amount: s ? String(amountOf(s)) : '',
  receivedOn: s ? new Date(dateOf(s)).toLocaleDateString('en-CA') : today(),
  method: (s?.source === 'manual' ? (s.payMethod as SevaMethod) : 'cash') ?? 'cash',
  reference: s?.reference ?? '',
  sendReceipt: false,
})

type Form = ReturnType<typeof startWith>

function Field({ label, hint, error, children, wide }: { label: string; hint?: string; error?: string; children: ReactNode; wide?: boolean }) {
  return (
    <label className={`flex flex-col gap-1 ${wide ? 'col-span-2' : ''}`}>
      <span className="text-[12px] font-semibold text-heading">{label}</span>
      {children}
      {error ? <span className="text-[11px] text-red-600">{error}</span> : hint ? <span className="text-[11px] text-muted">{hint}</span> : null}
    </label>
  )
}

function Section({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section className="rounded-xl border border-card-border-alt bg-white p-4">
      <h3 className="font-display text-base font-bold text-maroon">{title}</h3>
      {note && <p className="mt-0.5 text-[11px] text-muted">{note}</p>}
      <div className="mt-3 grid grid-cols-2 gap-3">{children}</div>
    </section>
  )
}

function Check({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <label className="col-span-2 flex cursor-pointer items-start gap-2.5">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 size-4 accent-[#e87722]" />
      <span>
        <span className="block text-[13px] font-semibold text-heading">{label}</span>
        {hint && <span className="block text-[11px] text-muted">{hint}</span>}
      </span>
    </label>
  )
}

/** What the devotee asked for while giving; read only, for the team to act on. */
function Asked({ seva }: { seva: Seva }) {
  const dates = seva.preferredDates?.length ? seva.preferredDates : seva.preferredDate ? [seva.preferredDate] : []
  const rows: [string, string | null | undefined][] = [
    ['Occasion', seva.occasion],
    ['Preferred dates', dates.length ? dates.length === 1 ? formatDate(dates[0].slice(0, 10) + 'T12:00:00') : `${dates.length} days · ${longDay(dates[0].slice(0, 10))} – ${longDay(dates[dates.length - 1].slice(0, 10))}` : null],
    ['Preferred time', dates.length ? rangeWords(seva.preferredTime) : null],
    ['Instructions', seva.instructions],
    ['Gotra', seva.gotra],
    ['Wants to attend', seva.attend],
    ['Wants to see it', seva.witness && seva.witness !== 'none' ? [seva.witness, seva.witnessTime].filter(Boolean).join(', ') : null],
    ['Video call number', seva.videoNumber],
    ['Updates by', seva.updates],
  ]
  const given = rows.filter(([, v]) => v)
  if (given.length === 0) return null
  return (
    <section className="rounded-xl border border-card-border-alt bg-[#fffaf1] p-4">
      <h3 className="font-display text-base font-bold text-maroon">What the devotee asked for</h3>
      <dl className="mt-2 grid grid-cols-2 gap-3">
        {given.map(([label, value]) => (
          <div key={label} className={label === 'Instructions' ? 'col-span-2' : ''}>
            <dt className="text-[11px] font-semibold uppercase text-muted">{label}</dt>
            <dd className="text-[13px] break-words text-heading">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

/**
 * The day and time of a seva. Nothing a devotee asks for is refused: the team sets the final day and time here (any day and
 * range, to balance the sevas of a day, with the others already on that day in view) and approves it, which tells them.
 */
function Schedule({ seva, all, slots, onDone }: { seva: Seva; all: Seva[]; slots: SevaSlot[]; onDone: () => void }) {
  const toast = useToast()
  const asked = whenOf({ ...seva, scheduleStatus: null })
  const now = whenOf(seva)
  const [dates, setDates] = useState<string[]>(now.dates.length ? now.dates : [today()])
  const [dateDraft, setDateDraft] = useState('')
  const [rangeStart, setRangeStart] = useState(now.date ?? today())
  const [rangeEnd, setRangeEnd] = useState(now.dates.at(-1) ?? today())
  const [viewDay, setViewDay] = useState('')
  const date = dates.includes(viewDay) ? viewDay : dates[0] ?? ''
  const rangeCount = countDays(rangeStart, rangeEnd)
  const startTime = now.time && now.time !== 'any' ? now.time : (slots[0]?.time ?? '09:00-12:00')
  const [from, setFrom] = useState(startTime.slice(0, 5))
  const [to, setTo] = useState(startTime.slice(6))
  const [note, setNote] = useState(seva.scheduleNote ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const time = `${from}-${to}`

  // the other sevas of the same kind on the chosen day, in time order
  const sameDay = all
    .filter((s) => s.id !== seva.id && s.status === 'paid' && s.sevaType === seva.sevaType)
    .map((s) => ({ s, w: whenOf(s) }))
    .filter(({ w }) => w.dates.includes(date))
    .sort((a, b) => (a.w.time ?? '').localeCompare(b.w.time ?? ''))

  async function approve() {
    setError('')
    if (!dates.length) return setError('Choose at least one day.')
    if (countDays(dates[0], dates[dates.length - 1]) > 366) return setError('Choose days within a 366-day period.')
    if (!from || !to || from >= to) return setError('The start time must be before the end time.')
    setBusy(true)
    try {
      const { message } = await scheduleSeva(seva.id, { dates, time, note: note.trim() || undefined })
      toast.success(message || 'Scheduled.')
      onDone()
    } catch (e) {
      setError(apiErrorMessage(e, 'Could not schedule it.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="rounded-xl border border-[#e0b94f] bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 font-display text-base font-bold text-maroon">
          <CalendarCheck size={16} className="text-orange" /> Day and time of the seva
        </h3>
        <span className={`rounded-md px-2.5 py-1 text-[11px] font-semibold ${now.scheduled ? 'bg-[#eaf7ee] text-[#1e7b3a]' : asked.date ? 'bg-[#fff4dc] text-[#8a5a00]' : 'bg-search-bg text-muted'}`}>
          {now.scheduled ? `Scheduled · ${now.dates.length} day${now.dates.length === 1 ? '' : 's'} · ${rangeWords(now.time)}` : asked.date ? 'Waiting for the team' : 'No day asked'}
        </span>
      </div>
      {asked.date && (
        <p className="mt-1.5 text-[12px] text-muted">
          They asked for <b className="text-heading">{asked.dates.length} day{asked.dates.length === 1 ? '' : 's'} · {rangeWords(asked.time)}</b>. You may keep them or change the dates and time.
        </p>
      )}

      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Field label="Add a day">
          <input
            type="date"
            value={dateDraft}
            onChange={(e) => {
              const next = e.target.value
              setDateDraft('')
              if (next) setDates((current) => [...new Set([...current, next])].sort())
            }}
            className={input}
          />
        </Field>
        <Field label="From (IST)">
          <input type="time" value={from} onChange={(e) => setFrom(e.target.value)} className={input} />
        </Field>
        <Field label="To (IST)">
          <input type="time" value={to} onChange={(e) => setTo(e.target.value)} className={input} />
        </Field>
      </div>
      <div className="mt-3 flex flex-wrap items-end gap-2">
        <Field label="First day of range">
          <input type="date" value={rangeStart} onChange={(e) => setRangeStart(e.target.value)} className={input} />
        </Field>
        <Field label="Last day of range">
          <input type="date" value={rangeEnd} min={rangeStart} max={rangeStart ? addDays(rangeStart, 365) : undefined} onChange={(e) => setRangeEnd(e.target.value)} className={input} />
        </Field>
        <button type="button" disabled={!(rangeCount >= 1 && rangeCount <= 366)}
          onClick={() => setDates(Array.from({ length: rangeCount }, (_, index) => addDays(rangeStart, index)))}
          className="rounded-lg border border-card-border px-3 py-2 text-xs font-semibold text-heading disabled:opacity-50">
          Use date range
        </button>
      </div>
      {dates.length > 0 && (
        <details className="mt-2 text-xs text-heading">
          <summary className="cursor-pointer font-semibold">
            {dates.length} selected · {longDay(dates[0])}{dates.length > 1 && ` – ${longDay(dates[dates.length - 1])}`}
          </summary>
          <div className="mt-2 flex max-h-36 flex-wrap gap-1.5 overflow-auto">
            {dates.map((day) => (
              <button key={day} type="button" onClick={() => setDates((current) => current.filter((value) => value !== day))} className="rounded-full bg-[#fff4dc] px-2.5 py-1 text-[11px] font-semibold text-[#8a5a00]" aria-label={`Remove ${longDay(day)}`}>
                {longDay(day)} ×
              </button>
            ))}
          </div>
        </details>
      )}
      <div className="mt-2 flex flex-wrap gap-1.5">
        {slots.map((slot) => {
          const inIt = sameDay.filter(({ w }) => w.time === slot.time).length
          const full = slot.capacity > 0 && inIt >= slot.capacity
          return (
            <button
              key={slot.time}
              type="button"
              onClick={() => {
                setFrom(slot.time.slice(0, 5))
                setTo(slot.time.slice(6))
              }}
              className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${slot.time === time ? 'border-orange bg-orange text-white' : full ? 'border-red-200 bg-red-50 text-red-700 hover:border-orange' : 'border-card-border-alt text-heading hover:border-orange'}`}
            >
              {slot.label ? `${slot.label} · ` : ''}
              {rangeWords(slot.time)}
              <span className="ml-1 opacity-80">{slot.capacity ? `(${inIt}/${slot.capacity})` : inIt ? `(${inIt})` : ''}</span>
            </button>
          )
        })}
      </div>

      <div className="mt-3 rounded-lg bg-[#fffaf1] p-3">
        {dates.length > 1 && (
          <Field label="View bookings on">
            <select value={date} onChange={(e) => setViewDay(e.target.value)} className={input}>
              {dates.map((day) => <option key={day} value={day}>{longDay(day)}</option>)}
            </select>
          </Field>
        )}
        <p className="text-[11px] font-semibold uppercase text-muted">{`Already on ${date ? longDay(date) : 'that day'} (${sameDay.length})`}</p>
        {sameDay.length === 0 ? (
          <p className="mt-1 text-[12px] text-muted">No other seva of this kind on that day.</p>
        ) : (
          <ul className="mt-1.5 flex flex-col gap-1">
            {sameDay.map(({ s, w }) => (
              <li key={s.id} className="flex items-center justify-between gap-2 text-[12px]">
                <span className="truncate text-heading">{s.donorName}</span>
                <span className={`shrink-0 rounded px-2 py-0.5 text-[11px] font-semibold ${w.scheduled ? 'bg-[#eaf7ee] text-[#1e7b3a]' : 'bg-[#fff4dc] text-[#8a5a00]'}`}>
                  {rangeWords(w.time)} · {w.scheduled ? 'set' : 'asked'}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="mt-3">
        <Field label="A word to the devotee (optional)">
          <textarea rows={2} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Please reach the temple 15 minutes early." className={input} />
        </Field>
      </div>
      {error && <p className="mt-2 text-[12px] text-red-600">{error}</p>}
      <div className="mt-3 flex justify-end">
        <button type="button" onClick={approve} disabled={busy} className="flex items-center gap-2 rounded-lg bg-[#1e7b3a] px-4 py-2 text-[13px] font-semibold text-white hover:opacity-90 disabled:opacity-60">
          {busy ? <Loader2 size={14} className="animate-spin" /> : <CalendarCheck size={14} />}
          {now.scheduled ? 'Move and notify' : 'Approve and notify'}
        </button>
      </div>
    </section>
  )
}

/**
 * One seva, opened at the side: its words on the website (with a preview of the card), the devotee and the account it
 * belongs to, and the money. With no seva given it records a new one received outside the website.
 */
export function SevaDrawer({ seva, users, kinds, all = [], slots, onClose, onSaved }: { seva: Seva | null; users: AdminUser[] | null; kinds: SevaKind[]; all?: Seva[]; slots?: SevaSlots | null; onClose: () => void; onSaved: () => void }) {
  const toast = useToast()
  const isNew = !seva
  const online = Boolean(seva) && seva?.source !== 'manual'
  const [first] = useState(() => startWith(seva))
  const [form, setForm] = useState<Form>(first)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  const set = <K extends keyof Form>(key: K, value: Form[K]) => setForm((f) => ({ ...f, [key]: value }))

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  function chooseKind(slug: string) {
    setForm((f) => {
      // the title follows the seva chosen, unless the admin has written their own
      const followed = !f.cause || f.cause === kindTitle(f.sevaType, kinds)
      return { ...f, sevaType: slug, cause: followed ? (kindTitle(slug, kinds) ?? '') : f.cause }
    })
  }

  function chooseAccount(user: AdminUser | null) {
    setForm((f) => ({
      ...f,
      userId: user?.id ?? null,
      // a new entry takes the person's details, where nothing has been typed
      ...(user && isNew ? { donorName: f.donorName || user.fullName, email: f.email || user.email, phone: f.phone || user.mobile } : {}),
    }))
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    setErrors({})
    const amount = Number(form.amount)
    if (!online && !(amount > 0)) return setErrors({ amount: 'Enter the amount received.' })

    const { amount: _a, receivedOn, method, reference, sendReceipt, sevaType, ...rest } = form
    const words = { ...rest, sevaType: sevaType || null }
    const money = { amount, receivedOn, method, reference }
    setSaving(true)
    try {
      if (!seva) {
        await recordSeva({ ...words, ...money, sendReceipt })
        toast.success('Seva recorded.')
      } else {
        // only what was changed is sent
        const all: Record<string, unknown> = { ...words, ...(online ? {} : money) }
        const before: Record<string, unknown> = { ...first, sevaType: first.sevaType || null, amount: Number(first.amount) }
        const changes = Object.fromEntries(Object.entries(all).filter(([k, v]) => v !== before[k])) as SevaChanges
        if (Object.keys(changes).length) await editSeva(seva.id, changes)
        toast.success('Saved.')
      }
      onSaved()
    } catch (e) {
      setErrors(apiFieldErrors(e))
      toast.error(apiErrorMessage(e, 'Could not save.'))
    } finally {
      setSaving(false)
    }
  }

  const card = websiteCard(form, kinds)

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form onSubmit={submit} role="dialog" aria-modal="true" aria-label={isNew ? 'Record a seva' : 'Seva details'} className="flex h-full w-full max-w-[560px] flex-col bg-page shadow-2xl">
        <header className="flex items-start justify-between gap-3 border-b border-header-border bg-white px-5 py-4">
          <div>
            <h2 className="font-display text-xl font-bold text-maroon">{isNew ? 'Record a seva' : 'Seva details'}</h2>
            <p className="text-[12px] text-muted">
              {seva
                ? `${online ? 'Given online' : 'Recorded by the team'} · ${formatDate(dateOf(seva))} · ₹${amountOf(seva).toLocaleString('en-IN')}`
                : 'For money received outside the website: cash, UPI to the team, bank or cheque.'}
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="text-muted hover:text-heading">
            <X size={20} />
          </button>
        </header>

        <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-5">
          {/* first: when the seva is done, for the team to set and approve */}
          {seva && seva.status === 'paid' && <Schedule seva={seva} all={all} slots={(seva.sevaType && slots?.[seva.sevaType]) || slots?.default || STARTER} onDone={onSaved} />}
          <Section title="Devotee" note="Link the account to put this seva, and its receipt, on the person's profile.">
            <div className="col-span-2">
              <AccountPicker users={users} value={form.userId} fallbackName={seva?.accountName} onChoose={chooseAccount} />
              {seva && !form.userId && seva.accountName && <p className="mt-1 text-[11px] text-muted">Shown on {seva.accountName}'s profile because the email matches.</p>}
              {errors.userId && <p className="mt-1 text-[11px] text-red-600">{errors.userId}</p>}
            </div>
            <Field label="Name *" error={errors.donorName}>
              <input required minLength={2} maxLength={120} value={form.donorName} onChange={(e) => set('donorName', e.target.value)} className={input} />
            </Field>
            <Field label="City" error={errors.city}>
              <input maxLength={80} value={form.city} onChange={(e) => set('city', e.target.value)} className={input} />
            </Field>
            <Field label="Email" error={errors.email}>
              <input type="email" value={form.email} onChange={(e) => set('email', e.target.value)} className={input} />
            </Field>
            <Field label="Phone" error={errors.phone}>
              <input maxLength={30} value={form.phone} onChange={(e) => set('phone', e.target.value)} className={input} />
            </Field>
          </Section>

          <Section title="Seva">
            <Field label="Kind of seva">
              <select value={form.sevaType} onChange={(e) => chooseKind(e.target.value)} className={input}>
                <option value="">Other / general donation</option>
                {kinds.map((k) => (
                  <option key={k.slug} value={k.slug}>
                    {k.title}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Title *" hint="Printed on the receipt (English letters)." error={errors.cause}>
              <input required minLength={2} maxLength={255} value={form.cause} onChange={(e) => set('cause', e.target.value)} className={input} />
            </Field>
            <Field label="In the name of" error={errors.dedicatedTo}>
              <input maxLength={120} value={form.dedicatedTo} onChange={(e) => set('dedicatedTo', e.target.value)} className={input} />
            </Field>
            <Field label="Prayer / message" error={errors.message} wide>
              <textarea maxLength={500} value={form.message} onChange={(e) => set('message', e.target.value)} className={`${input} h-16 resize-none`} />
            </Field>
          </Section>

          <Section title="Money received" note={online ? 'An online payment: these come from Razorpay and cannot be changed.' : undefined}>
            <Field label="Amount (₹) *" error={errors.amount}>
              <input type="number" min={1} step="any" required={!online} disabled={online} value={form.amount} onChange={(e) => set('amount', e.target.value)} className={input} />
            </Field>
            <Field label="Received on" error={errors.receivedOn}>
              <DateTimePicker max={today()} disabled={online} value={form.receivedOn} onChange={(v) => set('receivedOn', v)} />
            </Field>
            {online ? (
              <p className="col-span-2 flex items-center gap-2 text-[12px] text-body">
                <Lock size={13} /> Razorpay payment {seva?.razorpayPaymentId ?? '(not completed)'}
              </p>
            ) : (
              <>
                <Field label="Paid by" error={errors.method}>
                  <select value={form.method} onChange={(e) => set('method', e.target.value as SevaMethod)} className={input}>
                    {METHODS.map((m) => (
                      <option key={m.key} value={m.key}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Reference" hint="Receipt book, UPI or cheque number." error={errors.reference}>
                  <input maxLength={120} value={form.reference} onChange={(e) => set('reference', e.target.value)} className={input} />
                </Field>
              </>
            )}
            {isNew && <Check checked={form.sendReceipt} onChange={(v) => set('sendReceipt', v)} label="Email the receipt now" hint="Needs an email address above." />}
          </Section>

          <Section title="On the website" note="Leave a box empty to show what is written above.">
            <Check checked={form.showOnSite} onChange={(v) => set('showOnSite', v)} label="Show this seva on the website" hint="The home page and Seva page show the latest 20 sevas." />
            <Check checked={form.anonymous} onChange={(v) => set('anonymous', v)} label="Keep the devotee private" hint="Shown as “A devotee”, with no words of theirs." />
            <Field label="Title shown" error={errors.publicTitle} wide>
              <input maxLength={120} value={form.publicTitle} onChange={(e) => set('publicTitle', e.target.value)} placeholder={kindTitle(form.sevaType, kinds) ?? (form.cause || 'Seva')} className={input} />
            </Field>
            <Field label="Name shown" error={errors.publicName}>
              <input maxLength={120} disabled={form.anonymous} value={form.publicName} onChange={(e) => set('publicName', e.target.value)} placeholder={form.donorName || 'A devotee'} className={input} />
            </Field>
            <Field label="Words shown" error={errors.publicWish}>
              <input maxLength={200} disabled={form.anonymous} value={form.publicWish} onChange={(e) => set('publicWish', e.target.value)} placeholder="A short line (optional)" className={input} />
            </Field>

            <div className="col-span-2">
              <p className="mb-1.5 text-[11px] font-semibold uppercase text-muted">How the card looks</p>
              {form.showOnSite ? (
                <div data-testid="website-card" className="max-w-[320px] rounded-2xl border border-[#e0b94f]/60 bg-white p-3 shadow-sm">
                  <div className="flex items-center gap-2">
                    <span className="flex size-7 items-center justify-center rounded-full bg-gradient-to-br from-[#f9e29c] to-[#c9962a] font-display text-xs font-bold text-[#4a0e0e]">{card.name.charAt(0).toUpperCase()}</span>
                    <span className="min-w-0 flex-1 truncate text-[13px] font-bold text-heading">{card.name}</span>
                    <span className="rounded-full bg-[#fdf0d5] px-2 py-0.5 text-[12px] font-extrabold text-[#9a4b06]">₹{(Number(form.amount) || 0).toLocaleString('en-IN')}</span>
                  </div>
                  <p className="mt-2 truncate font-display text-[15px] font-bold text-maroon">{card.title}</p>
                  <p className={`mt-0.5 line-clamp-2 text-xs break-words text-body ${card.wish ? 'italic' : ''}`}>{card.wish ? `“${card.wish}”` : 'Offered this seva'}</p>
                </div>
              ) : (
                <p className="text-[12px] text-body">Hidden: visitors will not see this seva.</p>
              )}
            </div>
          </Section>

          {seva && <Asked seva={seva} />}

          <Section title="Team note">
            <Field label="Private note (only admins see this)" error={errors.adminNote} wide>
              <textarea maxLength={500} value={form.adminNote} onChange={(e) => set('adminNote', e.target.value)} className={`${input} h-16 resize-none`} />
            </Field>
          </Section>
        </div>

        <footer className="flex justify-end gap-3 border-t border-header-border bg-white px-5 py-3">
          <button type="button" onClick={onClose} className="rounded-lg border border-header-border px-4 py-2 text-sm font-semibold text-heading hover:bg-search-bg">
            Cancel
          </button>
          <button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-lg bg-orange px-5 py-2 text-sm font-semibold text-white disabled:opacity-60">
            {saving && <Loader2 size={15} className="animate-spin" />}
            {isNew ? 'Record seva' : 'Save changes'}
          </button>
        </footer>
      </form>
    </div>
  )
}
