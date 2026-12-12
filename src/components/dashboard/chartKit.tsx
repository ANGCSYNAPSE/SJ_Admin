import { useEffect, useRef, useState } from 'react'

/**
 * Small pieces the dashboard's charts share, in the style of BoardUI's chart cards: a number that counts up to its value,
 * a segmented switch, the card itself and the tooltip.
 */

/** Counts from the number shown before up to `value` in a short ease-out, so a new figure is seen arriving. */
export function useCountUp(value: number, ms = 700) {
  const [shown, setShown] = useState(value)
  const from = useRef(value)
  useEffect(() => {
    const start = from.current
    if (start === value || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      from.current = value
      setShown(value)
      return
    }
    let frame = 0
    const began = performance.now()
    const step = (now: number) => {
      const t = Math.min(1, (now - began) / ms)
      const eased = 1 - Math.pow(1 - t, 3)
      setShown(start + (value - start) * eased)
      if (t < 1) frame = requestAnimationFrame(step)
      else from.current = value
    }
    frame = requestAnimationFrame(step)
    return () => {
      cancelAnimationFrame(frame)
      from.current = value
    }
  }, [value, ms])
  return shown
}

/** A number that counts up, written by `format`. */
export function CountUp({ value, format }: { value: number; format: (n: number) => string }) {
  return <>{format(Math.round(useCountUp(value)))}</>
}

export function Segmented<T extends string | number>({ value, options, onChange, label }: { value: T; options: [T, string][]; onChange: (v: T) => void; label: string }) {
  return (
    <div className="flex rounded-full bg-[#f6f1ea] p-1" role="group" aria-label={label}>
      {options.map(([key, text]) => (
        <button
          key={String(key)}
          type="button"
          onClick={() => onChange(key)}
          aria-pressed={value === key}
          className={`rounded-full px-3 py-1 text-[12px] font-semibold transition-all ${value === key ? 'bg-white text-heading shadow-sm' : 'text-muted hover:text-heading'}`}
        >
          {text}
        </button>
      ))}
    </div>
  )
}

export function ChartCard({ title, sub, action, children, className = '', delay = 0 }: { title: string; sub?: string; action?: React.ReactNode; children: React.ReactNode; className?: string; delay?: number }) {
  return (
    <section
      className={`sj-rise flex min-w-0 flex-col gap-4 rounded-[20px] border border-card-border-alt bg-white/90 p-5 shadow-[0_1px_1px_rgba(0,0,0,0.04),0_10px_30px_rgba(107,31,31,0.06)] backdrop-blur-sm sm:p-6 ${className}`}
      style={{ animationDelay: `${delay}ms` }}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[15px] font-bold text-heading">{title}</p>
          {sub && <p className="text-[12px] text-muted">{sub}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  )
}

/** The chart colours: saffron, maroon, gold, and a calm green and blue. */
export const PALETTE = { saffron: '#f47700', maroon: '#8a2424', gold: '#d4a017', green: '#2f9e6a', blue: '#3b82c4' }

/** The tooltip box the charts show on hover. */
export function TooltipBox({ title, rows }: { title: string; rows: { label: string; value: string; color: string }[] }) {
  return (
    <div className="min-w-[150px] rounded-xl border border-card-border-alt bg-white px-3 py-2.5 shadow-[0_12px_28px_rgba(43,34,34,0.14)]">
      <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted">{title}</p>
      {rows.map((r) => (
        <p key={r.label} className="flex items-center justify-between gap-4 text-[12.5px]">
          <span className="flex items-center gap-1.5 text-body">
            <span className="size-2 rounded-full" style={{ background: r.color }} />
            {r.label}
          </span>
          <span className="font-bold text-heading">{r.value}</span>
        </p>
      ))}
    </div>
  )
}

export const inr = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`
export const shortInr = (n: number) =>
  n >= 1e7 ? `₹${(n / 1e7).toFixed(1).replace(/\.0$/, '')}Cr` : n >= 1e5 ? `₹${(n / 1e5).toFixed(1).replace(/\.0$/, '')}L` : n >= 1e3 ? `₹${(n / 1e3).toFixed(1).replace(/\.0$/, '')}K` : `₹${Math.round(n)}`
