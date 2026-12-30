import { useEffect, useRef } from 'react'

type PhotoContextMenuProps = {
  x: number
  y: number
  pinned: boolean
  isPrimary: boolean
  busy: boolean
  onClose: () => void
  onSetPrimary: () => void
  onTogglePinned: () => void
  onEditDescription: () => void
  onDelete: () => void
}

export default function PhotoContextMenu({ x, y, pinned, isPrimary, busy, onClose, onSetPrimary, onTogglePinned, onEditDescription, onDelete }: PhotoContextMenuProps) {
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const outside = (event: PointerEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) onClose()
    }
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        onClose()
      }
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', escape, true)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', escape, true)
    }
  }, [onClose])

  const buttonClass = 'block w-full rounded-md px-3 py-2 text-left text-sm hover:bg-slate-100 disabled:opacity-40'
  const act = (action: () => void) => {
    onClose()
    action()
  }

  return (
    <div
      ref={menuRef}
      role="menu"
      aria-label="Menu zdjęcia"
      className="fixed z-[65] w-60 rounded-lg border border-slate-200 bg-white p-1 text-slate-900 shadow-xl"
      style={{ left: Math.max(8, Math.min(x, window.innerWidth - 248)), top: Math.max(8, Math.min(y, window.innerHeight - 170)) }}
      onContextMenu={(event) => { event.preventDefault(); event.stopPropagation() }}
    >
      <button type="button" role="menuitem" disabled={busy} className={buttonClass} onClick={() => act(onSetPrimary)}>
        {isPrimary ? 'Usuń jako zdjęcie profilowe' : 'Ustaw jako zdjęcie profilowe'}
      </button>
      <button type="button" role="menuitem" disabled={busy} className={buttonClass} onClick={() => act(onTogglePinned)}>{pinned ? 'Odepnij' : 'Przypnij'}</button>
      <button type="button" role="menuitem" disabled={busy} className={buttonClass} onClick={() => act(onEditDescription)}>Edytuj opis</button>
      <button type="button" role="menuitem" disabled={busy} className={`${buttonClass} text-red-600`} onClick={() => act(onDelete)}>Usuń zdjęcie z galerii</button>
    </div>
  )
}
