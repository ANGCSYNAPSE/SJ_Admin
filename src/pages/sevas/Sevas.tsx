import { useCallback, useEffect, useMemo, useState } from 'react'
import { ChevronDown, Clock, Download, Loader2, Pencil, Plus, ReceiptText, Search, Trash2 } from 'lucide-react'
import { editSeva, fetchSevaCardChanges, fetchSevaReceipt, fetchSevaSlots, fetchSevas, removeSeva, type Seva, type SevaSlots } from '../../api/sevas'
import { SlotsDialog } from '../../components/sevas/SlotsDialog'
import { fetchUsers } from '../../api/users'
import { apiErrorMessage } from '../../api/client'
import type { AdminUser } from '../../types/api'
import { SEVA_KINDS, amountOf, dateOf, howPaid, kindTitle, websiteCard } from '../../lib/sevas'
import { cardsWith } from '../../lib/sevaCards'
import { formatDate } from '../../lib/format'
import { SevaDrawer } from '../../components/sevas/SevaDrawer'
import { longDay, rangeWords, waitingToSchedule, whenOf } from '../../lib/sevaSchedule'
import { DocumentPreview } from '../../components/payments/DocumentPreview'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog'
import { Loader } from '../../components/ui/Loader'
import { useToast } from '../../components/ui/Toast'

const PER_PAGE = 20
const rupees = (n: number) => `₹${n.toLocaleString('en-IN')}`
const selectClass = 'appearance-none rounded-lg border border-card-border-alt bg-white py-2 pl-3.5 pr-9 text-[13px] text-body focus:border-orange focus:outline-none'

const statusStyle = {
  paid: { label: 'Received', cls: 'bg-[#eefbf3] text-[#1e7e34]' },
  created: { label: 'Not completed', cls: 'bg-[#fff9e6] text-[#b78103]' },
  failed: { label: 'Failed', cls: 'bg-[#fdf2f2] text-[#c0392b]' },
}

function Kpi({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1 rounded-xl border border-card-border-alt bg-white p-5">
      <p className="text-[12px] font-semibold uppercase text-muted">{label}</p>
      <p className="text-2xl font-bold text-heading">{value}</p>
      {hint && <p className="text-[11px] text-muted">{hint}</p>}
    </div>
  )
}

function Filter({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: [string, string][] }) {
  return (
    <div className="relative">
      <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} className={selectClass}>
        {options.map(([v, text]) => (
          <option key={v} value={v}>
            {label}: {text}
          </option>
        ))}
      </select>
      <ChevronDown size={12} className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-muted" />
    </div>
  )
}

