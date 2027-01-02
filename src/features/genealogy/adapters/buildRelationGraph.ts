import { DEFAULT_GRAPH_NODE_RADIUS, type GraphEdgeData, type GraphNodeData } from '../../../graph/types'
import {
  getGraphEdgePath,
  graphPathLength,
  pointOnGraphPath,
  projectOntoGraphPath,
  type GraphAxis,
  type GraphPoint,
  type GraphRoutingMode,
} from '../../../graph/utils/getGraphEdgePath'
import type { RelationType, TreeRelation } from '../../../types/tree'
import { relationToGraphEdge } from './relationToGraphEdge'

type Entry = { relation: TreeRelation; edge: GraphEdgeData }

type RelationGraph = {
  edges: GraphEdgeData[]
  anchors: GraphNodeData[]
  anchorAxes: Map<string, GraphAxis>
  relationIdsByEdgeId: Map<string, number[]>
}

type JointCandidate = {
  first: Entry
  second: Entry
  link: Entry
  path: GraphPoint[]
}

const MUTED_RELATION_COLOR = '#cbd5e1'

// Baza nie ma jeszcze osobnego pola określającego znaczenie typu relacji.
// Rozpoznajemy ustalone typy po nazwach, nie po lokalnych ID rekordów.
function isParentType(type: RelationType): boolean {
  const name = type.name.trim().toLocaleLowerCase('pl-PL')
  return Boolean(type.directional) &&
    ['rodzicielstwo', 'adopcja', 'rodzic → dziecko'].includes(name)
}

function pairKey(a: string, b: string): string {
  return JSON.stringify([a, b].sort())
}

export function concernsPerson(relation: TreeRelation, personId: number): boolean {
  return relation.personAId === personId || relation.personBId === personId
}

/**
 * Graf pozostaje niezależny od genealogii. Wszystkie kotwice i wspólne
 * krawędzie powstają tutaj, wyłącznie na podstawie zapisanych relacji.
 */
