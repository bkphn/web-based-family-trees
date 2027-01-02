import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { Person, Photo, TreePerson } from '../../../types/tree'
import { usePersonNotes } from '../hooks/usePersonNotes'
import PersonNote from './PersonNote'
import { usePersonPhotos } from '../hooks/usePersonPhotos'
import PersonGallery from './PersonGallery'
import PhotoPicker from './PhotoPicker'
import PhotoViewer from './PhotoViewer'

export type PersonEditData = Pick<
  Person,
  'name' | 'surname' | 'birthSurname' | 'birthDate' | 'deathDate' | 'sex'
>

type PersonProfilePanelProps = {
  person: TreePerson
  photoUrl?: string
  onSave: (data: PersonEditData) => Promise<void>
  onClose: () => void
  // Dane te zostaną przekazane przez App po podłączeniu kolejnych repozytoriów.
  groups?: ReactNode
  onPrimaryPhotoChange: (photo: Photo | null) => void
}

type Tab = 'notes' | 'photos'

function toInputDate(value: string | null): string {
  if (!value) return ''

  if (/^\d{2}\.\d{2}\.\d{4}$/.test(value)) {
    return value.split('.').reverse().join('-')
  }

  return value
}

function toDatabaseDate(value: string | null): string | null {
  if (!value) return null

  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return value.split('-').reverse().join('.')
  }

  return value
}

