import { useMemo } from 'react'
import type { GraphNodeData } from '../../../graph/types'
import type { TreeGroup } from '../../../types/tree'
import { buildGroupAreas, buildGroupRings, RING_WIDTH, type GroupDisplayMode } from '../utils/groupGeometry'

type GroupVisualizationProps = {
  groups: readonly TreeGroup[]
  nodes: readonly GraphNodeData[]
  mode: GroupDisplayMode
}

export default function GroupVisualization({ groups, nodes, mode }: GroupVisualizationProps) {
  const rings = useMemo(
    () => mode === 'rings' ? buildGroupRings(groups, nodes) : [],
    [groups, nodes, mode],
  )
  const areas = useMemo(
    () => mode === 'areas' ? buildGroupAreas(groups, nodes) : [],
    [groups, nodes, mode],
  )

  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
    >
      {/* Najpierw wszystkie wypełnienia: przezroczyste kolory mogą się mieszać. */}
      {areas.map((area) => (
        <path key={`fill:${area.groupId}`} d={area.path} fill={area.color} fillOpacity={0.17} fillRule="evenodd" />
      ))}

      {/* Dopiero potem pełne obrysy. Wypełnienie drugiej grupy nie przygasza obrysu pierwszej. */}
      {areas.map((area) => (
        <path
          key={`stroke:${area.groupId}`}
          d={area.path}
          fill="none"
          stroke={area.color}
          strokeWidth={2.5}
          strokeLinejoin="round"
        />
      ))}

      {rings.map((ring) => (
        <circle
          key={`${ring.nodeId}:${ring.groupId}`}
          cx={ring.x}
          cy={ring.y}
          r={ring.radius}
          fill="none"
          stroke={ring.color}
          strokeWidth={RING_WIDTH}
        />
      ))}
    </svg>
  )
}
