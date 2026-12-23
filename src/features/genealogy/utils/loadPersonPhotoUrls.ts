
import type { Person } from '../../../types/tree'
import { getPhoto } from '../../../repositories/photos.repository'
import { photoToObjectUrl } from './photoToObjectUrl'

export async function loadPersonPhotoUrls(
  persons: Person[]
): Promise<Record<string, string>> {
  const urls: Record<string, string> = {}

  try {
    for (const person of persons) {
      if (person.photoId === null) continue

      const photos = await getPhoto(person.photoId)
      const photo = photos[0]

      urls[String(person.id)] = photoToObjectUrl(photo)
    }

    return urls
  } catch (error) {
    for (const url of Object.values(urls)) {
      URL.revokeObjectURL(url)
    }

    throw error
  }
}
