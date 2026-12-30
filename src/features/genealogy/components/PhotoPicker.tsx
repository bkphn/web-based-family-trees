import { useEffect, useRef, useState } from 'react'
import type { Photo } from '../../../types/tree'
import { getPhotos } from '../../../repositories/photos.repository'
import { photoToObjectUrl } from '../utils/photoToObjectUrl'

type PhotoPickerProps = {
  attachedPhotoIds: number[]
  busy: boolean
  onAttach: (photo: Photo) => Promise<boolean>
  onUpload: (files: File[]) => Promise<boolean>
}

type LibraryEntry = { photo: Photo; url: string }
type LibraryResult = { revision: number; entries: LibraryEntry[]; error: string | null }

export default function PhotoPicker({ attachedPhotoIds, busy, onAttach, onUpload }: PhotoPickerProps) {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [revision, setRevision] = useState(0)
  const [library, setLibrary] = useState<LibraryResult | null>(null)
  const loading = library?.revision !== revision
  const attached = new Set(attachedPhotoIds)

  // Bibliotekę pobieramy dopiero po otwarciu widoku. Każde zdjęcie jest
  // reprezentowane przez własny adres blob:, zwalniany po zamknięciu widoku.
  useEffect(() => {
    let active = true
    const urls: string[] = []

    const load = async () => {
      try {
        const photos = await getPhotos()
        if (!active) return

        const entries: LibraryEntry[] = photos.map((photo) => {
          const url = photoToObjectUrl(photo)
          urls.push(url)
          return { photo, url }
        })
        setLibrary({ revision, entries, error: null })
      } catch (error) {
        if (active) setLibrary({ revision, entries: [], error: error instanceof Error ? error.message : 'Nie udało się wczytać biblioteki zdjęć.' })
      }
    }

    void load()
    return () => {
      active = false
      for (const url of urls) URL.revokeObjectURL(url)
    }
  }, [revision])

  const upload = async (files: File[]) => {
    if (!files.length) return
    await onUpload(files)
    // Odświeżamy również przy częściowym powodzeniu przesyłania.
    setRevision((current) => current + 1)
  }

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(event) => {
          const files = Array.from(event.currentTarget.files ?? [])
          event.currentTarget.value = ''
          void upload(files)
        }}
      />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <button
          type="button"
          className="flex aspect-square flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-slate-400 bg-white/70 text-slate-700 transition-colors hover:bg-white disabled:opacity-40"
          disabled={busy}
          onClick={() => fileInputRef.current?.click()}
        >
          <span aria-hidden="true" className="text-3xl leading-none">+</span>
          <span className="text-xs font-medium">Wgraj nowe zdjęcie</span>
        </button>
        {!loading && library?.entries.map(({ photo, url }) => {
          const isAttached = attached.has(photo.id)
          return (
            <button
              key={photo.id}
              type="button"
              aria-label={isAttached ? `${photo.name} — już przypisane` : `Przypisz ${photo.name}`}
              title={photo.name}
              disabled={busy || isAttached}
              className={`group relative aspect-square min-w-0 overflow-hidden rounded-2xl bg-white text-left ${isAttached ? 'cursor-default' : 'cursor-pointer hover:ring-2 hover:ring-slate-500'}`}
              onClick={() => void onAttach(photo)}
            >
              <img src={url} alt={photo.name} loading="lazy" draggable={false} className={`h-full w-full object-cover ${isAttached ? 'opacity-75' : ''}`} />
              {isAttached ? (
                <span className="absolute right-2 top-2 rounded-full bg-white/95 px-2 py-1 text-xs font-medium text-green-700 shadow-sm">✓ Dodane</span>
              ) : (
                <span aria-hidden="true" className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-white/95 text-xl text-slate-900 opacity-0 shadow-sm group-hover:opacity-100 group-focus-visible:opacity-100">+</span>
              )}
            </button>
          )
        })}
      </div>
      {loading && <p role="status" className="px-3 py-2 text-sm text-slate-600">Wczytywanie biblioteki…</p>}
      {!loading && library?.error && (
        <div role="alert" className="rounded-2xl bg-white p-3 text-sm text-red-600">
          {library.error}
          <button type="button" className="ml-2 underline" onClick={() => setRevision((current) => current + 1)}>Spróbuj ponownie</button>
        </div>
      )}
    </>
  )
}
