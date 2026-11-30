import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { resolveUploadUrl } from '../../api/client'
import type { AdSlot, AdTemplate, AdTheme } from '../../types/api'

/** The card each ad size takes on the website (its width on a computer; narrower screens shrink it). */
export const SLOT_DIMS: Record<AdSlot, { w: number; h: number }> = {
  leaderboard: { w: 400, h: 200 },
  banner: { w: 620, h: 290 },
  rectangle: { w: 340, h: 384 },
}

export const THEME_COLOURS: Record<Exclude<AdTheme, 'custom'>, [string, string]> = {
  maroon: ['#7a1f1f', '#4a1010'],
  navy: ['#12305a', '#0a1b36'],
  charcoal: ['#2e2e2e', '#121212'],
  forest: ['#1d5c3a', '#0d3320'],
  royal: ['#4b2a8a', '#2a1458'],
  teal: ['#0f6b6b', '#083f45'],
}

export const THEME_LABELS: Record<Exclude<AdTheme, 'custom'>, string> = {
  maroon: 'Maroon',
  navy: 'Navy',
  charcoal: 'Charcoal',
  forest: 'Forest',
  royal: 'Royal purple',
  teal: 'Teal',
}

/** The button colour each scheme uses when the ad does not pick its own (the website uses the same table). */
export const THEME_BUTTON: Record<Exclude<AdTheme, 'custom'>, string> = {
  maroon: '#e8751a',
  navy: '#f08a24',
  charcoal: '#e8751a',
  forest: '#f2b441',
  royal: '#e0457b',
  teal: '#f2b441',
}

export function defaultButtonColour(theme: AdTheme): string {
  return theme === 'custom' ? '#e8751a' : THEME_BUTTON[theme]
}

