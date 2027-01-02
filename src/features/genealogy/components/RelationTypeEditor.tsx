import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { RelationType } from '../../../types/tree'
import {
  isDefaultRelationType,
  isReservedTypeName,
  isValidRelationColor,
  type RelationTypeDefinition,
} from '../services/manageRelationTypes'
import RelationTypePreview from './RelationTypePreview'

type RelationTypeEditorProps = {
  type: RelationType | null
  onClose: () => void
  onSave: (data: RelationTypeDefinition) => Promise<void>
  onDelete: () => Promise<void>
}

const LINE_OPTIONS: { value: RelationType['lineStyle']; label: string }[] = [
  { value: 'solid', label: 'Ciągła' },
  { value: 'dashed', label: 'Kreskowana' },
  { value: 'dotted', label: 'Kropkowana' },
]

const ARROW_OPTIONS = [
  { id: 1, label: 'Brak' },
  { id: 2, label: 'Trójkąt' },
  { id: 3, label: 'Otwarta' },
  { id: 4, label: 'Romb' },
  { id: 5, label: 'Koło' },
]

const FIELD_CLASS = 'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-500 focus:ring-2 focus:ring-slate-200 disabled:bg-slate-50 disabled:text-slate-500'
const LABEL_CLASS = 'text-sm font-medium text-slate-700'

