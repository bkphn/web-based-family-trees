import { useState } from 'react'
import type { GalleryPhoto } from '../hooks/usePersonPhotos'
import PhotoContextMenu from './PhotoContextMenu'

type PersonGalleryProps = {
  photos: GalleryPhoto[]
  primaryPhotoId: number | null
  busy: boolean
  onView: (id: number, editDescription?: boolean) => void
  onSetPrimary: (entry: GalleryPhoto | null) => void
  onTogglePinned: (entry: GalleryPhoto) => void
  onDelete: (entry: GalleryPhoto) => void
}

export default function PersonGallery({ photos, primaryPhotoId, busy, onView, onSetPrimary, onTogglePinned, onDelete }: PersonGalleryProps) {
  const [menu, setMenu] = useState<{ id: number; x: number; y: number } | null>(null)
  const selected = photos.find((photo) => photo.id === menu?.id)

  if (!photos.length) return <p className="rounded-[22px] bg-white p-5 text-sm text-slate-600">Galeria jest pusta.</p>

  return (
    <>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {photos.map((entry) => (
          <article key={entry.id} className="group relative min-w-0 overflow-hidden rounded-2xl bg-white" onContextMenu={(event) => {
            event.preventDefault()
            event.stopPropagation()
            setMenu({ id: entry.id, x: event.clientX, y: event.clientY })
          }}>
            <button type="button" className="block w-full cursor-zoom-in" title={entry.photo.name} aria-label={`Powiększ ${entry.photo.name}`} onClick={() => onView(entry.id)}>
              <img src={entry.url} alt={entry.description ?? entry.photo.name} draggable={false} loading="lazy" className="aspect-square w-full object-cover" />
            </button>
            <div className="pointer-events-none absolute left-2 top-2 flex flex-wrap gap-1">
              {entry.pinned && <span title="Przypięte zdjęcie" className="rounded-full bg-white/95 px-2 py-1 text-xs">📌</span>}
              {entry.photoId === primaryPhotoId && <span className="rounded-full bg-white/95 px-2 py-1 text-xs text-slate-800">Profilowe</span>}
            </div>
            <button
              type="button"
              aria-label={`Opcje zdjęcia ${entry.photo.name}`}
              className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-white/95 text-lg text-slate-800 opacity-0 shadow-sm group-hover:opacity-100 focus-visible:opacity-100"
              onClick={(event) => {
                const rect = event.currentTarget.getBoundingClientRect()
                setMenu({ id: entry.id, x: rect.right, y: rect.bottom })
              }}
            >⋯</button>
            {entry.description && <p className="truncate px-3 py-2 text-xs text-slate-700" title={entry.description}>{entry.description}</p>}
          </article>
        ))}
      </div>
      {menu && selected && (
        <PhotoContextMenu
          x={menu.x} y={menu.y} pinned={selected.pinned}
          isPrimary={selected.photoId === primaryPhotoId} busy={busy}
          onClose={() => setMenu(null)}
          onSetPrimary={() => onSetPrimary(selected.photoId === primaryPhotoId ? null : selected)}
          onTogglePinned={() => onTogglePinned(selected)}
          onEditDescription={() => onView(selected.id, true)}
          onDelete={() => onDelete(selected)}
        />
      )}
    </>
  )
}
