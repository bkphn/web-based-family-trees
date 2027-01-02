import { useMemo } from 'react'
import {
  type GraphNodeData,
  type GraphEdgeStyle,
} from '../types'
import { getGraphEdgePath, type GraphRoutingMode, type GraphAxis } from '../utils/getGraphEdgePath'

const NO_OBSTACLES: readonly GraphNodeData[] = []

type GraphEdgeProps = {
  source: GraphNodeData
  target: GraphNodeData
  style?: GraphEdgeStyle
  routingMode?: GraphRoutingMode
  sourceAxis?: GraphAxis
  obstacles?: readonly GraphNodeData[]
  onSelect?: (clientX: number, clientY: number) => void
  onContextMenu?: (clientX: number, clientY: number) => void
}

export default function GraphEdge({
  source,
  target,
  style,
  routingMode = 'straight',
  sourceAxis,
  obstacles = NO_OBSTACLES,
  onSelect,
  onContextMenu,
}: GraphEdgeProps) {
  const color = style?.color ?? '#94a3b8'
  const lineStyle = style?.lineStyle ?? 'solid'
  const arrowEnd = style?.arrowEnd ?? 'none'

  const path = useMemo(
    () => getGraphEdgePath(source, target, routingMode, sourceAxis, obstacles),
    [source, target, routingMode, sourceAxis, obstacles],
  )
  if (!path || path.length < 2) return null

  const points = path.map(({ x, y }) => `${x},${y}`).join(' ')
  const end = path[path.length - 1]
  const beforeEnd = path[path.length - 2]
  const angle = Math.atan2(end.y - beforeEnd.y, end.x - beforeEnd.x) * 180 / Math.PI

  const dashArray =
    lineStyle === 'dashed' ? '8 5'
    : lineStyle === 'dotted' ? '1 6'
    : undefined

  return (
    <g>
      <polyline
        points={points}
        fill="none"
        strokeLinejoin="round"
        stroke={color}
        strokeWidth={2}
        strokeDasharray={dashArray}
        strokeLinecap="round"
      />

      <g transform={`translate(${end.x} ${end.y}) rotate(${angle})`}>
        {arrowEnd === 'triangle' && (
          <polygon points="0,0 -12,-6 -12,6" fill={color} />
        )}
        {arrowEnd === 'open' && (
          <polyline
            points="-12,-6 0,0 -12,6"
            fill="none"
            stroke={color}
            strokeWidth={2}
            strokeLinejoin="round"
          />
        )}
        {arrowEnd === 'diamond' && (
          <polygon points="0,0 -7,-5 -14,0 -7,5" fill={color} />
        )}
        {arrowEnd === 'circle' && (
          <circle cx={-6} cy={0} r={6} fill={color} />
        )}
      </g>

      {/* Niewidoczny, szerszy obszar ułatwia kliknięcie cienkiej linii. */}
      {(onSelect || onContextMenu) && (
        <polyline
          data-graph-edge="true"
          points={points}
          fill="none"
          strokeLinejoin="round"
          strokeLinecap="round"
          stroke="transparent"
          strokeWidth={14}
          pointerEvents="stroke"
          className="cursor-pointer"
          onPointerDown={(event) => event.stopPropagation()}
          onPointerUp={(event) => event.stopPropagation()}
          onClick={(event) => {
            event.stopPropagation()
            onSelect?.(event.clientX, event.clientY)
          }}
          onContextMenu={(event) => {
            event.preventDefault()
            event.stopPropagation()
            onContextMenu?.(event.clientX, event.clientY)
          }}
        />
      )}
    </g>
  )
}