export default function RelationTypeEditor({
  type, onClose, onSave, onDelete,
}: RelationTypeEditorProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const running = useRef(false)
  const [draft, setDraft] = useState<RelationTypeDefinition>(() => ({
    name: type?.name ?? '',
    color: type?.color ?? '#94a3b8',
    lineStyle: type?.lineStyle ?? 'solid',
    directional: Boolean(type?.directional),
    arrowId: type?.directional ? type.arrowId : 1,
  }))
  const [busy, setBusy] = useState<'save' | 'delete' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const reservedName = type !== null && isReservedTypeName(type)
  const canDelete = type !== null && !isDefaultRelationType(type)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    dialog.showModal()
    return () => {
      if (dialog.open) dialog.close()
    }
  }, [])

  const close = () => {
    if (!running.current) onClose()
  }

  const update = (patch: Partial<RelationTypeDefinition>) => {
    setDraft((current) => ({ ...current, ...patch }))
    setError(null)
    setConfirmDelete(false)
  }

  const run = async (action: 'save' | 'delete') => {
    if (running.current) return
    running.current = true
    setBusy(action)
    setError(null)

    try {
      if (action === 'save') await onSave(draft)
      else await onDelete()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Nie udało się zapisać zmiany.')
    } finally {
      running.current = false
      setBusy(null)
    }
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    void run('save')
  }

  const safeColor = isValidRelationColor(draft.color) ? draft.color.trim() : '#94a3b8'
  const preview: RelationType = { id: type?.id ?? 0, ...draft, color: safeColor }

  const optionClass = (selected: boolean) =>
    `flex min-w-0 flex-col items-center justify-center gap-1 rounded-lg border px-2 py-2 text-xs transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${selected
      ? 'border-slate-500 bg-slate-100 text-slate-900'
      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'}`

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="relation-type-editor-title"
      className="fixed inset-0 m-auto overflow-y-auto rounded-2xl border border-slate-200 bg-white p-0 text-slate-900 shadow-2xl backdrop:bg-slate-900/25"
      style={{ colorScheme: 'light', width: 'min(34rem, calc(100vw - 2rem))', maxHeight: 'calc(100dvh - 2rem)' }}
      onClick={(event) => {
        if (event.target === event.currentTarget) close()
      }}
      onCancel={(event) => {
        event.preventDefault()
        close()
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.preventDefault()
          event.stopPropagation()
          close()
        }
      }}
    >
      <form className="flex flex-col gap-5 p-6" onSubmit={handleSubmit}>
        <div className="flex items-start justify-between gap-3">
          <h2 id="relation-type-editor-title" className="m-0 text-xl font-semibold text-slate-900" style={{ margin: 0, fontSize: "1.25rem", fontWeight: 600, color: "#0f172a" }}>
            {type ? 'Edytuj typ relacji' : 'Nowy typ relacji'}
          </h2>
          <button
            type="button"
            aria-label="Zamknij"
            className="-mr-1 rounded-md p-1 text-slate-500 hover:bg-slate-100"
            disabled={busy !== null}
            onClick={close}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-5 w-5" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        <div className="flex min-h-24 flex-col items-center justify-center gap-1 rounded-xl border border-slate-200 bg-slate-50 py-3">
          <RelationTypePreview type={preview} className="h-16 w-44" />
          <span className="max-w-full break-words px-4 text-sm text-slate-700">{draft.name.trim() || 'Podgląd relacji'}</span>
        </div>

        <fieldset className="min-w-0 flex flex-col gap-4" disabled={busy !== null}>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="relation-type-name" className={LABEL_CLASS}>Nazwa</label>
            <input
              id="relation-type-name"
              className={FIELD_CLASS}
              value={draft.name}
              placeholder="Nazwa typu relacji"
              onChange={(event) => update({ name: event.target.value })}
              readOnly={reservedName}
              autoFocus
            />
            {reservedName && <span className="text-xs text-slate-500">Nazwa systemowa — można zmieniać wygląd tego typu.</span>}
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="relation-type-color" className={LABEL_CLASS}>Kolor</label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                aria-label="Wybierz kolor"
                value={safeColor}
                onChange={(event) => update({ color: event.target.value })}
                className="h-10 w-14 shrink-0 cursor-pointer rounded-lg border border-slate-300 bg-white p-1"
              />
              <input
                id="relation-type-color"
                value={draft.color}
                className={`${FIELD_CLASS} font-mono`}
                placeholder="#RRGGBB"
                maxLength={7}
                onChange={(event) => update({ color: event.target.value })}
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className={LABEL_CLASS}>Styl linii</span>
            <div className="grid grid-cols-3 gap-2" role="group" aria-label="Styl linii">
              {LINE_OPTIONS.map(({ value, label }) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={draft.lineStyle === value}
                  className={optionClass(draft.lineStyle === value)}
                  onClick={() => update({ lineStyle: value })}
                >
                  <RelationTypePreview
                    type={{ ...preview, lineStyle: value, directional: false, arrowId: 1 }}
                    className="h-5 w-14"
                  />
                  {label}
                </button>
              ))}
            </div>
          </div>

          <label className="flex cursor-pointer items-center justify-between gap-3 text-sm font-medium text-slate-700">
            Relacja kierunkowa
            <input
              type="checkbox"
              className="h-4 w-4 accent-slate-700"
              checked={draft.directional}
              onChange={(event) => update({
                directional: event.target.checked,
                arrowId: event.target.checked ? (draft.arrowId === 1 ? 2 : draft.arrowId) : 1,
              })}
            />
          </label>

          <div className="flex flex-col gap-1.5">
            <span className={LABEL_CLASS}>Grot</span>
            <div className="grid grid-cols-5 gap-1.5" role="group" aria-label="Rodzaj grotu">
              {ARROW_OPTIONS.map(({ id, label }) => (
                <button
                  key={id}
                  type="button"
                  disabled={!draft.directional}
                  aria-pressed={draft.arrowId === id}
                  title={label}
                  className={optionClass(draft.arrowId === id)}
                  onClick={() => update({ arrowId: id })}
                >
                  <RelationTypePreview
                    type={{ ...preview, lineStyle: 'solid', directional: true, arrowId: id }}
                    className="h-4 w-full max-w-12"
                  />
                  {label}
                </button>
              ))}
            </div>
          </div>
        </fieldset>

        {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

        {confirmDelete && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
            <p>Po usunięciu typu wszystkie korzystające z niego połączenia otrzymają typ „Nieokreślony”.</p>
            <div className="mt-3 flex justify-end gap-2">
              <button type="button" className="rounded-md px-3 py-1.5 hover:bg-red-100" disabled={busy !== null} onClick={() => setConfirmDelete(false)}>Anuluj</button>
              <button type="button" className="rounded-md bg-red-600 px-3 py-1.5 text-white disabled:opacity-50" disabled={busy !== null} onClick={() => void run('delete')}>
                {busy === 'delete' ? 'Usuwanie…' : 'Usuń typ'}
              </button>
            </div>
          </div>
        )}

        <div className="flex items-center justify-end gap-2 border-t border-slate-200 pt-4">
          {canDelete && !confirmDelete && (
            <button type="button" className="mr-auto rounded-lg px-2 py-2 text-sm text-red-600 hover:bg-red-50 disabled:opacity-50" disabled={busy !== null} onClick={() => setConfirmDelete(true)}>
              Usuń typ
            </button>
          )}
          <button type="button" className="rounded-lg border border-slate-300 px-4 py-2 text-sm hover:bg-slate-50 disabled:opacity-50" disabled={busy !== null} onClick={close}>Anuluj</button>
          <button type="submit" className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50" disabled={busy !== null || confirmDelete}>
            {busy === 'save' ? 'Zapisywanie…' : type ? 'Zapisz' : 'Utwórz'}
          </button>
        </div>
      </form>
    </dialog>
  )
}
