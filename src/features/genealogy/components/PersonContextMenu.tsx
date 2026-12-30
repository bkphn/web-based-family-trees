import { useEffect, useRef } from 'react'

type PersonContextMenuProps = {
  x: number
  y: number
  onDeletePerson: () => void
  onClose: () => void
}

export default function PersonContextMenu({
  x,
  y,
  onDeletePerson,
  onClose,
}: PersonContextMenuProps) {
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const handlePointerDown = (event: PointerEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) {
        onClose()
      }
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose()
      }
    }

    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [onClose])

  return (
    <div
      ref={menuRef}
      role="menu"
      aria-label="Menu osoby"
      className="fixed z-50 min-w-44 rounded-lg border border-slate-200 bg-white p-1 shadow-xl"
      style={{
        left: Math.max(8, Math.min(x, window.innerWidth - 190)),
        top: Math.max(8, Math.min(y, window.innerHeight - 70)),
      }}
      onContextMenu={(event) => event.preventDefault()}
    >
      <button
        type="button"
        role="menuitem"
        className="w-full rounded-md px-3 py-2 text-left text-sm text-red-600 hover:bg-red-50"
        onClick={onDeletePerson}
      >
        Usuń osobę
      </button>
    </div>
  )
}