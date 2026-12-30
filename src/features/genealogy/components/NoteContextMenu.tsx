import { useEffect, useRef } from 'react'

type NoteContextMenuProps = {
  x: number
  y: number
  disabled?: boolean
  onDelete: () => void
  onClose: () => void
}

export default function NoteContextMenu({
  x,
  y,
  disabled,
  onDelete,
  onClose,
}: NoteContextMenuProps) {
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const handlePointerDown = (event: PointerEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) {
        onClose()
      }
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        onClose()
      }
    }

    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown, true)

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown, true)
    }
  }, [onClose])

  return (
    <div
      ref={menuRef}
      role="menu"
      aria-label="Menu notatki"
      className="fixed z-[60] min-w-44 rounded-lg border border-slate-200 bg-white p-1 shadow-xl"
      style={{
        left: Math.max(8, Math.min(x, window.innerWidth - 190)),
        top: Math.max(8, Math.min(y, window.innerHeight - 70)),
      }}
      onContextMenu={(event) => {
        event.preventDefault()
        event.stopPropagation()
      }}
    >
      <button
        type="button"
        role="menuitem"
        disabled={disabled}
        className="w-full rounded-md bg-white px-3 py-2 text-left text-sm text-red-600 hover:bg-red-50 disabled:opacity-40"
        onClick={onDelete}
      >
        Usuń notatkę
      </button>
    </div>
  )
}
