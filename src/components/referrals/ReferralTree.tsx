import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronRight, Loader2 } from 'lucide-react'
import { fetchReferralTree } from '../../api/referrals'
import { apiErrorMessage, resolveUploadUrl } from '../../api/client'
import { formatDate } from '../../lib/format'
import type { ReferralNode } from '../../types/api'

/**
 * The referral tree, opened one branch at a time (a big network is never loaded whole). `root` = whose tree; none = the
 * people at the top of the whole tree.
 */
export function ReferralTree({ root }: { root?: string }) {
  return <Branch parent={root} depth={0} />
}

function Branch({ parent, depth }: { parent?: string; depth: number }) {
  const [nodes, setNodes] = useState<ReferralNode[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    fetchReferralTree(parent)
      .then((rows) => !cancelled && setNodes(rows))
      .catch((err) => !cancelled && setError(apiErrorMessage(err, 'Could not load this branch.')))
    return () => {
      cancelled = true
    }
  }, [parent])

  if (error) return <p className="py-2 pl-2 text-xs text-red-600">{error}</p>
  if (!nodes)
    return (
      <p className="flex items-center gap-2 py-2 pl-2 text-xs text-muted">
        <Loader2 size={12} className="animate-spin" /> Loading…
      </p>
    )
  if (!nodes.length) return <p className="py-2 pl-2 text-xs text-muted">{depth === 0 ? 'No referrals yet.' : 'Nobody yet.'}</p>

  return (
    <ul className={depth ? 'ml-5 border-l border-card-border-alt pl-3' : ''}>
      {nodes.map((node) => (
        <Node key={node.id} node={node} depth={depth} />
      ))}
    </ul>
  )
}

function Node({ node, depth }: { node: ReferralNode; depth: number }) {
  const [open, setOpen] = useState(false)
  return (
    <li className="py-1">
      <div className="flex items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-search-bg">
        <button
          type="button"
          disabled={!node.direct}
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-label={open ? `Close ${node.name}'s branch` : `Open ${node.name}'s branch`}
          className="flex size-5 shrink-0 items-center justify-center rounded text-muted disabled:opacity-0"
        >
          <ChevronRight size={14} className={`transition-transform ${open ? 'rotate-90' : ''}`} />
        </button>
        {node.photoUrl ? (
          <img src={resolveUploadUrl(node.photoUrl) ?? undefined} alt="" className="size-7 shrink-0 rounded-full object-cover" />
        ) : (
          <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-[#fde9c8] text-[11px] font-bold text-maroon">
            {node.name.trim().charAt(0).toUpperCase()}
          </span>
        )}
        <Link to={`/referrals/${node.id}`} className="min-w-0 flex-1 truncate text-[13px] font-semibold text-heading hover:text-orange">
          {node.name}
          {node.isMember && <span className="ml-1.5 rounded bg-orange/10 px-1.5 text-[10px] font-semibold text-orange">Member</span>}
        </Link>
        <span className="hidden text-[11px] text-muted sm:inline">{node.location}</span>
        <span className="w-[150px] shrink-0 text-right text-[11px] text-body">
          {node.direct} direct · {node.network} in network
        </span>
        <span className="hidden w-[90px] shrink-0 text-right text-[11px] text-muted md:inline">{formatDate(node.joinedAt)}</span>
      </div>
      {open && <Branch parent={node.id} depth={depth + 1} />}
    </li>
  )
}
