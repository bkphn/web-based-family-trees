import { useState, useRef } from 'react'

type DraftPersonNodeProps = {
  onSave: (name: string) => Promise<void>
  onCancel: () => void
}

export default function DraftPersonNode({
  onSave,
  onCancel,
}: DraftPersonNodeProps) {
  const [name, setName] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const finishing = useRef(false)

  const handleCancel = () => {
    if (finishing.current) return

    finishing.current = true
    onCancel()
  }

  const handleSave = async (cancelIfEmpty = false) => {
    if (finishing.current) return

    const trimmedName = name.trim()

    if (!trimmedName) {
      if (cancelIfEmpty) {
        handleCancel()
      } else {
        setError('Podaj imię osoby.')
      }
      return
    }

    finishing.current = true
    setSaving(true)
    setError(null)

    try {
      await onSave(trimmedName)
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : 'Nie udało się zapisać osoby.'
      )
      finishing.current = false
      setSaving(false)
    }
  }

  return (
    <>
      <span className="text-2xl text-slate-400">+</span>

      <div
        className="absolute top-full left-1/2 z-30 mt-2 w-48 -translate-x-1/2 rounded-lg border border-slate-200 bg-white p-2 shadow-lg"
        onPointerDown={(event) => event.stopPropagation()}
        onPointerMove={(event) => event.stopPropagation()}
        onPointerUp={(event) => event.stopPropagation()}
      >
        <input
          autoFocus
          aria-label="Imię nowej osoby"
          type="text"
          value={name}
          disabled={saving}
          placeholder="Imię osoby"
          className="w-full rounded border border-slate-200 px-2 py-1 text-sm outline-none focus:border-blue-400"
          onChange={(event) => setName(event.target.value)}
          onBlur={() => void handleSave(true)}
          onKeyDown={(event) => {
            event.stopPropagation()

            if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
              event.preventDefault()
              void handleSave()
            }

            if (event.key === 'Escape') {
              event.preventDefault()
              handleCancel()
            }
          }}
        />

        {error && (
          <p className="mt-1 text-xs text-red-600">
            {error}
          </p>
        )}

      </div>
    </>
  )
}