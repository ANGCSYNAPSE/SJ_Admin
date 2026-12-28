/** The page numbers to show: the first few, the last, and those around the current one, with gaps between. */
export function pageList(current: number, total: number): (number | 'gap')[] {
  if (total <= 5) return Array.from({ length: total }, (_, i) => i + 1)
  const pages = new Set([1, 2, 3, total, current - 1, current, current + 1].filter((p) => p >= 1 && p <= total))
  const sorted = [...pages].sort((a, b) => a - b)
  const out: (number | 'gap')[] = []
  sorted.forEach((p, i) => {
    if (i > 0 && p - sorted[i - 1] > 1) out.push('gap')
    out.push(p)
  })
  return out
}

/** The rows of one page of a list. */
export function pageOf<T>(items: T[], page: number, size: number): T[] {
  return items.slice((page - 1) * size, page * size)
}

/**
 * "Showing 1-10 of 34" with Previous, the page numbers and Next, for a list cut into pages. Nothing is shown when the
 * list fits on one page.
 */
export function Pager({ page, size, total, onPage, noun = 'items', className = '' }: { page: number; size: number; total: number; onPage: (page: number) => void; noun?: string; className?: string }) {
  const pages = Math.max(1, Math.ceil(total / size))
  if (pages <= 1) return null
  const current = Math.min(Math.max(1, page), pages)
  const start = (current - 1) * size + 1
  const end = Math.min(current * size, total)
  const step = 'rounded-md border border-card-border-alt px-2.5 py-1 text-[12.5px] font-semibold text-[#444] hover:bg-search-bg disabled:opacity-50'
  return (
    <div className={`flex flex-wrap items-center justify-between gap-2 pt-3 ${className}`}>
      <p className="text-[12.5px] text-[#999]">
        Showing {start}-{end} of {total.toLocaleString('en-IN')} {noun}
      </p>
      <div className="flex items-center gap-1.5">
        <button type="button" disabled={current === 1} onClick={() => onPage(current - 1)} className={step}>
          Previous
        </button>
        {pageList(current, pages).map((p, i) =>
          p === 'gap' ? (
            <span key={`gap-${i}`} className="px-1 text-[12.5px] text-[#999]">
              ...
            </span>
          ) : (
            <button key={p} type="button" onClick={() => onPage(p)} aria-current={p === current ? 'page' : undefined} className={`rounded-md px-2.5 py-1 text-[12.5px] ${p === current ? 'bg-orange font-bold text-white' : 'font-medium text-[#666] hover:bg-search-bg'}`}>
              {p}
            </button>
          ),
        )}
        <button type="button" disabled={current === pages} onClick={() => onPage(current + 1)} className={step}>
          Next
        </button>
      </div>
    </div>
  )
}
