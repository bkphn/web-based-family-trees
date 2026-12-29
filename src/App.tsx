import { useEffect, useRef, useState } from 'react'


import DraftPersonNode from './features/genealogy/components/DraftPersonNode'
import { createPersonAtPosition } from './features/genealogy/services/createPersonAtPosition'
import AppLayout from './app/AppLayout'
import GraphViewport from './graph/components/GraphViewport'
import type { GraphNodeData, GraphEdgeData } from './graph/types'
import PersonNode from './features/genealogy/components/PersonNode'
import CanvasContextMenu from './features/genealogy/components/CanvasContextMenu'
import { personToGraphNode } from './features/genealogy/adapters/personToGraphNode'
import { loadPersonPhotoUrls } from './features/genealogy/utils/loadPersonPhotoUrls'

import { getDataBase } from './db/db'
import { getFullTree } from './repositories/tree.repository'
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
  const [status, setStatus] = useState('Trwa uruchamianie silnika SQLite...')
  const [tree, setTree] = useState<TreeData | null>(null)
  const [nodes, setNodes] = useState<GraphNodeData[]>([])
  const [photoUrls, setPhotoUrls] = useState<Record<string, string>>({})
  const [canvasMenu, setCanvasMenu] = useState<CanvasMenuPosition | null>(null)
  const [draftNodes, setDraftNodes] = useState<GraphNodeData[]>([])
  const nextDraftId = useRef(0)

  useEffect(() => {
    let isMounted = true
    const createdPhotoUrls: string[] = []

    const init = async () => {
      try {
        await getDataBase()
        if (!isMounted) return

        setStatus('Baza uruchomiła się prawidłowo')

        const data = await getFullTree()
        if (!isMounted) return

        setTree(data)
        setNodes(data.persons.map(personToGraphNode))

        // TreePerson zawiera już zdjęcie główne i pozycję osoby.
        const urls = loadPersonPhotoUrls(data.persons)
        const newUrls = Object.values(urls)

        if (!isMounted) {
          newUrls.forEach((url) => URL.revokeObjectURL(url))
          return
        }

        createdPhotoUrls.push(...newUrls)
        setPhotoUrls(urls)
      } catch (error: unknown) {
        console.error('Złapany błąd:', error)
        if (!isMounted) return

        const message = error instanceof Error ? error.message : 'Nieznany błąd'
        setStatus(`Błąd uruchamiania bazy: ${message}`)
      }
    }

    void init()

    return () => {
      isMounted = false

      // Zwalniamy tymczasowe adresy blob: utworzone dla zdjęć.
      for (const url of createdPhotoUrls) {
        URL.revokeObjectURL(url)
      }
    }
  }, [])

  const graphEdges: GraphEdgeData[] = (tree?.relations ?? []).flatMap(
    (relation) => {
      // Na razie rysujemy tylko relacje osoba–osoba.
      if (relation.personAId === null || relation.personBId === null) {
        return []
      }

      return [{
        id: String(relation.id),
        sourceId: String(relation.personAId),
        targetId: String(relation.personBId),
      }]
    },
  )

  const handleNodeMove = (id: string, dx: number, dy: number) => {
    const moveNode = (node: GraphNodeData): GraphNodeData =>
      node.id === id
        ? { ...node, x: node.x + dx, y: node.y + dy }
        : node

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
      await updatePersonPosition(Number(id), {
        x: node.x,
        y: node.y,
      })
    } catch (error) {
      console.error(`Nie udało się zapisać pozycji osoby ${id}:`, error)
    }
  }

  const visibleNodes: GraphNodeData[] = [...nodes, ...draftNodes]

  const handleSaveDraft = async (id: string, name: string) => {
    const draft = draftNodes.find((node) => node.id === id)

    if (!draft) {
      throw new Error('Nie znaleziono nowej osoby.')
    }

    if (!tree) {
      throw new Error('Dane drzewa nie zostały jeszcze wczytane.')
    }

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

  setTree((current) =>
    current
      ? {
          ...current,
          persons: [...current.persons, newPerson],
        }
      : current
  )

  setNodes((current) => [
    ...current,
    personToGraphNode(newPerson),
  ])

  setDraftNodes((current) =>
    current.filter((node) => node.id !== id)
  )
}

  const showGraphViewport = true

  return (
    <AppLayout>
      {showGraphViewport ? (
        <>
          <GraphViewport
            nodes={visibleNodes}
            edges={graphEdges}
            onNodeMove={handleNodeMove}
            onNodeDragEnd={handleNodeDragEnd}
            onCanvasContextMenu={(position) => setCanvasMenu(position)}
            renderNode={(node) => {
              
            if (isDraftPerson(node.id)) {
              return (
                <DraftPersonNode
                  onSave={(name) => handleSaveDraft(node.id, name)}
                  onCancel={() => {
                    setDraftNodes((current) =>
                      current.filter((draft) => draft.id !== node.id)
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
        </>
      ) : (
        <div style={{ padding: '2rem', fontFamily: 'sans-serif' }}>
          <h1>Multimedialne Drzewa Genealogiczne</h1>
          <p>Status bazy danych:</p>
          <div
            style={{
              padding: '1rem',
              borderRadius: '6px',
              backgroundColor: status.includes('Błąd') ? '#ffebee' : '#e8f5e9',
              border: '1px solid #ccc',
            }}
          >
            <strong>{status}</strong>
          </div>
          {tree ? (
            <div style={{ marginTop: '1.5rem', display: 'flex', gap: '2rem' }}>
              <div>
                <h3>Osoby ({tree.persons.length}):</h3>
                <ul>
                  {tree.persons.map((person) => (
                    <li key={person.id}>
                      <strong>{person.name} {person.surname}</strong> (ur. {person.birthDate}
                      {person.deathDate ? ` - zm. ${person.deathDate}` : ''})
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <h3>Relacje ({tree.relations.length}):</h3>
                <ul>
                  {tree.relations.map((relation) => (
                    <li key={relation.id}>
                      #{relation.personAId} {relation.groupAId} &rarr; #{relation.personBId} {relation.groupBId} (typ relacji: {relation.type.id})
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <h3>Grupy ({tree.groups.length}):</h3>
                <ul>
                  {tree.groups.map((group) => (
                    <li key={group.id}>
                      {group.id} {group.name} ({group.description}) {group.color}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          ) : (
            <p>Ładowanie danych drzewa...</p>
          )}
        </div>
      )}
    </AppLayout>
  )
}
