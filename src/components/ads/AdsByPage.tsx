import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ExternalLink, Loader2, Pause, Play, Plus, SquarePen, Trash2 } from 'lucide-react'
import { createAd, updateAd, type AdInput } from '../../api/ads'
import { apiErrorMessage, resolveUploadUrl } from '../../api/client'
import { AD_PAGES, ALL_PAGES, FOOTER_PAGE, bookedOn, creativeOf, type AdPage } from '../../lib/adPages'
import { adStatus, adTitle } from '../../lib/ads'
import { AdStatusBadge } from './AdStatusBadge'
import { THEME_COLOURS } from './AdPreview'
import type { AdItem } from '../../types/api'

/** The website gives each spot up to this many ads when it tops a page up. */
const PER_SPOT = 3

/** A new booking of an existing ad on another page: the same artwork, words, link and dates. */
function copyOf(ad: AdItem, page: string): AdInput {
  const text = (v: string | null) => v || undefined
  return {
    title: `${ad.advertiser || adTitle(ad)} (${page})`,
    advertiser: text(ad.advertiser),
    adType: text(ad.adType),
    placement: ad.placement,
    page,
    imageUrl: text(ad.imageUrl),
    linkUrl: text(ad.linkUrl),
    ctaLabel: text(ad.ctaLabel),
    template: ad.template,
    headline: text(ad.headline),
    subline: text(ad.subline),
    theme: ad.theme,
    bgFrom: text(ad.bgFrom),
    bgTo: text(ad.bgTo),
    ctaColor: text(ad.ctaColor),
    priority: ad.priority,
    startsAt: text(ad.startsAt),
    endsAt: text(ad.endsAt),
    isActive: true,
    isDraft: false,
  }
}

function Thumb({ ad }: { ad: AdItem }) {
  const src = resolveUploadUrl(ad.imageUrl)
  const colours = ad.theme === 'custom' ? [ad.bgFrom ?? '#7a1f1f', ad.bgTo ?? '#4a1010'] : THEME_COLOURS[ad.theme ?? 'maroon']
  return (
    <span className="h-11 w-[88px] shrink-0 overflow-hidden rounded-md" style={{ background: `linear-gradient(120deg, ${colours[0]}, ${colours[1]})` }}>
      {src && <img src={src} alt="" className="size-full object-cover object-right" />}
    </span>
  )
}

