import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Loader2, RotateCcw } from 'lucide-react'
import { apiErrorMessage } from '../../api/client'
import { fetchRewardStats, restorePoints, saveRedemptionConfig, type RedemptionConfig, type RewardPeriod, type RewardService, type RewardStats } from '../../api/rewards'
import { formatDateTime } from '../../lib/format'
import { Loader } from '../ui/Loader'
import { useToast } from '../ui/Toast'
import { EntryTag, InfoTip } from './PointsInfo'

const input = 'w-full rounded-lg border border-card-border bg-white px-3 py-2 text-sm text-heading focus:border-orange focus:outline-none'
const int = (v: string) => Math.max(0, Math.floor(Number(v) || 0))
const n = (v: number) => v.toLocaleString('en-IN')
const SERVICE_NAME: Record<RewardService, string> = { seva: 'Seva', registration: 'Registration fee', upgrade: 'Member upgrade' }
const PERIODS: [RewardPeriod, string][] = [
  ['day', 'Daily (30 days)'],
  ['week', 'Weekly (12 weeks)'],
  ['month', 'Monthly (12 months)'],
]

/**
 * Rewards at a glance (points given, the main account's earnings, points spent and the rupees they saved, points still
 * unspent), the settings for spending points on payments, and giving points back for an order cancelled outside the panel.
 */
