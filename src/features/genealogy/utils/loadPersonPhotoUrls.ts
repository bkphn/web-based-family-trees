import type { TreePerson } from '../../../types/tree'
import { photoToObjectUrl } from './photoToObjectUrl'

export function loadPersonPhotoUrls(
  persons: TreePerson[]
): Record<string, string> {
  const urls: Record<string, string> = {}

  try {
    for (const person of persons) {
      if (!person.photo) continue

      urls[String(person.id)] = photoToObjectUrl(person.photo)
    }

    return urls
  } catch (error) {
    for (const url of Object.values(urls)) {
      URL.revokeObjectURL(url)
    }

    throw error
  }
}
