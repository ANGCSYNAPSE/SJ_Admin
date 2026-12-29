import { useEffect, useState } from 'react'
import { Clock, Loader2, Plus, Trash2, X } from 'lucide-react'
import { fetchSevaSlots, saveSevaSlots, type SevaSlot, type SevaSlots } from '../../api/sevas'
import { apiErrorMessage } from '../../api/client'
import type { SevaKind } from '../../lib/sevas'
import { rangeWords } from '../../lib/sevaSchedule'
import { useToast } from '../ui/Toast'

const input = 'w-full rounded-lg border border-card-border-alt bg-white px-2.5 py-1.5 text-[13px] text-heading focus:border-orange focus:outline-none'

type Row = { from: string; to: string; label: string; capacity: string }
const toRows = (slots: SevaSlot[]): Row[] => slots.map((s) => ({ from: s.time.slice(0, 5), to: s.time.slice(6), label: s.label, capacity: s.capacity ? String(s.capacity) : '' }))

/**
 * The time slots devotees choose from when they give a seva. One list for every seva ("All sevas"), and a seva may have its
 * own. A limit only shows devotees how full a slot is: nobody is refused, and the team moves sevas between slots.
 */
export function SlotsDialog({ kinds, onClose, onSaved }: { kinds: SevaKind[]; onClose: () => void; onSaved: (slots: SevaSlots) => void }) {
  const toast = useToast()
  const [all, setAll] = useState<SevaSlots | null>(null)
  const [key, setKey] = useState('default')
  const [rows, setRows] = useState<Row[]>([])
  const [own, setOwn] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    fetchSevaSlots()
      .then((s) => {
        setAll(s)
        setRows(toRows(s.default ?? []))
      })
      .catch((e) => setError(apiErrorMessage(e, 'Could not load the slots.')))
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  function choose(next: string) {
    if (!all) return
    setKey(next)
    setError('')
    const has = next === 'default' || Boolean(all[next])
    setOwn(has)
    setRows(toRows(all[next] ?? all.default ?? []))
  }

  const setRow = (i: number, change: Partial<Row>) => setRows((list) => list.map((r, j) => (j === i ? { ...r, ...change } : r)))

  async function save() {
    setError('')
    const slots: SevaSlot[] = []
    for (const r of rows) {
      if (!r.from || !r.to || !(r.from < r.to)) return setError('Each slot needs a start time before its end time.')
      slots.push({ time: `${r.from}-${r.to}`, label: r.label.trim(), capacity: Number(r.capacity) || 0 })
    }
    if (key === 'default' && slots.length === 0) return setError('Keep at least one slot for all sevas.')
    if (new Set(slots.map((s) => s.time)).size !== slots.length) return setError('Two slots have the same time.')
    setSaving(true)
    try {
      const saved = await saveSevaSlots(key, own || key === 'default' ? slots : [])
      setAll(saved)
      onSaved(saved)
      toast.success('Time slots saved.')
    } catch (e) {
      setError(apiErrorMessage(e, 'Could not save the slots.'))
    } finally {
      setSaving(false)
    }
  }

  const title = key === 'default' ? 'All sevas' : (kinds.find((k) => k.slug === key)?.title ?? key)

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label="Time slots" className="flex max-h-[90vh] w-full max-w-[760px] flex-col overflow-hidden rounded-2xl bg-page shadow-2xl">
        <header className="flex items-start justify-between gap-3 border-b border-header-border bg-white px-5 py-4">
          <div>
            <h2 className="flex items-center gap-2 font-display text-xl font-bold text-maroon">
              <Clock size={18} className="text-orange" /> Time slots
            </h2>
            <p className="text-[12px] text-muted">What devotees choose from when they give a seva. A limit only shows how full a slot is: nobody is refused, and you move sevas between slots when you schedule them.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="text-muted hover:text-heading">
            <X size={20} />
          </button>
        </header>

        {!all ? (
          <div className="flex justify-center p-10">{error ? <p className="text-sm text-red-600">{error}</p> : <Loader2 className="animate-spin text-orange" />}</div>
        ) : (
          <div className="grid min-h-0 flex-1 grid-cols-[200px_minmax(0,1fr)] overflow-hidden">
            <nav className="overflow-y-auto border-r border-card-border-alt bg-white p-2" aria-label="Sevas">
              {[{ slug: 'default', title: 'All sevas' }, ...kinds].map((k) => (
                <button
                  key={k.slug}
                  type="button"
                  onClick={() => choose(k.slug)}
                  className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-[13px] ${key === k.slug ? 'bg-orange font-semibold text-white' : 'text-heading hover:bg-search-bg'}`}
                >
                  <span className="truncate">{k.title}</span>
                  {k.slug !== 'default' && all[k.slug] && <span className={`shrink-0 rounded px-1.5 text-[10px] font-bold ${key === k.slug ? 'bg-white/25' : 'bg-[#fff4dc] text-[#8a5a00]'}`}>own</span>}
                </button>
              ))}
            </nav>

            <div className="flex min-h-0 flex-col overflow-y-auto p-5">
              <h3 className="font-display text-lg font-bold text-maroon">{title}</h3>
              {key !== 'default' && (
                <label className="mt-2 flex items-center gap-2 text-[13px] text-heading">
                  <input
                    type="checkbox"
                    checked={own}
                    onChange={(e) => {
                      setOwn(e.target.checked)
                      if (!e.target.checked) setRows(toRows(all.default ?? []))
                    }}
                    className="h-4 w-4 accent-orange"
                  />
                  Give this seva its own slots (otherwise it uses the slots of “All sevas”)
                </label>
              )}

              <div className="mt-4 flex flex-col gap-2">
                <div className="grid grid-cols-[92px_92px_minmax(0,1fr)_84px_32px] gap-2 text-[11px] font-semibold uppercase text-muted">
                  <span>From</span>
                  <span>To</span>
                  <span>Name (optional)</span>
                  <span>Limit</span>
                  <span />
                </div>
                {rows.map((r, i) => (
                  <div key={i} className="grid grid-cols-[92px_92px_minmax(0,1fr)_84px_32px] items-center gap-2">
                    <input type="time" disabled={!own && key !== 'default'} value={r.from} onChange={(e) => setRow(i, { from: e.target.value })} className={input} aria-label="From" />
                    <input type="time" disabled={!own && key !== 'default'} value={r.to} onChange={(e) => setRow(i, { to: e.target.value })} className={input} aria-label="To" />
                    <input disabled={!own && key !== 'default'} maxLength={40} value={r.label} onChange={(e) => setRow(i, { label: e.target.value })} placeholder={r.from && r.to && r.from < r.to ? rangeWords(`${r.from}-${r.to}`) : 'e.g. Morning bhog'} className={input} aria-label="Name" />
                    <input type="number" min={0} disabled={!own && key !== 'default'} value={r.capacity} onChange={(e) => setRow(i, { capacity: e.target.value })} placeholder="No limit" className={input} aria-label="Limit" />
                    <button type="button" disabled={!own && key !== 'default'} onClick={() => setRows((list) => list.filter((_, j) => j !== i))} aria-label="Remove this slot" className="flex h-8 w-8 items-center justify-center rounded-lg text-muted hover:bg-red-50 hover:text-red-600 disabled:opacity-30">
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
                {rows.length === 0 && <p className="rounded-lg bg-white px-3 py-4 text-center text-[12px] text-muted">No slots yet.</p>}
                {(own || key === 'default') && rows.length < 12 && (
                  <button type="button" onClick={() => setRows((list) => [...list, { from: '', to: '', label: '', capacity: '' }])} className="flex w-fit items-center gap-1.5 rounded-lg border border-dashed border-orange px-3 py-1.5 text-[12px] font-semibold text-orange hover:bg-[#fff7ec]">
                    <Plus size={13} /> Add a slot
                  </button>
                )}
              </div>

              {error && <p className="mt-3 text-[12px] text-red-600">{error}</p>}
              <div className="mt-auto flex justify-end gap-2 pt-5">
                <button type="button" onClick={onClose} className="rounded-lg border border-card-border-alt px-4 py-2 text-[13px] font-semibold text-heading hover:bg-search-bg">
                  Close
                </button>
                <button type="button" onClick={save} disabled={saving} className="flex items-center gap-2 rounded-lg bg-orange px-4 py-2 text-[13px] font-semibold text-white hover:opacity-90 disabled:opacity-60">
                  {saving && <Loader2 size={14} className="animate-spin" />}
                  {key !== 'default' && !own ? 'Use the slots of all sevas' : 'Save slots'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
