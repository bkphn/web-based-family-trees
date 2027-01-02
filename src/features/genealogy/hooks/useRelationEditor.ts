import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react'
import type { RelationType, TreeData, TreeRelation } from '../../../types/tree'
import { createRelation, deleteRelation, updateRelation } from '../../../repositories/relations.repository'
import { getRelationTypesWithDefault } from '../services/getRelationTypesWithDefault'

export type RelationMenuState = {
  relationId: number
  x: number
  y: number
  mode: 'types' | 'context'
  types: RelationType[] | null
  error: string | null
}

export function useRelationEditor(
  tree: TreeData | null,
  setTree: Dispatch<SetStateAction<TreeData | null>>,
  onError: (message: string | null) => void,
) {
  const [sourceId, setSourceId] = useState<string | null>(null)
  const [menu, setMenu] = useState<RelationMenuState | null>(null)
  const [busy, setBusy] = useState(false)
  const running = useRef(false)
  const menuRequest = useRef(0)

  const closeMenu = () => {
    menuRequest.current++
    setMenu(null)
  }

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setSourceId(null)
        menuRequest.current++
        setMenu(null)
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [])

  const cancelConnection = () => setSourceId(null)

  const run = async (operation: () => Promise<void>) => {
    if (running.current) return
    running.current = true
    setBusy(true)
    onError(null)
    try {
      await operation()
    } catch (error) {
      onError(error instanceof Error ? error.message : 'Nie udało się wykonać operacji na relacji.')
    } finally {
      running.current = false
      setBusy(false)
    }
  }

  const start = (id: string) => {
    if (running.current || !tree?.persons.some((person) => String(person.id) === id)) return
    closeMenu()
    setSourceId(id)
  }

  const openTypes = async (relationId: number, x: number, y: number) => {
    if (running.current) return
    const request = ++menuRequest.current
    setMenu({ relationId, x, y, mode: 'types', types: null, error: null })
    try {
      const { types } = await getRelationTypesWithDefault()
      if (request === menuRequest.current) {
        setMenu({ relationId, x, y, mode: 'types', types, error: null })
      }
    } catch (error) {
      if (request === menuRequest.current) {
        setMenu({ relationId, x, y, mode: 'types', types: null, error: error instanceof Error ? error.message : 'Nie udało się pobrać typów relacji.' })
      }
    }
  }

  const openContext = (relationId: number, x: number, y: number) => {
    if (running.current) return
    menuRequest.current++
    setMenu({ relationId, x, y, mode: 'context', types: null, error: null })
  }

  const finish = async (targetId: string, x: number, y: number) => {
    if (sourceId === null || sourceId === targetId || running.current) return
    const personAId = Number(sourceId)
    const personBId = Number(targetId)
    if (!tree?.persons.some((person) => person.id === personAId) || !tree.persons.some((person) => person.id === personBId)) return

    setSourceId(null)

    // Na razie jedna widoczna krawędź dla pary; nie nakładamy kolejnej
    // nierozróżnialnej linii na już istniejące połączenie.
    const existing = tree.relations.find((relation) =>
      (relation.personAId === personAId && relation.personBId === personBId) ||
      (relation.personAId === personBId && relation.personBId === personAId),
    )
    if (existing) {
      await openTypes(existing.id, x, y)
      return
    }

    const request = ++menuRequest.current
    await run(async () => {
      const { types, defaultType } = await getRelationTypesWithDefault()
      const id = await createRelation({ personAId, personBId, typeId: defaultType.id })
      const relation: TreeRelation = {
        id, personAId, personBId, groupAId: null, groupBId: null, type: defaultType,
      }
      setTree((current) => current ? { ...current, relations: [...current.relations, relation] } : current)
      // Domyślna relacja jest już zapisana; zamknięcie menu jej nie usuwa.
      if (request === menuRequest.current) {
        setMenu({ relationId: id, x, y, mode: 'types', types, error: null })
      }
    })
  }

  const changeType = async (id: number, type: RelationType) => {
    if (running.current) return
    const relation = tree?.relations.find((candidate) => candidate.id === id)
    if (!relation) return
    closeMenu()
    if (relation.type.id === type.id) return
    await run(async () => {
      await updateRelation(id, { typeId: type.id })
      setTree((current) => current ? {
        ...current,
        relations: current.relations.map((candidate) => candidate.id === id ? { ...candidate, type } : candidate),
      } : current)
    })
  }

  const remove = async (id: number) => {
    if (running.current) return
    closeMenu()
    await run(async () => {
      await deleteRelation(id)
      setTree((current) => current ? {
        ...current,
        relations: current.relations.filter((relation) => relation.id !== id),
      } : current)
    })
  }

  return { sourceId, menu, busy, start, cancelConnection, finish, openTypes, openContext, closeMenu, changeType, remove }
}
