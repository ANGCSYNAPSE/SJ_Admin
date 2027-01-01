import { useEffect, useState } from 'react'
import { CalendarCheck, CalendarPlus, Check, Disc3, Eye, EyeOff, Film, Globe, Image as ImageIcon, Link2, Loader2, MapPin, Trophy, X } from 'lucide-react'
import { apiErrorMessage, resolveUploadUrl } from '../../api/client'
import { decideShowcaseDraft, setShowcaseItem, type CustomRoleRequest, type Showcase, type ShowcasePart } from '../../api/roleRequests'
import { formatDate } from '../../lib/format'
import { useToast } from '../ui/Toast'

const SOCIAL_NAMES: Record<string, string> = { youtube: 'YouTube', instagram: 'Instagram', facebook: 'Facebook', spotify: 'Spotify', website: 'Website' }

/**
 * Everything a person sent to show on their profile (kinds, events, photos, videos, links, songs, achievements), to check
 * before and after approving. Each item has its own Shown / Hidden switch: hide one photo and approve the rest.
 */
/** What makes two items the same item (as the server matches them), to mark what is new in a change. */
const SAME: Record<Exclude<ShowcasePart, 'socials'>, (x: Record<string, unknown>) => string> = {
  events: (e) => [e.name, e.date, e.place].join('|').toLowerCase(),
  photos: (p) => String(p.url),
  videos: (v) => String(v.url),
  playlist: (p) => String(p.url),
  achievements: (a) => [a.title, a.year ?? ''].join('|').toLowerCase(),
}

