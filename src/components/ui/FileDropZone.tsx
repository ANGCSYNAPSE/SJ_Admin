import { useRef, useState, type KeyboardEvent, type ReactNode } from 'react'

interface FileDropZoneProps {
  /** The file types the picker offers, e.g. "image/*". */
  accept: string
  onFile: (file: File) => void
  disabled?: boolean
  /** Layout classes for the box. Border and background colours are added here. */
  className: string
  /** What the box is for, read out by screen readers. */
  label: string
  children: ReactNode
}

/**
 * An upload box: clicking anywhere in it (or pressing Enter / Space on it) opens the file picker, and a file can be dropped
 * on it. Buttons placed inside, such as "remove", keep their own click.
 */
export function FileDropZone({ accept, onFile, disabled = false, className, label, children }: FileDropZoneProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [isDragging, setIsDragging] = useState(false)

  function handleKeyDown(e: KeyboardEvent<HTMLLabelElement>) {
    if (e.target !== e.currentTarget || (e.key !== 'Enter' && e.key !== ' ')) return
    e.preventDefault()
    inputRef.current?.click()
  }

  return (
    <label
      role="button"
      tabIndex={disabled ? -1 : 0}
      aria-label={label}
      aria-disabled={disabled}
      onKeyDown={handleKeyDown}
      onDragOver={(e) => {
        e.preventDefault()
        if (!disabled) setIsDragging(true)
      }}
      onDragLeave={(e) => {
        // Moving over the box's own contents is not leaving it.
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setIsDragging(false)
      }}
      onDrop={(e) => {
        e.preventDefault()
        setIsDragging(false)
        const file = e.dataTransfer.files?.[0]
        if (file && !disabled) onFile(file)
      }}
      className={`${className} border focus-visible:border-orange focus-visible:outline-none ${
        disabled ? 'cursor-wait' : 'cursor-pointer hover:border-orange'
      } ${isDragging ? 'border-orange bg-orange/5' : 'border-card-border bg-search-bg'}`}
    >
      {children}
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        disabled={disabled}
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0]
          if (file) onFile(file)
          e.target.value = ''
        }}
      />
    </label>
  )
}
