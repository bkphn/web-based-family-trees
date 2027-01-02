import { DEFAULT_GRAPH_NODE_RADIUS, type GraphNodeData } from '../types'
import { getGraphEdgeSegment } from './getGraphEdgeSegment'
import { makeObstacles, pathClearsObstacles, routeAroundNodes } from './routeAroundNodes'

export type GraphRoutingMode = 'straight' | 'orthogonal'
export type GraphAxis = 'horizontal' | 'vertical'
export type GraphPoint = { x: number; y: number }

const EPSILON = 1e-7
const DETOUR_MARGIN = 24
const NODE_CLEARANCE = 12
const TIGHT_NODE_CLEARANCE = 2

function distance(a: GraphPoint, b: GraphPoint): number {
  return Math.hypot(b.x - a.x, b.y - a.y)
}

/** Usuwamy zduplikowane punkty i zbędne punkty na prostych odcinkach. */
function simplify(points: GraphPoint[]): GraphPoint[] {
  const clean: GraphPoint[] = []

  for (const point of points) {
    if (clean.length && distance(clean[clean.length - 1], point) <= EPSILON) continue
    clean.push(point)

    while (clean.length >= 3) {
      const [a, b, c] = clean.slice(-3)
      const dx1 = b.x - a.x
      const dy1 = b.y - a.y
      const dx2 = c.x - b.x
      const dy2 = c.y - b.y
      if (Math.abs(dx1 * dy2 - dy1 * dx2) > EPSILON || dx1 * dx2 + dy1 * dy2 <= 0) break
      clean.splice(clean.length - 2, 1)
    }
  }

  return clean
}

function axisBetween(a: GraphPoint, b: GraphPoint): GraphAxis | undefined {
  if (Math.abs(a.y - b.y) <= EPSILON && Math.abs(a.x - b.x) > EPSILON) return 'horizontal'
  if (Math.abs(a.x - b.x) <= EPSILON && Math.abs(a.y - b.y) > EPSILON) return 'vertical'
  return undefined
}

function padding(node: GraphNodeData): number {
  const radius = node.radius ?? DEFAULT_GRAPH_NODE_RADIUS
  return radius > 0 ? radius + 1 : 0
}

function moveTowards(a: GraphPoint, b: GraphPoint, length: number): GraphPoint {
  const d = distance(a, b)
  return d <= EPSILON ? { ...a } : {
    x: a.x + (b.x - a.x) * length / d,
    y: a.y + (b.y - a.y) * length / d,
  }
}

function projection(point: GraphPoint, a: GraphPoint, b: GraphPoint) {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const squared = dx * dx + dy * dy
  const t = squared > 0
    ? Math.max(0, Math.min(1, ((point.x - a.x) * dx + (point.y - a.y) * dy) / squared))
    : 0
  return { point: { x: a.x + t * dx, y: a.y + t * dy }, t }
}

/**
 * Przycina pierwszą i ostatnią część ścieżki do obwodów wierzchołków.
 * Odrzuca trasę, jeśli którykolwiek z jej odcinków przechodzi przez
 * wierzchołek początkowy lub końcowy.
 */
function clipOrthogonalPath(
  points: GraphPoint[],
  source: GraphNodeData,
  target: GraphNodeData,
  sourceAxis?: GraphAxis,
): GraphPoint[] | null {
  const path = simplify(points)
  if (path.length < 2) return null
  if (sourceAxis && axisBetween(path[0], path[1]) !== sourceAxis) return null

  const startPadding = padding(source)
  const endPadding = padding(target)
  const firstLength = distance(path[0], path[1])
  const lastLength = distance(path[path.length - 2], path[path.length - 1])

  if (path.length === 2) {
    if (firstLength <= startPadding + endPadding + EPSILON) return null
  } else if (firstLength <= startPadding + EPSILON || lastLength <= endPadding + EPSILON) {
    return null
  }

  const start = moveTowards(path[0], path[1], startPadding)
  const end = moveTowards(path[path.length - 1], path[path.length - 2], endPadding)
  path[0] = start
  path[path.length - 1] = end

  for (let i = 0; i < path.length - 1; i++) {
    const a = path[i]
    const b = path[i + 1]
    const axis = axisBetween(a, b)
    if (!axis) return null
    if (i > 0 && axisBetween(path[i - 1], a) === axis) return null

    for (const node of [source, target]) {
      if (distance(node, projection(node, a, b).point) + EPSILON < padding(node)) return null
    }
  }

  return path
}

