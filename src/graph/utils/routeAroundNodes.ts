import { DEFAULT_GRAPH_NODE_RADIUS, type GraphNodeData } from '../types'
import type { GraphAxis, GraphPoint } from './getGraphEdgePath'

export type Obstacle = {
  left: number
  right: number
  top: number
  bottom: number
}

const EPSILON = 1e-7
const TURN_COST = 24
const PORT_STUB = 3
const MAX_EXPANSIONS = 10000

// Koła zastępujemy prostokątami z zapasem. Dzięki temu trasy
// przechodzą także poza narożnikami obszaru otaczającego zdjęcie.
export function makeObstacles(
  nodes: readonly GraphNodeData[],
  source: GraphNodeData,
  target: GraphNodeData,
  margin: number,
): Obstacle[] {
  return nodes.flatMap((node) => {
    const radius = node.radius ?? DEFAULT_GRAPH_NODE_RADIUS
    if (node.id === source.id || node.id === target.id || radius <= 0) return []
    return [square(node, radius + margin)]
  })
}

function square(point: GraphPoint, radius: number): Obstacle {
  return {
    left: point.x - radius, right: point.x + radius,
    top: point.y - radius, bottom: point.y + radius,
  }
}

function inside(p: GraphPoint, box: Obstacle): boolean {
  return p.x > box.left + EPSILON && p.x < box.right - EPSILON &&
    p.y > box.top + EPSILON && p.y < box.bottom - EPSILON
}

function segmentBlocked(a: GraphPoint, b: GraphPoint, boxes: readonly Obstacle[]): boolean {
  if (Math.abs(a.y - b.y) <= EPSILON) {
    const left = Math.min(a.x, b.x)
    const right = Math.max(a.x, b.x)
    return boxes.some((box) =>
      a.y > box.top + EPSILON && a.y < box.bottom - EPSILON &&
      Math.max(left, box.left) < Math.min(right, box.right) - EPSILON,
    )
  }
  if (Math.abs(a.x - b.x) <= EPSILON) {
    const top = Math.min(a.y, b.y)
    const bottom = Math.max(a.y, b.y)
    return boxes.some((box) =>
      a.x > box.left + EPSILON && a.x < box.right - EPSILON &&
      Math.max(top, box.top) < Math.min(bottom, box.bottom) - EPSILON,
    )
  }
  return true
}

export function pathClearsObstacles(path: readonly GraphPoint[], boxes: readonly Obstacle[]): boolean {
  for (let i = 1; i < path.length; i++) {
    if (segmentBlocked(path[i - 1], path[i], boxes)) return false
  }
  return true
}

type Direction = 0 | 1 | 2 | 3 | 4
type Port = { point: GraphPoint; tip: GraphPoint; direction: Direction }
const MOVES = [
  { dx: 1, dy: 0 }, { dx: -1, dy: 0 },
  { dx: 0, dy: 1 }, { dx: 0, dy: -1 },
] as const

function axis(dir: Direction): GraphAxis | undefined {
  return dir === 4 ? undefined : dir < 2 ? 'horizontal' : 'vertical'
}

function endpointPadding(node: GraphNodeData): number {
  const radius = node.radius ?? DEFAULT_GRAPH_NODE_RADIUS
  return radius > 0 ? radius + 1 : 0
}

function ports(node: GraphNodeData, requiredAxis?: GraphAxis): Port[] {
  const radius = endpointPadding(node)
  if (radius === 0) {
    return [{ point: { x: node.x, y: node.y }, tip: { x: node.x, y: node.y }, direction: 4 }]
  }

  return MOVES.flatMap(({ dx, dy }, index) => {
    const direction = index as Direction
    if (requiredAxis && axis(direction) !== requiredAxis) return []
    return [{
      direction,
      point: { x: node.x + dx * (radius + PORT_STUB), y: node.y + dy * (radius + PORT_STUB) },
      tip: { x: node.x + dx * radius, y: node.y + dy * radius },
    }]
  })
}

type QueueEntry = { key: number; score: number; cost: number }

// Kolejka priorytetowa A*: nie sortujemy całej listy przy każdym kroku.
class MinHeap {
  private entries: QueueEntry[] = []

  get length() { return this.entries.length }

  push(entry: QueueEntry) {
    const entries = this.entries
    let i = entries.length
    entries.push(entry)
    while (i > 0) {
      const parent = (i - 1) >> 1
      if (entries[parent].score <= entry.score) break
      entries[i] = entries[parent]
      i = parent
    }
    entries[i] = entry
  }

