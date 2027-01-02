import GraphEdge from '../../../graph/components/GraphEdge'
import type { GraphEdgeStyle, GraphNodeData } from '../../../graph/types'
import type { RelationType } from '../../../types/tree'

// Bez wierzchołków: rysujemy jedynie próbkę krawędzi w menu.
const source: GraphNodeData = { id: 'preview-source', label: '', x: 2, y: 10, radius: 0 }
const target: GraphNodeData = { id: 'preview-target', label: '', x: 54, y: 10, radius: 0 }

function getArrowEnd(type: RelationType): GraphEdgeStyle['arrowEnd'] {
  if (!type.directional) return 'none'

  switch (type.arrowId) {
    case 2: return 'triangle'
    case 3: return 'open'
    case 4: return 'diamond'
    case 5: return 'circle'
    default: return 'none'
  }
}

type RelationTypePreviewProps = {
  type: RelationType
  className?: string
}

export default function RelationTypePreview({
  type,
  className = 'h-5 w-14 shrink-0',
}: RelationTypePreviewProps) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 56 20"
      className={className}
    >
      <GraphEdge
        source={source}
        target={target}
        style={{
          color: type.color,
          lineStyle: type.lineStyle,
          arrowEnd: getArrowEnd(type),
        }}
      />
    </svg>
  )
}
