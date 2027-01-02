import { useEffect, useMemo, useRef, useState } from 'react'

import AppLayout from './app/AppLayout'
import GraphViewport from './graph/components/GraphViewport'
import type { GraphRoutingMode } from './graph/utils/getGraphEdgePath'
import EdgeRoutingToggle from './features/genealogy/components/EdgeRoutingToggle'
import GroupDisplayToggle from './features/genealogy/components/GroupDisplayToggle'
import GroupVisualization from './features/genealogy/components/GroupVisualization'
import PersonGroupField from './features/genealogy/components/PersonGroupField'
import { assignPersonToGroup, unassignPersonFromGroup, type GroupAssignment } from './features/genealogy/services/personGroupAssignment'
import type { GroupDisplayMode } from './features/genealogy/utils/groupGeometry'
import type { GraphNodeData } from './graph/types'
import PersonNode from './features/genealogy/components/PersonNode'
import DraftPersonNode from './features/genealogy/components/DraftPersonNode'
import PersonProfilePanel from './features/genealogy/components/PersonProfilePanel'
import CanvasContextMenu from './features/genealogy/components/CanvasContextMenu'
import PersonContextMenu from './features/genealogy/components/PersonContextMenu'
import { personToGraphNode } from './features/genealogy/adapters/personToGraphNode'
import { buildRelationGraph, concernsPerson } from './features/genealogy/adapters/buildRelationGraph'
import { useRelationEditor } from './features/genealogy/hooks/useRelationEditor'
import RelationTypeMenu from './features/genealogy/components/RelationTypeMenu'
import RelationTypeEditor from './features/genealogy/components/RelationTypeEditor'
import {
  saveRelationTypeDefinition,
  deleteRelationTypePreservingRelations,
  type RelationTypeDefinition,
} from './features/genealogy/services/manageRelationTypes'
import { loadPersonPhotoUrls } from './features/genealogy/utils/loadPersonPhotoUrls'
import { photoToObjectUrl } from './features/genealogy/utils/photoToObjectUrl'
import { createPersonAtPosition } from './features/genealogy/services/createPersonAtPosition'

import { getDataBase } from './db/db'
import { getFullTree } from './repositories/tree.repository'
import { updatePerson, deletePerson } from './repositories/person.repository'
import { updatePersonPosition } from './repositories/personsPositions.repository'
import type { Photo, RelationType, TreeData, TreePerson } from './types/tree'

import './App.css'
import './devTools'

const DRAFT_PERSON_PREFIX = '__draft_person__'
const ROUTING_STORAGE_KEY = 'family-trees-edge-routing'
const GROUP_DISPLAY_STORAGE_KEY = 'family-trees-group-display'

function loadGroupDisplayMode(): GroupDisplayMode {
  try {
    return localStorage.getItem(GROUP_DISPLAY_STORAGE_KEY) === 'areas' ? 'areas' : 'rings'
  } catch {
    return 'rings'
  }
}

function loadRoutingMode(): GraphRoutingMode {
  try {
    return localStorage.getItem(ROUTING_STORAGE_KEY) === 'orthogonal'
      ? 'orthogonal'
      : 'straight'
  } catch {
    return 'straight'
  }
}

const isDraftPerson = (id: string): boolean =>
  id.startsWith(DRAFT_PERSON_PREFIX)

type CanvasMenuPosition = {
  x: number
  y: number
  clientX: number
  clientY: number
}

