/**
 * The temple artwork of the website's mandir banners, drawn in lines: a mandala that turns slowly, temple domes with
 * flags, temple bells that sway on their cords and specks of light that drift up. "hero" is for a dark banner (gold lines);
 * "page" is the faint version that sits behind every admin page. It is decoration only, and holds still for anyone who
 * asks their device for less motion.
 */
export function TempleArt({ variant = 'page', className = '', style }: { variant?: 'hero' | 'page'; className?: string; style?: React.CSSProperties }) {
  const hero = variant === 'hero'
  const line = hero ? 'rgba(244, 199, 125, 0.42)' : 'rgba(107, 31, 31, 0.10)'
  const fill = hero ? 'rgba(200, 98, 40, 0.30)' : 'rgba(232, 119, 34, 0.06)'
  const dot = hero ? 'rgba(255, 214, 140, 0.75)' : 'rgba(184, 134, 11, 0.35)'
  const petals = Array.from({ length: 12 }, (_, i) => i * 30)
  return (
    <div aria-hidden className={`pointer-events-none overflow-hidden ${className}`} style={style}>
      {/* the mandala */}
      <svg
        viewBox="-200 -200 400 400"
        className={`sj-turn absolute ${hero ? '-top-24 right-[4%] size-[340px] sm:size-[420px]' : '-right-40 -bottom-48 size-[720px]'}`}
      >
        {/* every line meets the next: each ring of petals stands on a circle and touches the circle above with its tip */}
        <g fill="none" stroke={line} strokeWidth={hero ? 1.2 : 1.4} strokeLinejoin="round">
          <circle r="26" />
          <circle r="40" />
          {petals.map((a) => (
            <path key={a} d="M-10.35 -38.64 Q-26 -66 0 -96 Q26 -66 10.35 -38.64" transform={`rotate(${a})`} />
          ))}
          <circle r="96" />
          {petals.map((a) => (
            <path key={`o${a}`} d="M-24.85 -92.73 Q-58 -128 0 -170 Q58 -128 24.85 -92.73" transform={`rotate(${a + 15})`} />
          ))}
          {petals.map((a) => (
            <path key={`v${a}`} d="M0 -96 L0 -150" transform={`rotate(${a + 15})`} />
          ))}
          <circle r="170" />
          <circle r="184" strokeDasharray="0 9.63" strokeLinecap="round" strokeWidth={hero ? 2.4 : 2.6} />
        </g>
        <g fill={line}>
          {petals.map((a) => (
            <circle key={`d${a}`} cy="-170" r="3" transform={`rotate(${a + 15})`} />
          ))}
        </g>
      </svg>
      {/* temple domes with flags */}
      <svg viewBox="0 0 600 220" preserveAspectRatio="xMaxYMax meet" className={`absolute right-0 bottom-0 ${hero ? 'h-[78%] w-[62%]' : 'h-[300px] w-[640px] max-w-[60vw]'}`}>
        <g fill={fill}>
          <path d="M300 220 V140 C300 90 350 70 370 30 C390 70 440 90 440 140 V220 Z" />
          <path d="M455 220 V175 C455 150 480 140 492 118 C504 140 530 150 530 175 V220 Z" />
          <path d="M210 220 V185 C210 166 228 158 238 142 C248 158 266 166 266 185 V220 Z" />
        </g>
        <g stroke={line} strokeWidth="1.5" fill={fill}>
          <path d="M370 30 V2" fill="none" />
          <path d="M370 2 L396 9 L370 16 Z" className="sj-flag" />
          <path d="M492 118 V96" fill="none" />
          <path d="M492 96 L512 102 L492 108 Z" className="sj-flag" />
        </g>
      </svg>
      {/* bells on their cords */}
      {(hero ? [['58%', 46], ['88%', 30]] : [['72%', 60], ['91%', 38]]).map(([left, cord]) => (
        <svg key={left} viewBox={`0 0 26 ${Number(cord) + 34}`} width="22" height={Number(cord) + 30} className="sj-sway absolute top-0" style={{ left: String(left) }}>
          <path d={`M13 0 V${cord}`} stroke={hero ? '#f4c77d' : 'rgba(184,134,11,0.45)'} strokeWidth="1.4" strokeDasharray="4 3" />
          <g transform={`translate(13 ${cord})`} fill={hero ? '#f4c77d' : 'rgba(184,134,11,0.45)'}>
            <circle r="3" />
            <path d="M-3 2 C -9 6 -7 16 -11 22 H11 C 7 16 9 6 3 2 Z" />
            <circle cy="25" r="3" />
          </g>
        </svg>
      ))}
      {/* specks of light drifting up */}
      {SPECKS.map(([left, top, size, delay], i) => (
        <span
          key={i}
          className="sj-drift absolute rounded-full"
          style={{ left: `${left}%`, top: `${top}%`, width: size, height: size, background: dot, animationDelay: `${delay}s` }}
        />
      ))}
    </div>
  )
}

/** [left %, top %, size px, delay s] */
const SPECKS: [number, number, number, number][] = [
  [12, 70, 5, 0],
  [24, 40, 3, 2.4],
  [38, 82, 4, 1.1],
  [52, 30, 3, 3.6],
  [63, 64, 5, 0.6],
  [74, 22, 3, 2],
  [84, 76, 4, 4.2],
  [92, 46, 3, 1.6],
]
