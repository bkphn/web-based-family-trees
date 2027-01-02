import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import type { TreeGroup } from '../../../types/tree'
import type { GroupAssignment } from '../services/personGroupAssignment'
import { cleanGroupName, groupNameKey, groupTagBackground } from '../utils/groupAppearance'

type PersonGroupFieldProps = {
  personId: number
  groups: readonly TreeGroup[]
  onAssign: (assignment: GroupAssignment) => Promise<void>
  onRemove: (groupId: number) => Promise<void>
}

type Option = { group: TreeGroup } | { name: string }
type MenuPosition = { left: number; top: number; width: number; maxHeight: number }

export default function PersonGroupField({ personId, groups, onAssign, onRemove }: PersonGroupFieldProps) {
  const rootRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const queryRef = useRef<HTMLInputElement>(null)
  const running = useRef(false)
  const listId = useId()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [position, setPosition] = useState<MenuPosition | null>(null)

  const assigned = groups.filter((group) => group.persons.some((member) => member.person.id === personId))
  const assignedIds = new Set(assigned.map((group) => group.id))
  const name = cleanGroupName(query)
  const key = groupNameKey(query)
  const exact = groups.find((group) => groupNameKey(group.name) === key)
  const matches = groups
    .filter((group) => !assignedIds.has(group.id) && groupNameKey(group.name).includes(key))
    .sort((a, b) => a.name.localeCompare(b.name, 'pl-PL'))

  const options: Option[] = matches.map((group) => ({ group }))
  const canCreate = Boolean(name && !exact)
  if (canCreate) options.push({ name })
  const exactIndex = exact ? matches.findIndex((group) => group.id === exact.id) : -1
  // Enter przypisuje dokładnie pasującą grupę albo tworzy wpisaną nazwę.
  // Częściowe wyniki można wybrać myszą lub strzałkami.
  const defaultIndex = exact ? exactIndex : canCreate ? options.length - 1 : 0
  const highlighted = options.length ? Math.min(active ?? defaultIndex, options.length - 1) : -1

  const menuPlaced = position !== null

  useEffect(() => {
    if (open && menuPlaced) queryRef.current?.focus()
  }, [open, menuPlaced])

  const closeMenu = () => {
    setOpen(false)
    setQuery('')
    setActive(null)
    setPosition(null)
  }

  useEffect(() => {
    if (!open) return

    const place = () => {
      const field = rootRef.current
      if (!field) return
      const rect = field.getBoundingClientRect()
      const panel = field.closest('aside')?.getBoundingClientRect()
      const leftBound = Math.max(8, (panel?.left ?? 0) + 8)
      const rightBound = Math.min(window.innerWidth - 8, (panel?.right ?? window.innerWidth) - 8)
      const bottomBound = Math.min(window.innerHeight - 8, (panel?.bottom ?? window.innerHeight) - 8)
      const width = Math.min(Math.max(rect.width, 240), 320, rightBound - leftBound)
      const left = Math.max(leftBound, Math.min(rect.left, rightBound - width))
      const topBound = Math.max(8, (panel?.top ?? 0) + 8)
      const below = bottomBound - rect.bottom - 5
      const above = rect.top - topBound - 5
      const placeAbove = below < 160 && above > below
      const maxHeight = Math.max(80, Math.min(280, placeAbove ? above : below))
      const top = placeAbove ? rect.top - maxHeight - 5 : rect.bottom + 5
      setPosition({ left, top, width, maxHeight })
    }

    const outside = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false)
        setQuery('')
        setActive(null)
        setPosition(null)
      }
    }

    place()
    const observer = new ResizeObserver(place)
    if (rootRef.current) observer.observe(rootRef.current)
    document.addEventListener('pointerdown', outside)
    window.addEventListener('resize', place)
    return () => {
      observer.disconnect()
      document.removeEventListener('pointerdown', outside)
      window.removeEventListener('resize', place)
    }
  }, [open])

  // Menu zostaje otwarte podczas przypisania kolejnych grup.
  const run = async (operation: () => Promise<void>, resetQuery = false) => {
    if (running.current) return
    running.current = true
    setBusy(true)
    setError(null)

    try {
      await operation()
      if (resetQuery) {
        setQuery('')
        setActive(null)
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Nie udało się zmienić grup osoby.')
    } finally {
      running.current = false
      setBusy(false)
    }
  }

  const choose = (option: Option) => {
    void run(() => onAssign('group' in option ? { groupId: option.group.id } : { name: option.name }), true)
  }

  const handleKeys = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!open) return
    if (event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      closeMenu()
      buttonRef.current?.focus()
    } else if (event.target === queryRef.current && event.key === 'ArrowDown') {
      event.preventDefault()
      if (options.length) setActive((highlighted + 1) % options.length)
    } else if (event.target === queryRef.current && event.key === 'ArrowUp') {
      event.preventDefault()
      if (options.length) setActive(highlighted < 0 ? options.length - 1 : (highlighted - 1 + options.length) % options.length)
    } else if (event.target === queryRef.current && event.key === 'Enter') {
      event.preventDefault()
      if (event.nativeEvent.isComposing || busy || highlighted < 0) return
      choose(options[highlighted])
    }
  }

  const tagClass = 'inline-flex min-w-0 max-w-full items-center gap-1 rounded-md px-2 py-0.5 text-xs leading-5 text-slate-800'

  return (
    <div ref={rootRef} className="relative min-w-0" onKeyDown={handleKeys}>
      <div className="flex max-h-28 flex-wrap items-center gap-1 overflow-y-auto">
        {assigned.map((group) => (
          <span key={group.id} className={tagClass} style={{ backgroundColor: groupTagBackground(group.color) }}>
            <span className="min-w-0 break-words">{group.name}</span>
            <button
              type="button"
              disabled={busy}
              aria-label={`Odłącz od grupy ${group.name}`}
              title="Usuń przypisanie"
              className="flex h-4 w-4 shrink-0 items-center justify-center rounded text-sm leading-none text-slate-500 hover:bg-black/10 hover:text-slate-900 disabled:opacity-40"
              onClick={() => void run(() => onRemove(group.id))}
            >
              ×
            </button>
          </span>
        ))}
        <button
          ref={buttonRef}
          type="button"
          title="Dodaj grupę"
          aria-label="Dodaj grupę"
          aria-expanded={open}
          disabled={busy}
          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-white text-lg leading-none text-slate-500 hover:border-slate-400 hover:bg-slate-50"
          onClick={() => {
            if (open) closeMenu()
            else {
              setError(null)
              setOpen(true)
            }
          }}
        >
          +
        </button>
      </div>

      {open && (
        <div
          className="fixed z-50 flex flex-col overflow-hidden rounded-lg border border-slate-200 bg-white text-slate-800 shadow-xl"
          style={position ? { ...position, colorScheme: 'light' } : { visibility: 'hidden' }}
        >
          <div className="shrink-0 border-b border-slate-200 p-2">
            <input
              ref={queryRef}
              type="text"
              role="combobox"
              aria-expanded="true"
              aria-controls={listId}
              aria-autocomplete="list"
              aria-activedescendant={highlighted >= 0 ? `${listId}-${highlighted}` : undefined}
              aria-label="Wyszukaj lub utwórz grupę"
              placeholder="Wyszukaj lub utwórz…"
              value={query}
              readOnly={busy}
              className="w-full rounded-md bg-slate-50 px-2.5 py-2 text-sm text-slate-900 outline-none focus:ring-1 focus:ring-slate-300"
              onChange={(event) => {
                setQuery(event.target.value)
                setActive(null)
                setError(null)
              }}
            />
          </div>
          <div id={listId} role="listbox" className="min-h-0 overflow-y-auto p-1">
            {options.map((option, index) => {
              const existing = 'group' in option
              return (
                <button
                  key={existing ? option.group.id : 'create'}
                  id={`${listId}-${index}`}
                  type="button"
                  role="option"
                  aria-selected={highlighted === index}
                  disabled={busy}
                  className={`flex w-full items-center gap-2 rounded-md px-2 py-2 text-left text-sm disabled:opacity-50 ${highlighted === index ? 'bg-slate-100' : 'hover:bg-slate-50'}`}
                  onPointerMove={() => setActive(index)}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => choose(option)}
                >
                  {existing ? (
                    <>
                      <span className={tagClass} style={{ backgroundColor: groupTagBackground(option.group.color) }}>
                        <span className="min-w-0 break-words">{option.group.name}</span>
                      </span>
                      <span className="ml-auto shrink-0 text-slate-400" aria-hidden="true">+</span>
                    </>
                  ) : (
                    <>
                      <span aria-hidden="true" className="shrink-0 text-base text-slate-500">+</span>
                      <span className="min-w-0 break-words">Utwórz „{option.name}”</span>
                    </>
                  )}
                </button>
              )
            })}
            {!options.length && (
              <p className="px-2 py-2 text-xs text-slate-500">
                {exact && assignedIds.has(exact.id) ? 'Osoba już należy do tej grupy.' : 'Wpisz nazwę nowej grupy.'}
              </p>
            )}
          </div>
          {busy && <p role="status" className="px-3 py-1.5 text-xs text-slate-500">Zapisywanie…</p>}
          {error && <p role="alert" className="px-3 py-2 text-xs text-red-600">{error}</p>}
        </div>
      )}

      {!open && error && <p role="alert" className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  )
}
