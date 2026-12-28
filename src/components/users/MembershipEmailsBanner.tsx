import { useEffect, useState } from 'react'
import { Loader2, Mail } from 'lucide-react'
import { fetchMembershipEmails, sendMembershipEmails } from '../../api/users'
import { apiErrorMessage } from '../../api/client'

/**
 * Shown only while some members whose membership ID was renumbered have not had the email about it. One press sends them all,
 * a few per request; whoever got theirs is never emailed again.
 */
export function MembershipEmailsBanner() {
  const [pending, setPending] = useState(0)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null)

  useEffect(() => {
    let cancelled = false
    fetchMembershipEmails()
      .then((d) => !cancelled && setPending(d.pending))
      .catch(() => undefined) // an older backend has no such list
    return () => {
      cancelled = true
    }
  }, [])

  async function send() {
    setBusy(true)
    setResult(null)
    let sent = 0
    let failed = 0
    try {
      for (let round = 0; round < 20; round++) {
        const r = await sendMembershipEmails()
        sent += r.sent
        failed = r.failed
        setPending(r.pending)
        // done, or this round sent none (the email service is refusing): stop rather than loop
        if (r.pending === 0 || r.sent === 0) break
      }
      setResult(
        failed > 0
          ? { tone: 'error', text: `${sent} sent. ${failed} could not be sent: the email service refused. Try again later.` }
          : { tone: 'ok', text: `${sent} ${sent === 1 ? 'email' : 'emails'} sent.` },
      )
    } catch (err) {
      setResult({ tone: 'error', text: apiErrorMessage(err, 'Could not send the emails.') })
    } finally {
      setBusy(false)
    }
  }

  if (pending === 0 && !result) return null

  return (
    <div className="flex flex-wrap items-center gap-3 rounded-xl border border-[#f0d9ad] bg-[#fff7ea] px-5 py-3">
      <Mail size={18} className="shrink-0 text-orange" aria-hidden />
      <p className="min-w-0 flex-1 text-[13px] text-heading">
        {pending > 0
          ? `${pending} ${pending === 1 ? 'member has' : 'members have'} not yet had the email about their new membership ID. They already have the notification.`
          : 'Every member has had the email about their new membership ID.'}
        {result && <span className={`block text-[12px] font-semibold ${result.tone === 'ok' ? 'text-success' : 'text-red-600'}`}>{result.text}</span>}
      </p>
      {pending > 0 && (
        <button
          type="button"
          onClick={send}
          disabled={busy}
          className="flex items-center gap-2 rounded-lg bg-orange px-4 py-2 text-[13px] font-bold text-white hover:opacity-90 disabled:opacity-60"
        >
          {busy && <Loader2 size={14} className="animate-spin" aria-hidden />}
          {busy ? 'Sending…' : 'Send emails'}
        </button>
      )}
    </div>
  )
}