export function ShowcaseReview({ request, onClose, onChange, changes = false }: { request: CustomRoleRequest; onClose: () => void; onChange: (r: CustomRoleRequest) => void; changes?: boolean }) {
  const toast = useToast()
  const live = request.submission?.showcase
  const [show, setShow] = useState<Showcase>((changes ? request.submission!.showcaseDraft : live)!)
  const [busy, setBusy] = useState<string | null>(null)
  const [note, setNote] = useState('')
  // in a change: which items are new, and which of the page's items it takes away
  const isNew = (part: Exclude<ShowcasePart, 'socials'>, x: object) => changes && !(live?.[part] ?? []).some((y) => SAME[part](y as Record<string, unknown>) === SAME[part](x as Record<string, unknown>))
  const removed = changes && live
    ? (['events', 'photos', 'videos', 'playlist', 'achievements'] as const).flatMap((part) =>
        (live[part] as Record<string, unknown>[]).filter((y) => !(show[part] as Record<string, unknown>[]).some((x) => SAME[part](x) === SAME[part](y))).map((y) => `${part.slice(0, -1)}: ${String(y.name ?? y.title ?? y.url)}`),
      )
    : []

  async function decide(action: 'approve' | 'decline') {
    setBusy(action)
    try {
      const { data, message } = await decideShowcaseDraft(request.id, action, note.trim() || undefined)
      onChange(data)
      toast.success(message)
      onClose()
    } catch (e) {
      toast.error(apiErrorMessage(e, 'Could not save the decision.'))
      setBusy(null)
    }
  }
  const media = request.submission?.shareMedia

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  async function toggle(part: ShowcasePart, id: string, hidden: boolean) {
    setBusy(`${part}:${id}`)
    try {
      const { data, message } = await setShowcaseItem(request.id, part, id, hidden)
      if (data.submission?.showcase) setShow(data.submission.showcase)
      onChange(data)
      toast.success(message)
    } catch (e) {
      toast.error(apiErrorMessage(e, 'Could not change it.'))
    } finally {
      setBusy(null)
    }
  }

  const Switch = ({ part, id, hidden, item }: { part: ShowcasePart; id: string; hidden?: boolean; item?: object }) =>
    changes ? (
      part !== 'socials' && item && isNew(part, item) ? <span className="shrink-0 rounded-full bg-[#e8f0ff] px-2.5 py-1 text-[11px] font-bold text-[#2456b5]">New</span> : null
    ) : (
    <button
      type="button"
      disabled={busy === `${part}:${id}`}
      onClick={() => toggle(part, id, !hidden)}
      className={`flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold ${hidden ? 'bg-[#f1e9e0] text-[#7a6a5c]' : 'bg-[#e6f6ec] text-[#1e7b3a]'}`}
      title={hidden ? 'Hidden from the website · click to show' : 'Shown on the website · click to hide'}
    >
      {busy === `${part}:${id}` ? <Loader2 size={11} className="animate-spin" /> : hidden ? <EyeOff size={11} /> : <Eye size={11} />}
      {hidden ? 'Hidden' : 'Shown'}
    </button>
  )

  const hiddenSocials = new Set(show.hiddenSocials ?? [])
  const upcoming = show.events.filter((e) => e.when === 'upcoming')
  const past = show.events.filter((e) => e.when === 'past')
  const empty = !show.events.length && !show.photos.length && !show.videos.length && !Object.keys(show.socials).length && !show.playlist.length && !show.achievements.length

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <aside role="dialog" aria-modal="true" aria-label="Profile to review" className="flex h-full w-full max-w-[560px] flex-col bg-page shadow-2xl">
        <header className="flex items-start justify-between gap-3 border-b border-header-border bg-white px-5 py-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wide text-orange">{changes ? `${request.role} · changes to their page` : request.role}</p>
            <h2 className="font-display text-xl font-bold text-maroon">{request.fullName}</h2>
            {show.kinds.length > 0 && (
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {show.kinds.map((k) => (
                  <span key={k} className="rounded-full bg-[#fff1df] px-2 py-0.5 text-[11px] font-semibold text-[#8a4a0a]">
                    {k}
                  </span>
                ))}
              </div>
            )}
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="text-muted hover:text-heading">
            <X size={20} />
          </button>
        </header>
        {(show.cover || show.photo || show.tagline) && (
          <div className="border-b border-header-border bg-white px-5 py-3">
            <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-muted">Top of their page</p>
            <div className="relative overflow-hidden rounded-xl bg-[#f4f4f6]">
              {show.cover ? (
                <a href={show.cover} target="_blank" rel="noopener noreferrer"><img src={show.cover} alt="Cover" className="h-28 w-full object-cover" /></a>
              ) : (
                <div className="flex h-16 items-center justify-center text-[12px] text-muted">No cover</div>
              )}
              {show.photo && <img src={show.photo} alt="Their photo" className="absolute bottom-2 left-2 h-14 w-14 rounded-full border-2 border-white object-cover" />}
            </div>
            {show.tagline && <p className="mt-2 text-[13px] text-heading">“{show.tagline}”</p>}
          </div>
        )}

        <div className="flex flex-1 flex-col gap-5 overflow-y-auto p-5 text-[13px]">
          <p className={`rounded-xl px-3 py-2 text-[12px] ${media ? 'bg-[#e6f6ec] text-[#1e7b3a]' : 'bg-[#fff4dc] text-[#8a5a00]'}`}>
            {media ? 'They allow their photos and videos on the website once approved.' : 'They did not allow their photos and videos on the website: those stay for the team only.'}
          </p>
          {changes && (
            <p className="rounded-xl bg-[#e8f0ff] px-3 py-2 text-[12px] text-[#2456b5]">
              {`Sent ${formatDate(request.submission!.showcaseDraft!.sentAt)}. Their page shows the approved version until you approve this. Items you hid before stay hidden if they are still there.`}
            </p>
          )}
          {removed.length > 0 && (
            <div className="rounded-xl border border-card-border-alt bg-white px-3 py-2 text-[12px] text-body">
              <p className="font-semibold text-heading">Taken off their page</p>
              {removed.map((r) => <p key={r} className="truncate text-muted">{r}</p>)}
            </div>
          )}
          {empty && <p className="rounded-xl border border-dashed border-card-border-alt bg-white p-6 text-center text-muted">Nothing besides the form’s answers.</p>}

          {[['upcoming', upcoming, CalendarPlus], ['past', past, CalendarCheck]].map(([when, list, Icon]) =>
            (list as Showcase['events']).length ? (
              <section key={when as string} className="flex flex-col gap-2">
                <h3 className="flex items-center gap-2 font-semibold text-heading">
                  {(() => {
                    const I = Icon as typeof CalendarPlus
                    return <I size={15} className="text-orange" />
                  })()}
                  {when === 'upcoming' ? 'Upcoming events' : 'Past events'}
                </h3>
                {(list as Showcase['events']).map((e) => (
                  <div key={e.id} className={`flex gap-3 rounded-xl border border-card-border-alt bg-white p-3 ${e.hidden ? 'opacity-55' : ''}`}>
                    {e.poster ? <img src={resolveUploadUrl(e.poster) ?? undefined} alt="" className="h-16 w-12 shrink-0 rounded-lg object-cover" /> : <span className="flex h-16 w-12 shrink-0 items-center justify-center rounded-lg bg-page text-muted"><ImageIcon size={16} /></span>}
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-heading">{e.name}</p>
                      <p className="flex items-center gap-1 text-[12px] text-muted">
                        {formatDate(`${e.date}T12:00:00`)} · <MapPin size={11} /> {e.place}
                      </p>
                      {e.note && <p className="mt-0.5 text-[12px] text-body">{e.note}</p>}
                    </div>
                    <Switch part="events" id={e.id} hidden={e.hidden} item={e} />
                  </div>
                ))}
              </section>
            ) : null,
          )}

          {show.photos.length > 0 && (
            <section className="flex flex-col gap-2">
              <h3 className="flex items-center gap-2 font-semibold text-heading">
                <ImageIcon size={15} className="text-orange" /> Photos
              </h3>
              <div className="grid grid-cols-2 gap-2">
                {show.photos.map((p) => (
                  <figure key={p.id} className={`relative overflow-hidden rounded-xl bg-white ${p.hidden ? 'opacity-55' : ''}`}>
                    <a href={resolveUploadUrl(p.url) ?? undefined} target="_blank" rel="noreferrer">
                      <img src={resolveUploadUrl(p.url) ?? undefined} alt="" className="aspect-square w-full object-cover" />
                    </a>
                    <span className="absolute right-2 top-2">
                      <Switch part="photos" id={p.id} hidden={p.hidden} item={p} />
                    </span>
                  </figure>
                ))}
              </div>
            </section>
          )}

          {show.videos.length > 0 && (
            <section className="flex flex-col gap-2">
              <h3 className="flex items-center gap-2 font-semibold text-heading">
                <Film size={15} className="text-orange" /> Videos
              </h3>
              {show.videos.map((v, i) => (
                <div key={v.id} className={`flex items-center gap-3 rounded-xl border border-card-border-alt bg-white p-3 ${v.hidden ? 'opacity-55' : ''}`}>
                  {/\.(mp4|webm)(\?|$)/i.test(v.url) ? (
                    <video src={resolveUploadUrl(v.url) ?? undefined} controls preload="metadata" className="h-20 w-32 shrink-0 rounded-lg bg-black object-cover" />
                  ) : (
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-page text-orange"><Link2 size={16} /></span>
                  )}
                  <a href={resolveUploadUrl(v.url) ?? undefined} target="_blank" rel="noreferrer" className="min-w-0 flex-1 truncate font-semibold text-heading underline">
                    {v.title || `Video ${i + 1}`}
                  </a>
                  <Switch part="videos" id={v.id} hidden={v.hidden} item={v} />
                </div>
              ))}
            </section>
          )}

          {Object.keys(show.socials).length > 0 && (
            <section className="flex flex-col gap-2">
              <h3 className="flex items-center gap-2 font-semibold text-heading">
                <Globe size={15} className="text-orange" /> Links
              </h3>
              {Object.entries(show.socials).map(([k, url]) => (
                <div key={k} className={`flex items-center gap-3 rounded-xl border border-card-border-alt bg-white px-3 py-2 ${hiddenSocials.has(k) ? 'opacity-55' : ''}`}>
                  <span className="w-20 shrink-0 font-semibold text-heading">{SOCIAL_NAMES[k] ?? k}</span>
                  <a href={url} target="_blank" rel="noreferrer" className="min-w-0 flex-1 truncate text-orange underline">
                    {url}
                  </a>
                  <Switch part="socials" id={k} hidden={hiddenSocials.has(k)} />
                </div>
              ))}
            </section>
          )}

          {show.playlist.length > 0 && (
            <section className="flex flex-col gap-2">
              <h3 className="flex items-center gap-2 font-semibold text-heading">
                <Disc3 size={15} className="text-orange" /> Playlist
              </h3>
              {show.playlist.map((p) => (
                <div key={p.id} className={`flex items-center gap-3 rounded-xl border border-card-border-alt bg-white px-3 py-2 ${p.hidden ? 'opacity-55' : ''}`}>
                  <a href={p.url} target="_blank" rel="noreferrer" className="min-w-0 flex-1 truncate font-semibold text-heading underline">
                    {p.title}
                  </a>
                  <Switch part="playlist" id={p.id} hidden={p.hidden} item={p} />
                </div>
              ))}
            </section>
          )}

          {show.achievements.length > 0 && (
            <section className="flex flex-col gap-2">
              <h3 className="flex items-center gap-2 font-semibold text-heading">
                <Trophy size={15} className="text-orange" /> Achievements
              </h3>
              {show.achievements.map((a) => (
                <div key={a.id} className={`flex items-center gap-3 rounded-xl border border-card-border-alt bg-white px-3 py-2 ${a.hidden ? 'opacity-55' : ''}`}>
                  <span className="min-w-0 flex-1 text-heading">
                    {a.title}
                    {a.year && <span className="ml-1.5 text-muted">{a.year}</span>}
                  </span>
                  <Switch part="achievements" id={a.id} hidden={a.hidden} item={a} />
                </div>
              ))}
            </section>
          )}
        </div>
        {changes ? (
          <footer className="flex flex-col gap-2 border-t border-card-border-alt bg-white px-5 py-3">
            <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} placeholder="A note they see if you decline (optional)" className="rounded-lg border border-card-border bg-white px-3 py-2 text-sm" />
            <div className="flex justify-end gap-2">
              <button type="button" disabled={busy !== null} onClick={() => decide('decline')} className="flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-4 py-2 text-sm font-semibold text-red-700 disabled:opacity-60">
                {busy === 'decline' ? <Loader2 size={14} className="animate-spin" /> : <X size={14} />} Decline changes
              </button>
              <button type="button" disabled={busy !== null} onClick={() => decide('approve')} className="flex items-center gap-1.5 rounded-lg bg-green-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">
                {busy === 'approve' ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />} Approve changes
              </button>
            </div>
          </footer>
        ) : (
          <footer className="border-t border-card-border-alt bg-white px-5 py-3 text-[12px] text-muted">Hidden items never show on the website. Approve or decline the whole request from the list.</footer>
        )}
      </aside>
    </div>
  )
}
