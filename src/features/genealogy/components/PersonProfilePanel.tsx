import { useEffect, useRef, useState } from 'react'
import type { Note, Person, TreePerson } from '../../../types/tree'

export type PersonEditData = Pick<
  Person,
  'name' | 'surname' | 'birthDate' | 'deathDate' | 'sex'
>

type PersonProfilePanelProps = {
  person: TreePerson
  photoUrl?: string
  onSave: (data: PersonEditData) => Promise<void>
  onClose: () => void
  // Dane te zostaną przekazane przez App po podłączeniu kolejnych repozytoriów.
  birthSurname?: string | null
  groups?: string[]
  notes?: Note[]
  galleryPhotoUrls?: string[]
  onAddNote?: () => void
  onAddPhoto?: () => void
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
  birthSurname,
  groups,
  notes,
  galleryPhotoUrls,
  onAddNote,
  onAddPhoto,
}: PersonProfilePanelProps) {
  const panelRef = useRef<HTMLElement>(null)
  const [values, setValues] = useState<PersonEditData>({
    name: person.name,
    surname: person.surname,
    birthDate: person.birthDate,
    deathDate: person.deathDate,
    sex: person.sex,
  })
  const [activeTab, setActiveTab] = useState<Tab>('notes')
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
      if (photoExpanded) {
        setPhotoExpanded(false)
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
  }, [onClose, editingName, photoExpanded])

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
              <div className="break-words"><span className="font-medium">Rodowe:</span> {birthSurname || '—'}</div>
              <div className="break-words"><span className="font-medium">Grupy:</span> {groups?.length ? groups.join(', ') : '—'}</div>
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
            onClick={() => setActiveTab('notes')}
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
          {(activeTab === 'notes' ? onAddNote : onAddPhoto) && (
            <button
              type="button"
              aria-label={activeTab === 'notes' ? 'Dodaj notatkę' : 'Dodaj zdjęcie'}
              onClick={activeTab === 'notes' ? onAddNote : onAddPhoto}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-2xl text-slate-900 hover:bg-slate-50"
            >
              +
            </button>
          )}
        </div>

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto pr-1">
          {activeTab === 'notes' && (
            notes ? (
              notes.length ? notes.map((note) => (
                <article key={note.id} className="relative min-h-28 whitespace-pre-wrap rounded-[22px] bg-white px-5 py-4 text-sm text-slate-900">
                  {note.pinned && <span className="absolute right-4 top-3" title="Przypięta notatka">📌</span>}
                  <div className={note.pinned ? 'pr-8' : ''}>{note.text}</div>
                </article>
              )) : (
                <p className="rounded-[22px] bg-white p-5 text-sm text-slate-600">Brak notatek.</p>
              )
            ) : (
              <p className="rounded-[22px] bg-white p-5 text-sm text-slate-600">Notatki nie są jeszcze pobierane z SQLite.</p>
            )
          )}

          {activeTab === 'photos' && (
            galleryPhotoUrls ? (
              galleryPhotoUrls.length ? (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {galleryPhotoUrls.map((url, index) => (
                    <img key={`${url}-${index}`} src={url} alt={`Zdjęcie z galerii ${index + 1}`} className="aspect-square w-full rounded-2xl bg-white object-cover" />
                  ))}
                </div>
              ) : <p className="rounded-[22px] bg-white p-5 text-sm text-slate-600">Galeria jest pusta.</p>
            ) : (
              <p className="rounded-[22px] bg-white p-5 text-sm text-slate-600">Galeria nie jest jeszcze pobierana z SQLite.</p>
            )
          )}
        </div>
      </section>

      {photoExpanded && photoUrl && (
        <div
          role="presentation"
          className="fixed inset-0 z-[60] flex cursor-zoom-out items-center justify-center bg-black/75 p-6"
          onClick={() => setPhotoExpanded(false)}
        >
          <img
            src={photoUrl}
            alt={`Powiększone zdjęcie osoby ${fullName}`}
            className="max-h-full max-w-full rounded-xl object-contain"
            onClick={(event) => event.stopPropagation()}
          />
        </div>
      )}
    </aside>
  )
}
