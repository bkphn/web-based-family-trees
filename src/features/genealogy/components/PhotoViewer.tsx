import { useRef, useState } from 'react'

type PhotoViewerProps = {
  url: string
  alt: string
  description?: string | null
  editDescription?: boolean
  busy?: boolean
  error?: string | null
  onSaveDescription?: (description: string) => Promise<boolean>
  onClose: () => void
}

export default function PhotoViewer({ url, alt, description, editDescription, busy, error, onSaveDescription, onClose }: PhotoViewerProps) {
  const [text, setText] = useState(description ?? '')
  const saving = useRef(false)
  const save = async () => {
    if (saving.current || !onSaveDescription || text.trim() === (description ?? '').trim()) return
    saving.current = true
    try { await onSaveDescription(text) } finally { saving.current = false }
  }

  return (
    <div role="presentation" className="fixed inset-0 z-[60] flex cursor-zoom-out items-center justify-center bg-black/75 p-6" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={alt} className="relative flex max-h-full max-w-full cursor-default flex-col items-center gap-3" onClick={(event) => event.stopPropagation()}>
        <button type="button" aria-label="Zamknij podgląd zdjęcia" onClick={onClose} className="absolute right-2 top-2 z-10 rounded-full bg-white/95 px-3 py-1 text-xl text-slate-900 shadow">×</button>
        <img src={url} alt={alt} draggable={false} className="min-h-0 max-h-[78vh] max-w-full rounded-xl object-contain" />
        {onSaveDescription && (
          <div className="w-full max-w-2xl rounded-xl bg-white p-3">
            <textarea autoFocus={editDescription} aria-label="Opis zdjęcia" placeholder="Dodaj opis zdjęcia…" rows={2} value={text} readOnly={busy} className="block w-full resize-y rounded-md bg-transparent p-1 text-sm text-slate-900 outline-none" onChange={(event) => setText(event.target.value)} onBlur={() => void save()} onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault()
                event.stopPropagation()
                event.currentTarget.blur()
              }
            }} />
            {error && <p role="alert" className="mt-1 whitespace-pre-wrap text-xs text-red-600">{error}</p>}
          </div>
        )}
      </div>
    </div>
  )
}
