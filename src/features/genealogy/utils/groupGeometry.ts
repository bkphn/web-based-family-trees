import { DEFAULT_GRAPH_NODE_RADIUS, type GraphNodeData } from '../../../graph/types'
import type { TreeGroup } from '../../../types/tree'

export type GroupDisplayMode = 'rings' | 'areas'
type Point = { x: number; y: number }
type Rect = { left: number; top: number; right: number; bottom: number }
type Interval = { left: number; right: number }

export const RING_WIDTH = 3
const RING_GAP = 3
const AREA_PADDING = 14
const AREA_OFFSET = 4
const OUTSIDER_GAP = 9
const CORNER_RADIUS = 12

type GroupMembers = {
  id: number
  color: string
  members: GraphNodeData[]
  memberIds: Set<string>
}

export type GroupRing = {
  groupId: number
  nodeId: string
  x: number
  y: number
  radius: number
  color: string
}

export type GroupArea = {
  groupId: number
  color: string
  path: string
  // Kontury zachowujemy również do testów geometrii.
  contours: Point[][]
}

const radiusOf = (node: GraphNodeData) => node.radius ?? DEFAULT_GRAPH_NODE_RADIUS
const round = (value: number) => Math.round(value * 1000) / 1000

function box(node: GraphNodeData, padding: number): Rect {
  const size = radiusOf(node) + padding
  return {
    left: round(node.x - size), right: round(node.x + size),
    top: round(node.y - size), bottom: round(node.y + size),
  }
}

function bounds(rects: Rect[]): Rect {
  let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity
  for (const rect of rects) {
    left = Math.min(left, rect.left)
    right = Math.max(right, rect.right)
    top = Math.min(top, rect.top)
    bottom = Math.max(bottom, rect.bottom)
  }
  return { left, right, top, bottom }
}

function intersects(a: Rect, b: Rect): boolean {
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top
}

function intersection(a: Rect, b: Rect): Rect | null {
  const rect = {
    left: Math.max(a.left, b.left), right: Math.min(a.right, b.right),
    top: Math.max(a.top, b.top), bottom: Math.min(a.bottom, b.bottom),
  }
  return rect.left < rect.right && rect.top < rect.bottom ? rect : null
}

// Pozycje pobieramy z aktualnego grafu, a nie z kopii osób w TreeGroup,
// dlatego geometria zmienia się także podczas przeciągania.
function getGroupMembers(groups: readonly TreeGroup[], nodes: readonly GraphNodeData[]): GroupMembers[] {
  const nodesById = new Map(nodes.map((node) => [node.id, node]))
  return [...groups].sort((a, b) => a.id - b.id).flatMap((group) => {
    const memberIds = new Set(group.persons.map((member) => String(member.person.id)))
    const members = [...memberIds].flatMap((id) => {
      const node = nodesById.get(id)
      return node && radiusOf(node) > 0 ? [node] : []
    })
    return members.length ? [{ id: group.id, color: group.color, memberIds, members }] : []
  })
}

export function buildGroupRings(groups: readonly TreeGroup[], nodes: readonly GraphNodeData[]): GroupRing[] {
  const rings: GroupRing[] = []
  const counts = new Map<string, number>()

  for (const group of getGroupMembers(groups, nodes)) {
    for (const node of group.members) {
      const index = counts.get(node.id) ?? 0
      counts.set(node.id, index + 1)
      rings.push({
        groupId: group.id,
        nodeId: node.id,
        x: node.x,
        y: node.y,
        radius: radiusOf(node) + RING_GAP + RING_WIDTH / 2 + index * (RING_WIDTH + RING_GAP),
        color: group.color,
      })
    }
  }

  return rings
}

/** Czy inna osoba przecina prostą drogę pomiędzy członkami? */
function blocksConnection(a: Point, b: Point, node: GraphNodeData): boolean {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const lengthSquared = dx * dx + dy * dy
  const t = lengthSquared > 0
    ? Math.max(0, Math.min(1, ((node.x - a.x) * dx + (node.y - a.y) * dy) / lengthSquared))
    : 0
  const distance = Math.hypot(node.x - (a.x + t * dx), node.y - (a.y + t * dy))
  return distance < radiusOf(node) + OUTSIDER_GAP
}