export function RewardsPanel() {
  const toast = useToast()
  const [period, setPeriod] = useState<RewardPeriod>('day')
  const [stats, setStats] = useState<RewardStats | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [config, setConfig] = useState<RedemptionConfig | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [restore, setRestore] = useState({ service: 'seva' as RewardService, orderId: '', percent: '100', reason: '' })

  useEffect(() => {
    let live = true
    fetchRewardStats(period)
      .then((s) => {
        if (!live) return
        setStats(s)
        setConfig((c) => c ?? s.config)
        setError(null)
      })
      .catch((e) => live && setError(apiErrorMessage(e, 'Could not load the rewards. The backend needs its latest version and database update (migration 067).')))
    return () => {
      live = false
    }
  }, [period, attempt])

  if (error) return <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>
  if (!stats || !config) return <Loader label="Loading rewards…" />

  const t = stats.totals
  const cards: { label: string; value: string; tip: string }[] = [
    { label: 'People with points', value: n(t.users), tip: 'Everyone who has at least one counted entry in the wallet.' },
    { label: 'Main account (platform)', value: n(t.masterPoints), tip: `Platform rewards to the main account: ${stats.rules.masterPoints} points (${stats.rules.masterPercent}% of ${stats.rules.directPoints}) for every registration, at any depth.` },
    { label: 'Referral rewards', value: n(t.referralRewards), tip: `Points to the owners of the codes people joined with (${stats.rules.directPoints} each).` },
    { label: 'Welcome bonuses', value: n(t.welcomeBonuses), tip: `${stats.rules.welcomePoints} to every new person.` },
    { label: 'Referral bonuses', value: n(t.referralBonuses), tip: `${stats.rules.referralBonusPoints} extra to a new person who joined with a code.` },
    { label: 'Points redeemed', value: n(t.pointsRedeemed), tip: 'Points spent on payments that went through, less any given back for refunds.' },
    { label: 'Discounts given', value: `₹${n(t.discountRupees)}`, tip: 'What the redeemed points were worth on those payments.' },
    { label: 'Points not yet spent', value: n(t.outstandingPoints), tip: `What members hold now and can still spend, worth ₹${n(t.outstandingValue)}. ${n(t.reservedPoints)} more are held for payments in progress.` },
  ]
  const top = Math.max(1, ...stats.series.map((s) => Math.max(s.earned, s.spent)))

  async function saveConfig() {
    if (!config) return
    setBusy('config')
    try {
      const saved = await saveRedemptionConfig(config)
      setConfig(saved.config)
      toast.success(saved.message ?? 'Saved.')
      setAttempt((a) => a + 1)
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Could not save the settings.'))
    } finally {
      setBusy(null)
    }
  }

  async function giveBack() {
    const share = Math.min(100, Math.max(1, Number(restore.percent) || 0)) / 100
    if (!restore.orderId.trim()) return toast.error('Give the order id (order_…) of the payment.')
    if (restore.reason.trim().length < 5) return toast.error('Give a reason. It is shown to the person.')
    setBusy('restore')
    try {
      const done = await restorePoints(restore.service, restore.orderId.trim(), restore.reason.trim(), share)
      toast.success(done.message ?? 'Done.')
      setRestore({ ...restore, orderId: '', reason: '' })
      setAttempt((a) => a + 1)
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Could not give the points back.'))
    } finally {
      setBusy(null)
    }
  }

  const setService = (key: RewardService, patch: Partial<RedemptionConfig['services'][RewardService]>) =>
    setConfig({ ...config, services: { ...config.services, [key]: { ...config.services[key], ...patch } } })

  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {cards.map((c) => (
          <div key={c.label} className="rounded-xl border border-card-border-alt bg-white p-4">
            <p className="flex items-center gap-1 text-[12px] text-muted">
              {c.label}
              <InfoTip label={`About “${c.label}”`}>{c.tip}</InfoTip>
            </p>
            <p className="mt-1 text-2xl font-bold text-heading">{c.value}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <section className="flex min-w-0 flex-col gap-4 rounded-xl border border-card-border-alt bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-lg font-bold text-maroon">Points given and spent</h2>
            <div className="flex flex-wrap gap-1" role="group" aria-label="Period">
              {PERIODS.map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={period === value}
                  onClick={() => setPeriod(value)}
                  className={`rounded-full px-3.5 py-1 text-[12px] font-semibold ${period === value ? 'bg-orange/10 text-orange' : 'text-body hover:bg-search-bg'}`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          <div className="flex h-48 items-end gap-1 overflow-x-auto border-b border-card-border-alt pb-1">
            {stats.series.map((s) => (
              <div
                key={s.label}
                title={`${s.label}: ${n(s.earned)} given (${n(s.master)} to the main account), ${n(s.spent)} spent, ${n(s.registrations)} registrations`}
                className="flex h-full min-w-[14px] flex-1 items-end justify-center gap-px"
              >
                <span className="w-1/2 rounded-t bg-orange" style={{ height: `${(s.earned / top) * 100}%` }} />
                <span className="w-1/2 rounded-t bg-maroon" style={{ height: `${(s.spent / top) * 100}%` }} />
              </div>
            ))}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 text-[11px] text-muted">
            <span>{stats.series[0]?.label}</span>
            <span className="flex items-center gap-3">
              <span className="flex items-center gap-1">
                <span className="size-2.5 rounded-sm bg-orange" /> Given
              </span>
              <span className="flex items-center gap-1">
                <span className="size-2.5 rounded-sm bg-maroon" /> Spent
              </span>
              <span>
                {n(stats.series.reduce((a, s) => a + s.registrations, 0))} registrations · {n(stats.series.reduce((a, s) => a + s.master, 0))} to the main account
              </span>
            </span>
            <span>{stats.series.at(-1)?.label}</span>
          </div>
        </section>

        <section className="flex flex-col gap-3 rounded-xl border border-card-border-alt bg-white p-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-lg font-bold text-maroon">Main account</h2>
            {stats.mainAccount && (
              <Link to={`/referrals/${stats.mainAccount.id}`} className="text-[12px] font-semibold text-orange hover:underline">
                {stats.mainAccount.name ?? 'Open'}
              </Link>
            )}
          </div>
          {stats.masterHistory.length === 0 ? (
            <p className="text-sm text-muted">Nothing yet.</p>
          ) : (
            <ul className="flex max-h-[300px] flex-col overflow-y-auto">
              {stats.masterHistory.map((e) => (
                <li key={e.id} className="flex items-center gap-2 border-b border-card-border-alt py-2 text-[12.5px] last:border-0">
                  <EntryTag kind={e.kind} level={e.level} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-heading">{e.relatedName ?? e.reason}</span>
                    <span className="block text-[11px] text-muted">{formatDateTime(e.createdAt)}</span>
                  </span>
                  <span className={`font-bold ${e.points < 0 ? 'text-red-600' : 'text-maroon'}`}>
                    {e.points > 0 ? '+' : ''}
                    {e.points}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <section className="flex flex-col gap-4 rounded-xl border border-card-border-alt bg-white p-5">
          <div>
            <h2 className="font-display text-lg font-bold text-maroon">Spending points</h2>
            <p className="text-[13px] text-body">
              Members can use points for a discount when they pay. The server works the discount out every time; points are held while
              the payment is open, spent only when it goes through, and given back if it fails, expires or is refunded.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="flex flex-col gap-1.5 text-[13px] font-semibold text-heading">
              Points for ₹1
              <input type="number" min={1} value={config.pointsPerRupee} onChange={(e) => setConfig({ ...config, pointsPerRupee: Math.max(1, int(e.target.value)) })} className={input} />
            </label>
            <label className="flex flex-col gap-1.5 text-[13px] font-semibold text-heading">
              Fewest points that can be used
              <input type="number" min={0} value={config.minPoints} onChange={(e) => setConfig({ ...config, minPoints: int(e.target.value) })} className={input} />
            </label>
            <label className="flex flex-col gap-1.5 text-[13px] font-semibold text-heading">
              Most points on one payment
              <input type="number" min={1} value={config.maxPointsPerOrder} onChange={(e) => setConfig({ ...config, maxPointsPerOrder: Math.max(1, int(e.target.value)) })} className={input} />
            </label>
            <label className="flex flex-col gap-1.5 text-[13px] font-semibold text-heading">
              Hold points for an open payment (minutes)
              <input type="number" min={5} max={1440} value={config.reserveMinutes} onChange={(e) => setConfig({ ...config, reserveMinutes: Math.min(1440, Math.max(5, int(e.target.value))) })} className={input} />
            </label>
          </div>
          <div className="flex flex-col gap-2">
            <span className="text-[13px] font-semibold text-heading">Where points can be used</span>
            {(Object.keys(SERVICE_NAME) as RewardService[]).map((key) => (
              <div key={key} className="flex flex-wrap items-center gap-3 rounded-lg bg-search-bg px-3 py-2.5 text-[13px]">
                <label className="flex min-w-[150px] flex-1 items-center gap-2 font-semibold text-heading">
                  <input type="checkbox" checked={config.services[key]?.enabled ?? false} onChange={(e) => setService(key, { enabled: e.target.checked })} className="size-4 accent-orange" />
                  {SERVICE_NAME[key]}
                </label>
                <label className="flex items-center gap-2 text-body">
                  up to
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={config.services[key]?.maxPercent ?? 0}
                    disabled={!config.services[key]?.enabled}
                    onChange={(e) => setService(key, { maxPercent: Math.min(100, int(e.target.value)) })}
                    className="w-20 rounded-lg border border-card-border bg-white px-2 py-1 text-sm disabled:opacity-50"
                  />
                  % of the price
                </label>
              </div>
            ))}
          </div>
          <p className="text-[11px] text-muted">
            Example: a ₹1,100 payment with 200 points comes to ₹{n(1100 - Math.floor(200 / config.pointsPerRupee))}. Something is always left
            to pay (at least ₹1).
          </p>
          <button
            type="button"
            disabled={busy !== null}
            onClick={saveConfig}
            className="flex items-center justify-center gap-2 self-start rounded-lg bg-orange px-4 py-2.5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-60"
          >
            {busy === 'config' && <Loader2 size={14} className="animate-spin" />}
            Save settings
          </button>
        </section>

        <section className="flex flex-col gap-4 rounded-xl border border-card-border-alt bg-white p-5">
          <div>
            <h2 className="font-display text-lg font-bold text-maroon">Give points back</h2>
            <p className="text-[13px] text-body">
              Refunds made from this panel and from the Razorpay dashboard give points back by themselves. Use this for an order cancelled
              some other way. It never gives back more than was spent on the order, however often it is used.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-[160px_minmax(0,1fr)]">
            <label className="flex flex-col gap-1.5 text-[13px] font-semibold text-heading">
              Payment for
              <select value={restore.service} onChange={(e) => setRestore({ ...restore, service: e.target.value as RewardService })} className={input}>
                {(Object.keys(SERVICE_NAME) as RewardService[]).map((key) => (
                  <option key={key} value={key}>
                    {SERVICE_NAME[key]}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1.5 text-[13px] font-semibold text-heading">
              Razorpay order id
              <input value={restore.orderId} onChange={(e) => setRestore({ ...restore, orderId: e.target.value.trim().slice(0, 255) })} placeholder="order_…" className={`${input} font-mono`} />
            </label>
          </div>
          <label className="flex flex-col gap-1.5 text-[13px] font-semibold text-heading">
            How much of the order was cancelled (%)
            <input type="number" min={1} max={100} value={restore.percent} onChange={(e) => setRestore({ ...restore, percent: e.target.value })} className={`${input} w-32`} />
          </label>
          <textarea
            value={restore.reason}
            onChange={(e) => setRestore({ ...restore, reason: e.target.value.slice(0, 500) })}
            rows={2}
            placeholder="Reason (shown to the person, and kept on record)"
            className={`${input} resize-none`}
          />
          <button
            type="button"
            disabled={busy !== null}
            onClick={giveBack}
            className="flex items-center justify-center gap-2 self-start rounded-lg border border-header-border px-4 py-2.5 text-sm font-semibold text-heading hover:bg-search-bg disabled:opacity-60"
          >
            {busy === 'restore' ? <Loader2 size={14} className="animate-spin" /> : <RotateCcw size={14} />}
            Give points back
          </button>
        </section>
      </div>
    </div>
  )
}
