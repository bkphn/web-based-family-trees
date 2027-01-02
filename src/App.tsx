import { useEffect, useRef, useState } from 'react'

import AppLayout from './app/AppLayout'
import GraphViewport from './graph/components/GraphViewport'
import type { GraphNodeData, GraphEdgeData } from './graph/types'
import PersonNode from './features/genealogy/components/PersonNode'
import DraftPersonNode from './features/genealogy/components/DraftPersonNode'
import PersonProfilePanel from './features/genealogy/components/PersonProfilePanel'
import CanvasContextMenu from './features/genealogy/components/CanvasContextMenu'
import PersonContextMenu from './features/genealogy/components/PersonContextMenu'
import { personToGraphNode } from './features/genealogy/adapters/personToGraphNode'
import { relationToGraphEdge } from './features/genealogy/adapters/relationToGraphEdge'
import { useRelationEditor } from './features/genealogy/hooks/useRelationEditor'
import RelationTypeMenu from './features/genealogy/components/RelationTypeMenu'
import { loadPersonPhotoUrls } from './features/genealogy/utils/loadPersonPhotoUrls'
import { photoToObjectUrl } from './features/genealogy/utils/photoToObjectUrl'
import { createPersonAtPosition } from './features/genealogy/services/createPersonAtPosition'

import { getDataBase } from './db/db'
import { getFullTree } from './repositories/tree.repository'
import { updatePerson, deletePerson } from './repositories/person.repository'
import { updatePersonPosition } from './repositories/personsPositions.repository'
import type { Photo, TreeData, TreePerson } from './types/tree'

import './App.css'
import './devTools'

const DRAFT_PERSON_PREFIX = '__draft_person__'

const isDraftPerson = (id: string): boolean =>
  id.startsWith(DRAFT_PERSON_PREFIX)

type CanvasMenuPosition = {
  x: number
  y: number
  clientX: number
  clientY: number
}