function PageCard({ page, ads, fill, onAdded, onChanged, onRemove }: { page: AdPage; ads: AdItem[]; fill: boolean; onAdded: (ad: AdItem) => void; onChanged: (ad: AdItem) => void; onRemove: (ad: AdItem) => void }) {
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const booked = ads.filter((a) => bookedOn(a.page, page))
  const live = new Set(booked.filter((a) => adStatus(a) === 'active').map(creativeOf))
  // Ads that could be shown here too: one of each artwork not already booked on this page.
  const here = new Set(booked.map(creativeOf))
  const others = [...new Map(ads.filter((a) => !a.isDraft && !here.has(creativeOf(a))).map((a) => [creativeOf(a), a])).values()]
  const everyArtwork = new Set(ads.filter((a) => adStatus(a) === 'active' && a.page !== FOOTER_PAGE).map(creativeOf))
  const footer = page.value === FOOTER_PAGE
  const borrowed = footer || !fill || live.size === 0 ? 0 : Math.min(page.spots * PER_SPOT - live.size, everyArtwork.size - live.size)

  const state =
    live.size === 0
      ? { tone: 'bg-gray-100 text-gray-600', text: 'No ads showing' }
      : borrowed > 0
        ? { tone: 'bg-[#fff9e6] text-[#8a6100]', text: `${live.size} booked here + ${borrowed} borrowed from other pages` }
        : live.size === 1
          ? { tone: 'bg-[#fff9e6] text-[#8a6100]', text: '1 ad: add another to make it move' }
          : { tone: 'bg-green-100 text-green-800', text: `${live.size} ads moving` }

  async function addExisting(key: string) {
    const source = others.find((a) => creativeOf(a) === key)
    if (!source) return
    setBusy('add')
    setError(null)
    try {
      onAdded(await createAd(copyOf(source, page.value)))
    } catch (e) {
      setError(apiErrorMessage(e, 'Could not add this ad to the page.'))
    } finally {
      setBusy(null)
    }
  }

  async function toggle(ad: AdItem) {
    setBusy(ad.id)
    setError(null)
    try {
      onChanged(await updateAd(ad.id, { isActive: !ad.isActive, isDraft: false }))
    } catch (e) {
      setError(apiErrorMessage(e, 'Could not change this ad.'))
    } finally {
      setBusy(null)
    }
  }

  return (
    <section className="flex flex-col gap-3 rounded-xl border border-card-border-alt bg-white p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="font-display text-lg font-bold text-maroon">{page.label}</h3>
          <p className="text-[12px] text-muted">
            {page.spots} ad {page.spots === 1 ? 'area' : 'areas'}
            {page.path && (
              <>
                {' · '}
                <span className="font-mono">{page.path}</span>
              </>
            )}
            {page.note ? ` · ${page.note}` : ''}
          </p>
        </div>
        <span className={`rounded-full px-3 py-1 text-[11px] font-bold ${state.tone}`}>{state.text}</span>
      </div>

      {booked.length === 0 ? (
        <p className="rounded-lg border border-dashed border-card-border px-3 py-4 text-center text-[13px] text-muted">Nothing booked. This page shows no ads.</p>
      ) : (
        <ul className="flex flex-col divide-y divide-card-border-alt">
          {booked.map((ad) => {
            const everywhere = !ad.page || ad.page === ALL_PAGES || ad.page === 'Site-wide Popup'
            return (
              <li key={ad.id} className="flex items-center gap-3 py-2.5">
                <Thumb ad={ad} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-semibold text-heading">{ad.headline || adTitle(ad)}</span>
                  <span className="block truncate text-[12px] text-muted">
                    {ad.advertiser || '—'} · {ad.clicks.toLocaleString('en-IN')} clicks{everywhere && !footer ? ' · on every page' : ''}
                  </span>
                </span>
                <AdStatusBadge status={adStatus(ad)} />
                <button type="button" disabled={busy === ad.id} onClick={() => toggle(ad)} title={ad.isActive && !ad.isDraft ? 'Pause this ad' : 'Make this ad live'} className="text-muted hover:text-heading disabled:opacity-50">
                  {busy === ad.id ? <Loader2 size={14} className="animate-spin" /> : ad.isActive && !ad.isDraft ? <Pause size={14} /> : <Play size={14} />}
                </button>
                <Link to={`/advertisement/${ad.id}/edit`} title="Edit advertisement" className="text-orange hover:text-orange-active">
                  <SquarePen size={14} />
                </Link>
                <button type="button" onClick={() => onRemove(ad)} title={everywhere ? 'Remove from every page' : 'Remove from this page'} className="text-[#ef4444] hover:opacity-70">
                  <Trash2 size={14} />
                </button>
              </li>
            )
          })}
        </ul>
      )}

      <div className="mt-auto flex flex-wrap items-center gap-2 pt-1">
        <Link to={`/advertisement/new?page=${encodeURIComponent(page.value)}`} className="flex items-center gap-1.5 rounded-lg bg-orange px-3.5 py-2 text-[12px] font-semibold text-white hover:opacity-90">
          <Plus size={13} /> New ad for this page
        </Link>
        {others.length > 0 && (
          <select
            value=""
            disabled={busy === 'add'}
            onChange={(e) => void addExisting(e.target.value)}
            aria-label={`Show an existing ad on ${page.label}`}
            className="max-w-[230px] rounded-lg border border-card-border-alt bg-white px-3 py-2 text-[12px] font-semibold text-heading focus:border-orange focus:outline-none"
          >
            <option value="">{busy === 'add' ? 'Adding…' : 'Show an existing ad here…'}</option>
            {others.map((a) => (
              <option key={a.id} value={creativeOf(a)}>
                {a.advertiser || adTitle(a)}: {a.headline || adTitle(a)}
              </option>
            ))}
          </select>
        )}
        {page.path && (
          <a href={`https://www.shyamjagat.com${page.path}`} target="_blank" rel="noreferrer" className="ml-auto flex items-center gap-1 text-[12px] font-semibold text-orange hover:underline">
            Open page <ExternalLink size={12} />
          </a>
        )}
      </div>
      {error && <p className="text-[12px] text-red-600">{error}</p>}
    </section>
  )
}

/** The advertisements arranged by the page they show on, so each page of the website is managed in one place. */
export function AdsByPage({ ads, fill, onAdded, onChanged, onRemove }: { ads: AdItem[]; fill: boolean; onAdded: (ad: AdItem) => void; onChanged: (ad: AdItem) => void; onRemove: (ad: AdItem) => void }) {
  const known = useMemo(() => new Set(AD_PAGES.flatMap((p) => [p.value, ...(p.also ?? [])]).concat(ALL_PAGES, 'Site-wide Popup')), [])
  const elsewhere = ads.filter((a) => a.page && !known.has(a.page))
  return (
    <div className="flex flex-col gap-4">
      <p className="text-[13px] text-body">
        Each page shows the ads booked on it, as moving rows with no ad repeated on the same page.{' '}
        {fill ? 'A page with only a few ads borrows others from your other pages (switch this off under “Ad rotation”).' : 'Pages show only their own ads.'}
      </p>
      <div className="grid gap-4 xl:grid-cols-2">
        {AD_PAGES.map((page) => (
          <PageCard key={page.value} page={page} ads={ads} fill={fill} onAdded={onAdded} onChanged={onChanged} onRemove={onRemove} />
        ))}
      </div>
      {elsewhere.length > 0 && (
        <p className="rounded-lg bg-[#fff9e6] px-4 py-3 text-[13px] text-[#8a6100]">
          {elsewhere.length} {elsewhere.length === 1 ? 'ad is' : 'ads are'} saved under a page name the list does not know ({[...new Set(elsewhere.map((a) => a.page))].join(', ')}). The website shows such ads on every page. Edit them from “All ads” to choose a page.
        </p>
      )}
    </div>
  )
}
