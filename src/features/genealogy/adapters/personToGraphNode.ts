import type { GraphNodeData } from '../../../graph/types'
import type { Person, PersonPosition } from '../../../types/tree'


export function personToGraphNode(
  person: Person,
  position: PersonPosition
): GraphNodeData {
  return {
    id: String(person.id),
    label: [person.name, person.surname]
      .filter(Boolean)
      .join(' '),
    x: position.x,
    y: position.y,
  }
}