/** A spreadsheet of what is on screen. A value that a spreadsheet would run as a formula is written as plain text. */
function downloadCsv(rows: Seva[]) {
  const cell = (v: unknown) => {
    const s = String(v ?? '')
    return `"${(/^[=+\-@]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`
  }
  const head = ['Date', 'Devotee', 'Email', 'Phone', 'City', 'Seva', 'In the name of', 'Amount', 'Paid by', 'Status', 'Reference', 'On website', 'Seva dates', 'Seva time', 'Seva schedule status']
  const body = rows.map((s) => {
    const schedule = whenOf(s)
    return [
      new Date(dateOf(s)).toLocaleDateString('en-CA'),
      s.donorName,
      s.email,
      s.phone,
      s.city,
      s.cause,
      s.dedicatedTo,
      amountOf(s),
      howPaid(s),
      statusStyle[s.status].label,
      s.source === 'manual' ? s.reference : s.razorpayPaymentId,
      s.status === 'paid' && s.showOnSite !== false ? 'Yes' : 'No',
      schedule.dates.join(', '),
      schedule.date ? rangeWords(schedule.time) : '',
      schedule.date ? (schedule.scheduled ? 'Scheduled' : 'Asked') : '',
    ]
  })
  const blob = new Blob(['﻿' + [head, ...body].map((r) => r.map(cell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `sevas-${new Date().toLocaleDateString('en-CA')}.csv`
  a.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 5000)
}

/**
 * Every seva: who offered what, how much and when. The admin corrects the titles and words the website shows, hides a
 * seva from it, records one received outside the website, and opens its receipt.
 */
export function Sevas() {
  const toast = useToast()
  const [items, setItems] = useState<Seva[] | null>(null)
  const [users, setUsers] = useState<AdminUser[] | null>(null)
  // the sevas' names as the website shows them now (they can be changed on the Seva Cards page)
  const [kinds, setKinds] = useState(SEVA_KINDS)
  const [error, setError] = useState<string | null>(null)
  const [reload, setReload] = useState(0)
  const [search, setSearch] = useState('')
  const [kind, setKind] = useState('')
  const [status, setStatus] = useState('paid')
  const [paidBy, setPaidBy] = useState('')
  const [site, setSite] = useState('')
  const [when, setWhen] = useState('')
  // the page belongs to the filters it was chosen under: changing a filter starts again at the first page
  const [paging, setPaging] = useState({ for: '', page: 1 })
  const [open, setOpen] = useState<{ seva: Seva | null } | null>(null)
  const [receipt, setReceipt] = useState<Seva | null>(null)
  const [deleting, setDeleting] = useState<Seva | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [slots, setSlots] = useState<SevaSlots | null>(null)
  const [editingSlots, setEditingSlots] = useState(false)

  useEffect(() => {
    let cancelled = false
    fetchSevas()
      .then((d) => {
        if (cancelled) return
        setItems(d)
        setError(null)
      })
      .catch((e) => !cancelled && setError(apiErrorMessage(e, 'Could not load the sevas.')))
    return () => {
      cancelled = true
    }
  }, [reload])

  // The team's time slots, for scheduling sevas into them.
  useEffect(() => {
    fetchSevaSlots()
      .then(setSlots)
      .catch(() => setSlots(null))
  }, [])

  // The accounts, for linking a seva to a person.
  useEffect(() => {
    fetchUsers()
      .then(setUsers)
      .catch(() => setUsers([]))
  }, [])

  useEffect(() => {
    fetchSevaCardChanges()
      .then((changes) => setKinds(cardsWith(changes)))
      .catch(() => {
        /* the usual names stay */
      })
  }, [])

  const refresh = useCallback(() => setReload((n) => n + 1), [])
  const close = useCallback(() => setOpen(null), [])

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase()
    return (items ?? []).filter(
      (s) =>
        (!status || (status === 'paid' ? s.status === 'paid' : s.status !== 'paid')) &&
        (!kind || (kind === 'other' ? !s.sevaType : s.sevaType === kind)) &&
        (!paidBy || (paidBy === 'manual' ? s.source === 'manual' : s.source !== 'manual')) &&
        (!site || (s.status === 'paid' && (s.showOnSite !== false) === (site === 'shown'))) &&
        (!when || (when === 'waiting' ? waitingToSchedule(s) : s.scheduleStatus === 'scheduled')) &&
        (!q || [s.donorName, s.email, s.phone, s.city, s.cause, s.publicTitle, s.publicName, s.dedicatedTo, s.accountName, s.reference, s.razorpayPaymentId].some((v) => v?.toLowerCase().includes(q))),
    )
  }, [items, search, kind, status, paidBy, site, when])

  const filters = JSON.stringify([search, kind, status, paidBy, site, when])
  const page = paging.for === filters ? paging.page : 1
  const setPage = (n: number) => setPaging({ for: filters, page: n })

  async function toggleSite(s: Seva) {
    const next = s.showOnSite === false
    setBusy(s.id)
    try {
      await editSeva(s.id, { showOnSite: next })
      setItems((list) => list?.map((x) => (x.id === s.id ? { ...x, showOnSite: next } : x)) ?? null)
      toast.success(next ? 'Now shown on the website.' : 'Hidden from the website.')
    } catch (e) {
      toast.error(apiErrorMessage(e, 'Could not save.'))
    } finally {
      setBusy(null)
    }
  }

  async function confirmDelete() {
    if (!deleting) return
    setBusy(deleting.id)
    try {
      await removeSeva(deleting.id)
      toast.success('Seva removed.')
      setDeleting(null)
      refresh()
    } catch (e) {
      toast.error(apiErrorMessage(e, 'Could not remove it.'))
    } finally {
      setBusy(null)
    }
  }

  if (!items && !error) return <Loader label="Loading sevas…" />
  if (!items) return <p className="text-sm text-red-600">{error}</p>

  const received = items.filter((s) => s.status === 'paid')
  const sum = (list: Seva[]) => list.reduce((n, s) => n + amountOf(s), 0)
  const month = new Date().toLocaleDateString('en-CA').slice(0, 7)
  const thisMonth = received.filter((s) => new Date(dateOf(s)).toLocaleDateString('en-CA').startsWith(month))
  const onSite = received.filter((s) => s.showOnSite !== false)
  const pages = Math.max(1, Math.ceil(shown.length / PER_PAGE))
  const visible = shown.slice((Math.min(page, pages) - 1) * PER_PAGE, Math.min(page, pages) * PER_PAGE)
  const notUpdated = items.length > 0 && items.every((s) => s.showOnSite === undefined)

  return (
    <div className="flex flex-col gap-6">
      {notUpdated && (
        <p role="alert" className="rounded-xl border border-[#f1d58a] bg-[#fff9e6] px-5 py-3 text-[13px] text-[#8a6100]">
          The sevas can be seen, but editing and recording need the database update: run <code className="font-semibold">npm run migrate</code> on the backend.
        </p>
      )}

      <div className="flex flex-wrap gap-5">
        <Kpi label="Received in all" value={rupees(sum(received))} hint={`${received.length} seva${received.length === 1 ? '' : 's'}`} />
        <Kpi label="This month" value={rupees(sum(thisMonth))} hint={`${thisMonth.length} seva${thisMonth.length === 1 ? '' : 's'}`} />
        <Kpi label="Shown on the website" value={String(onSite.length)} hint="The latest 20 appear there" />
        <Kpi label="Not completed" value={String(items.length - received.length)} hint="Started online, not paid" />
        <button type="button" onClick={() => setWhen(when === 'waiting' ? '' : 'waiting')} className="text-left">
          <Kpi label="Waiting to schedule" value={String(items.filter(waitingToSchedule).length)} hint="A day asked for: set it and approve" />
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-card-border-alt bg-white p-5">
        <div className="flex w-64 items-center gap-2 rounded-lg border border-card-border-alt px-3.5 py-2">
          <Search size={14} className="shrink-0 text-muted" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name, seva, phone, reference…" className="w-full bg-transparent text-[13px] text-heading placeholder:text-muted focus:outline-none" />
        </div>
        <Filter label="Seva" value={kind} onChange={setKind} options={[['', 'All'], ...kinds.map((k): [string, string] => [k.slug, k.title]), ['other', 'Other donations']]} />
        <Filter label="Status" value={status} onChange={setStatus} options={[['paid', 'Received'], ['open', 'Not completed'], ['', 'All']]} />
        <Filter label="Paid" value={paidBy} onChange={setPaidBy} options={[['', 'All'], ['online', 'Online'], ['manual', 'Recorded by team']]} />
        <Filter label="Website" value={site} onChange={setSite} options={[['', 'All'], ['shown', 'Shown'], ['hidden', 'Hidden']]} />
        <Filter label="Seva day" value={when} onChange={setWhen} options={[['', 'All'], ['waiting', 'Waiting to schedule'], ['scheduled', 'Scheduled']]} />
        <div className="ml-auto flex gap-3">
          <button type="button" onClick={() => setEditingSlots(true)} className="flex items-center gap-2 rounded-lg border border-orange px-4 py-2 text-[13px] font-semibold text-orange hover:bg-[#fff7ec]">
            <Clock size={14} /> Time slots
          </button>
          <button type="button" onClick={() => downloadCsv(shown)} disabled={shown.length === 0} className="flex items-center gap-2 rounded-lg border border-card-border-alt px-4 py-2 text-[13px] font-semibold text-heading hover:bg-search-bg disabled:opacity-50">
            <Download size={14} /> Export
          </button>
          <button type="button" onClick={() => setOpen({ seva: null })} className="flex items-center gap-2 rounded-lg bg-orange px-4 py-2 text-[13px] font-semibold text-white hover:opacity-90">
            <Plus size={15} /> Record a seva
          </button>
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-card-border-alt bg-white">
        <table className="w-full min-w-[1040px] text-left text-[13px] text-body">
          <thead className="border-b border-card-border-alt bg-[#f5ede0] text-[12px] uppercase">
            <tr>
              <th className="px-5 py-3.5 font-bold">Devotee</th>
              <th className="px-3 py-3.5 font-bold">Seva</th>
              <th className="px-3 py-3.5 text-right font-bold">Amount</th>
              <th className="px-3 py-3.5 font-bold">Date</th>
              <th className="px-3 py-3.5 font-bold">Seva day</th>
              <th className="px-3 py-3.5 font-bold">Status</th>
              <th className="px-3 py-3.5 font-bold">On website</th>
              <th className="px-5 py-3.5 text-right font-bold">Actions</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((s) => {
              const card = websiteCard(s, kinds)
              const onWebsite = s.showOnSite !== false
              return (
                <tr key={s.id} className="border-b border-card-border-alt last:border-0 even:bg-search-bg">
                  <td className="max-w-[240px] px-5 py-3">
                    <button type="button" onClick={() => setOpen({ seva: s })} className="block max-w-full text-left">
                      <span className="block truncate font-semibold text-heading">{s.donorName}</span>
                      <span className="block truncate text-[11px] text-muted">{[s.phone, s.email].filter(Boolean).join(' · ') || 'No contact given'}</span>
                    </button>
                    <span className="mt-1 flex flex-wrap gap-1">
                      {s.accountName && <span className="rounded-md bg-[#e3f2fd] px-1.5 py-0.5 text-[10px] font-bold text-[#0d47a1]">HAS ACCOUNT</span>}
                      {s.anonymous && <span className="rounded-md bg-[#f1f1f1] px-1.5 py-0.5 text-[10px] font-bold text-[#6b6b6b]">PRIVATE</span>}
                    </span>
                  </td>
                  <td className="max-w-[260px] px-3 py-3">
                    <p className="truncate font-semibold text-heading">{kindTitle(s.sevaType, kinds) ?? s.cause}</p>
                    {s.publicTitle && <p className="truncate text-[11px] text-orange">Website title: {s.publicTitle}</p>}
                    {s.dedicatedTo && <p className="truncate text-[11px] text-muted">In the name of {s.dedicatedTo}</p>}
                    {card.wish && <p className="truncate text-[11px] text-muted italic">“{card.wish}”</p>}
                  </td>
                  <td className="px-3 py-3 text-right font-bold whitespace-nowrap text-heading">{rupees(amountOf(s))}</td>
                  <td className="px-3 py-3 whitespace-nowrap">
                    {formatDate(dateOf(s))}
                    <span className="block text-[11px] text-muted">{howPaid(s)}</span>
                  </td>
                  <td className="px-3 py-3 whitespace-nowrap">
                    {(() => {
                      const w = whenOf(s)
                      if (!w.date) return <span className="text-[11px] text-muted">—</span>
                      return (
                        <button type="button" onClick={() => setOpen({ seva: s })} className="text-left">
                          <span className="block font-semibold text-heading">{w.dates.length > 1 ? `${w.dates.length} days from ${longDay(w.date)}` : longDay(w.date)}</span>
                          <span className="block text-[11px] text-muted">{rangeWords(w.time)}</span>
                          <span className={`mt-0.5 inline-flex rounded px-1.5 py-0.5 text-[10px] font-semibold ${w.scheduled ? 'bg-[#eaf7ee] text-[#1e7b3a]' : 'bg-[#fff4dc] text-[#8a5a00]'}`}>{w.scheduled ? 'Scheduled' : 'Asked · set it'}</span>
                        </button>
                      )
                    })()}
                  </td>
                  <td className="px-3 py-3">
                    <span className={`inline-flex rounded-md px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap ${statusStyle[s.status].cls}`}>{statusStyle[s.status].label}</span>
                  </td>
                  <td className="px-3 py-3">
                    {s.status === 'paid' ? (
                      <button
                        type="button"
                        role="switch"
                        aria-checked={onWebsite}
                        aria-label={`Show ${s.donorName}'s seva on the website`}
                        disabled={busy === s.id}
                        onClick={() => toggleSite(s)}
                        className={`relative h-5 w-9 rounded-full transition-colors disabled:opacity-50 ${onWebsite ? 'bg-[#1e7e34]' : 'bg-[#cfc7bb]'}`}
                      >
                        <span className={`absolute top-0.5 size-4 rounded-full bg-white transition-all ${onWebsite ? 'left-[18px]' : 'left-0.5'}`} />
                      </button>
                    ) : (
                      <span className="text-muted">—</span>
                    )}
                  </td>
                  <td className="px-5 py-3">
                    <div className="flex items-center justify-end gap-3">
                      {busy === s.id && <Loader2 size={15} className="animate-spin text-orange" />}
                      <button type="button" onClick={() => setOpen({ seva: s })} aria-label={`View or edit ${s.donorName}'s seva`} title="View or edit" className="text-orange hover:opacity-70">
                        <Pencil size={16} />
                      </button>
                      {s.status === 'paid' && (
                        <button type="button" onClick={() => setReceipt(s)} aria-label={`Receipt of ${s.donorName}'s seva`} title="Receipt" className="text-maroon hover:opacity-70">
                          <ReceiptText size={16} />
                        </button>
                      )}
                      {s.source === 'manual' && (
                        <button type="button" onClick={() => setDeleting(s)} aria-label={`Remove ${s.donorName}'s seva`} title="Remove" className="text-red-600 hover:opacity-70">
                          <Trash2 size={16} />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
        {shown.length === 0 && <p className="px-6 py-10 text-center text-sm text-muted">{items.length === 0 ? 'No sevas yet.' : 'No sevas match these filters.'}</p>}
      </div>

      {pages > 1 && (
        <div className="flex items-center justify-end gap-3 text-[13px] text-body">
          <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)} className="rounded-lg border border-card-border-alt bg-white px-3 py-1.5 font-semibold disabled:opacity-40">
            Previous
          </button>
          Page {Math.min(page, pages)} of {pages}
          <button type="button" disabled={page >= pages} onClick={() => setPage(page + 1)} className="rounded-lg border border-card-border-alt bg-white px-3 py-1.5 font-semibold disabled:opacity-40">
            Next
          </button>
        </div>
      )}

      {open && (
        <SevaDrawer
          key={open.seva?.id ?? 'new'}
          seva={open.seva}
          users={users}
          kinds={kinds}
          all={items}
          slots={slots}
          onClose={close}
          onSaved={() => {
            setOpen(null)
            refresh()
          }}
        />
      )}
      {editingSlots && <SlotsDialog kinds={kinds} onClose={() => setEditingSlots(false)} onSaved={setSlots} />}
      {receipt && <DocumentPreview title="Seva receipt" fileName={`Shyam-Jagat-Receipt-SJ-DON-${receipt.id.replace(/-/g, '').slice(0, 8).toUpperCase()}`} load={() => fetchSevaReceipt(receipt.id)} onClose={() => setReceipt(null)} />}
      {deleting && (
        <ConfirmDialog
          title="Remove this seva?"
          description={`${deleting.donorName}, ${rupees(amountOf(deleting))}. It will leave their profile and the website, and cannot be brought back.`}
          confirmLabel="Remove"
          isConfirming={busy === deleting.id}
          onConfirm={confirmDelete}
          onCancel={() => setDeleting(null)}
        />
      )}
    </div>
  )
}
