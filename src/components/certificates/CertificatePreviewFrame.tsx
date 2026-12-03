import { useEffect, useRef, useState } from 'react'
import { ExternalLink, Loader2 } from 'lucide-react'
import { siteAddress } from '../../api/certificates'

/**
 * Shows a certificate (or a made-up one, for a type or template not saved yet) exactly as the website draws it: the website's
 * own preview page is opened in a frame and told what to draw, so the panel never keeps a second copy of the drawing code.
 */
export function CertificatePreviewFrame({ siteUrl, certificate, lang }: { siteUrl: string; certificate: unknown; lang: string }) {
  const frame = useRef<HTMLIFrameElement>(null)
  const [ready, setReady] = useState(false)
  const [slow, setSlow] = useState(false)
  const origin = siteAddress(siteUrl)
  const src = `${origin}/certificate-preview`

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== new URL(src).origin) return
      if ((event.data as { type?: string })?.type === 'sj-certificate-preview-ready') setReady(true)
    }
    window.addEventListener('message', onMessage)
    const timer = window.setTimeout(() => setSlow(true), 12000)
    return () => {
      window.removeEventListener('message', onMessage)
      window.clearTimeout(timer)
    }
  }, [src])

  // sends what to draw whenever it changes, a moment after typing stops
  useEffect(() => {
    if (!ready) return
    const timer = window.setTimeout(() => {
      frame.current?.contentWindow?.postMessage({ type: 'sj-certificate-preview', certificate, lang }, new URL(src).origin)
    }, 250)
    return () => window.clearTimeout(timer)
  }, [ready, certificate, lang, src])

  return (
    <div className="flex flex-col gap-1.5">
      <div className="relative aspect-[3508/2480] w-full overflow-hidden rounded-lg border border-card-border-alt bg-white">
        <iframe ref={frame} src={src} title="Certificate preview" className="absolute inset-0 h-full w-full" />
        {!ready && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-white px-6 text-center text-[12px] text-muted">
            <Loader2 size={18} className="animate-spin text-orange" />
            {slow ? `The preview comes from the website (${origin}). Check that it is running and has the latest version.` : 'Opening the preview…'}
          </div>
        )}
      </div>
      <a href={src} target="_blank" rel="noreferrer" className="flex w-fit items-center gap-1 text-[11px] text-muted hover:text-orange">
        Drawn by the website <ExternalLink size={11} />
      </a>
    </div>
  )
}
