import { useEffect, useMemo, useState } from 'react'
import { CalendarDays, Check, ExternalLink, Loader2, Mail, MapPin, Phone, Search } from 'lucide-react'
import { fetchArtistEnquiries, setArtistEnquiryStatus, type ArtistEnquiry } from '../../api/artistEnquiries'
import { apiErrorMessage } from '../../api/client'
import { formatDate } from '../../lib/format'
import { Loader } from '../../components/ui/Loader'

type Filter = 'open' | 'done' | 'all'
const filterLabel: Record<Filter, string> = { open: 'Open', done: 'Done', all: 'All' }
const statusLook: Record<ArtistEnquiry['status'], [string, string]> = {
  new: ['New · not opened by the artist', 'bg-orange/10 text-orange'],
  seen: ['Seen by the artist', 'bg-[#eaf1ff] text-[#2456b5]'],
  done: ['Done', 'bg-search-bg text-muted'],
}
const siteUrl = (import.meta.env.VITE_SITE_URL as string | undefined)?.replace(/\/+$/, '') ?? 'https://www.shyamjagat.com'

/** Booking enquiries sent with the Book form on artists' pages: who asked whom, for when and where, and their answers. */
export function ArtistEnquiries() {
  const [items, setItems] = useState<ArtistEnquiry[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [filter, setFilter] = useState<Filter>('open')
  const [query, setQuery] = useState('')
  const [busyId, setBusyId] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    fetchArtistEnquiries()
      .then((data) => !cancelled && setItems(data))
      .catch((err) => !cancelled && setError(apiErrorMessage(err, 'Failed to load the enquiries.')))
      .finally(() => !cancelled && setIsLoading(false))
    return () => {
      cancelled = true
    }
  }, [])

  const q = query.trim().toLowerCase()
  const matching = useMemo(() => items.filter((i) => !q || [i.artistName, i.name, i.phone, i.email ?? '', i.place].join(' ').toLowerCase().includes(q)), [items, q])
  const counts: Record<Filter, number> = {
    open: matching.filter((i) => i.status !== 'done').length,
    done: matching.filter((i) => i.status === 'done').length,
    all: matching.length,
  }
  const shown = matching.filter((i) => filter === 'all' || (filter === 'done') === (i.status === 'done'))

  async function mark(id: string, status: ArtistEnquiry['status']) {
    setBusyId(id)
    setError(null)
    try {
      const updated = await setArtistEnquiryStatus(id, status)
      setItems((prev) => prev.map((i) => (i.id === id ? { ...i, status: updated.status } : i)))
    } catch (err) {
      setError(apiErrorMessage(err, 'Failed to update this enquiry.'))
    } finally {
      setBusyId(null)
    }
  }

  if (isLoading) return <Loader label="Loading enquiries…" />

  return (
    <div className="flex flex-col gap-5">
      <p className="rounded-xl border border-card-border-alt bg-white px-5 py-3 text-[13px] text-body">
        Sent by visitors with the Book form on an artist's page. Each goes to the artist (on their profile, with a notification); the team sees them all here.
      </p>
      <div className="flex flex-wrap items-center gap-2">
        {(Object.keys(filterLabel) as Filter[]).map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => setFilter(key)}
            aria-pressed={filter === key}
            className={`rounded-lg px-4 py-2 text-[13px] font-semibold ${filter === key ? 'bg-orange text-white' : 'border border-card-border-alt bg-white text-heading hover:bg-search-bg'}`}
          >
            {filterLabel[key]} ({counts[key]})
          </button>
        ))}
        <label className="relative ml-auto flex w-full items-center sm:w-72">
          <Search size={15} className="pointer-events-none absolute left-3 text-muted" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search artist, name, phone or place" className="h-10 w-full rounded-lg border border-card-border-alt bg-white pl-9 pr-3 text-[13px] focus:border-orange focus:outline-none" />
        </label>
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}

      {shown.length === 0 ? (
        <p className="rounded-xl border border-card-border-alt bg-white px-6 py-10 text-center text-sm text-muted">{items.length ? 'No enquiries here.' : 'No booking enquiries yet.'}</p>
      ) : (
        shown.map((item) => (
          <article key={item.id} className="flex flex-col gap-3 rounded-xl border border-card-border-alt bg-white p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-heading">
                  {item.name} <span className="font-normal text-muted">wants to book</span>{' '}
                  <a href={`${siteUrl}/artists/${item.artistId}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-orange hover:underline">
                    {item.artistName} <ExternalLink size={12} />
                  </a>
                </p>
                <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-body">
                  <span className="flex items-center gap-1.5"><CalendarDays size={14} className="text-orange" /> {formatDate(item.date)}</span>
                  <span className="flex items-center gap-1.5"><MapPin size={14} className="text-orange" /> {item.place}</span>
                </p>
                <p className="mt-1 text-xs text-muted">
                  Sent {formatDate(item.createdAt)}{item.signedIn ? ' · signed in on the website' : ''}{item.ownerEmail ? ` · artist: ${item.ownerEmail}` : ''}
                </p>
              </div>
              <span className={`rounded-full px-3 py-1 text-[11px] font-bold ${statusLook[item.status][1]}`}>{statusLook[item.status][0]}</span>
            </div>
            {item.answers.length > 0 && (
              <dl className="grid gap-2 rounded-lg bg-search-bg p-3 text-[13px] sm:grid-cols-2">
                {item.answers.map((a) => (
                  <div key={a.question}>
                    <dt className="text-[11px] font-semibold text-muted">{a.question}</dt>
                    <dd className="whitespace-pre-wrap break-words text-heading">{a.answer}</dd>
                  </div>
                ))}
              </dl>
            )}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-4 text-[13px] font-semibold text-orange">
                <a href={`tel:${item.phone.replace(/[^\d+]/g, '')}`} className="flex items-center gap-1.5 hover:underline"><Phone size={14} /> {item.phone}</a>
                {item.email && <a href={`mailto:${item.email}`} className="flex items-center gap-1.5 hover:underline"><Mail size={14} /> {item.email}</a>}
              </div>
              {item.status !== 'done' ? (
                <button type="button" disabled={busyId !== null} onClick={() => mark(item.id, 'done')} className="flex items-center gap-1.5 rounded-lg bg-orange px-4 py-2 text-[13px] font-semibold text-white hover:opacity-90 disabled:opacity-60">
                  {busyId === item.id ? <Loader2 size={13} className="animate-spin" /> : <Check size={13} />} Mark done
                </button>
              ) : (
                <button type="button" disabled={busyId !== null} onClick={() => mark(item.id, 'seen')} className="rounded-lg border border-card-border-alt px-4 py-2 text-[13px] font-semibold text-heading hover:bg-search-bg disabled:opacity-60">
                  Open again
                </button>
              )}
            </div>
          </article>
        ))
      )}
    </div>
  )
}
