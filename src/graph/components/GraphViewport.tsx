import GraphWorld from './GraphWorld'
import GraphNode from './GraphNode'
import GraphEdge from './GraphEdge'
import type { GraphNodeData, GraphEdgeData } from '../types'
import { useEffect, useRef, useState, type MouseEvent, type PointerEvent, type ReactNode } from 'react'
import './GraphViewport.css'

type GraphViewportProps = {
  nodes: GraphNodeData[]
  edges: GraphEdgeData[]
  storageKey?: string
  onNodeMove: (id: string, dx: number, dy: number) => void
  renderNode?: (node: GraphNodeData) => ReactNode
  onNodeDragEnd?: (id: string) => void
  onNodeSelect?: (id: string) => void
  onNodeContextMenu?: (id: string, clientX: number, clientY: number) => void
  onCanvasContextMenu?: (position: {
    x: number
    y: number
    clientX: number
    clientY: number
  }) => void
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
  storageKey,
  onNodeMove,
  renderNode,
  onNodeDragEnd,
  onNodeSelect,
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

  const previousPointer = useRef<{
    x: number
    y: number
  } | null>(null)

  const handleContextMenu = (event: MouseEvent<HTMLDivElement>) => {
    event.preventDefault()

    // Osobne menu węzła będzie obsługiwane niezależnie od menu płótna.
    if ((event.target as Element).closest('[data-graph-node]')) return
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
    previousPointer.current = null

    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
  }

  const handlePointerCancel = () => {
    previousPointer.current = null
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

  return (
    <div ref={viewportRef}
    
         className="graph-viewport relative h-full w-full
         overflow-hidden cursor-grab active:cursor-grabbing
         select-none touch-none"
         onPointerDown={handlePointerDown}
         onPointerMove={handlePointerMove}
         onPointerUp={handlePointerUp}
         onPointerCancel={handlePointerCancel}
         onContextMenu={handleContextMenu} 
 
         style={{backgroundPosition: `${offset.x}px ${offset.y}px`,
                 backgroundSize: `${20 * zoom}px ${20 * zoom}px`}}
        >

      <GraphWorld offsetX={offset.x} offsetY={offset.y} zoom={zoom}>

        {/* Warstwa krawędzi */}
        <svg className="pointer-events-none absolute inset-0 h-full w-full overflow-visible">
          {edges.map((edge) => {
            const source = nodes.find(
              (node) => node.id === edge.sourceId
            )

            const target = nodes.find(
              (node) => node.id === edge.targetId
            )

            if (!source || !target) return null

            return (
              <GraphEdge
                key={edge.id}
                source={source}
                target={target}
              />
            )
          })}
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