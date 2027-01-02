import {
  DEFAULT_GRAPH_NODE_RADIUS,
  type GraphNodeData,
  type GraphEdgeStyle,
} from '../types'

type GraphEdgeProps = {
  source: GraphNodeData
  target: GraphNodeData
  style?: GraphEdgeStyle
  onSelect?: (clientX: number, clientY: number) => void
  onContextMenu?: (clientX: number, clientY: number) => void
}

export default function GraphEdge({
  source,
  target,
  style,
  onSelect,
  onContextMenu,
}: GraphEdgeProps) {
  const color = style?.color ?? '#94a3b8'
  const lineStyle = style?.lineStyle ?? 'solid'
  const arrowEnd = style?.arrowEnd ?? 'none'

  const sourceRadius = source.radius ?? DEFAULT_GRAPH_NODE_RADIUS
  const targetRadius = target.radius ?? DEFAULT_GRAPH_NODE_RADIUS

  const dx = target.x - source.x
  const dy = target.y - source.y
  const distance = Math.hypot(dx, dy)

  if (distance <= sourceRadius + targetRadius + 2) return null

  const ux = dx / distance
  const uy = dy / distance

  const x1 = source.x + ux * (sourceRadius + 1)
  const y1 = source.y + uy * (sourceRadius + 1)
  const x2 = target.x - ux * (targetRadius + 1)
  const y2 = target.y - uy * (targetRadius + 1)

  const angle = Math.atan2(dy, dx) * 180 / Math.PI

  const dashArray =
    lineStyle === 'dashed' ? '8 5'
    : lineStyle === 'dotted' ? '1 6'
    : undefined

  return (
    <g>
      <line
        x1={x1}
        y1={y1}
        x2={x2}
        y2={y2}
        stroke={color}
        strokeWidth={2}
        strokeDasharray={dashArray}
        strokeLinecap="round"
      />

      <g transform={`translate(${x2} ${y2}) rotate(${angle})`}>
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
        <line
          data-graph-edge="true"
          x1={x1}
          y1={y1}
          x2={x2}
          y2={y2}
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
