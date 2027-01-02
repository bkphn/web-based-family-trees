import GraphWorld from './GraphWorld'
import GraphNode from './GraphNode'
import GraphEdge from './GraphEdge'
import { DEFAULT_GRAPH_NODE_RADIUS, type GraphNodeData, type GraphEdgeData } from '../types'
import { useCallback, useEffect, useRef, useState, type MouseEvent, type PointerEvent, type ReactNode } from 'react'
import type { GraphRoutingMode, GraphAxis } from '../utils/getGraphEdgePath'
import './GraphViewport.css'

type GraphViewportProps = {
  nodes: GraphNodeData[]
  edges: GraphEdgeData[]
  edgeAnchors?: GraphNodeData[]
  edgeAnchorAxes?: ReadonlyMap<string, GraphAxis>
  routingMode?: GraphRoutingMode
  worldUnderlay?: ReactNode
  onCanvasClick?: () => void
  storageKey?: string
  onNodeMove: (id: string, dx: number, dy: number) => void
  renderNode?: (node: GraphNodeData) => ReactNode
  onNodeDragEnd?: (id: string) => void
  onNodeSelect?: (id: string, clientX: number, clientY: number) => void
  connectionSourceId?: string | null
  onConnectionCancel?: () => void
  onNodeConnectStart?: (id: string) => void
  canStartConnection?: (node: GraphNodeData) => boolean
  onEdgeSelect?: (id: string, clientX: number, clientY: number) => void
  onEdgeContextMenu?: (id: string, clientX: number, clientY: number) => void
  onNodeContextMenu?: (id: string, clientX: number, clientY: number) => void
  onCanvasContextMenu?: (position: {
    x: number
    y: number
    clientX: number
    clientY: number
  }) => void
}

// Promień niewidocznego obszaru aktywacji względem promienia zdjęcia.
const CONNECTION_HOVER_FACTOR = 1.6

type ConnectionHandle = { nodeId: string; angle: number }

function findConnectionHandle(
  nodes: GraphNodeData[],
  x: number,
  y: number,
  canStartConnection?: (node: GraphNodeData) => boolean,
  preferredNodeId?: string | null,
): ConnectionHandle | null {
  let nearest: ConnectionHandle | null = null
  let minDistance = Infinity

  for (const node of nodes) {
    if (canStartConnection && !canStartConnection(node)) continue
    const radius = node.radius ?? DEFAULT_GRAPH_NODE_RADIUS
    const dx = x - node.x
    const dy = y - node.y
    const distance = Math.hypot(dx, dy)

    if (distance > radius * CONNECTION_HOVER_FACTOR) continue
    const candidate = { nodeId: node.id, angle: Math.atan2(dy, dx) }
    // Kursor nad istniejącym plusikiem pozostaje przypisany do jego osoby.
    if (node.id === preferredNodeId) return candidate
    if (distance < minDistance) {
      minDistance = distance
      nearest = candidate
    }
  }

  return nearest
}

type ViewportState = {
  offset: { x: number; y: number }
  zoom: number
}

function loadViewport(storageKey?: string): ViewportState {
  const fallback = {
    offset: { x: 80, y: 40 },
    zoom: 1,
  }

  if (!storageKey) return fallback

  try {
    const saved = localStorage.getItem(storageKey)

    if (saved) {
      const data = JSON.parse(saved)

      if (
        Number.isFinite(data?.offset?.x) &&
        Number.isFinite(data?.offset?.y) &&
        Number.isFinite(data?.zoom) &&
        data.zoom >= 0.5 &&
        data.zoom <= 3
      ) {
        return data
      }
    }
  } catch {
  }

  return fallback
}

