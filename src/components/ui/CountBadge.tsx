/** The small red number on a menu item or a tab while something new waits there. Nothing when there is nothing. */
export function CountBadge({ count, className = '' }: { count?: number | null; className?: string }) {
  if (!count || count <= 0) return null
  return (
    <span
      aria-label={`${count} new to look at`}
      title={`${count} new to look at`}
      className={`flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-red-500 px-1.5 text-[11px] leading-none font-bold text-white shadow-sm ${className}`}
    >
      {count > 99 ? '99+' : count}
    </span>
  )
}