// Łączymy prostokąty w składowe spójne. Osoby z jednej składowej
// otrzymują wspólną ramkę, która zostanie docięta wokół obcych osób.
function connectedFrames(members: GraphNodeData[], outsiders: GraphNodeData[], padding: number): Rect[] {
  const parent = members.map((_, i) => i)
  function find(i: number): number {
    while (parent[i] !== i) {
      parent[i] = parent[parent[i]]
      i = parent[i]
    }
    return i
  }

  for (let i = 0; i < members.length; i++) {
    for (let j = i + 1; j < members.length; j++) {
      const first = find(i)
      const second = find(j)
      if (first === second) continue
      if (!outsiders.some((node) => blocksConnection(members[i], members[j], node))) {
        parent[second] = first
      }
    }
  }

  const components = new Map<number, Rect[]>()
  members.forEach((member, index) => {
    const root = find(index)
    const rects = components.get(root) ?? []
    rects.push(box(member, padding))
    components.set(root, rects)
  })
  return [...components.values()].map(bounds)
}

function unionIntervals(rects: Iterable<Rect>): Interval[] {
  const sorted = [...rects].sort((a, b) => a.left - b.left || a.right - b.right)
  const result: Interval[] = []
  for (const rect of sorted) {
    const last = result[result.length - 1]
    if (last && last.right >= rect.left) {
      last.right = Math.max(last.right, rect.right)
    } else {
      result.push({ left: rect.left, right: rect.right })
    }
  }
  return result
}

/** Różnica uporządkowanych, rozłącznych zbiorów odcinków. */
function subtractIntervals(base: Interval[], cuts: Interval[]): Interval[] {
  const result: Interval[] = []
  let firstCut = 0
  for (const span of base) {
    let cursor = span.left
    while (firstCut < cuts.length && cuts[firstCut].right <= cursor) firstCut++
    for (let j = firstCut; j < cuts.length && cuts[j].left < span.right; j++) {
      const cut = cuts[j]
      if (cut.left > cursor) result.push({ left: cursor, right: Math.min(cut.left, span.right) })
      cursor = Math.max(cursor, cut.right)
      if (cursor >= span.right) break
    }
    if (cursor < span.right) result.push({ left: cursor, right: span.right })
  }
  return result
}

type BoundaryEdge = {
  start: Point
  end: Point
  dir: number // 0 w prawo, 1 w dół, 2 w lewo, 3 w górę
  used: boolean
}

type SweepEvent = { rect: Rect; add: boolean; cut: boolean }
const keyOf = (point: Point) => `${point.x},${point.y}`

/**
 * Różnica sumy ramek i sumy wycięć, bez nakładających się konturów.
 * Przesuwamy poziomą linię po krawędziach prostokątów. Nie budujemy
 * wielkiej bitmapy, więc działa również poza początkowym viewportem.
 */
export function traceRegions(frames: Rect[], exclusions: Rect[]): Point[][] {
  const events = new Map<number, SweepEvent[]>()
  const addEvent = (y: number, event: SweepEvent) => {
    const row = events.get(y) ?? []
    row.push(event)
    events.set(y, row)
  }
  const register = (rect: Rect, cut: boolean) => {
    if (rect.left >= rect.right || rect.top >= rect.bottom) return
    addEvent(rect.top, { rect, cut, add: true })
    addEvent(rect.bottom, { rect, cut, add: false })
  }
  frames.forEach((rect) => register(rect, false))
  exclusions.forEach((rect) => register(rect, true))
  const ys = [...events.keys()].sort((a, b) => a - b)
  const activeFrames = new Set<Rect>()
  const activeCuts = new Set<Rect>()
  const edges: BoundaryEdge[] = []
  const outgoing = new Map<string, BoundaryEdge[]>()

  const edge = (start: Point, end: Point, dir: number) => {
    if (start.x === end.x && start.y === end.y) return
    const item = { start, end, dir, used: false }
    edges.push(item)
    const id = keyOf(start)
    const list = outgoing.get(id) ?? []
    list.push(item)
    outgoing.set(id, list)
  }

  let previous: Interval[] = []
  ys.forEach((y, index) => {
    for (const event of events.get(y) ?? []) {
      const set = event.cut ? activeCuts : activeFrames
      if (event.add) set.add(event.rect)
      else set.delete(event.rect)
    }
    const current = subtractIntervals(unionIntervals(activeFrames), unionIntervals(activeCuts))

    // Granice są skierowane tak, aby wypełnienie pozostawało po prawej.
    for (const span of subtractIntervals(current, previous)) {
      edge({ x: span.left, y }, { x: span.right, y }, 0)
    }
    for (const span of subtractIntervals(previous, current)) {
      edge({ x: span.right, y }, { x: span.left, y }, 2)
    }

    const nextY = ys[index + 1]
    if (nextY !== undefined) {
      current.forEach(({ left, right }) => {
        edge({ x: left, y: nextY }, { x: left, y }, 3)
        edge({ x: right, y }, { x: right, y: nextY }, 1)
      })
    }

    previous = current
  })

  const contours: Point[][] = []
  const rank = (turn: number) => [1, 0, 3, 2][turn]

  for (const first of edges) {
    if (first.used) continue
    const contour: Point[] = []
    let current: BoundaryEdge | undefined = first
    let closed = false

    while (current && !current.used) {
      current.used = true
      contour.push(current.start)
      const end = keyOf(current.end)
      if (end === keyOf(first.start)) {
        closed = true
        break
      }
      const dir: number = current.dir
      const next = (outgoing.get(end) ?? []).filter((candidate) => !candidate.used)
      // Przy zetknięciu dwóch obszarów w pojedynczym punkcie nie
      // łączymy ich przypadkowo w jeden samoprzecinający się kontur.
      next.sort((a, b) => rank((a.dir - dir + 4) % 4) - rank((b.dir - dir + 4) % 4))
      current = next[0]
    }

    if (!closed || contour.length < 4) continue
    const corners = contour.filter((b, i) => {
      const a = contour[(i - 1 + contour.length) % contour.length]
      const c = contour[(i + 1) % contour.length]
      return !((a.x === b.x && b.x === c.x) || (a.y === b.y && b.y === c.y))
    })
    if (corners.length >= 4) contours.push(corners)
  }
  return contours
}

