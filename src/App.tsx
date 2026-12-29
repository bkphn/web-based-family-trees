import { useEffect, useRef, useState } from 'react'

import AppLayout from './app/AppLayout'
import GraphViewport from './graph/components/GraphViewport'
import type { GraphNodeData, GraphEdgeData } from './graph/types'
import PersonNode from './features/genealogy/components/PersonNode'
import DraftPersonNode from './features/genealogy/components/DraftPersonNode'
import PersonProfilePanel from './features/genealogy/components/PersonProfilePanel'
import CanvasContextMenu from './features/genealogy/components/CanvasContextMenu'
import { personToGraphNode } from './features/genealogy/adapters/personToGraphNode'
import { loadPersonPhotoUrls } from './features/genealogy/utils/loadPersonPhotoUrls'
import { createPersonAtPosition } from './features/genealogy/services/createPersonAtPosition'

import { getDataBase } from './db/db'
import { getFullTree } from './repositories/tree.repository'
import { updatePerson } from './repositories/person.repository'
import { updatePersonPosition } from './repositories/personsPositions.repository'
import type { TreeData, TreePerson } from './types/tree'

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
  const [canvasMenu, setCanvasMenu] = useState<CanvasMenuPosition | null>(null)
  const [draftNodes, setDraftNodes] = useState<GraphNodeData[]>([])
  const [selectedPersonId, setSelectedPersonId] = useState<number | null>(null)
  const nextDraftId = useRef(0)

  useEffect(() => {
    let isMounted = true
    const createdPhotoUrls: string[] = []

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

        createdPhotoUrls.push(...newUrls)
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
      for (const url of createdPhotoUrls) URL.revokeObjectURL(url)
    }
  }, [])

  const graphEdges: GraphEdgeData[] = (tree?.relations ?? []).flatMap(
    (relation) => {
      // Obecnie graf wyświetla relacje osoba–osoba.
      if (relation.personAId === null || relation.personBId === null) return []

      return [{
        id: String(relation.id),
        sourceId: String(relation.personAId),
        targetId: String(relation.personBId),
      }]
    },
  )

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

  const handleSaveDraft = async (id: string, name: string) => {
    const draft = draftNodes.find((node) => node.id === id)
    if (!draft) throw new Error('Nie znaleziono nowej osoby.')
    if (!tree) throw new Error('Dane drzewa nie zostały jeszcze wczytane.')

    const newId = await createPersonAtPosition(name, {
      x: draft.x,
      y: draft.y,
    })

    const newPerson: TreePerson = {
      id: newId,
      name,
      surname: null,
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

  const selectedPerson = tree?.persons.find(
    (person) => person.id === selectedPersonId,
  )

  const visibleNodes: GraphNodeData[] = [...nodes, ...draftNodes]

  return (
    <AppLayout>
      <GraphViewport
        nodes={visibleNodes}
        edges={graphEdges}
        onNodeMove={handleNodeMove}
        onNodeDragEnd={handleNodeDragEnd}
        onCanvasContextMenu={(position) => setCanvasMenu(position)}
        onNodeSelect={(id) => {
          if (isDraftPerson(id)) return
          setSelectedPersonId(Number(id))
          setCanvasMenu(null)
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

      {selectedPerson && (
        <PersonProfilePanel
          key={selectedPerson.id}
          person={selectedPerson}
          photoUrl={photoUrls[String(selectedPerson.id)]}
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
    </AppLayout>
  )
}