export function buildRelationGraph(
  relations: TreeRelation[],
  nodes: GraphNodeData[],
  focusedPersonId: number | null,
  routingMode: GraphRoutingMode = 'straight',
  obstacleNodes: readonly GraphNodeData[] = nodes,
): RelationGraph {
  const nodeById = new Map(nodes.map((node) => [node.id, node]))
  const entries: Entry[] = []

  for (const relation of relations) {
    if (relation.personAId === null || relation.personBId === null) continue
    const edge = relationToGraphEdge(relation)
    if (edge && nodeById.has(edge.sourceId) && nodeById.has(edge.targetId)) {
      entries.push({ relation, edge })
    }
  }

  const edges: GraphEdgeData[] = []
  const anchors: GraphNodeData[] = []
  const anchorAxes = new Map<string, GraphAxis>()
  const relationIdsByEdgeId = new Map<string, number[]>()

  if (focusedPersonId !== null) {
    // Najpierw wyszarzone krawędzie, potem aktywne – aktywne są na wierzchu.
    for (const highlighted of [false, true]) {
      for (const { relation, edge } of entries) {
        if (concernsPerson(relation, focusedPersonId) !== highlighted) continue
        edges.push(highlighted ? edge : {
          ...edge,
          style: {
            ...edge.style,
            color: MUTED_RELATION_COLOR,
            lineStyle: edge.style?.lineStyle ?? 'solid',
            arrowEnd: edge.style?.arrowEnd ?? 'none',
          },
        })
        relationIdsByEdgeId.set(edge.id, [relation.id])
      }
    }
    return { edges, anchors, anchorAxes, relationIdsByEdgeId }
  }

  const linksByPair = new Map<string, Entry[]>()
  const parentsByChildAndType = new Map<string, Entry[]>()

  for (const entry of entries) {
    const { relation, edge } = entry
    const { sourceId, targetId } = edge
    if (sourceId === targetId) continue

    const key = pairKey(sourceId, targetId)
    const links = linksByPair.get(key) ?? []
    links.push(entry)
    linksByPair.set(key, links)

    if (!isParentType(relation.type)) continue
    // Kierunek połączenia: rodzic -> dziecko.
    const groupKey = JSON.stringify([targetId, relation.type.id])
    const parents = parentsByChildAndType.get(groupKey) ?? []
    parents.push(entry)
    parentsByChildAndType.set(groupKey, parents)
  }

  const candidates: JointCandidate[] = []
  const pathByLinkId = new Map<number, GraphPoint[] | null>()
  const candidateCount = new Map<number, number>()

  for (const parents of parentsByChildAndType.values()) {
    for (let i = 0; i < parents.length; i++) {
      for (let j = i + 1; j < parents.length; j++) {
        const first = parents[i]
        const second = parents[j]
        const a = first.edge.sourceId
        const b = second.edge.sourceId
        if (a === b) continue

        const links = linksByPair.get(pairKey(a, b))
        if (!links?.length) continue

        const link = links[0]

        // Korzystamy z dokładnie tej samej ścieżki, którą rysuje GraphEdge.
        // Zachowujemy jej kierunek, żeby rozstawiać dzieci od jednego końca.
        if (!pathByLinkId.has(link.relation.id)) {
          const start = nodeById.get(link.edge.sourceId)
          const end = nodeById.get(link.edge.targetId)
          pathByLinkId.set(link.relation.id, start && end
            ? getGraphEdgePath(start, end, routingMode, undefined, obstacleNodes)
            : null)
        }
        const path = pathByLinkId.get(link.relation.id)
        if (!path) continue // Rodzice nachodzą na siebie: łączniki zostają osobno.

        candidates.push({ first, second, link, path })

        for (const id of [first.relation.id, second.relation.id]) {
          candidateCount.set(id, (candidateCount.get(id) ?? 0) + 1)
        }
      }
    }
  }

  // Nie wybieramy arbitralnie pary, jeśli jeden rodzic jest kandydatem
  // do połączenia z kilkoma innymi. Nie chowamy też krawędzi bazowej
  // używanej jako kotwica innej wspólnej krawędzi.
  const unambiguous = candidates.filter(({ first, second }) =>
    candidateCount.get(first.relation.id) === 1 &&
    candidateCount.get(second.relation.id) === 1,
  )
  const baseLinks = new Set(unambiguous.map(({ link }) => link.relation.id))
  const hidden = new Set<number>()

  // Dzieci tej samej pary korzystają z jednej puli miejsc na krawędzi.
  const childrenByLink = new Map<number, JointCandidate[]>()

  for (const candidate of unambiguous) {
    const { first, second, link } = candidate
    if ([first.relation.id, second.relation.id].some((id) => baseLinks.has(id))) continue

    const children = childrenByLink.get(link.relation.id) ?? []
    children.push(candidate)
    childrenByLink.set(link.relation.id, children)
  }

  for (const children of childrenByLink.values()) {
    const path = children[0].path
    const length = graphPathLength(path)
    const childPosition = (candidate: JointCandidate) =>
      nodeById.get(candidate.first.edge.targetId)

    // Kolejność zgodna z położeniem dzieci względem połączenia rodziców.
    // Pozwala ograniczyć krzyżowanie linii przy przesuwaniu wierzchołków.
    children.sort((a, b) => {
      const first = childPosition(a)
      const second = childPosition(b)
      const difference = (first ? projectOntoGraphPath(path, first) : 0) -
        (second ? projectOntoGraphPath(path, second) : 0)
      return difference || a.first.edge.targetId.localeCompare(b.first.edge.targetId)
    })

    const spacing = 2 * Math.max(...children.map((candidate) =>
      childPosition(candidate)?.radius ?? DEFAULT_GRAPH_NODE_RADIUS,
    ))
    const span = (children.length - 1) * spacing

    // Zostawiamy przynajmniej 1 jednostkę odstępu od obwodów rodziców.
    const canSpread = length >= span + 2

    children.forEach(({ first, second }, index) => {
      const relationIds = [first.relation.id, second.relation.id].sort((a, b) => a - b)
      const offset = canSpread ? (length - span) / 2 + index * spacing : length / 2
      const { x, y, axis } = pointOnGraphPath(path, offset)

      const id = `joint:${relationIds.join(':')}`
      const anchorId = `anchor:${id}`
      const anchor: GraphNodeData = { id: anchorId, label: '', x, y, radius: 0 }
      const child = nodeById.get(first.edge.targetId)
      const anchorAxis = routingMode === 'orthogonal' && axis
        ? (axis === 'horizontal' ? 'vertical' : 'horizontal')
        : undefined

      // Jeśli nie można narysować wspólnej linii (np. dziecko leży
      // dokładnie na kotwicy), pozostawiamy oryginalne relacje widoczne.
      if (!child || !getGraphEdgePath(anchor, child, routingMode, anchorAxis, obstacleNodes)) return

      anchors.push(anchor)
      if (anchorAxis) {
        // Wspólna linia do dziecka wychodzi prostopadle do rodzicielskiej.
        anchorAxes.set(anchorId, anchorAxis)
      }

      edges.push({ ...first.edge, id, sourceId: anchorId })
      relationIdsByEdgeId.set(id, relationIds)
      relationIds.forEach((id) => hidden.add(id))
    })
  }

  // Wspólne krawędzie są pod zwykłymi, żeby kliknięcie ich styku
  // z krawędzią rodziców nadal pozwalało edytować połączenie rodziców.
  for (const { relation, edge } of entries) {
    if (hidden.has(relation.id)) continue
    edges.push(edge)
    relationIdsByEdgeId.set(edge.id, [relation.id])
  }

  return { edges, anchors, anchorAxes, relationIdsByEdgeId }
}