export default function PersonProfilePanel({
  person,
  photoUrl,
  onSave,
  onClose,
  groups,
  onPrimaryPhotoChange,
}: PersonProfilePanelProps) {
  const panelRef = useRef<HTMLElement>(null)
  const [values, setValues] = useState<PersonEditData>({
    name: person.name,
    surname: person.surname,
    birthSurname: person.birthSurname,
    birthDate: person.birthDate,
    deathDate: person.deathDate,
    sex: person.sex,
  })
  const [activeTab, setActiveTab] = useState<Tab>('notes')
  const [photoPickerOpen, setPhotoPickerOpen] = useState(false)
  const [galleryPreview, setGalleryPreview] = useState<{ id: number; editDescription: boolean } | null>(null)
  const gallery = usePersonPhotos(person.id, person.photo?.id ?? null, onPrimaryPhotoChange)
  const previewPhoto = gallery.photos.find((entry) => entry.id === galleryPreview?.id)
  const {
    notes,
    loading: notesLoading,
    loadError: notesError,
    addDraft,
    saveNote,
    togglePinned,
    removeNote,
    reorderNote,
  } = usePersonNotes(person.id)
  const [draggedNoteId, setDraggedNoteId] = useState<number | null>(null)
  const draggedNote = notes.find((note) => note.id === draggedNoteId)
  const [editingName, setEditingName] = useState(false)
  const [photoExpanded, setPhotoExpanded] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)

  const valuesRef = useRef(values)
  const saveQueue = useRef<Promise<void>>(Promise.resolve())
  const saveVersion = useRef(0)

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      if (galleryPreview) {
        setGalleryPreview(null)
      } else if (photoExpanded) {
        setPhotoExpanded(false)
      } else if (photoPickerOpen) {
        setPhotoPickerOpen(false)
      } else if (editingName) {
        setEditingName(false)
      } else {
        onClose()
      }
    }

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target
      if (!(target instanceof Element)) return
      if (panelRef.current?.contains(target)) return
      // Kliknięcie innego wierzchołka powinno przełączyć profil,
      // a nie zamknąć go tuż przed zdarzeniem wyboru osoby.
      if (target.closest('[data-graph-node]')) return
      onClose()
    }

    document.addEventListener('keydown', handleKeyDown)
    document.addEventListener('pointerdown', handlePointerDown)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      document.removeEventListener('pointerdown', handlePointerDown)
    }
  }, [onClose, editingName, photoExpanded, galleryPreview, photoPickerOpen])

  const fullName = [values.name, values.surname].filter(Boolean).join(' ')

  const save = (next: PersonEditData) => {
    const version = ++saveVersion.current

    setError(null)
    setSaved(false)

    const name = next.name.trim()

    if (!name) {
      setSaving(false)
      setError('Imię osoby nie może być puste.')
      return
    }

    const data: PersonEditData = {
      ...next,
      name,
      surname: next.surname?.trim() || null,
      birthSurname: next.birthSurname?.trim() || null,
      birthDate: toDatabaseDate(next.birthDate),
      deathDate: toDatabaseDate(next.deathDate),
    }

    setSaving(true)

    // Pomijamy oczekujące, nieaktualne wersje i zapisujemy najnowsze dane.
    saveQueue.current = saveQueue.current.then(async () => {
      if (version !== saveVersion.current) return

      try {
        await onSave(data)

        if (version === saveVersion.current) {
          setSaved(true)
        }
      } catch (caughtError) {
        if (version === saveVersion.current) {
          setError(
            caughtError instanceof Error
              ? caughtError.message
              : 'Nie udało się zapisać danych.',
          )
        }
      } finally {
        if (version === saveVersion.current) {
          setSaving(false)
        }
      }
    })
  }

  const changeValues = (patch: Partial<PersonEditData>) => {
    const next = {
      ...valuesRef.current,
      ...patch,
    }

    valuesRef.current = next
    setValues(next)

    save(next)
  }

  const dateClass =
    'min-w-0 w-full bg-transparent text-sm text-slate-800 outline-none focus:rounded focus:bg-white focus:ring-1 focus:ring-slate-400'

  return (
    <aside
      ref={panelRef}
      aria-label={`Profil osoby: ${fullName}`}
      className="fixed right-4 top-4 z-40 flex h-[min(700px,calc(100vh-2rem))] w-[calc(100vw-2rem)] sm:w-[50vw] flex-col overflow-hidden rounded-[30px] border-[3px] border-slate-300 bg-white p-4 shadow-2xl sm:right-6 sm:top-6 sm:h-[min(720px,calc(100vh-3rem))] sm:p-5"
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Zamknij profil"
        className="absolute right-3 top-2 z-10 rounded-full px-2 py-1 text-xl text-slate-500 hover:bg-slate-100"
      >
        ×
      </button>

      {/* Nagłówek: informacje po lewej, zdjęcie po prawej. */}
      <div className="grid shrink-0 grid-cols-[minmax(0,1fr)_112px] gap-3 pb-4 pr-3 pt-3 sm:grid-cols-[minmax(0,1fr)_140px] sm:gap-5">
        <div className="min-w-0">
          <div className="mb-3 flex flex-wrap items-center gap-x-2 gap-y-1">
            {editingName ? (
              <div
                className="flex min-w-0 flex-1 flex-wrap gap-1"
                onBlur={(event) => {
                  if (!event.currentTarget.contains(event.relatedTarget)) {
                    setEditingName(false)
                  }
                }}
              >
                <input
                  aria-label="Imię"
                  value={values.name}
                  onChange={(event) => changeValues({ name: event.target.value })}
                  className="w-28 min-w-0 flex-1 border-b border-slate-400 bg-transparent text-2xl font-bold text-slate-950 outline-none"
                  autoFocus
                />
                <input
                  aria-label="Nazwisko"
                  placeholder="Nazwisko"
                  value={values.surname ?? ''}
                  onChange={(event) => changeValues({ surname: event.target.value })}
                  className="w-32 min-w-0 flex-1 border-b border-slate-400 bg-transparent text-2xl font-bold text-slate-950 outline-none"
                />
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setEditingName(true)}
                className="min-w-0 break-words text-left text-2xl font-bold leading-tight text-slate-950 hover:text-slate-600 sm:text-3xl"
                title="Kliknij, aby edytować imię i nazwisko"
              >
                {fullName || 'Bez imienia'}
              </button>
            )}
            <select
              aria-label="Płeć"
              title="Płeć"
              className="w-12 cursor-pointer appearance-none border-none rounded-md bg-white px-2 py-1 text-center text-2xl font-bold text-slate-950 outline-none hover:bg-slate-100 focus-visible:ring-2 focus-visible:ring-slate-400"
              style={{ colorScheme: 'light' }}
              value={values.sex ?? ''}
              onChange={(event) => changeValues({
                sex: event.target.value === '' ? null : event.target.value as Person['sex'],
              })}
            >
              <option value="">–</option>
              <option value="male">♂</option>
              <option value="female">♀</option>
              <option value="other">⚧</option>
            </select>
          </div>

          <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-x-3 gap-y-2">
            <div className="space-y-2">
              <label className="flex items-center gap-2 whitespace-nowrap">
                <span aria-label="Data urodzenia" className="text-lg leading-none">*</span>
                <input
                  type="date"
                  aria-label="Data urodzenia (opcjonalna)"
                  value={toInputDate(values.birthDate)}
                  onChange={(event) => changeValues({ birthDate: event.target.value || null })}
                  className={dateClass}
                />
              </label>
              <label className="flex items-center gap-2 whitespace-nowrap">
                <span aria-label="Data śmierci" className="text-lg leading-none">†</span>
                <input
                  type="date"
                  aria-label="Data śmierci (opcjonalna)"
                  value={toInputDate(values.deathDate)}
                  onChange={(event) => changeValues({ deathDate: event.target.value || null })}
                  className={dateClass}
                />
              </label>
            </div>
            <div className="space-y-2 text-sm text-slate-800">
              <label className="flex items-center gap-2">
                <span className="font-medium shrink-0">Rodowe:</span>
                <input
                  aria-label="Nazwisko rodowe"
                  value={values.birthSurname ?? ''}
                  placeholder="—"
                  onChange={(event) => changeValues({
                    birthSurname: event.target.value,
                  })}
                  className="min-w-0 w-full bg-transparent text-sm
                             text-slate-800 outline-none
                             focus:border-b focus:border-slate-400"
                />
              </label>
              <div className="flex min-w-0 items-start gap-1.5">
                <span className="shrink-0 pt-0.5 font-medium">Grupy:</span>
                <div className="min-w-0 flex-1">{groups ?? '—'}</div>
              </div>
            </div>
          </div>
          <div className="mt-2 text-xs text-slate-400" role="status">
            {saving ? 'Zapisywanie…' : saved ? 'Zapisano' : ''}
          </div>
          {error && <p role="alert" className="mt-2 text-xs text-red-600">{error}</p>}
        </div>

        <div className="flex items-start justify-center pt-1">
          {photoUrl ? (
            <button
              type="button"
              onClick={() => setPhotoExpanded(true)}
              aria-label={`Powiększ zdjęcie osoby ${fullName}`}
              className="h-24 w-24 overflow-hidden rounded-full bg-slate-200 sm:h-32 sm:w-32"
            >
              <img src={photoUrl} alt={`Zdjęcie osoby ${fullName}`} className="h-full w-full object-cover" draggable={false} />
            </button>
          ) : (
            <div className="flex h-24 w-24 items-center justify-center rounded-full bg-slate-200 text-3xl font-semibold text-slate-600 sm:h-32 sm:w-32">
              {person.name.charAt(0).toUpperCase()}
            </div>
          )}
        </div>
      </div>

      {/* Dolna część: zakładki i przewijana zawartość jak w makiecie. */}
      <section className="flex min-h-0 flex-1 flex-col rounded-[26px] bg-[#cbd3dc] p-3">
        <div className="mb-3 flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => { setActiveTab('notes'); setPhotoPickerOpen(false) }}
            aria-pressed={activeTab === 'notes'}
            className={`rounded-full px-5 py-2 text-sm transition-colors ${activeTab === 'notes' ? 'bg-white font-semibold text-slate-950 shadow-sm' : 'bg-white/65 text-slate-700 hover:bg-white'}`}
          >
            notatki
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('photos')}
            aria-pressed={activeTab === 'photos'}
            className={`rounded-full px-5 py-2 text-sm transition-colors ${activeTab === 'photos' ? 'bg-white font-semibold text-slate-950 shadow-sm' : 'bg-white/65 text-slate-700 hover:bg-white'}`}
          >
            zdjęcia
          </button>
          <div className="flex-1" />
          <button
            type="button"
            aria-label={activeTab === 'notes' ? 'Dodaj notatkę' : photoPickerOpen ? 'Wróć do galerii' : 'Dodaj zdjęcie'}
            onClick={activeTab === 'notes' ? addDraft : () => setPhotoPickerOpen((current) => !current)}
            disabled={activeTab === 'notes' ? notesLoading || Boolean(notesError) : !photoPickerOpen && (gallery.loading || gallery.busy || Boolean(gallery.loadError))}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-2xl text-slate-900 hover:bg-slate-50 disabled:opacity-40"
          >
            {activeTab === 'photos' && photoPickerOpen ? '×' : '+'}
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto pr-1">
          {activeTab === 'notes' && (
            notesLoading ? (
              <p role="status" className="px-3 py-2 text-sm text-slate-600">Wczytywanie notatek…</p>
            ) : notesError ? (
              <p role="alert" className="rounded-[22px] bg-white p-5 text-sm text-red-600">{notesError}</p>
            ) : notes.length ? (
              notes.map((note) => (
                <PersonNote
                  key={note.id}
                  note={note}
                  onSave={saveNote}
                  onTogglePinned={togglePinned}
                  onDelete={removeNote}
                  dragging={draggedNoteId === note.id}
                  canDrop={Boolean(
                    draggedNote &&
                    note.id > 0 &&
                    draggedNote.id !== note.id &&
                    draggedNote.pinned === note.pinned
                  )}
                  onDragStart={setDraggedNoteId}
                  onDragEnd={() => setDraggedNoteId(null)}
                  onDrop={(targetId, position) => {
                    if (draggedNoteId !== null) {
                      reorderNote(draggedNoteId, targetId, position)
                    }
                    setDraggedNoteId(null)
                  }}
                />
              ))
            ) : (
              <p className="rounded-[22px] bg-white p-5 text-sm text-slate-600">Brak notatek.</p>
            )
          )}

          {activeTab === 'photos' && (
            <>
              {gallery.loading ? (
                <p role="status" className="px-3 py-2 text-sm text-slate-600">Wczytywanie zdjęć…</p>
              ) : gallery.loadError ? (
                <p role="alert" className="rounded-2xl bg-white p-3 text-sm text-red-600">{gallery.loadError}</p>
              ) : photoPickerOpen ? (
                <PhotoPicker
                  attachedPhotoIds={gallery.photos.map((entry) => entry.photoId)}
                  busy={gallery.busy}
                  onAttach={gallery.attachPhoto}
                  onUpload={gallery.addPhotos}
                />
              ) : (
                <PersonGallery
                  photos={gallery.photos}
                  primaryPhotoId={person.photo?.id ?? null}
                  busy={gallery.busy}
                  onView={(id, editDescription = false) => setGalleryPreview({ id, editDescription })}
                  onSetPrimary={(entry) => void gallery.setPrimaryPhoto(entry)}
                  onTogglePinned={(entry) => void gallery.togglePinned(entry)}
                  onDelete={(entry) => void gallery.removePhoto(entry)}
                />
              )}
              {gallery.busy && <p role="status" className="px-3 py-2 text-sm text-slate-600">Zapisywanie zdjęć…</p>}
              {gallery.error && <p role="alert" className="whitespace-pre-wrap rounded-2xl bg-white p-3 text-sm text-red-600">{gallery.error}</p>}
            </>
          )}
        </div>
      </section>

      {photoExpanded && photoUrl && (
        <PhotoViewer
          url={photoUrl}
          alt={`Powiększone zdjęcie osoby ${fullName}`}
          onClose={() => setPhotoExpanded(false)}
        />
      )}
      {galleryPreview && previewPhoto && (
        <PhotoViewer
          key={previewPhoto.id}
          url={previewPhoto.url}
          alt={previewPhoto.photo.name}
          description={previewPhoto.description}
          editDescription={galleryPreview.editDescription}
          busy={gallery.busy}
          error={gallery.error}
          onSaveDescription={(description) => gallery.updateDescription(previewPhoto.id, description)}
          onClose={() => setGalleryPreview(null)}
        />
      )}
    </aside>
  )
}
