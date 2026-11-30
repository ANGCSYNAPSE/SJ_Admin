import { useEffect, useState } from 'react'
import { Check, Loader2, Mail, Phone, Trash2 } from 'lucide-react'
import { deleteContactInquiry, fetchContactInquiries, markContactInquiryHandled } from '../../api/contact'
import { apiErrorMessage } from '../../api/client'
import { formatDate } from '../../lib/format'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog'
import { Loader } from '../../components/ui/Loader'
import type { ContactInquiry } from '../../types/api'

type Filter = 'new' | 'handled' | 'all'

const filterLabel: Record<Filter, string> = { new: 'New', handled: 'Handled', all: 'All' }

/** Messages from the website's Contact page. "New" is what the menu's badge counts. */
export function ContactInquiries() {
  const [items, setItems] = useState<ContactInquiry[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [filter, setFilter] = useState<Filter>('new')
  const [busyId, setBusyId] = useState<string | null>(null)
  const [toDelete, setToDelete] = useState<ContactInquiry | null>(null)

  useEffect(() => {
    let cancelled = false
    fetchContactInquiries()
      .then((data) => !cancelled && setItems(data))
      .catch((err) => !cancelled && setError(apiErrorMessage(err, 'Failed to load the messages.')))
      .finally(() => !cancelled && setIsLoading(false))
    return () => {
      cancelled = true
    }
  }, [])

  const counts: Record<Filter, number> = {
    new: items.filter((i) => !i.isHandled).length,
    handled: items.filter((i) => i.isHandled).length,
    all: items.length,
  }
  const shown = items.filter((i) => filter === 'all' || i.isHandled === (filter === 'handled'))

  async function handle(id: string) {
    setBusyId(id)
    setError(null)
    try {
      const updated = await markContactInquiryHandled(id)
      setItems((prev) => prev.map((i) => (i.id === id ? updated : i)))
    } catch (err) {
      setError(apiErrorMessage(err, 'Failed to mark this message as handled.'))
    } finally {
      setBusyId(null)
    }
  }

  async function confirmDelete() {
    if (!toDelete) return
    setBusyId(toDelete.id)
    setError(null)
    try {
      await deleteContactInquiry(toDelete.id)
      setItems((prev) => prev.filter((i) => i.id !== toDelete.id))
    } catch (err) {
      setError(apiErrorMessage(err, 'Failed to delete this message.'))
    } finally {
      setBusyId(null)
      setToDelete(null)
    }
  }

  if (isLoading) return <Loader label="Loading messages…" />

  return (
    <div className="flex flex-col gap-5">
      <div className="flex gap-2">
        {(Object.keys(filterLabel) as Filter[]).map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => setFilter(key)}
            aria-pressed={filter === key}
            className={`rounded-lg px-4 py-2 text-[13px] font-semibold ${
              filter === key ? 'bg-orange text-white' : 'border border-card-border-alt bg-white text-heading hover:bg-search-bg'
            }`}
          >
            {filterLabel[key]} ({counts[key]})
          </button>
        ))}
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}

      {shown.length === 0 ? (
        <p className="rounded-xl border border-card-border-alt bg-white px-6 py-10 text-center text-sm text-muted">
          {filter === 'new' ? 'No new messages.' : 'No messages here.'}
        </p>
      ) : (
        shown.map((item) => (
          <article key={item.id} className="flex flex-col gap-3 rounded-xl border border-card-border-alt bg-white p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="break-words text-sm font-semibold text-heading">{item.subject || 'No subject'}</p>
                <p className="text-xs text-muted">
                  From {item.name} on {formatDate(item.createdAt)}
                </p>
              </div>
              <span
                className={`rounded-full px-3 py-1 text-[11px] font-bold ${item.isHandled ? 'bg-search-bg text-muted' : 'bg-orange/10 text-orange'}`}
              >
                {item.isHandled ? 'Handled' : 'New'}
              </span>
            </div>
            <p className="whitespace-pre-wrap break-words text-sm text-body">{item.message}</p>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-4 text-[13px] font-semibold text-orange">
                <a href={`mailto:${item.email}`} className="flex items-center gap-1.5 hover:underline">
                  <Mail size={14} /> {item.email}
                </a>
                {item.phone && (
                  <a href={`tel:${item.phone.replace(/[^\d+]/g, '')}`} className="flex items-center gap-1.5 hover:underline">
                    <Phone size={14} /> {item.phone}
                  </a>
                )}
              </div>
              <div className="flex items-center gap-2">
                {!item.isHandled && (
                  <button
                    type="button"
                    disabled={busyId !== null}
                    onClick={() => handle(item.id)}
                    className="flex items-center gap-1.5 rounded-lg bg-orange px-4 py-2 text-[13px] font-semibold text-white hover:opacity-90 disabled:opacity-60"
                  >
                    {busyId === item.id ? <Loader2 size={13} className="animate-spin" /> : <Check size={13} />} Mark handled
                  </button>
                )}
                <button
                  type="button"
                  disabled={busyId !== null}
                  onClick={() => setToDelete(item)}
                  aria-label={`Delete the message from ${item.name}`}
                  className="flex size-9 items-center justify-center rounded-lg border border-card-border-alt text-[#ef4444] hover:bg-search-bg disabled:opacity-60"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          </article>
        ))
      )}

      {toDelete && (
        <ConfirmDialog
          title="Delete this message?"
          description={`The message from ${toDelete.name} will be removed for good.`}
          isConfirming={busyId === toDelete.id}
          onConfirm={confirmDelete}
          onCancel={() => setToDelete(null)}
        />
      )}
    </div>
  )
}
