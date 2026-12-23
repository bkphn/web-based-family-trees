import type { Photo } from '../../../types/tree'

export function photoToObjectUrl(photo: Photo): string {
  const blob = new Blob(
    [new Uint8Array(photo.file)],
    { type: photo.mime ?? 'application/octet-stream' }
  )

  return URL.createObjectURL(blob)
}
