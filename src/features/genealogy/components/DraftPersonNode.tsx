import { useState } from 'react'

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

  const handleSave = async () => {
    if (saving) return

    const trimmedName = name.trim()

    if (!trimmedName) {
      setError('Podaj imię osoby.')
      return
    }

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
          onKeyDown={(event) => {
            event.stopPropagation()

            if (event.key === 'Enter') {
              void handleSave()
            }

            if (event.key === 'Escape') {
              onCancel()
            }
          }}
        />

        {error && (
          <p className="mt-1 text-xs text-red-600">
            {error}
          </p>
        )}

        <p className="mt-1 text-xs text-slate-400">
          Enter – zapisz | Esc – anuluj
        </p>
      </div>
    </>
  )
}
