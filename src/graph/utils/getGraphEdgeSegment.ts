import { DEFAULT_GRAPH_NODE_RADIUS, type GraphNodeData } from '../types'

/** Oblicza rzeczywiście rysowany fragment krawędzi, poza obwodami węzłów.
 * Punkt o promieniu 0 może służyć jako niewidoczna kotwica innej krawędzi.
 */
export function getGraphEdgeSegment(source: GraphNodeData, target: GraphNodeData) {
  const sourceRadius = source.radius ?? DEFAULT_GRAPH_NODE_RADIUS
  const targetRadius = target.radius ?? DEFAULT_GRAPH_NODE_RADIUS
  const sourcePadding = sourceRadius > 0 ? sourceRadius + 1 : 0
  const targetPadding = targetRadius > 0 ? targetRadius + 1 : 0

  const dx = target.x - source.x
  const dy = target.y - source.y
  const distance = Math.hypot(dx, dy)
  if (distance <= sourcePadding + targetPadding) return null

  const ux = dx / distance
  const uy = dy / distance

  return {
    x1: source.x + ux * sourcePadding,
    y1: source.y + uy * sourcePadding,
    x2: target.x - ux * targetPadding,
    y2: target.y - uy * targetPadding,
    angle: Math.atan2(dy, dx) * 180 / Math.PI,
  }
}