export default function GraphViewport({
  nodes,
  edges,
  edgeAnchors = [],
  edgeAnchorAxes,
  routingMode = 'straight',
  worldUnderlay,
  onCanvasClick,
  storageKey,
  onNodeMove,
  renderNode,
  onNodeDragEnd,
  onNodeSelect,
  connectionSourceId = null,
  onConnectionCancel,
  onNodeConnectStart,
  canStartConnection,
  onEdgeSelect,
  onEdgeContextMenu,
  onCanvasContextMenu,
  onNodeContextMenu,

}: GraphViewportProps) {

  const [initialViewport] = useState(() => loadViewport(storageKey))
  const [offset, setOffset] = useState(initialViewport.offset)
  const [zoom, setZoom] = useState(initialViewport.zoom)

  useEffect(() => {
    if (!storageKey) return

    try {
      localStorage.setItem(
        storageKey,
        JSON.stringify({ offset, zoom })
      )
    } catch {
    }
  }, [storageKey, offset, zoom])

  const viewportRef = useRef<HTMLDivElement>(null)
  const [connectionPointer, setConnectionPointer] = useState<{ x: number; y: number } | null>(null)
  const [connectionHandle, setConnectionHandle] = useState<ConnectionHandle | null>(null)

  const rememberConnectionPointer = useCallback((clientX: number, clientY: number) => {
    const rect = viewportRef.current?.getBoundingClientRect()
    if (!rect) return
    setConnectionPointer({ x: clientX - rect.left, y: clientY - rect.top })
  }, [])

  // Zapamiętujemy też kliknięcie w menu kontekstowym poza viewportem.
  // Dzięki temu podgląd od razu rozpoczyna się przy aktualnym kursorze.
  const connectionsEnabled = Boolean(onNodeConnectStart)
  useEffect(() => {
    if (!connectionsEnabled) return
    const handlePointerDown = (event: globalThis.PointerEvent) => {
      rememberConnectionPointer(event.clientX, event.clientY)
    }
    document.addEventListener('pointerdown', handlePointerDown, true)
    return () => document.removeEventListener('pointerdown', handlePointerDown, true)
  }, [connectionsEnabled, rememberConnectionPointer])

  const handleConnectionHover = (event: PointerEvent<HTMLDivElement>) => {
    if (connectionSourceId !== null) {
      rememberConnectionPointer(event.clientX, event.clientY)
      return
    }
    if (!connectionsEnabled) return

    const target = event.target as Element
    const handle = target.closest('[data-graph-connect-handle]')
    const onHandle = Boolean(handle)
    // Podczas przytrzymania plusika nie usuwamy go przed zdarzeniem click.
    if (event.buttons !== 0) {
      if (!onHandle) setConnectionHandle(null)
      return
    }
    if (!onHandle && target.closest('button, input, textarea, select')) {
      setConnectionHandle(null)
      return
    }

    const rect = event.currentTarget.getBoundingClientRect()
    const x = (event.clientX - rect.left - offset.x) / zoom
    const y = (event.clientY - rect.top - offset.y) / zoom
    const next = findConnectionHandle(nodes, x, y, canStartConnection, handle?.getAttribute('data-graph-connect-handle'))

    setConnectionHandle((current) =>
      current?.nodeId === next?.nodeId && current?.angle === next?.angle
        ? current
        : next,
    )
  }

  const connectionSource = connectionSourceId === null
    ? undefined
    : nodes.find((node) => node.id === connectionSourceId)
  const previewTarget: GraphNodeData | null = connectionPointer && connectionSource ? {
    id: '__pointer__',
    label: '',
    x: (connectionPointer.x - offset.x) / zoom,
    y: (connectionPointer.y - offset.y) / zoom,
    radius: 0,
  } : null

  const hasPanned = useRef(false)
  const previousPointer = useRef<{
    x: number
    y: number
  } | null>(null)

  const handleContextMenu = (event: MouseEvent<HTMLDivElement>) => {
    event.preventDefault()

    // Osobne menu węzła będzie obsługiwane niezależnie od menu płótna.
    if ((event.target as Element).closest('[data-graph-node], [data-graph-edge]')) return
    if ((event.target as Element).closest('button')) return

    const rect = event.currentTarget.getBoundingClientRect()
    const screenX = event.clientX - rect.left
    const screenY = event.clientY - rect.top

    onCanvasContextMenu?.({
      x: (screenX - offset.x) / zoom,
      y: (screenY - offset.y) / zoom,
      clientX: event.clientX,
      clientY: event.clientY,
    })
  }

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return

    hasPanned.current = false
    previousPointer.current = {
      x: event.clientX,
      y: event.clientY,
    }

    event.currentTarget.setPointerCapture(event.pointerId)
  }

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return
    if (!previousPointer.current) return

    const dx = event.clientX - previousPointer.current.x
    const dy = event.clientY - previousPointer.current.y
    if (dx !== 0 || dy !== 0) hasPanned.current = true

    previousPointer.current = {
      x: event.clientX,
      y: event.clientY,
    }

    setOffset((current) => ({
      x: current.x + dx,
      y: current.y + dy,
    }))
  }

  const handlePointerUp = (event: PointerEvent<HTMLDivElement>) => {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return
    const clickedCanvas = previousPointer.current !== null && !hasPanned.current
    previousPointer.current = null
    hasPanned.current = false
    event.currentTarget.releasePointerCapture(event.pointerId)
    if (clickedCanvas) onCanvasClick?.()
  }

  const handlePointerCancel = () => {
    previousPointer.current = null
    hasPanned.current = false
  }

  useEffect(() => {
    const viewport = viewportRef.current
    if (!viewport) return

    const handleWheel = (event: WheelEvent) => {
      event.preventDefault()

      const rect = viewport.getBoundingClientRect()

      const mouseX = event.clientX - rect.left
      const mouseY = event.clientY - rect.top

      const factor = Math.exp(-event.deltaY * 0.005)

      const newZoom = Math.min(
        3,
        Math.max(0.5, zoom * factor)
      )

      const ratio = newZoom / zoom

      setOffset({
        x: mouseX - (mouseX - offset.x) * ratio,
        y: mouseY - (mouseY - offset.y) * ratio,
      })

      setZoom(newZoom)
    }

    viewport.addEventListener('wheel', handleWheel, {
      passive: false,
    })

    return () => {
      viewport.removeEventListener('wheel', handleWheel)
    }
  }, [zoom, offset.x, offset.y])

  const zoomAtCenter = (direction: number) => {
    const viewport = viewportRef.current
    if (!viewport) return

    const rect = viewport.getBoundingClientRect()

    const centerX = rect.width / 2
    const centerY = rect.height / 2

    const newZoom = Math.min(
      3,
      Math.max(0.5, zoom + direction * 0.25)
    )

    const ratio = newZoom / zoom

    setOffset((current) => ({
      x: centerX - (centerX - current.x) * ratio,
      y: centerY - (centerY - current.y) * ratio,
    }))

    setZoom(newZoom)
  }

  // Kotwice są końcami krawędzi, ale nie są renderowane jako wierzchołki.
  const endpointById = new Map([...edgeAnchors, ...nodes].map((node) => [node.id, node]))

  return (
    <div ref={viewportRef}
    
         className="graph-viewport relative h-full w-full
         overflow-hidden cursor-grab active:cursor-grabbing
         select-none touch-none"
         onPointerDown={handlePointerDown}
         onPointerMoveCapture={handleConnectionHover}
         onPointerDownCapture={(event) => {
           if (!(event.target as Element).closest('[data-graph-connect-handle]')) {
             setConnectionHandle(null)
           }
         }}
         onPointerUpCapture={(event) => {
           if (event.button === 0 && !(event.target as Element).closest('[data-graph-connect-handle]')) {
             handleConnectionHover(event)
           }
         }}
         onPointerLeave={() => setConnectionHandle(null)}
         onPointerMove={handlePointerMove}
         onPointerUp={handlePointerUp}
         onPointerCancel={handlePointerCancel}
         onContextMenuCapture={(event) => {
           if (connectionSourceId === null || !onConnectionCancel) return
           event.preventDefault()
           event.stopPropagation()
           onConnectionCancel()
         }}
         onContextMenu={handleContextMenu} 
 
         style={{backgroundPosition: `${offset.x}px ${offset.y}px`,
                 backgroundSize: `${20 * zoom}px ${20 * zoom}px`}}
        >

      <GraphWorld offsetX={offset.x} offsetY={offset.y} zoom={zoom}>

        {/* Opcjonalna warstwa tła, niezależna od interakcji grafu. */}
        {worldUnderlay}

        {/* Warstwa krawędzi */}
        <svg className="pointer-events-none absolute inset-0 h-full w-full overflow-visible">
          {edges.map((edge) => {
            const source = endpointById.get(edge.sourceId)
            const target = endpointById.get(edge.targetId)

            if (!source || !target) return null

            return (
              <GraphEdge
                key={edge.id}
                source={source}
                target={target}
                style={edge.style}
                routingMode={routingMode}
                obstacles={nodes}
                sourceAxis={edgeAnchorAxes?.get(edge.sourceId)}
                onSelect={onEdgeSelect && connectionSourceId === null
                  ? (x, y) => onEdgeSelect(edge.id, x, y)
                  : undefined}
                onContextMenu={onEdgeContextMenu && connectionSourceId === null
                  ? (x, y) => onEdgeContextMenu(edge.id, x, y)
                  : undefined}
              />
            )
          })}
          {connectionSource && previewTarget && (
            <GraphEdge
              source={connectionSource}
              target={previewTarget}
              routingMode={routingMode}
              obstacles={nodes}
              style={{ color: '#94a3b8', lineStyle: 'dashed' }}
            />
          )}
        </svg>

        {/* Warstwa wierzchołków */}
        <div className="pointer-events-none absolute inset-0">
          {nodes.map((node) => (
            <GraphNode
              key={node.id}
              node={node}
              onMove={(id, dx, dy) => {onNodeMove(id, dx / zoom, dy / zoom)}}
              onDragEnd={onNodeDragEnd}
              onSelect={onNodeSelect}
              connectionHandleAngle={connectionHandle?.nodeId === node.id ? connectionHandle.angle : null}
              onConnectStart={onNodeConnectStart && connectionSourceId === null && (canStartConnection?.(node) ?? true)
                ? (id, x, y) => {
                    rememberConnectionPointer(x, y)
                    setConnectionHandle(null)
                    onNodeConnectStart(id)
                  }
                : undefined}
              onContextMenu={onNodeContextMenu}
            >
              {renderNode?.(node)}
            </GraphNode>
          ))}
        </div>

      </GraphWorld>

              <div
                className="absolute bottom-6 left-6 z-20 flex gap-2"
                onPointerDown={(event) => event.stopPropagation()}
              >
                <button
                  type="button"
                  className="rounded-lg border bg-white px-4 py-2 shadow-sm"
                  onClick={() => zoomAtCenter(-1)}
                >
                  −
                </button>

                <button
                  type="button"
                  className="rounded-lg border bg-white px-4 py-2 shadow-sm"
                  onClick={() => zoomAtCenter(1)}
                >
                  +
                </button>
              </div>
    </div>
  )
}