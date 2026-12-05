import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronDown, ChevronUp, Crown, Loader2, Star } from 'lucide-react'
import { fetchReferralTree } from '../../api/referrals'
import { apiErrorMessage, resolveUploadUrl } from '../../api/client'
import { formatDate } from '../../lib/format'
import type { ReferralNode } from '../../types/api'

/** How many cards a branch shows at first; the rest come with "Show more". */
const STEP = 12

/**
 * The referral tree, drawn like a family tree: a card on top, lines down to the people below it, and each card opens its own
 * branch (a big network is never loaded whole). `top` = whose tree (their card at the top); none = the whole tree, with the
 * main account at the top and everyone below it.
 */
export function ReferralTree({ top }: { top?: ReferralNode }) {
  const [loaded, setLoaded] = useState<ReferralNode[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const roots = top ? [top] : loaded

  useEffect(() => {
    if (top) return
    let cancelled = false
    fetchReferralTree()
      .then((rows) => !cancelled && setLoaded(rows))
      .catch((err) => !cancelled && setError(apiErrorMessage(err, 'Could not load the tree.')))
    return () => {
      cancelled = true
    }
  }, [top])

  if (error) return <p className="py-2 text-xs text-red-600">{error}</p>
  if (!roots) return <Waiting />
  if (!roots.length) return <p className="py-6 text-center text-sm text-muted">No referrals yet.</p>

  return (
    <div className="overflow-x-auto pb-4">
      <div className="org-tree mx-auto w-max min-w-full px-4 pt-4">
        <ul>
          {roots.map((node) => (
            <TreeNode key={node.id} node={node} startOpen />
          ))}
        </ul>
      </div>
    </div>
  )
}

function Waiting() {
  return (
    <p className="flex items-center justify-center gap-2 py-3 text-xs text-muted">
      <Loader2 size={12} className="animate-spin" /> Loading…
    </p>
  )
}

function TreeNode({ node, startOpen = false }: { node: ReferralNode; startOpen?: boolean }) {
  const [open, setOpen] = useState(startOpen && node.direct > 0)
  return (
    <li>
      <NodeCard node={node} open={open} onToggle={node.direct > 0 ? () => setOpen((v) => !v) : undefined} />
      {open && <Children parent={node.id} />}
    </li>
  )
}

/** The people one card brought in, a few at a time. */
function Children({ parent }: { parent: string }) {
  const [nodes, setNodes] = useState<ReferralNode[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [shown, setShown] = useState(STEP)

  useEffect(() => {
    let cancelled = false
    fetchReferralTree(parent)
      .then((rows) => !cancelled && setNodes(rows))
      .catch((err) => !cancelled && setError(apiErrorMessage(err, 'Could not load this branch.')))
    return () => {
      cancelled = true
    }
  }, [parent])

  if (error)
    return (
      <ul>
        <li>
          <p className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-600">{error}</p>
        </li>
      </ul>
    )
  if (!nodes)
    return (
      <ul>
        <li>
          <Waiting />
        </li>
      </ul>
    )
  if (!nodes.length) return null

  const rest = nodes.length - shown
  return (
    <ul>
      {nodes.slice(0, shown).map((node) => (
        <TreeNode key={node.id} node={node} />
      ))}
      {rest > 0 && (
        <li>
          <button
            type="button"
            onClick={() => setShown((n) => n + STEP)}
            className="flex h-[118px] w-[150px] flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-[#e0b94f] bg-[#fffaf0] text-[13px] font-semibold text-orange hover:bg-[#fff1d8]"
          >
            +{rest.toLocaleString('en-IN')} more
            <span className="text-[11px] font-normal text-muted">Show {Math.min(rest, STEP)} more</span>
          </button>
        </li>
      )}
    </ul>
  )
}

function NodeCard({ node, open, onToggle }: { node: ReferralNode; open: boolean; onToggle?: () => void }) {
  const main = node.isMain
  return (
    <div
      className={`relative flex w-[190px] flex-col items-center gap-1 rounded-xl border bg-white px-3 pb-2.5 pt-3 text-center shadow-sm ${
        main ? 'border-2 border-[#6b1f1f] bg-gradient-to-b from-[#fff6dc] to-white' : 'border-card-border-alt'
      }`}
    >
      {main && (
        <span className="absolute -top-2.5 z-10 flex items-center gap-1 whitespace-nowrap rounded-full bg-[#6b1f1f] px-2 py-0.5 text-[10px] font-bold text-[#ffe9b0] shadow-sm">
          <Crown size={10} /> Main account
        </span>
      )}
      {node.photoUrl ? (
        <img src={resolveUploadUrl(node.photoUrl) ?? undefined} alt="" loading="lazy" className="size-11 rounded-full object-cover ring-2 ring-[#f0dcae]" />
      ) : (
        <span className="flex size-11 items-center justify-center rounded-full bg-[#fde9c8] text-sm font-bold text-maroon ring-2 ring-[#f0dcae]">
          {node.name.trim().charAt(0).toUpperCase()}
        </span>
      )}
      <Link to={`/referrals/${node.id}`} className="w-full truncate text-[13px] font-bold text-heading hover:text-orange" title={node.name}>
        {node.name}
      </Link>
      <span className="flex flex-wrap justify-center gap-1">
        {node.isMember && <span className="rounded bg-orange/10 px-1.5 text-[10px] font-semibold text-orange">Member</span>}
        {node.viaCode === false && !main && (
          <span className="rounded bg-[#eef0f3] px-1.5 text-[10px] font-semibold text-[#4b5563]" title="Joined without a referral code, so they sit under the main account">
            Joined directly
          </span>
        )}
      </span>
      {node.points !== undefined && (
        <span className="flex items-center gap-1 text-[12px] font-bold text-maroon">
          <Star size={11} className="fill-[#e0b94f] text-[#e0b94f]" />
          {node.points.toLocaleString('en-IN')} points
        </span>
      )}
      <span className="text-[11px] text-body">
        {node.direct} below · {node.network} in network
      </span>
      {!main && node.joinedAt && <span className="text-[10px] text-muted">Joined {formatDate(node.joinedAt)}</span>}
      {onToggle && (
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          className="mt-1 flex items-center gap-1 rounded-full bg-[#fff1d8] px-2.5 py-0.5 text-[11px] font-semibold text-orange hover:bg-[#ffe6b8]"
        >
          {open ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
          {open ? 'Hide' : `Show ${node.direct}`}
        </button>
      )}
    </div>
  )
}
