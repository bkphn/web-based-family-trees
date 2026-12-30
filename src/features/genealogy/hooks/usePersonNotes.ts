import { useEffect, useRef, useState } from 'react'
import type { Note } from '../../../types/tree'
import {
  createNote,
  deleteNote,
  getNotes,
  updateNote,
} from '../../../repositories/notes.repository'

// Kolejka jest wspólna dla profili, również gdy użytkownik zamknie profil
// w trakcie zapisywania i natychmiast go ponownie otworzy.
let writeQueue: Promise<void> = Promise.resolve()

function enqueueNoteWrite<T>(operation: () => Promise<T>): Promise<T> {
  const result = writeQueue.then(operation)
  writeQueue = result.then(() => undefined, () => undefined)
  return result
}

export type NoteDropPosition = 'before' | 'after'

function readStoredOrder(storageKey: string): number[] {
  try {
    const saved = localStorage.getItem(storageKey)
    const parsed: unknown = saved ? JSON.parse(saved) : null

    if (Array.isArray(parsed)) {
      return Array.from(new Set(parsed.filter(
        (id): id is number => typeof id === 'number' && Number.isInteger(id) && id > 0,
      )))
    }
  } catch {
    // Widok pozostaje dostępny także bez localStorage.
  }

  return []
}

function reconcileOrder(order: number[], notes: Note[]): number[] {
  const availableIds = new Set(notes.filter((note) => note.id > 0).map((note) => note.id))
  const result = Array.from(new Set(order.filter((id) => availableIds.has(id))))
  const included = new Set(result)

  for (const id of availableIds) {
    if (!included.has(id)) result.push(id)
  }

  return result
}

function orderNotes(notes: Note[], order: number[]): Note[] {
  const ranks = new Map(order.map((id, index) => [id, index]))

  return [...notes].sort((a, b) => {
    const pinnedOrder = Number(b.pinned) - Number(a.pinned)
    if (pinnedOrder !== 0) return pinnedOrder

    // Nowe, niezapisane karty pozostają nad pozostałymi nieprzypiętymi.
    if ((a.id < 0) !== (b.id < 0)) return a.id < 0 ? -1 : 1

    return (ranks.get(a.id) ?? Number.MAX_SAFE_INTEGER)
      - (ranks.get(b.id) ?? Number.MAX_SAFE_INTEGER)
  })
}

export function usePersonNotes(personId: number) {
  const storageKey = `family-trees:note-order:v1:${personId}`
  const [noteOrder, setNoteOrder] = useState<number[]>(() => readStoredOrder(storageKey))
  const [notes, setNotes] = useState<Note[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  // Ujemne identyfikatory istnieją wyłącznie w stanie aplikacji.
  const nextDraftId = useRef(-1)

  useEffect(() => {
    let active = true

    const load = async () => {
      try {
        await writeQueue
        const data = await getNotes()

        if (!active) return

        const personNotes = data
          .filter((note) => note.personId === personId)
          .map((note) => ({ ...note, pinned: Boolean(note.pinned) }))

        setNotes(personNotes)
        setNoteOrder((current) => reconcileOrder(current, personNotes))
      } catch (error) {
        if (active) {
          setLoadError(
            error instanceof Error ? error.message : 'Nie udało się wczytać notatek.',
          )
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    void load()

    return () => {
      active = false
    }
  }, [personId])

  useEffect(() => {
    if (loading || loadError) return

    try {
      localStorage.setItem(storageKey, JSON.stringify(noteOrder))
    } catch {
      // Kolejność nadal działa w pamięci, jeśli zapis lokalny jest niedostępny.
    }
  }, [storageKey, noteOrder, loading, loadError])

  const addDraft = () => {
    if (loading || loadError) return

    const draft: Note = {
      id: nextDraftId.current--,
      personId,
      text: '',
      pinned: false,
    }

    setNotes((current) => [draft, ...current])
  }

  const saveNote = async (id: number, text: string) => {
    const note = notes.find((candidate) => candidate.id === id)
    if (!note) return

    if (id < 0) {
      // Puste szkice nigdy nie trafiają do SQLite.
      if (!text.trim()) {
        setNotes((current) => current.filter((candidate) => candidate.id !== id))
        return
      }

      const newId = await enqueueNoteWrite(() =>
        createNote({
          text,
          personId,
          pinned: false,
        }),
      )

      setNotes((current) => current.map((candidate) =>
        candidate.id === id
          ? { ...candidate, id: newId, text }
          : candidate,
      ))

      setNoteOrder((current) => [newId, ...current.filter((savedId) => savedId !== newId)])
      return
    }

    if (!text.trim()) {
      throw new Error('Zapisana notatka nie może być pusta. Możesz ją usunąć.')
    }

    if (text === note.text) return

    await enqueueNoteWrite(() => updateNote(id, { text }))

    setNotes((current) => current.map((candidate) =>
      candidate.id === id ? { ...candidate, text } : candidate,
    ))
  }

  const togglePinned = async (id: number) => {
    const note = notes.find((candidate) => candidate.id === id)
    if (!note || id < 0) return

    const pinned = !note.pinned

    await enqueueNoteWrite(() => updateNote(id, { pinned }))

    setNotes((current) => current.map((candidate) =>
      candidate.id === id ? { ...candidate, pinned } : candidate,
    ))
  }

  const removeNote = async (id: number) => {
    if (id >= 0) {
      await enqueueNoteWrite(() => deleteNote(id))
    }

    setNotes((current) => current.filter((candidate) => candidate.id !== id))

    if (id > 0) {
      setNoteOrder((current) => current.filter((savedId) => savedId !== id))
    }
  }

  const reorderNote = (
    sourceId: number,
    targetId: number,
    position: NoteDropPosition,
  ) => {
    if (sourceId === targetId || sourceId < 1 || targetId < 1) return

    const source = notes.find((note) => note.id === sourceId)
    const target = notes.find((note) => note.id === targetId)

    // Przypięcie jest niezależne od przeciągania.
    if (!source || !target || source.pinned !== target.pinned) return

    setNoteOrder((current) => {
      const ids = orderNotes(notes, current)
        .filter((note) => note.id > 0)
        .map((note) => note.id)

      const next = ids.filter((id) => id !== sourceId)
      const targetIndex = next.indexOf(targetId)
      if (targetIndex === -1) return current

      next.splice(targetIndex + (position === 'after' ? 1 : 0), 0, sourceId)
      return next
    })
  }

  const orderedNotes = orderNotes(notes, noteOrder)

  return {
    notes: orderedNotes,
    loading,
    loadError,
    addDraft,
    saveNote,
    togglePinned,
    removeNote,
    reorderNote,
  }
}
