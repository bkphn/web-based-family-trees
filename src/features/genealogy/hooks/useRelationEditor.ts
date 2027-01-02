import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react'
import type { RelationType, TreeData, TreeRelation } from '../../../types/tree'
import { createRelation } from '../../../repositories/relations.repository'
import { updateRelationsType, deleteRelations } from '../../../repositories/relations.batch.repository'
import { getRelationTypesWithDefault } from '../services/getRelationTypesWithDefault'

export type RelationMenuState = {
  relationIds: number[]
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

  const openTypes = async (relationIds: number[], x: number, y: number) => {
    if (running.current) return
    const request = ++menuRequest.current
    setMenu({ relationIds, x, y, mode: 'types', types: null, error: null })
    try {
      const { types } = await getRelationTypesWithDefault()
      if (request === menuRequest.current) {
        setMenu({ relationIds, x, y, mode: 'types', types, error: null })
      }
    } catch (error) {
      if (request === menuRequest.current) {
        setMenu({ relationIds, x, y, mode: 'types', types: null, error: error instanceof Error ? error.message : 'Nie udało się pobrać typów relacji.' })
      }
    }
  }

  const openContext = (relationIds: number[], x: number, y: number) => {
    if (running.current) return
    menuRequest.current++
    setMenu({ relationIds, x, y, mode: 'context', types: null, error: null })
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
      await openTypes([existing.id], x, y)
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
        setMenu({ relationIds: [id], x, y, mode: 'types', types, error: null })
      }
    })
  }

  const changeType = async (ids: number[], type: RelationType) => {
    if (running.current || !ids.length) return
    const idSet = new Set(ids)
    const relations = tree?.relations.filter((relation) => idSet.has(relation.id)) ?? []
    if (relations.length !== idSet.size) return
    closeMenu()
    if (relations.every((relation) => relation.type.id === type.id)) return

    await run(async () => {
      await updateRelationsType(ids, type.id)
      setTree((current) => current ? {
        ...current,
        relations: current.relations.map((relation) =>
          idSet.has(relation.id) ? { ...relation, type } : relation,
        ),
      } : current)
    })
  }

  const remove = async (ids: number[]) => {
    if (running.current || !ids.length) return
    const idSet = new Set(ids)
    closeMenu()
    await run(async () => {
      await deleteRelations(ids)
      setTree((current) => current ? {
        ...current,
        relations: current.relations.filter((relation) => !idSet.has(relation.id)),
      } : current)
    })
  }

  return { sourceId, menu, busy, start, cancelConnection, finish, openTypes, openContext, closeMenu, changeType, remove }
}
