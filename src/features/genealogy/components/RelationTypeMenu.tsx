import { useEffect, useRef } from 'react'
import RelationTypePreview from './RelationTypePreview'
import type { RelationType, TreeRelation } from '../../../types/tree'
import type { RelationMenuState } from '../hooks/useRelationEditor'

type RelationTypeMenuProps = {
  menu: RelationMenuState
  relation: TreeRelation
  onClose: () => void
  onChoose: (type: RelationType) => void
  onOpenTypes: () => void
  onDelete: () => void
  onEditType: (type: RelationType) => void
  onCreateType: () => void
}

export default function RelationTypeMenu({ menu, relation, onClose, onChoose, onOpenTypes, onDelete, onEditType, onCreateType }: RelationTypeMenuProps) {
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const handlePointerDown = (event: PointerEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) onClose()
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [onClose])

  const maxHeight = Math.min(320, window.innerHeight - 16)
  const height = menu.mode === 'context' ? 84 : Math.min(maxHeight, Math.max(70, ((menu.types?.length ?? 1) + 1) * 40 + 10))
  const buttonClass = 'flex w-full items-center gap-3 rounded-md px-3 py-2 text-left text-sm text-slate-800 hover:bg-slate-100'

  return (
    <div
      ref={menuRef}
      role="menu"
      aria-label={menu.mode === 'types' ? 'Wybierz typ relacji' : 'Menu relacji'}
      className="fixed z-50 w-64 overflow-y-auto rounded-lg border border-slate-200 bg-white p-1 shadow-xl"
      style={{
        left: Math.max(8, Math.min(menu.x, window.innerWidth - 264)),
        top: Math.max(8, Math.min(menu.y, window.innerHeight - height - 8)),
        maxHeight,
      }}
      onContextMenu={(event) => event.preventDefault()}
    >
      {menu.mode === 'context' ? (
        <>
          <button type="button" role="menuitem" className={buttonClass} onClick={onOpenTypes}>{menu.relationIds.length > 1 ? 'Zmień typ obu relacji' : 'Zmień typ relacji'}</button>
          <button type="button" role="menuitem" className={`${buttonClass} text-red-600`} onClick={onDelete}>{menu.relationIds.length > 1 ? 'Usuń obie relacje' : 'Usuń relację'}</button>
        </>
      ) : menu.error ? (
        <p role="alert" className="p-2 text-sm text-red-600">{menu.error}</p>
      ) : !menu.types ? (
        <p role="status" className="p-2 text-sm text-slate-500">Wczytywanie typów…</p>
      ) : (
        <>
          {menu.types.map((type) => (
            <button
              key={type.id}
              type="button"
              role="menuitemradio"
              aria-checked={relation.type.id === type.id}
              className={buttonClass}
              title="Kliknij prawym przyciskiem, aby edytować typ"
              onClick={() => onChoose(type)}
              onContextMenu={(event) => {
                event.preventDefault()
                event.stopPropagation()
                onEditType(type)
              }}
            >
              <RelationTypePreview type={type} />
              <span className="min-w-0 flex-1 break-words">{type.name}</span>
              {relation.type.id === type.id && <span aria-hidden="true" className="shrink-0 text-slate-600">✓</span>}
            </button>
          ))}
          <div className="sticky bottom-0 border-t border-slate-200 bg-white pt-1">
            <button type="button" role="menuitem" className={buttonClass} onClick={onCreateType}>
              <span aria-hidden="true" className="flex w-14 shrink-0 justify-center text-lg leading-none">+</span>
              Dodaj typ relacji
            </button>
          </div>
        </>
      )}
    </div>
  )
}