  pop(): QueueEntry | undefined {
    const entries = this.entries
    if (!entries.length) return undefined
    const result = entries[0]
    const last = entries.pop()!
    if (entries.length) {
      let i = 0
      while (i * 2 + 1 < entries.length) {
        let child = i * 2 + 1
        if (child + 1 < entries.length && entries[child + 1].score < entries[child].score) child++
        if (entries[child].score >= last.score) break
        entries[i] = entries[child]
        i = child
      }
      entries[i] = last
    }
    return result
  }
}

function samePoint(a: GraphPoint, b: GraphPoint): boolean {
  return Math.abs(a.x - b.x) <= EPSILON && Math.abs(a.y - b.y) <= EPSILON
}

function simplifyPath(points: GraphPoint[]): GraphPoint[] {
  const result: GraphPoint[] = []
  for (const point of points) {
    if (result.length && samePoint(point, result[result.length - 1])) continue
    const a = result[result.length - 2]
    const b = result[result.length - 1]
    if (a && b &&
      ((Math.abs(a.x - b.x) <= EPSILON && Math.abs(b.x - point.x) <= EPSILON && (b.y - a.y) * (point.y - b.y) > 0) ||
       (Math.abs(a.y - b.y) <= EPSILON && Math.abs(b.y - point.y) <= EPSILON && (b.x - a.x) * (point.x - b.x) > 0))) {
      result[result.length - 1] = point
    } else {
      result.push(point)
    }
  }
  return result
}

function search(
  source: GraphNodeData,
  target: GraphNodeData,
  startPorts: Port[],
  endPorts: Port[],
  allBoxes: Obstacle[],
  bounds: Obstacle,
  sourceAxis?: GraphAxis,
): GraphPoint[] | null {
  const boxes = allBoxes.filter((box) =>
    box.left <= bounds.right && box.right >= bounds.left &&
    box.top <= bounds.bottom && box.bottom >= bounds.top,
  )

  // Współrzędne siatki pochodzą z krawędzi przeszkód.
  // Nie zależymy od rozdzielczości ekranu ani wielkości przesunięcia płótna.
  const xSet = new Set([bounds.left, bounds.right])
  const ySet = new Set([bounds.top, bounds.bottom])
  for (const box of boxes) {
    if (box.left >= bounds.left) xSet.add(box.left)
    if (box.right <= bounds.right) xSet.add(box.right)
    if (box.top >= bounds.top) ySet.add(box.top)
    if (box.bottom <= bounds.bottom) ySet.add(box.bottom)
  }
  for (const port of [...startPorts, ...endPorts]) {
    xSet.add(port.point.x)
    ySet.add(port.point.y)
  }
  // Zachowujemy również możliwość prowadzenia linii środkiem między końcami.
  const midX = (source.x + target.x) / 2
  const midY = (source.y + target.y) / 2
  if (midX >= bounds.left && midX <= bounds.right) xSet.add(midX)
  if (midY >= bounds.top && midY <= bounds.bottom) ySet.add(midY)

  const xs = [...xSet].sort((a, b) => a - b)
  const ys = [...ySet].sort((a, b) => a - b)
  const width = xs.length
  const xIndex = new Map(xs.map((x, i) => [x, i]))
  const yIndex = new Map(ys.map((y, i) => [y, i]))
  const cell = (point: GraphPoint) => yIndex.get(point.y)! * width + xIndex.get(point.x)!
  const pointAt = (index: number): GraphPoint => ({ x: xs[index % width], y: ys[Math.floor(index / width)] })
  // Stan obejmuje kierunek nadejścia, bo zakręt ma dodatkowy koszt.
  const stateKey = (index: number, direction: Direction) => index * 5 + direction
  const heuristic = (p: GraphPoint) => Math.max(0,
    Math.abs(p.x - target.x) + Math.abs(p.y - target.y) - endpointPadding(target),
  )
  const queue = new MinHeap()
  const best = new Map<number, number>()
  const parents = new Map<number, number>()
  const starts = new Map<number, Port>()
  const goals = new Map(endPorts.map((port) => [cell(port.point), port]))
  const validCells = new Map<number, boolean>()

  const validCell = (index: number, point: GraphPoint) => {
    let valid = validCells.get(index)
    if (valid === undefined) {
      valid = !boxes.some((box) => inside(point, box))
      validCells.set(index, valid)
    }
    return valid
  }

  for (const port of startPorts) {
    const index = cell(port.point)
    const key = stateKey(index, port.direction)
    if (!validCell(index, port.point)) continue
    const cost = port.direction === 4 ? 0 : PORT_STUB
    best.set(key, cost)
    starts.set(key, port)
    queue.push({ key, cost, score: cost + heuristic(port.point) })
  }

  let solution: { key: number; port: Port; cost: number } | null = null
  let expanded = 0

  while (queue.length && expanded < MAX_EXPANSIONS) {
    const current = queue.pop()!
    if (current.cost !== best.get(current.key)) continue
    if (solution && current.score >= solution.cost) break
    expanded++

    const index = Math.floor(current.key / 5)
    const direction = (current.key % 5) as Direction
    const point = pointAt(index)
    const goal = goals.get(index)

    // Ostatni fragment prowadzi w stronę środka docelowego wierzchołka.
    // Nie pozwalamy na zawracanie tuż przed grotem.
    if (goal && (goal.direction === 4 || direction !== goal.direction)) {
      const tail = goal.direction === 4 ? 0 : PORT_STUB
      const turn = direction !== 4 && goal.direction !== 4 && axis(direction) !== axis(goal.direction) ? TURN_COST : 0
      const cost = current.cost + tail + turn
      if (!solution || cost < solution.cost) solution = { key: current.key, port: goal, cost }
    }

    const ix = index % width
    const iy = Math.floor(index / width)
    for (let d = 0; d < MOVES.length; d++) {
      const nextDirection = d as Direction
      // Od kotwicy rodzicielskiej pierwsza linia ma wychodzić
      // prostopadle do linii łączącej rodziców.
      if (direction === 4 && sourceAxis && axis(nextDirection) !== sourceAxis) continue
      if (direction !== 4 && (direction ^ 1) === nextDirection) continue

      const { dx, dy } = MOVES[d]
      const nx = ix + dx
      const ny = iy + dy
      if (nx < 0 || nx >= width || ny < 0 || ny >= ys.length) continue

      const nextIndex = ny * width + nx
      const next = pointAt(nextIndex)
      if (!validCell(nextIndex, next) || segmentBlocked(point, next, boxes)) continue

      const length = Math.abs(next.x - point.x) + Math.abs(next.y - point.y)
      const turn = direction !== 4 && axis(direction) !== axis(nextDirection) ? TURN_COST : 0
      const cost = current.cost + length + turn
      const key = stateKey(nextIndex, nextDirection)
      if (cost >= (best.get(key) ?? Infinity)) continue

      best.set(key, cost)
      parents.set(key, current.key)
      queue.push({ key, cost, score: cost + heuristic(next) })
    }
  }

  if (!solution) return null

  const points: GraphPoint[] = []
  let current = solution.key
  while (true) {
    points.push(pointAt(Math.floor(current / 5)))
    const previous = parents.get(current)
    if (previous === undefined) break
    current = previous
  }
  const start = starts.get(current)
  if (!start) return null
  return simplifyPath([start.tip, ...points.reverse(), solution.port.tip])
}

