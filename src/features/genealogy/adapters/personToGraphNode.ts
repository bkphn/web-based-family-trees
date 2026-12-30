import type { GraphNodeData } from '../../../graph/types'
import type { TreePerson } from '../../../types/tree'

export function personToGraphNode(person: TreePerson): GraphNodeData {
  return {
    id: String(person.id),
    label: [person.name, person.surname]
      .filter(Boolean)
      .join(' '),
    x: person.x,
    y: person.y,
  }
}
