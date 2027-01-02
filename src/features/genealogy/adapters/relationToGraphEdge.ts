import type {
  GraphEdgeData,
  GraphArrow,
} from '../../../graph/types'

import type { TreeRelation } from '../../../types/tree'

const ARROW_MAP: Record<number, GraphArrow> = {
  1: 'none',
  2: 'triangle',
  3: 'open',
  4: 'diamond',
  5: 'circle',
}

export function relationToGraphEdge(
  relation: TreeRelation,
): GraphEdgeData | null {
  if (
    relation.personAId === null ||
    relation.personBId === null
  ) {
    return null
  }

  return {
    id: String(relation.id),
    sourceId: String(relation.personAId),
    targetId: String(relation.personBId),

    style: {
      color: relation.type.color,
      lineStyle: relation.type.lineStyle,
      arrowEnd: relation.type.directional
        ? ARROW_MAP[relation.type.arrowId] ?? 'none'
        : 'none',
    },
  }
}