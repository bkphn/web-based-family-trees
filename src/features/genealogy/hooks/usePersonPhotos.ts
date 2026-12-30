import { useEffect, useRef, useState } from 'react'
import type { PersonPhotoRelation, Photo } from '../../../types/tree'
import { createPhoto, deletePhoto, getPhoto } from '../../../repositories/photos.repository'
import {
  createPersonPhotoRelation,
  deletePersonPhotoRelation,
  getPersonPhotoRelations,
  updatePersonPhotoRelation,
} from '../../../repositories/person.photo.relation.repository'
import { updatePerson } from '../../../repositories/person.repository'
import { photoToObjectUrl } from '../utils/photoToObjectUrl'

export type GalleryPhoto = PersonPhotoRelation & {
  photo: Photo
  url: string
}

// Tak jak przy notatkach, zakończ rozpoczęte zapisy, zanim kolejny profil
// ponownie odczyta dane. Operacje galerii nie modyfikują struktury bazy.
let writeQueue: Promise<void> = Promise.resolve()

function enqueue<T>(operation: () => Promise<T>): Promise<T> {
  const result = writeQueue.then(operation)
  writeQueue = result.then(() => undefined, () => undefined)
  return result
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Nieznany błąd.'
}

export function usePersonPhotos(
  personId: number,
  primaryPhotoId: number | null,
  onPrimaryPhotoChange: (photo: Photo | null) => void,
) {
  const [photos, setPhotos] = useState<GalleryPhoto[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const mounted = useRef(false)
  const running = useRef(false)
  const urls = useRef(new Set<string>())

  useEffect(() => {
    let active = true
    mounted.current = true
    const ownedUrls = urls.current

    const load = async () => {
      try {
        await writeQueue
        const relations = await getPersonPhotoRelations(personId)
        const records = await Promise.all(relations.map(async (relation) => {
          const photo = (await getPhoto(relation.photoId))[0]
          if (!photo) throw new Error(`Brak zdjęcia o ID ${relation.photoId}.`)
          return { ...relation, pinned: Boolean(relation.pinned), photo }
        }))
        if (!active) return

        const entries: GalleryPhoto[] = records.map((record) => {
          const url = photoToObjectUrl(record.photo)
          ownedUrls.add(url)
          return { ...record, url }
        })
        setPhotos(entries)
      } catch (caught) {
        if (active) setLoadError(errorMessage(caught))
      } finally {
        if (active) setLoading(false)
      }
    }

    void load()
    return () => {
      active = false
      mounted.current = false
      for (const url of ownedUrls) URL.revokeObjectURL(url)
      ownedUrls.clear()
    }
  }, [personId])

  const run = async (operation: () => Promise<void>): Promise<boolean> => {
    if (running.current || loading || loadError) return false
    running.current = true
    setBusy(true)
    setError(null)

    try {
      await enqueue(operation)
      return true
    } catch (caught) {
      if (mounted.current) setError(errorMessage(caught))
      return false
    } finally {
      running.current = false
      if (mounted.current) setBusy(false)
    }
  }

  const addPhotos = (files: File[]) => run(async () => {
    const failures: string[] = []

    for (const file of files) {
      let photoId: number | null = null
      let linked = false
      try {
        if (!file.type.startsWith('image/') || file.size === 0) {
          throw new Error('Wybierz niepusty plik graficzny.')
        }
        const data = {
          name: file.name,
          mime: file.type as Photo['mime'],
          file: new Uint8Array(await file.arrayBuffer()),
        }
        photoId = await createPhoto(data)
        const relationData = { personId, photoId, description: null, pinned: false }
        const id = await createPersonPhotoRelation(relationData)
        linked = true
        const photo: Photo = { id: photoId, ...data }

        if (mounted.current) {
          const url = photoToObjectUrl(photo)
          urls.current.add(url)
          setPhotos((current) => [...current, { id, ...relationData, photo, url }])
        }
      } catch (caught) {
        // Jeżeli dopiero utworzony plik nie został powiązany, spróbuj go usunąć.
        if (photoId !== null && !linked) {
          try { await deletePhoto(photoId) } catch { /* zachowaj pierwotny błąd */ }
        }
        failures.push(`${file.name}: ${errorMessage(caught)}`)
      }
    }

    if (failures.length) throw new Error(failures.join('\n'))
  })

  const attachPhoto = (photo: Photo) => run(async () => {
    // Sprawdzenie w bazie jest wykonywane wewnątrz kolejki, nie tylko w GUI.
    const relations = await getPersonPhotoRelations(personId)
    const existing = relations.find((relation) => relation.photoId === photo.id)
    if (existing && photos.some((entry) => entry.id === existing.id)) return

    const data = { personId, photoId: photo.id, description: null, pinned: false }
    const relation: PersonPhotoRelation = existing
      ? { ...existing, pinned: Boolean(existing.pinned) }
      : { ...data, id: await createPersonPhotoRelation(data) }

    if (mounted.current) {
      const url = photoToObjectUrl(photo)
      urls.current.add(url)
      setPhotos((current) => [...current, { ...relation, photo, url }])
    }
  })

  const togglePinned = (entry: GalleryPhoto) => run(async () => {
    const pinned = !entry.pinned
    await updatePersonPhotoRelation(entry.id, { pinned })
    if (mounted.current) {
      setPhotos((current) => current.map((item) => item.id === entry.id ? { ...item, pinned } : item))
    }
  })

  const updateDescription = (id: number, value: string) => run(async () => {
    const description = value.trim() || null
    await updatePersonPhotoRelation(id, { description })
    if (mounted.current) {
      setPhotos((current) => current.map((item) => item.id === id ? { ...item, description } : item))
    }
  })

  const setPrimaryPhoto = (entry: GalleryPhoto | null) => run(async () => {
    await updatePerson(personId, { photoId: entry?.photoId ?? null })
    // Informujemy App także wtedy, gdy profil zamknięto podczas zapisu.
    onPrimaryPhotoChange(entry?.photo ?? null)
  })

  const removePhoto = (entry: GalleryPhoto) => run(async () => {
    const anotherLink = photos.some((item) => item.id !== entry.id && item.photoId === entry.photoId)
    if (entry.photoId === primaryPhotoId && !anotherLink) {
      await updatePerson(personId, { photoId: null })
      onPrimaryPhotoChange(null)
    }

    // Usuwamy tylko powiązanie z osobą. Plik może należeć też do innych.
    await deletePersonPhotoRelation(entry.id)
    if (mounted.current) {
      setPhotos((current) => current.filter((item) => item.id !== entry.id))
      URL.revokeObjectURL(entry.url)
      urls.current.delete(entry.url)
    }
  })

  return {
    photos: [...photos].sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.id - a.id),
    loading,
    busy,
    error,
    loadError,
    addPhotos,
    attachPhoto,
    togglePinned,
    updateDescription,
    setPrimaryPhoto,
    removePhoto,
  }
}
