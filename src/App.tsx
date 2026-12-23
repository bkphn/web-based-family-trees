import { useEffect, useState } from 'react'

import AppLayout from './app/AppLayout'
import GraphViewport from './graph/components/GraphViewport'
import type { GraphNodeData, GraphEdgeData } from './graph/types'
import PersonNode from './features/genealogy/components/PersonNode'
import { personToGraphNode } from './features/genealogy/adapters/personToGraphNode'
import { loadPersonPhotoUrls } from './features/genealogy/utils/loadPersonPhotoUrls'

import { getDataBase } from './db/db'
import { getFullTree } from './repositories/tree.repository'
import {
  getPersonPosition,
  updatePersonPosition,
} from './repositories/personsPositions.repository'
import type { TreeData } from './types/tree'

import './App.css'
import './devTools'

export default function App() {
  const [status, setStatus] = useState('Trwa uruchamianie silnika SQLite...')
  const [tree, setTree] = useState<TreeData | null>(null)
  const [nodes, setNodes] = useState<GraphNodeData[]>([])
  const [photoUrls, setPhotoUrls] = useState<Record<string, string>>({})

  useEffect(() => {
    let isMounted = true
    const createdPhotoUrls: string[] = []

    const init = async () => {
      try {
        await getDataBase()
        if (!isMounted) return

        setStatus('Baza uruchomiła się prawidłowo')

        // Pobieramy istniejące dane. Nie uruchamiamy loadSampleData(),
        // ponieważ usuwa ono poprzednie rekordy i zapisane pozycje.
        const data = await getFullTree()
        if (!isMounted) return
        setTree(data)

        // Łączymy osoby ze współrzędnymi zapisanymi w SQLite.
        const nodeCandidates = await Promise.all(
          data.persons.map(async (person) => {
            const position = await getPersonPosition(person.id)

            if (!position) {
              console.warn(`Brak pozycji dla osoby o ID ${person.id}`)
              return null
            }

            return personToGraphNode(person, position)
          }),
        )

        if (!isMounted) return
        const loadedNodes = nodeCandidates.filter((node) => node !== null)
        setNodes(loadedNodes)

        // Pobieramy zdjęcia główne wszystkich osób z SQLite.
        const urls = await loadPersonPhotoUrls(data.persons)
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
    setNodes((currentNodes) =>
      currentNodes.map((node) =>
        node.id === id
          ? { ...node, x: node.x + dx, y: node.y + dy }
          : node,
      ),
    )
  }

  const handleNodeDragEnd = async (id: string) => {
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

  // Tymczasowo zachowujemy przełącznik i ekran diagnostyczny zespołu.
  const showGraphViewport = true

  return (
    <AppLayout>
      {showGraphViewport ? (
        <GraphViewport
          nodes={nodes}
          edges={graphEdges}
          onNodeMove={handleNodeMove}
          onNodeDragEnd={handleNodeDragEnd}
          renderNode={(node) => {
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
                      #{relation.personAId} {relation.groupAId} &rarr; #{relation.personBId} {relation.groupBId} (typ relacji: {relation.typeId})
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