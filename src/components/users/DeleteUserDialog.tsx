import { Trash2 } from 'lucide-react'

interface DeleteUserDialogProps {
  userName: string
  /** For "Delete selected": how many accounts will go. Leave out for one person. */
  count?: number
  isDeleting: boolean
  onConfirm: () => void
  onCancel: () => void
}

export function DeleteUserDialog({ userName, count, isDeleting, onConfirm, onCancel }: DeleteUserDialogProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="flex w-full max-w-md flex-col gap-5 rounded-2xl bg-white p-6 shadow-xl">
        <div className="flex items-center gap-3.5">
          <div className="flex size-11 shrink-0 items-center justify-center rounded-full bg-[#fdf2f2]">
            <Trash2 size={20} className="text-[#ef4444]" />
          </div>
          <p className="font-display text-xl font-bold text-maroon">{count ? `Delete ${count} users?` : 'Delete User?'}</p>
        </div>

        <p className="text-sm leading-relaxed text-heading">
          {count
            ? `Are you sure you want to delete these ${count} accounts (${userName})?`
            : <>Are you sure you want to delete user &quot;{userName}&quot;?</>}{' '}
          They are signed out straight away on every device, removed from users and teams, and moved to the Deleted users tab (someone with a team post is also kept, with that post, in Deleted designated members). Their payments and points history are kept. This action cannot be undone.
        </p>

        <div className="flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={isDeleting}
            className="rounded-lg border border-header-border bg-white px-5 py-2.5 text-[13px] font-semibold text-heading transition-colors hover:bg-search-bg disabled:opacity-60"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isDeleting}
            className="rounded-lg bg-[#ef4444] px-5 py-2.5 text-[13px] font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
          >
            {isDeleting ? 'Deleting…' : count ? `Delete ${count} users` : 'Delete User'}
          </button>
        </div>
      </div>
    </div>
  )
}
