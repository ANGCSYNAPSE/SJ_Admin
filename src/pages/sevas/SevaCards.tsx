import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Loader2, Pencil, Plus, RotateCcw, Trash2, X } from 'lucide-react'
import { fetchSevaCardChanges, saveSevaCard } from '../../api/sevas'
import { apiErrorMessage, apiFieldErrors } from '../../api/client'
import { SEVA_CARDS, cardsWith, changesFrom, type SevaCard, type SevaCardChanges } from '../../lib/sevaCards'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog'
import { Loader } from '../../components/ui/Loader'
import { useToast } from '../../components/ui/Toast'

const MOST = 6
const rupees = (n: number) => `₹${n.toLocaleString('en-IN')}`
const input = 'w-full rounded-lg border border-card-border-alt bg-white px-3 py-2 text-[13px] text-heading placeholder:text-muted focus:border-orange focus:outline-none'

type Row = { key: number; amount: string; label: string }
let nextKey = 0
const rowsOf = (card: SevaCard): Row[] => card.offerings.map((o) => ({ key: nextKey++, amount: String(o.amount), label: o.label }))

/** One card, opened at the side: its names, the words about it and the amounts it suggests. */
function Editor({ card, onClose, onSaved }: { card: SevaCard; onClose: () => void; onSaved: (changes: SevaCardChanges) => void }) {
  const toast = useToast()
  const [title, setTitle] = useState(card.title)
  const [hindi, setHindi] = useState(card.hindi)
  const [about, setAbout] = useState(card.about)
  const [rows, setRows] = useState(() => rowsOf(card))
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  const change = (key: number, patch: Partial<Row>) => setRows((list) => list.map((r) => (r.key === key ? { ...r, ...patch } : r)))

  async function submit(event: FormEvent) {
    event.preventDefault()
    setError(null)
    const offerings = rows.map((r) => ({ amount: Number(r.amount), label: r.label.trim() }))
    if (new Set(offerings.map((o) => o.amount)).size !== offerings.length) return setError('Each amount should appear once.')
    setSaving(true)
    try {
      const edited = { ...card, title: title.trim(), hindi: hindi.trim(), about: about.trim(), offerings }
      onSaved(await saveSevaCard(card.slug, changesFrom(edited)))
      toast.success('Card saved. The website shows it within about a minute.')
    } catch (e) {
      const fields = Object.entries(apiFieldErrors(e))
      // an error in one of the amounts is named by its row
      setError(
        fields.length
          ? fields.map(([field, message]) => (/^offerings\.(\d+)/.test(field) ? `Amount ${Number(field.split('.')[1]) + 1}: ${message}` : message)).join(' ')
          : apiErrorMessage(e, 'Could not save.'),
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form onSubmit={submit} role="dialog" aria-modal="true" aria-label={`Edit ${card.title}`} className="flex h-full w-full max-w-[560px] flex-col bg-page shadow-2xl">
        <header className="flex items-start justify-between gap-3 border-b border-header-border bg-white px-5 py-4">
          <div>
            <h2 className="font-display text-xl font-bold text-maroon">Edit seva card</h2>
            <p className="text-[12px] text-muted">{card.title}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="text-muted hover:text-heading">
            <X size={20} />
          </button>
        </header>

        <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-5">
          <section className="flex flex-col gap-3 rounded-xl border border-card-border-alt bg-white p-4">
            <label className="flex flex-col gap-1">
              <span className="text-[12px] font-semibold text-heading">Name (English) *</span>
              <input required minLength={2} maxLength={60} value={title} onChange={(e) => setTitle(e.target.value)} className={input} />
              <span className="text-[11px] text-muted">English letters only: it is printed on receipts.</span>
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[12px] font-semibold text-heading">Name (Hindi) *</span>
              <input required minLength={2} maxLength={60} lang="hi" value={hindi} onChange={(e) => setHindi(e.target.value)} className={input} />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[12px] font-semibold text-heading">About this seva *</span>
              <textarea required minLength={10} maxLength={600} value={about} onChange={(e) => setAbout(e.target.value)} className={`${input} h-24 resize-none`} />
              <span className="text-[11px] text-muted">Shown beside the form where the devotee gives.</span>
            </label>
          </section>

          <section className="rounded-xl border border-card-border-alt bg-white p-4">
            <h3 className="font-display text-base font-bold text-maroon">Suggested amounts</h3>
            <p className="mt-0.5 text-[11px] text-muted">Devotees can still write any other amount. Say what each goes towards, without promising an exact result.</p>
            <ol className="mt-3 flex flex-col gap-2">
              {rows.map((r, i) => (
                <li key={r.key} className="flex items-center gap-2">
                  <div className="flex w-32 shrink-0 items-center rounded-lg border border-card-border-alt bg-white pl-3 focus-within:border-orange">
                    <span className="text-[13px] text-muted">₹</span>
                    <input type="number" required min={11} max={1000000} step={1} aria-label={`Amount ${i + 1} in rupees`} value={r.amount} onChange={(e) => change(r.key, { amount: e.target.value })} className="w-full bg-transparent px-2 py-2 text-[13px] text-heading focus:outline-none" />
                  </div>
                  <input required minLength={2} maxLength={80} aria-label={`What amount ${i + 1} goes towards`} value={r.label} onChange={(e) => change(r.key, { label: e.target.value })} placeholder="Towards…" className={input} />
                  <button type="button" disabled={rows.length <= 1} onClick={() => setRows((list) => list.filter((x) => x.key !== r.key))} aria-label={`Remove amount ${i + 1}`} className="shrink-0 text-red-600 hover:opacity-70 disabled:opacity-30">
                    <Trash2 size={16} />
                  </button>
                </li>
              ))}
            </ol>
            {rows.length < MOST && (
              <button type="button" onClick={() => setRows((list) => [...list, { key: nextKey++, amount: '', label: '' }])} className="mt-3 inline-flex items-center gap-1.5 text-[13px] font-semibold text-orange hover:underline">
                <Plus size={14} /> Add an amount
              </button>
            )}
          </section>
        </div>

        <footer className="border-t border-header-border bg-white px-5 py-3">
          {error && (
            <p role="alert" className="mb-2 text-[12px] text-red-600">
              {error}
            </p>
          )}
          <div className="flex justify-end gap-3">
            <button type="button" onClick={onClose} className="rounded-lg border border-header-border px-4 py-2 text-sm font-semibold text-heading hover:bg-search-bg">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-lg bg-orange px-5 py-2 text-sm font-semibold text-white disabled:opacity-60">
              {saving && <Loader2 size={15} className="animate-spin" />}
              Save card
            </button>
          </div>
        </footer>
      </form>
    </div>
  )
}

/** The website's "Give Seva" cards: the admin renames them, rewrites their line and sets the amounts they suggest. */
export function SevaCards() {
  const toast = useToast()
  const [changes, setChanges] = useState<SevaCardChanges | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [editing, setEditing] = useState<string | null>(null)
  const [restoring, setRestoring] = useState<SevaCard | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    fetchSevaCardChanges()
      .then(setChanges)
      .catch((e) => setError(apiErrorMessage(e, 'Could not load the cards.')))
  }, [])

  const close = useCallback(() => setEditing(null), [])

  async function restore() {
    if (!restoring) return
    setBusy(true)
    try {
      setChanges(await saveSevaCard(restoring.slug, {}))
      toast.success('The card is back as it was.')
      setRestoring(null)
    } catch (e) {
      toast.error(apiErrorMessage(e, 'Could not save.'))
    } finally {
      setBusy(false)
    }
  }

  if (error) return <p role="alert" className="text-sm text-red-600">{error} The backend may need to be updated first.</p>
  if (!changes) return <Loader label="Loading the seva cards…" />

  const cards = cardsWith(changes)
  const open = cards.find((c) => c.slug === editing)

  return (
    <div className="flex flex-col gap-5">
      <p className="rounded-xl border border-card-border-alt bg-white px-5 py-3 text-[13px] text-body">
        These are the names and amounts a devotee sees when giving seva. A change appears on the website within about a minute. Sevas already given keep the name on their receipts. The service cards on the “Our Initiatives” page have their own titles, which are not changed here.
      </p>
      <ul className="grid gap-5 md:grid-cols-2 2xl:grid-cols-3">
        {cards.map((card) => {
          const changed = Boolean(changes[card.slug])
          return (
            <li key={card.slug} data-testid={`seva-card-${card.slug}`} className="flex flex-col overflow-hidden rounded-xl border border-card-border-alt bg-white">
              <div className="h-1.5" style={{ background: `linear-gradient(90deg, ${card.tone[0]}, ${card.tone[1]})` }} />
              <div className="flex flex-1 flex-col gap-3 p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="font-display text-lg font-bold break-words text-maroon">{card.title}</h2>
                    <p lang="hi" className="text-[13px] text-body">{card.hindi}</p>
                  </div>
                  {changed && <span className="shrink-0 rounded-md bg-[#fff1d8] px-2 py-0.5 text-[10px] font-bold text-maroon">CHANGED</span>}
                </div>
                <p className="line-clamp-3 text-[12.5px] leading-relaxed text-body">{card.about}</p>
                <ul className="flex flex-wrap gap-1.5">
                  {card.offerings.map((o) => (
                    <li key={o.amount} title={o.label} className="rounded-full bg-search-bg px-2.5 py-1 text-[12px] font-semibold text-heading">
                      {rupees(o.amount)}
                    </li>
                  ))}
                </ul>
                <div className="mt-auto flex items-center justify-between pt-2">
                  <button type="button" onClick={() => setEditing(card.slug)} className="inline-flex items-center gap-1.5 rounded-lg bg-orange px-3.5 py-2 text-[13px] font-semibold text-white hover:opacity-90">
                    <Pencil size={13} /> Edit
                  </button>
                  {changed && (
                    <button type="button" onClick={() => setRestoring(SEVA_CARDS.find((c) => c.slug === card.slug) ?? card)} className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-body hover:text-heading">
                      <RotateCcw size={13} /> Restore original
                    </button>
                  )}
                </div>
              </div>
            </li>
          )
        })}
      </ul>

      {open && (
        <Editor
          key={open.slug}
          card={open}
          onClose={close}
          onSaved={(next) => {
            setChanges(next)
            setEditing(null)
          }}
        />
      )}
      {restoring && (
        <ConfirmDialog
          title="Restore this card?"
          description={`“${restoring.title}” will show its original name, words and amounts again.`}
          confirmLabel="Restore"
          busyLabel="Restoring…"
          icon={RotateCcw}
          isConfirming={busy}
          onConfirm={restore}
          onCancel={() => setRestoring(null)}
        />
      )}
    </div>
  )
}