export default function App() {
  const [loadError, setLoadError] = useState<string | null>(null)
  const [tree, setTree] = useState<TreeData | null>(null)
  const [nodes, setNodes] = useState<GraphNodeData[]>([])
  const [photoUrls, setPhotoUrls] = useState<Record<string, string>>({})
  const photoUrlsRef = useRef<Record<string, string>>({})
  const [canvasMenu, setCanvasMenu] = useState<CanvasMenuPosition | null>(null)
  const [personMenu, setPersonMenu] = useState<{
    id: number
    x: number
    y: number
  } | null>(null)
  const [operationError, setOperationError] = useState<string | null>(null)
  const deletingPersonIds = useRef(new Set<number>())
  const [draftNodes, setDraftNodes] = useState<GraphNodeData[]>([])
  const [selectedPersonId, setSelectedPersonId] = useState<number | null>(null)
  const nextDraftId = useRef(0)
  const relationEditor = useRelationEditor(tree, setTree, setOperationError)

  useEffect(() => {
    let isMounted = true

    const init = async () => {
      try {
        await getDataBase()
        if (!isMounted) return

        // Pobieramy istniejące rekordy. Nie resetujemy SQLite danymi demonstracyjnymi.
        const data = await getFullTree()
        if (!isMounted) return

        setTree(data)
        setNodes(data.persons.map(personToGraphNode))

        // TreePerson zawiera już pozycje i dane zdjęć głównych.
        const urls = loadPersonPhotoUrls(data.persons)
        const newUrls = Object.values(urls)

        if (!isMounted) {
          newUrls.forEach((url) => URL.revokeObjectURL(url))
          return
        }

        photoUrlsRef.current = urls
        setPhotoUrls(urls)
      } catch (error: unknown) {
        console.error('Nie udało się wczytać drzewa:', error)
        if (!isMounted) return
        setLoadError(error instanceof Error ? error.message : 'Nieznany błąd')
      }
    }

    void init()

    return () => {
      isMounted = false
      for (const url of Object.values(photoUrlsRef.current)) URL.revokeObjectURL(url)
      photoUrlsRef.current = {}
    }
  }, [])

  const graphEdges: GraphEdgeData[] = (tree?.relations ?? [])
    .map(relationToGraphEdge)
    .filter((edge) => edge !== null)

  const handleNodeMove = (id: string, dx: number, dy: number) => {
    const moveNode = (node: GraphNodeData): GraphNodeData =>
      node.id === id ? { ...node, x: node.x + dx, y: node.y + dy } : node

    if (isDraftPerson(id)) {
      setDraftNodes((current) => current.map(moveNode))
      return
    }

    setNodes((current) => current.map(moveNode))
  }

  const handleNodeDragEnd = async (id: string) => {
    if (isDraftPerson(id)) return

    const node = nodes.find((candidate) => candidate.id === id)
    if (!node) return

    try {
      await updatePersonPosition(Number(id), { x: node.x, y: node.y })
    } catch (error) {
      console.error(`Nie udało się zapisać pozycji osoby ${id}:`, error)
    }
  }

  const handleSaveDraft = async (id: string, fullName: string) => {
    const draft = draftNodes.find((node) => node.id === id)
    if (!draft) throw new Error('Nie znaleziono nowej osoby.')
    if (!tree) throw new Error('Dane drzewa nie zostały jeszcze wczytane.')

    const parts = fullName.trim().split(/\s+/)
    const surname = parts.length > 1 ? parts.pop() ?? null : null
    const name = parts.join(' ')

    const newId = await createPersonAtPosition(name, surname, {
      x: draft.x,
      y: draft.y,
    })

    const newPerson: TreePerson = {
      id: newId,
      name,
      surname,
      birthSurname: null,
      birthDate: null,
      deathDate: null,
      sex: null,
      x: draft.x,
      y: draft.y,
      pinned: false,
      photo: null,
    }

    setTree((current) => current
      ? { ...current, persons: [...current.persons, newPerson] }
      : current,
    )
    setNodes((current) => [...current, personToGraphNode(newPerson)])
    setDraftNodes((current) => current.filter((node) => node.id !== id))
  }

  const handleDeletePerson = async (id: number) => {
    if (deletingPersonIds.current.has(id)) return
    deletingPersonIds.current.add(id)

    setPersonMenu(null)
    setOperationError(null)

    try {
      // Nie pozwalamy na usunięcie osoby bez aktywnego kaskadowego
      // usuwania rekordów zależnych.
      const db = await getDataBase()
      if (db.exec('PRAGMA foreign_keys')[0]?.values[0]?.[0] !== 1) {
        throw new Error('Obsługa kluczy obcych SQLite jest wyłączona.')
      }

      await deletePerson(id)

      setTree((current) => current
        ? {
            ...current,
            persons: current.persons.filter(
              (person) => person.id !== id,
            ),
            relations: current.relations.filter(
              (relation) => relation.personAId !== id && relation.personBId !== id,
            ),
            groups: current.groups.map((group) => ({
              ...group,
              persons: group.persons.filter(
                (member) => member.person.id !== id,
              ),
            })),
          }
        : current,
      )

      setNodes((current) =>
        current.filter((node) => node.id !== String(id)),
      )

      setSelectedPersonId((current) =>
        current === id ? null : current,
      )

      replacePersonPhotoUrl(id, null)
    } catch (error) {
      setOperationError(
        error instanceof Error ? error.message : 'Nie udało się usunąć osoby.',
      )
    } finally {
      deletingPersonIds.current.delete(id)
    }
  }

  // Adresy blob: należą do App, ponieważ używa ich zarówno graf, jak i profil.
  const replacePersonPhotoUrl = (personId: number, photo: Photo | null) => {
    const id = String(personId)
    const next = { ...photoUrlsRef.current }
    const previousUrl = next[id]
    if (photo) next[id] = photoToObjectUrl(photo)
    else delete next[id]
    photoUrlsRef.current = next
    setPhotoUrls(next)
    if (previousUrl) URL.revokeObjectURL(previousUrl)
  }

  const handlePrimaryPhotoChange = (personId: number, photo: Photo | null) => {
    if (deletingPersonIds.current.has(personId)) return
    replacePersonPhotoUrl(personId, photo)
    setTree((current) => current ? {
      ...current,
      persons: current.persons.map((person) => person.id === personId ? { ...person, photo } : person),
      groups: current.groups.map((group) => ({
        ...group,
        persons: group.persons.map((member) => member.person.id === personId
          ? { ...member, person: { ...member.person, photo } }
          : member),
      })),
    } : current)
  }

  const selectedPerson = tree?.persons.find(
    (person) => person.id === selectedPersonId,
  )

  const handleStartRelation = (id: string) => {
    setSelectedPersonId(null)
    setCanvasMenu(null)
    setPersonMenu(null)
    relationEditor.start(id)
  }

  const menuRelation = tree?.relations.find((relation) => relation.id === relationEditor.menu?.relationId)

  const visibleNodes: GraphNodeData[] = [...nodes, ...draftNodes]

  return (
    <AppLayout>
      <GraphViewport
        storageKey="family-trees-viewport"
        nodes={visibleNodes}
        edges={graphEdges}
        connectionSourceId={relationEditor.sourceId}
        onConnectionCancel={relationEditor.cancelConnection}
        canStartConnection={(node) => !isDraftPerson(node.id) && !relationEditor.busy}
        onNodeConnectStart={handleStartRelation}
        onEdgeSelect={(id, x, y) => {
          setSelectedPersonId(null)
          setCanvasMenu(null)
          setPersonMenu(null)
          void relationEditor.openTypes(Number(id), x, y)
        }}
        onEdgeContextMenu={(id, x, y) => {
          setSelectedPersonId(null)
          setCanvasMenu(null)
          setPersonMenu(null)
          relationEditor.openContext(Number(id), x, y)
        }}
        onNodeMove={handleNodeMove}
        onNodeDragEnd={handleNodeDragEnd}
        onCanvasContextMenu={(position) => {
          if (relationEditor.sourceId !== null || relationEditor.busy) return
          relationEditor.closeMenu()
          setPersonMenu(null)
          setCanvasMenu(position)
        }}
        onNodeContextMenu={(id, clientX, clientY) => {
          if (relationEditor.sourceId !== null || relationEditor.busy) return
          relationEditor.closeMenu()
          if (isDraftPerson(id)) return
          const personId = Number(id)
          if (deletingPersonIds.current.has(personId)) return

          setCanvasMenu(null)
          setPersonMenu({ id: personId, x: clientX, y: clientY })
        }}
        onNodeSelect={(id, x, y) => {
          if (isDraftPerson(id) || relationEditor.busy) return
          if (relationEditor.sourceId !== null) {
            void relationEditor.finish(id, x, y)
            return
          }
          relationEditor.closeMenu()
          const personId = Number(id)
          if (deletingPersonIds.current.has(personId)) return

          setSelectedPersonId(personId)
          setCanvasMenu(null)
          setPersonMenu(null)
        }}
        renderNode={(node) => {
          if (isDraftPerson(node.id)) {
            return (
              <DraftPersonNode
                onSave={(name) => handleSaveDraft(node.id, name)}
                onCancel={() => {
                  setDraftNodes((current) =>
                    current.filter((draft) => draft.id !== node.id),
                  )
                }}
              />
            )
          }

          const person = tree?.persons.find(
            (candidate) => String(candidate.id) === node.id,
          )

          return (
            <PersonNode
              name={node.label}
              photoUrl={photoUrls[node.id]}
              startDate={person?.birthDate ?? undefined}
              endDate={person?.deathDate ?? undefined}
            />
          )
        }}
      />

      {canvasMenu && (
        <CanvasContextMenu
          x={canvasMenu.clientX}
          y={canvasMenu.clientY}
          onClose={() => setCanvasMenu(null)}
          onAddPerson={() => {
            const newNode: GraphNodeData = {
              id: `${DRAFT_PERSON_PREFIX}${nextDraftId.current++}`,
              label: '',
              x: canvasMenu.x,
              y: canvasMenu.y,
            }
            setDraftNodes((current) => [...current, newNode])
            setCanvasMenu(null)
          }}
        />
      )}

      {personMenu && (
        <PersonContextMenu
          x={personMenu.x}
          y={personMenu.y}
          onClose={() => setPersonMenu(null)}
          onAddRelation={() => handleStartRelation(String(personMenu.id))}
          onDeletePerson={() => {
            void handleDeletePerson(personMenu.id)
          }}
        />
      )}

      {relationEditor.menu && menuRelation && (
        <RelationTypeMenu
          menu={relationEditor.menu}
          relation={menuRelation}
          onClose={relationEditor.closeMenu}
          onChoose={(type) => void relationEditor.changeType(menuRelation.id, type)}
          onOpenTypes={() => {
            if (relationEditor.menu) {
              void relationEditor.openTypes(menuRelation.id, relationEditor.menu.x, relationEditor.menu.y)
            }
          }}
          onDelete={() => void relationEditor.remove(menuRelation.id)}
        />
      )}

      {selectedPerson && (
        <PersonProfilePanel
          key={selectedPerson.id}
          person={selectedPerson}
          photoUrl={photoUrls[String(selectedPerson.id)]}
          onPrimaryPhotoChange={(photo) => handlePrimaryPhotoChange(selectedPerson.id, photo)}
          groups={tree?.groups
            .filter((group) =>
              group.persons.some(
                (member) => member.person.id === selectedPerson.id,
              ),
            )
            .map((group) => group.name) ?? []
          }
          onClose={() => setSelectedPersonId(null)}
          onSave={async (data) => {
            await updatePerson(selectedPerson.id, data)

            setTree((current) => current
              ? {
                  ...current,
                  persons: current.persons.map((person) =>
                    person.id === selectedPerson.id
                      ? { ...person, ...data }
                      : person,
                  ),
                  groups: current.groups.map((group) => ({
                    ...group,
                    persons: group.persons.map((member) =>
                      member.person.id === selectedPerson.id
                        ? { ...member, person: { ...member.person, ...data } }
                        : member,
                    ),
                  })),
                }
              : current,
            )

            setNodes((current) => current.map((node) =>
              node.id === String(selectedPerson.id)
                ? {
                    ...node,
                    label: [data.name, data.surname].filter(Boolean).join(' '),
                  }
                : node,
            ))
          }}
        />
      )}

      {loadError && (
        <div
          role="alert"
          className="fixed bottom-5 right-5 z-50 max-w-md rounded-lg border border-red-200 bg-white p-4 text-sm text-red-700 shadow-lg"
        >
          Błąd wczytywania drzewa: {loadError}
        </div>
      )}
      {operationError && (
        <div
          role="alert"
          className="fixed bottom-5 right-5 z-50 flex max-w-md items-start gap-3 rounded-lg border border-red-200 bg-white p-3 text-sm text-red-600 shadow-lg"
        >
          <span>{operationError}</span>
          <button
            type="button"
            aria-label="Zamknij komunikat o błędzie"
            className="ml-auto rounded px-1 text-slate-500 hover:bg-slate-100"
            onClick={() => setOperationError(null)}
          >
            ×
          </button>
        </div>
      )}
    </AppLayout>
  )
}