/** Wspólna geometria dla rysowania, klikania i wyznaczania kotwic krawędzi. */
export function getGraphEdgePath(
  source: GraphNodeData,
  target: GraphNodeData,
  mode: GraphRoutingMode = 'straight',
  sourceAxis?: GraphAxis,
  nodes: readonly GraphNodeData[] = [],
): GraphPoint[] | null {
  const segment = getGraphEdgeSegment(source, target)
  if (!segment) return null
  if (mode === 'straight') {
    return [{ x: segment.x1, y: segment.y1 }, { x: segment.x2, y: segment.y2 }]
  }

  const s = { x: source.x, y: source.y }
  const t = { x: target.x, y: target.y }
  const mx = (s.x + t.x) / 2
  const my = (s.y + t.y) / 2
  const candidates: GraphPoint[][] = []

  if (axisBetween(s, t)) candidates.push([s, t])

  const horizontal = [s, { x: mx, y: s.y }, { x: mx, y: t.y }, t]
  const vertical = [s, { x: s.x, y: my }, { x: t.x, y: my }, t]
  const horizontalL = [s, { x: t.x, y: s.y }, t]
  const verticalL = [s, { x: s.x, y: t.y }, t]

  const preferred = sourceAxis ?? (
    Math.abs(t.x - s.x) >= Math.abs(t.y - s.y) ? 'horizontal' : 'vertical'
  )

  if (preferred === 'horizontal') {
    candidates.push(horizontal, horizontalL, vertical, verticalL)
  } else {
    candidates.push(vertical, verticalL, horizontal, horizontalL)
  }

  // Gdy w środku nie ma miejsca na zakręt, prowadzimy linię na zewnątrz.
  const sp = padding(source)
  const tp = padding(target)
  const left = Math.min(s.x - sp, t.x - tp) - DETOUR_MARGIN
  const right = Math.max(s.x + sp, t.x + tp) + DETOUR_MARGIN
  const top = Math.min(s.y - sp, t.y - tp) - DETOUR_MARGIN
  const bottom = Math.max(s.y + sp, t.y + tp) + DETOUR_MARGIN

  const ys = t.y < s.y ? [top, bottom] : [bottom, top]
  const xs = t.x < s.x ? [left, right] : [right, left]

  const horizontalDetours = xs.map((x) => [s, { x, y: s.y }, { x, y: t.y }, t])
  const verticalDetours = ys.map((y) => [s, { x: s.x, y }, { x: t.x, y }, t])
  candidates.push(...(preferred === 'horizontal'
    ? [...horizontalDetours, ...verticalDetours]
    : [...verticalDetours, ...horizontalDetours]))

  // Dodatkowa trasa zewnętrzna w przypadku bliskiego ułożenia lub dużych
  // różnic promieni. Nadal wszystkie odcinki są poziome lub pionowe.
  for (const x of xs) {
    for (const y of ys) {
      candidates.push(
        [s, { x, y: s.y }, { x, y }, { x: t.x, y }, t],
        [s, { x: s.x, y }, { x, y }, { x, y: t.y }, t],
      )
    }
  }

  const paths: GraphPoint[][] = []
  const obstacles = makeObstacles(nodes, source, target, NODE_CLEARANCE)

  // Najpierw zachowujemy dotychczasową estetykę, jeśli trasa jest wolna.
  // Dopiero gdy żaden prosty wariant nie pasuje, uruchamiamy wyszukiwanie.
  for (const candidate of candidates) {
    const path = clipOrthogonalPath(candidate, source, target, sourceAxis)
    if (!path) continue
    paths.push(path)
    if (pathClearsObstacles(path, obstacles)) return path
  }

  const routed = routeAroundNodes(source, target, obstacles, sourceAxis)
  if (routed) return routed

  // W ciasnym układzie zmniejszamy bufor, ale nadal omijamy zdjęcia.
  const tightObstacles = makeObstacles(nodes, source, target, TIGHT_NODE_CLEARANCE)
  const simple = paths.find((path) => pathClearsObstacles(path, tightObstacles))
  if (simple) return simple
  const tightRoute = routeAroundNodes(source, target, tightObstacles, sourceAxis)
  if (tightRoute) return tightRoute

  // Gdy wierzchołki na siebie nachodzą albo są otoczone bez wolnej drogi,
  // zachowujemy poprzednią widoczną linię zamiast usuwać relację z widoku.
  return paths[0] ?? null
}

export function graphPathLength(path: GraphPoint[]): number {
  let total = 0
  for (let i = 1; i < path.length; i++) total += distance(path[i - 1], path[i])
  return total
}

/** Punkt w zadanej odległości od początku wieloliniowej krawędzi. */
export function pointOnGraphPath(path: GraphPoint[], offset: number): GraphPoint & { axis?: GraphAxis } {
  if (!path.length) throw new Error('Nie można wyznaczyć punktu na pustej krawędzi.')
  let remaining = Math.max(0, offset)

  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1]
    const b = path[i]
    const length = distance(a, b)
    if (remaining <= length || i === path.length - 1) {
      return {
        ...moveTowards(a, b, Math.min(length, remaining)),
        axis: axisBetween(a, b),
      }
    }
    remaining -= length
  }

  return { ...path[0] }
}

/** Pozycja najbliższego rzutu wzdłuż krawędzi, używana do sortowania dzieci. */
export function projectOntoGraphPath(path: GraphPoint[], point: GraphPoint): number {
  let nearest = Infinity
  let nearestOffset = 0
  let passed = 0

  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1]
    const b = path[i]
    const length = distance(a, b)
    const result = projection(point, a, b)
    const d = distance(point, result.point)

    if (d < nearest) {
      nearest = d
      nearestOffset = passed + result.t * length
    }

    passed += length
  }

  return nearestOffset
}
