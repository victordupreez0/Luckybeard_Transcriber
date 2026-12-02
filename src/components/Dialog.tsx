import { useEffect, useRef } from 'react'
import { Icon } from './Icon'

// The native <dialog> gives focus trapping, Escape to close and the
// backdrop for free; this only syncs it with React state.
export function Dialog(props: { open: boolean; onClose: () => void; title: string; description?: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = ref.current
    if (props.open && !dialog?.open) {
      dialog?.showModal()
      dialog?.querySelector('input')?.focus() // start typing straight away, not on the close button
    }
    if (!props.open && dialog?.open) dialog.close()
  }, [props.open])

  return (
    <dialog
      ref={ref}
      onClose={props.onClose}
      onClick={(e) => e.target === ref.current && props.onClose()} // click on the backdrop
      aria-labelledby="dialog-title"
      className="m-auto w-[min(32rem,calc(100vw-2rem))] rounded-2xl border border-rule bg-card p-0 text-ink shadow-2xl backdrop:bg-ink/25 backdrop:backdrop-blur-[2px] open:animate-rise"
    >
      <div className="p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="dialog-title" className="text-lg">{props.title}</h2>
            {props.description && <p className="mt-1 text-sm text-ink-soft">{props.description}</p>}
          </div>
          <button type="button" aria-label="Close" onClick={props.onClose} className="btn-icon -mt-1 -mr-2">
            <Icon name="x" />
          </button>
        </div>
        <div className="mt-5">{props.children}</div>
      </div>
    </dialog>
  )
}
