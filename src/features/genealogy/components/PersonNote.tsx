import { useCallback, useEffect, useRef, useState } from 'react'
import type { Note } from '../../../types/tree'
import NoteContextMenu from './NoteContextMenu'
import type { NoteDropPosition } from '../hooks/usePersonNotes'

const NOTE_DRAG_TYPE = 'application/x-family-tree-note'

type PersonNoteProps = {
  note: Note
  onSave: (id: number, text: string) => Promise<void>
  onTogglePinned: (id: number) => Promise<void>
  onDelete: (id: number) => Promise<void>
  dragging: boolean
  canDrop: boolean
  onDragStart: (id: number) => void
  onDragEnd: () => void
  onDrop: (id: number, position: NoteDropPosition) => void
}

export default function PersonNote({
  note,
  onSave,
  onTogglePinned,
  onDelete,
  dragging,
  canDrop,
  onDragStart,
  onDragEnd,
  onDrop,
}: PersonNoteProps) {
  const isDraft = note.id < 0
  const [editing, setEditing] = useState(isDraft)
  const [text, setText] = useState(note.text)
  const [saving, setSaving] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [menuPosition, setMenuPosition] = useState<{ x: number; y: number } | null>(null)

  const [dropPosition, setDropPosition] = useState<NoteDropPosition | null>(null)
  const cardRef = useRef<HTMLElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const savingRef = useRef(false)
  const actionRef = useRef(false)
  const cancelledEdit = useRef(false)

  const finishEdit = useCallback(async () => {
    if (!editing || cancelledEdit.current || savingRef.current) return

    // Odczytujemy aktualną wartość również wtedy, gdy kliknięcie poza
    // profilem rozpocznie jego zamykanie przed zdarzeniem onBlur.
    const nextText = textareaRef.current?.value ?? text

    if (!isDraft && nextText === note.text) {
      setEditing(false)
      return
    }

    savingRef.current = true
    setSaving(true)
    setError(null)

    try {
      await onSave(note.id, nextText)
      setEditing(false)
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : 'Nie udało się zapisać notatki.',
      )
    } finally {
      savingRef.current = false
      setSaving(false)
    }
  }, [editing, isDraft, note.id, note.text, onSave, text])

  useEffect(() => {
    if (!editing) return

    const handleOutsidePointerDown = (event: PointerEvent) => {
      if (!(event.target instanceof Node)) return
      // Kliknięcie wewnątrz karty, np. kosza, nie powinno zapisywać notatki.
      if (cardRef.current?.contains(event.target)) return

      // W fazie capture rozpoczynamy zapis przed zamknięciem profilu.
      void finishEdit()
    }

    document.addEventListener('pointerdown', handleOutsidePointerDown, true)

    return () => {
      document.removeEventListener('pointerdown', handleOutsidePointerDown, true)
    }
  }, [editing, finishEdit])

  const performAction = async (action: () => Promise<void>) => {
    if (actionRef.current) return false

    actionRef.current = true
    setBusy(true)
    setError(null)

    try {
      await action()
      return true
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : 'Nie udało się wykonać operacji na notatce.',
      )
      return false
    } finally {
      actionRef.current = false
      setBusy(false)
    }
  }

  const beginEdit = () => {
    if (savingRef.current || actionRef.current) return
    cancelledEdit.current = false
    setText(note.text)
    setError(null)
    setEditing(true)
  }

  const cancelEdit = () => {
    if (savingRef.current) return
    cancelledEdit.current = true

    if (isDraft) {
      void performAction(() => onDelete(note.id)).then((deleted) => {
        if (!deleted) cancelledEdit.current = false
      })
    } else {
      setText(note.text)
      setError(null)
      setEditing(false)
    }
  }

  const handleDelete = () => {
    if (savingRef.current) return
    setMenuPosition(null)
    cancelledEdit.current = true
    void performAction(() => onDelete(note.id)).then((deleted) => {
      if (!deleted) cancelledEdit.current = false
    })
  }

  const canDrag = !isDraft && !editing && !saving && !busy

  return (
    <article
      ref={cardRef}
      draggable={canDrag}
      className={`relative min-h-28 rounded-[22px] bg-white px-5 py-4 text-sm text-slate-900 ${dragging ? 'opacity-50' : ''}`}
      onBlur={(event) => {
        if (event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget)) return
        void finishEdit()
      }}
      onDragStart={(event) => {
        if (!canDrag || (
          event.target instanceof Element
          && event.target.closest('[data-note-action]')
        )) {
          event.preventDefault()
          return
        }

        event.stopPropagation()
        event.dataTransfer.effectAllowed = 'move'
        event.dataTransfer.setData(NOTE_DRAG_TYPE, String(note.id))
        onDragStart(note.id)
      }}
      onDragOver={(event) => {
        if (!event.dataTransfer.types.includes(NOTE_DRAG_TYPE)) return

        event.preventDefault()
        event.stopPropagation()

        if (!canDrop || editing || saving || busy) {
          event.dataTransfer.dropEffect = 'none'
          setDropPosition(null)
          return
        }

        event.dataTransfer.dropEffect = 'move'
        const rect = event.currentTarget.getBoundingClientRect()
        setDropPosition(event.clientY < rect.top + rect.height / 2 ? 'before' : 'after')
      }}
      onDragLeave={(event) => {
        if (event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget)) return

        setDropPosition(null)
      }}
      onDrop={(event) => {
        if (!event.dataTransfer.types.includes(NOTE_DRAG_TYPE)) return

        event.preventDefault()
        event.stopPropagation()

        const rect = event.currentTarget.getBoundingClientRect()
        const position = event.clientY < rect.top + rect.height / 2 ? 'before' : 'after'
        setDropPosition(null)

        if (canDrop && !editing && !saving && !busy) {
          onDrop(note.id, position)
        }
      }}
      onDragEnd={(event) => {
        event.stopPropagation()
        setDropPosition(null)
        onDragEnd()
      }}
      onContextMenu={(event) => {
        // Podczas pisania zachowujemy systemowe menu kopiowania i wklejania.
        if (event.target instanceof HTMLTextAreaElement) return

        event.preventDefault()
        event.stopPropagation()
        setMenuPosition({ x: event.clientX, y: event.clientY })
      }}
    >
      {canDrop && dropPosition && (
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-x-2 z-10 h-1 rounded-full bg-blue-500 ${dropPosition === 'before' ? '-top-2' : '-bottom-2'}`}
        />
      )}

      {canDrag && (
        <span
          aria-hidden="true"
          title="Przeciągnij, aby zmienić kolejność"
          className="absolute left-0 top-1/2 flex w-5 -translate-y-1/2 cursor-grab select-none items-center justify-center leading-none text-slate-400"
        >
          ⠿
        </span>
      )}

      {!isDraft && (
        <button
          type="button"
          data-note-action="true"
          aria-pressed={note.pinned}
          aria-label={note.pinned ? 'Odepnij notatkę' : 'Przypnij notatkę'}
          title={note.pinned ? 'Odepnij notatkę' : 'Przypnij notatkę'}
          disabled={busy || saving}
          className={`absolute right-3 top-3 rounded-md border-none bg-transparent p-1.5 hover:bg-slate-100 disabled:opacity-40 ${note.pinned ? '' : 'grayscale opacity-40 hover:opacity-100'}`}
          onClick={() => void performAction(() => onTogglePinned(note.id))}
        >
          📌
        </button>
      )}

      <div className={isDraft ? '' : 'pr-8'}>
        {editing ? (
          <textarea
            autoFocus
            ref={textareaRef}
            aria-label="Treść notatki"
            placeholder="Treść nowej notatki…"
            value={text}
            readOnly={saving || busy}
            rows={3}
            className="block min-h-20 w-full resize-y rounded-md border-none bg-transparent p-0 text-sm leading-relaxed text-slate-900 outline-none placeholder:text-slate-400"
            onChange={(event) => {
              setText(event.target.value)
              setError(null)
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault()
                event.stopPropagation()
                void finishEdit()
                return
              }

              if (event.key === 'Escape') {
                event.preventDefault()
                event.stopPropagation()
                cancelEdit()
              }
            }}
          />
        ) : (
          <button
            type="button"
            onClick={beginEdit}
            title="Kliknij, aby edytować; przeciągnij, aby zmienić kolejność"
            className="block min-h-20 w-full cursor-grab whitespace-pre-wrap break-words rounded border-none bg-transparent p-0 text-left text-sm leading-relaxed active:cursor-grabbing focus-visible:outline-2 focus-visible:outline-slate-400"
          >
            {note.text}
          </button>
        )}
      </div>

      {editing && (
        <div className="mt-2 flex justify-end">
          <button
            type="button"
            data-note-action="true"
            aria-label="Usuń notatkę"
            title="Usuń notatkę"
            disabled={saving || busy}
            className="rounded-md border-none bg-transparent p-1.5 text-lg text-slate-500 hover:bg-red-50 hover:text-red-600 disabled:opacity-40"
            onPointerDown={(event) => {
              if (event.button === 0) event.preventDefault()
            }}
            onClick={handleDelete}
          >
            🗑
          </button>
        </div>
      )}

      {saving && <p role="status" className="mt-1 text-xs text-slate-400">Zapisywanie…</p>}
      {error && <p role="alert" className="mt-1 text-xs text-red-600">{error}</p>}

      {menuPosition && (
        <NoteContextMenu
          x={menuPosition.x}
          y={menuPosition.y}
          onClose={() => setMenuPosition(null)}
          disabled={saving || busy}
          onDelete={handleDelete}
        />
      )}
    </article>
  )
}