type RelationTypeEditorSession = {
  type: RelationType | null
  relationIds: number[]
  x: number
  y: number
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
  const [typeEditor, setTypeEditor] = useState<RelationTypeEditorSession | null>(null)
  const [focusedPersonId, setFocusedPersonId] = useState<number | null>(null)
  const [routingMode, setRoutingMode] = useState<GraphRoutingMode>(loadRoutingMode)
  const [groupDisplayMode, setGroupDisplayMode] = useState<GroupDisplayMode>(loadGroupDisplayMode)

  useEffect(() => {
    try {
      localStorage.setItem(GROUP_DISPLAY_STORAGE_KEY, groupDisplayMode)
    } catch {
      // Preferencja wizualna nie może blokować aplikacji.
    }
  }, [groupDisplayMode])

  useEffect(() => {
    try {
      localStorage.setItem(ROUTING_STORAGE_KEY, routingMode)
    } catch {
      // Preferencja wizualna nie może blokować aplikacji, jeśli storage jest niedostępny.
    }
  }, [routingMode])

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setFocusedPersonId(null)
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [])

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

  const visibleNodes = useMemo<GraphNodeData[]>(
    () => [...nodes, ...draftNodes],
    [nodes, draftNodes],
  )

  const relationGraph = useMemo(
    () => buildRelationGraph(tree?.relations ?? [], nodes, focusedPersonId, routingMode, visibleNodes),
    [tree?.relations, nodes, focusedPersonId, routingMode, visibleNodes],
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

      setFocusedPersonId((current) => current === id ? null : current)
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
    setFocusedPersonId(null)
    setSelectedPersonId(null)
    setCanvasMenu(null)
    setPersonMenu(null)
    relationEditor.start(id)
  }

  const handleEditPersonRelations = (id: number) => {
    relationEditor.cancelConnection()
    relationEditor.closeMenu()
    setSelectedPersonId(null)
    setCanvasMenu(null)
    setPersonMenu(null)
    setFocusedPersonId(id)
  }

  const exitRelationFocus = () => {
    setFocusedPersonId(null)
    relationEditor.closeMenu()
    setCanvasMenu(null)
    setPersonMenu(null)
  }

  const handleEdgeMenu = (id: string, x: number, y: number, mode: 'types' | 'context') => {
    const relationIds = relationGraph.relationIdsByEdgeId.get(id)
    if (!relationIds?.length || relationEditor.busy) return

    if (focusedPersonId !== null) {
      const isActive = tree?.relations.some((relation) =>
        relationIds.includes(relation.id) && concernsPerson(relation, focusedPersonId),
      )

      if (!isActive) {
        // Kliknięcie wyszarzonej krawędzi tylko kończy tryb edycji osoby.
        exitRelationFocus()
        return
      }
    }

    setSelectedPersonId(null)
    setCanvasMenu(null)
    setPersonMenu(null)
    if (mode === 'types') void relationEditor.openTypes(relationIds, x, y)
    else relationEditor.openContext(relationIds, x, y)
  }

  const openTypeEditor = (type: RelationType | null) => {
    const menu = relationEditor.menu
    if (!menu || relationEditor.busy) return

    setTypeEditor({ type, relationIds: [...menu.relationIds], x: menu.x, y: menu.y })
    relationEditor.closeMenu()
  }

  const closeTypeEditor = (session: RelationTypeEditorSession) => {
    setTypeEditor(null)
    void relationEditor.openTypes(session.relationIds, session.x, session.y)
  }

  const handleSaveType = async (data: RelationTypeDefinition) => {
    const session = typeEditor
    if (!session) throw new Error('Nie otwarto edytora typu relacji.')
    const saved = await saveRelationTypeDefinition(session.type?.id ?? null, data)

    // Definicja typu jest wspólna dla wszystkich korzystających z niej relacji.
    setTree((current) => current ? {
      ...current,
      relations: current.relations.map((relation) =>
        relation.type.id === saved.id ? { ...relation, type: saved } : relation,
      ),
    } : current)

    closeTypeEditor(session)
  }

  const handleDeleteType = async () => {
    const session = typeEditor
    if (!session?.type) throw new Error('Nie wybrano typu relacji do usunięcia.')
    const id = session.type.id
    const fallback = await deleteRelationTypePreservingRelations(id)

    setTree((current) => current ? {
      ...current,
      relations: current.relations.map((relation) =>
        relation.type.id === id ? { ...relation, type: fallback } : relation,
      ),
    } : current)

    closeTypeEditor(session)
  }

  const handleAssignGroup = async (personId: number, assignment: GroupAssignment) => {
    const { group, status } = await assignPersonToGroup(personId, assignment)

    setTree((current) => {
      if (!current) return current
      const person = current.persons.find((candidate) => candidate.id === personId)
      if (!person) return current

      const previous = current.groups.find((candidate) => candidate.id === group.id)
      const updated = {
        ...group,
        persons: [
          ...(previous?.persons.filter((member) => member.person.id !== personId) ?? []),
          { person, status },
        ],
      }

      return {
        ...current,
        groups: previous
          ? current.groups.map((candidate) => candidate.id === group.id ? updated : candidate)
          : [...current.groups, updated],
      }
    })
  }

  const handleUnassignGroup = async (personId: number, groupId: number) => {
    await unassignPersonFromGroup(personId, groupId)
    setTree((current) => current ? {
      ...current,
      groups: current.groups.map((group) => group.id === groupId ? {
        ...group,
        persons: group.persons.filter((member) => member.person.id !== personId),
      } : group),
    } : current)
  }

  const menuRelation = tree?.relations.find((relation) => relation.id === relationEditor.menu?.relationIds[0])

  return (
    <AppLayout overlay={
      <>
        <EdgeRoutingToggle mode={routingMode} onChange={setRoutingMode} />
        <GroupDisplayToggle mode={groupDisplayMode} onChange={setGroupDisplayMode} />
      </>
    }>
      <GraphViewport
        storageKey="family-trees-viewport"
        nodes={visibleNodes}
        worldUnderlay={
          tree && <GroupVisualization groups={tree.groups} nodes={visibleNodes} mode={groupDisplayMode} />
        }
        edges={relationGraph.edges}
        edgeAnchors={relationGraph.anchors}
        edgeAnchorAxes={relationGraph.anchorAxes}
        routingMode={routingMode}
        onCanvasClick={() => {
          if (focusedPersonId !== null) exitRelationFocus()
        }}
        connectionSourceId={relationEditor.sourceId}
        onConnectionCancel={relationEditor.cancelConnection}
        canStartConnection={(node) => focusedPersonId === null && !isDraftPerson(node.id) && !relationEditor.busy}
        onNodeConnectStart={handleStartRelation}
        onEdgeSelect={(id, x, y) => handleEdgeMenu(id, x, y, 'types')}
        onEdgeContextMenu={(id, x, y) => handleEdgeMenu(id, x, y, 'context')}
        onNodeMove={handleNodeMove}
        onNodeDragEnd={handleNodeDragEnd}
        onCanvasContextMenu={(position) => {
          if (relationEditor.sourceId !== null || relationEditor.busy) return
          if (focusedPersonId !== null) {
            exitRelationFocus()
            return
          }
          relationEditor.closeMenu()
          setPersonMenu(null)
          setCanvasMenu(position)
        }}
        onNodeContextMenu={(id, clientX, clientY) => {
          if (relationEditor.sourceId !== null || relationEditor.busy) return
          relationEditor.closeMenu()
          if (focusedPersonId !== null && String(focusedPersonId) !== id) {
            setFocusedPersonId(null)
          }
          if (isDraftPerson(id)) return
          const personId = Number(id)
          if (deletingPersonIds.current.has(personId)) return

          setCanvasMenu(null)
          setPersonMenu({ id: personId, x: clientX, y: clientY })
        }}
        onNodeSelect={(id, x, y) => {
          if (relationEditor.busy) return
          if (focusedPersonId !== null) {
            if (String(focusedPersonId) !== id) exitRelationFocus()
            else relationEditor.closeMenu()
            return
          }
          if (isDraftPerson(id)) return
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
          onEditRelations={() => handleEditPersonRelations(personMenu.id)}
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
          onCreateType={() => openTypeEditor(null)}
          onEditType={openTypeEditor}
          onChoose={(type) => {
            if (relationEditor.menu) void relationEditor.changeType(relationEditor.menu.relationIds, type)
          }}
          onOpenTypes={() => {
            const menu = relationEditor.menu
            if (menu) void relationEditor.openTypes(menu.relationIds, menu.x, menu.y)
          }}
          onDelete={() => {
            if (relationEditor.menu) void relationEditor.remove(relationEditor.menu.relationIds)
          }}
        />
      )}

      {typeEditor && (
        <RelationTypeEditor
          key={typeEditor.type?.id ?? 'new'}
          type={typeEditor.type}
          onClose={() => closeTypeEditor(typeEditor)}
          onSave={handleSaveType}
          onDelete={handleDeleteType}
        />
      )}

      {selectedPerson && (
        <PersonProfilePanel
          key={selectedPerson.id}
          person={selectedPerson}
          photoUrl={photoUrls[String(selectedPerson.id)]}
          onPrimaryPhotoChange={(photo) => handlePrimaryPhotoChange(selectedPerson.id, photo)}
          groups={
            <PersonGroupField
              key={selectedPerson.id}
              personId={selectedPerson.id}
              groups={tree?.groups ?? []}
              onAssign={(assignment) => handleAssignGroup(selectedPerson.id, assignment)}
              onRemove={(id) => handleUnassignGroup(selectedPerson.id, id)}
            />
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