function toward(a: Point, b: Point, length: number): Point {
  const total = Math.hypot(b.x - a.x, b.y - a.y)
  return total ? { x: a.x + (b.x - a.x) * length / total, y: a.y + (b.y - a.y) * length / total } : a
}

function roundedContour(contour: Point[]): string {
  const bends = contour.map((corner, i) => {
    const prev = contour[(i - 1 + contour.length) % contour.length]
    const next = contour[(i + 1) % contour.length]
    const r = Math.min(CORNER_RADIUS, Math.hypot(prev.x - corner.x, prev.y - corner.y) / 2,
      Math.hypot(next.x - corner.x, next.y - corner.y) / 2)
    return { corner, enter: toward(corner, prev, r), leave: toward(corner, next, r) }
  })
  const xy = (p: Point) => `${round(p.x)} ${round(p.y)}`
  return `M ${xy(bends[0].enter)} ${bends.map(({ corner, enter, leave }, i) =>
    `${i ? `L ${xy(enter)} ` : ''}Q ${xy(corner)} ${xy(leave)}`,
  ).join(' ')} Z`
}

export function buildGroupAreas(groups: readonly TreeGroup[], nodes: readonly GraphNodeData[]): GroupArea[] {
  const areas: GroupArea[] = []
  const placed: { bounds: Rect; level: number }[] = []

  for (const group of getGroupMembers(groups, nodes)) {
    // Offset przydzielamy grupom, których obszary mogą się nakładać.
    // Odległe, niezwiązane grupy nie dostają coraz większych marginesów.
    const extent = bounds(group.members.map((node) => box(node, AREA_PADDING + 24)))
    const usedLevels = new Set(placed.filter((item) => intersects(item.bounds, extent)).map((item) => item.level))
    let level = 0
    while (usedLevels.has(level)) level++
    placed.push({ bounds: extent, level })

    const outsiders = nodes.filter((node) => radiusOf(node) > 0 && !group.memberIds.has(node.id))
    const offset = level * AREA_OFFSET
    const frames = connectedFrames(group.members, outsiders, AREA_PADDING + offset)
    const frameBounds = bounds(frames)
    // Jeśli obca osoba jest blisko lub wewnątrz ramki, wycinamy jej
    // obszar z zapasem. Wcięcia i otwory mają ten sam kolor co obrys.
    const exclusions = outsiders.flatMap((node) => {
      const cut = box(node, OUTSIDER_GAP + offset)
      if (!frames.some((frame) => intersects(frame, cut))) return []
      const clipped = intersection(cut, frameBounds)
      return clipped ? [clipped] : []
    })
    const contours = traceRegions(frames, exclusions)
    if (!contours.length) continue

    areas.push({
      groupId: group.id,
      color: group.color,
      contours,
      path: contours.map(roundedContour).join(' '),
    })
  }
  return areas
}
