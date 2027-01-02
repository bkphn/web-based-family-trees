export const DEFAULT_GRAPH_NODE_RADIUS = 36

export type GraphNodeData = {
  id: string
  label: string
  x: number
  y: number
  radius?: number
}

export type GraphArrow =
  | 'none'
  | 'triangle'
  | 'open'
  | 'diamond'
  | 'circle'

export type GraphEdgeStyle = {
  color?: string
  lineStyle?: 'solid' | 'dashed' | 'dotted'
  arrowEnd?: GraphArrow
}

export type GraphEdgeData = {
  id: string
  sourceId: string
  targetId: string
  style?: GraphEdgeStyle
}