/** Button colour and a text colour that stays readable on it (dark on light buttons, white on dark ones). */
export function buttonColours(theme: AdTheme, ctaColor: string): { bg: string; fg: string } {
  const bg = /^#[0-9a-f]{6}$/i.test(ctaColor) ? ctaColor : defaultButtonColour(theme)
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(bg.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  return { bg, fg: 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.3 ? '#1a1209' : '#ffffff' }
}

export interface AdPreviewData {
  template: AdTemplate
  imageUrl: string | null
  headline: string
  subline: string
  ctaLabel: string
  hasLink: boolean
  theme: AdTheme
  bgFrom: string
  bgTo: string
  /** Empty = the scheme's default. */
  ctaColor: string
}

export function themeColours(theme: AdTheme, bgFrom: string, bgTo: string): [string, string] {
  if (theme === 'custom' && /^#[0-9a-f]{6}$/i.test(bgFrom) && /^#[0-9a-f]{6}$/i.test(bgTo)) return [bgFrom, bgTo]
  return THEME_COLOURS[theme === 'custom' ? 'maroon' : theme]
}

const clamp = (lines: number): CSSProperties => ({ display: '-webkit-box', WebkitBoxOrient: 'vertical', WebkitLineClamp: lines, overflow: 'hidden' })
const fade = (direction: string, solid: number): CSSProperties => {
  const mask = `linear-gradient(${direction}, #000 ${solid}%, transparent)`
  return { WebkitMaskImage: mask, maskImage: mask }
}

// Mirrors the website's own drawing of an ad (the same shapes, spacing and colours).
function Creative({ ad, size }: { ad: AdPreviewData; size: AdSlot }) {
  const { w, h } = SLOT_DIMS[size]
  const src = resolveUploadUrl(ad.imageUrl)

  if (ad.template === 'image') {
    return src ? (
      <div style={{ width: w, height: h, position: 'relative', overflow: 'hidden', background: '#201512' }}>
        <img src={src} alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', opacity: 0.5, filter: 'blur(24px)', transform: 'scale(1.1)' }} />
        <img src={src} alt="" style={{ position: 'relative', width: '100%', height: '100%', objectFit: 'contain' }} />
      </div>
    ) : (
      <div style={{ width: w, height: h, background: '#ebebeb', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#9e9e9e', fontSize: 14 }}>
        Upload the picture
      </div>
    )
  }

  const [from, to] = themeColours(ad.theme, ad.bgFrom, ad.bgTo)
  const cta = ad.ctaLabel.trim() || (ad.hasLink ? 'Learn more' : '')
  const tone = buttonColours(ad.theme, ad.ctaColor)
  const poster = size === 'rectangle'
  const wide = size === 'banner'

  const button = cta && (
    <span style={{ flexShrink: 0, background: tone.bg, color: tone.fg, fontWeight: 700, fontSize: wide ? 14 : 12, padding: wide ? '10px 24px' : '6px 16px', borderRadius: 999, whiteSpace: 'nowrap', boxShadow: '0 2px 6px rgba(0,0,0,.25)' }}>
      {cta} ›
    </span>
  )
  const headline = (fontSize: number) => (
    <p style={{ margin: 0, fontFamily: 'Georgia, "Times New Roman", serif', fontWeight: 700, fontSize, lineHeight: 1.2, textShadow: '0 1px 8px rgba(0,0,0,.35)', ...clamp(2) }}>
      {ad.headline || 'Your headline appears here'}
    </p>
  )

  return (
    <div style={{ width: w, height: h, position: 'relative', overflow: 'hidden', background: `linear-gradient(125deg, ${from}, ${to})`, color: '#fff' }}>
      {poster ? (
        <>
          {src && <img src={src} alt="" style={{ position: 'absolute', left: 0, top: 0, width: '100%', aspectRatio: '2 / 1', objectFit: 'cover', objectPosition: 'right', ...fade('to bottom', 70) }} />}
          <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: '0 20px 20px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, textAlign: 'center' }}>
            <span style={{ width: 40, height: 2, borderRadius: 2, background: tone.bg }} />
            {headline(21)}
            {ad.subline && <p style={{ margin: 0, fontSize: 13, lineHeight: 1.35, opacity: 0.82, ...clamp(src ? 2 : 5) }}>{ad.subline}</p>}
            {button}
          </div>
        </>
      ) : (
        <>
          {src && <img src={src} alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'right' }} />}
          {src && <span style={{ position: 'absolute', inset: 0, background: `linear-gradient(90deg, ${from} 0%, ${from}e6 36%, ${from}80 56%, ${from}00 76%)` }} />}
          <span style={{ position: 'absolute', inset: 8, borderRadius: 12, border: '1px solid rgba(255,255,255,.15)' }} />
          <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: src ? (wide ? '62%' : '70%') : '100%', padding: wide ? '0 40px' : '0 20px', display: 'flex', flexDirection: 'column', alignItems: 'flex-start', justifyContent: 'center', gap: wide ? 12 : 8 }}>
            {headline(wide ? 28 : 21)}
            {ad.subline && <p style={{ margin: 0, fontSize: wide ? 16 : 12, lineHeight: 1.35, opacity: 0.86, ...clamp(wide ? 3 : 2) }}>{ad.subline}</p>}
            {button}
          </div>
        </>
      )}
    </div>
  )
}

/** How the ad will look on the website, drawn at its real size and shrunk to fit the space it is given. */
export function AdPreview({ ad, size }: { ad: AdPreviewData; size: AdSlot }) {
  const { w, h } = SLOT_DIMS[size]
  const ref = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(1)

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const measure = () => setScale(Math.min(1, el.clientWidth / w))
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [w])

  return (
    <div ref={ref} style={{ width: '100%', maxWidth: w }}>
      <div style={{ position: 'relative', overflow: 'hidden', height: h * scale, borderRadius: 16, border: '1px solid #e0e0e0' }}>
        <div style={{ position: 'absolute', left: 0, top: 0, width: w, height: h, transform: `scale(${scale})`, transformOrigin: '0 0' }}>
          <Creative ad={ad} size={size} />
        </div>
      </div>
    </div>
  )
}