/** Ortogonalna trasa z małą liczbą zagięć, omijająca prostokątne przeszkody. */
export function routeAroundNodes(
  source: GraphNodeData,
  target: GraphNodeData,
  obstacles: Obstacle[],
  sourceAxis?: GraphAxis,
): GraphPoint[] | null {
  const guards = [source, target].flatMap((node) => {
    const radius = endpointPadding(node)
    return radius > 0 ? [square(node, radius)] : []
  })
  const boxes = [...obstacles, ...guards]
  const availablePorts = (node: GraphNodeData, requiredAxis?: GraphAxis) =>
    ports(node, requiredAxis).filter((port) =>
      !boxes.some((box) => inside(port.point, box) || inside(port.tip, box)) &&
      !segmentBlocked(port.tip, port.point, boxes),
    )
  const starts = availablePorts(source, sourceAxis)
  const ends = availablePorts(target)
  if (!starts.length || !ends.length) return null

  const allPorts = [...starts, ...ends].map((port) => port.point)
  const base: Obstacle = {
    left: Math.min(...allPorts.map((p) => p.x)),
    right: Math.max(...allPorts.map((p) => p.x)),
    top: Math.min(...allPorts.map((p) => p.y)),
    bottom: Math.max(...allPorts.map((p) => p.y)),
  }
  // Najpierw szukamy lokalnie. Większy obszar jest potrzebny tylko
  // wtedy, gdy np. cała grupa osób blokuje bezpośrednią drogę.
  for (const extra of [96, 320, 960]) {
    const bounds = {
      left: base.left - extra, right: base.right + extra,
      top: base.top - extra, bottom: base.bottom + extra,
    }
    const result = search(source, target, starts, ends, boxes, bounds, sourceAxis)
    if (result && result.length >= 2 && pathClearsObstacles(result, obstacles)) return result
  }
  return null
}
