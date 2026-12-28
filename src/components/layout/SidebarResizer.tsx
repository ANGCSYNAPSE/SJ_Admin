import { useCallback, useEffect, useState } from 'react'

/** The side menu's width: 256 to start with (as it always was), between 200 and 420 when dragged, kept on this computer. */
export const SIDEBAR = { initial: 256, min: 200, max: 420, key: 'sj-admin-sidebar-width' }

const clamp = (n: number) => Math.min(SIDEBAR.max, Math.max(SIDEBAR.min, Math.round(n)))
function saved(): number {
  try {
    const n = Number(window.localStorage.getItem(SIDEBAR.key))
    return Number.isFinite(n) && n > 0 ? clamp(n) : SIDEBAR.initial
  } catch {
    return SIDEBAR.initial
  }
}

/** The side menu's width and a way to change it (saved for next time). */
export function useSidebarWidth() {
  const [width, setWidth] = useState(saved)
  useEffect(() => {
    try {
      if (width === SIDEBAR.initial) window.localStorage.removeItem(SIDEBAR.key)
      else window.localStorage.setItem(SIDEBAR.key, String(width))
    } catch {
      /* private mode: the width is kept until the page is closed */
    }
  }, [width])
  const set = useCallback((n: number) => setWidth(clamp(n)), [])
  return [width, set] as const
}

/**
 * The handle on the side menu's right edge: drag it to make the menu wider or narrower, use the arrow keys when it has
 * focus, or double-click it to go back to the usual width.
 */
export function SidebarResizer({ width, onWidth }: { width: number; onWidth: (n: number) => void }) {
  const [dragging, setDragging] = useState(false)
  function start(e: React.PointerEvent<HTMLDivElement>) {
    e.preventDefault()
    const from = e.clientX
    const base = width
    setDragging(true)
    const move = (ev: PointerEvent) => onWidth(base + ev.clientX - from)
    const stop = () => {
      setDragging(false)
      document.body.style.removeProperty('cursor')
      document.body.style.removeProperty('user-select')
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', stop)
    }
    document.body.style.cursor = 'col-resize'
    document.body.style.userSelect = 'none'
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', stop)
  }
  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label="Resize the menu"
      aria-valuemin={SIDEBAR.min}
      aria-valuemax={SIDEBAR.max}
      aria-valuenow={width}
      tabIndex={0}
      title="Drag to resize · double-click to reset"
      onPointerDown={start}
      onDoubleClick={() => onWidth(SIDEBAR.initial)}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft') onWidth(width - 16)
        else if (e.key === 'ArrowRight') onWidth(width + 16)
        else return
        e.preventDefault()
      }}
      className="group absolute inset-y-0 -right-1.5 z-50 w-3 cursor-col-resize focus:outline-none"
    >
      <span className={`absolute inset-y-0 left-1/2 w-[3px] -translate-x-1/2 rounded-full transition-colors ${dragging ? 'bg-orange' : 'bg-transparent group-hover:bg-orange/60 group-focus-visible:bg-orange'}`} />
    </div>
  )
}
