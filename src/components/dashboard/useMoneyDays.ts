import { useEffect, useState } from 'react'
import { fetchPayments } from '../../api/payments'
import { fetchSevas } from '../../api/sevas'
import { fetchUpgrades } from '../../api/upgrades'
import type { MoneyDay } from './DashboardCharts'

/** The day (this computer's time) a payment came in, as YYYY-MM-DD. */
const dayOf = (at: string) => {
  const d = new Date(at)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/**
 * The money received day by day. A server that sends it (`fromServer`) is used as it is; an older one does not, so it is
 * added up here from the live lists the admin can read: paid seva, paid registration fees and paid membership upgrades
 * (less refunds). Nothing is read before the dashboard has loaded (`ready`). `null` while those lists are on their way.
 */
export function useMoneyDays(ready: boolean, fromServer: MoneyDay[] | null | undefined): MoneyDay[] | null {
  const [built, setBuilt] = useState<MoneyDay[] | null>(null)
  const needed = ready && !fromServer

  useEffect(() => {
    if (!needed) return
    let cancelled = false
    async function registrations() {
      const rows = []
      for (let page = 1; page <= 30; page++) {
        const res = await fetchPayments({ status: 'paid', page, limit: 100 })
        rows.push(...res.items)
        if (res.items.length < 100 || rows.length >= res.total) break
      }
      return rows
    }
    Promise.all([fetchSevas().catch(() => []), registrations().catch(() => []), fetchUpgrades().then((u) => u.items).catch(() => [])]).then(([sevas, payments, upgrades]) => {
      if (cancelled) return
      const days = new Map<string, MoneyDay>()
      const put = (at: string | null | undefined, kind: 'seva' | 'membership' | 'registration', amount: number) => {
        if (!at || !(amount > 0)) return
        const date = dayOf(at)
        const day = days.get(date) ?? { date, seva: 0, membership: 0, registration: 0 }
        day[kind] += Math.round(amount)
        days.set(date, day)
      }
      for (const s of sevas) if (s.status === 'paid') put(s.paidAt ?? s.createdAt, 'seva', Number(s.amountInRupees))
      for (const p of payments) put(p.paidAt ?? p.createdAt, 'registration', p.amount - (p.refunded ?? 0))
      for (const u of upgrades) put(u.paidAt, 'membership', u.payable - (u.refundedAmount ?? 0))
      setBuilt([...days.values()].sort((a, b) => a.date.localeCompare(b.date)))
    })
    return () => {
      cancelled = true
    }
  }, [needed])

  return fromServer ?? built
}
