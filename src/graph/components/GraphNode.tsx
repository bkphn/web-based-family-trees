
import { useRef, type PointerEvent, type ReactNode } from 'react'
import { DEFAULT_GRAPH_NODE_RADIUS, type GraphNodeData } from '../types'

type GraphNodeProps = {
  node: GraphNodeData
  onMove: (id: string, dx: number, dy: number) => void
  onDragEnd?: (id: string) => void
  onSelect?: (id: string, clientX: number, clientY: number) => void
  onConnectStart?: (id: string, clientX: number, clientY: number) => void
  connectionHandleAngle?: number | null
  onContextMenu?: (id: string, clientX: number, clientY: number) => void
  children?: ReactNode
}

export default function GraphNode({
  node,
  onMove,
  onDragEnd,
  onSelect,
  onConnectStart,
  connectionHandleAngle = null,
  onContextMenu,
  children,
}: GraphNodeProps) {
  const previousPointer = useRef<{ x: number; y: number } | null>(null)
  const hasMoved = useRef(false)
  const radius = node.radius ?? DEFAULT_GRAPH_NODE_RADIUS

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return

    event.stopPropagation()

    previousPointer.current = {
      x: event.clientX,
      y: event.clientY,
    }

    hasMoved.current = false

    event.currentTarget.setPointerCapture(event.pointerId)
  }

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return
    if (!previousPointer.current) return

    const dx = event.clientX - previousPointer.current.x
    const dy = event.clientY - previousPointer.current.y

    if (dx !== 0 || dy !== 0) {
      hasMoved.current = true
    }

    previousPointer.current = {
      x: event.clientX,
      y: event.clientY,
    }

    onMove(node.id, dx, dy)
  }

  const handlePointerUp = (event: PointerEvent<HTMLDivElement>) => {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return

    const wasDragged = hasMoved.current

    previousPointer.current = null
    hasMoved.current = false

    event.currentTarget.releasePointerCapture(event.pointerId)

    if (wasDragged) {
      onDragEnd?.(node.id)
    } else {
      onSelect?.(node.id, event.clientX, event.clientY)
    }
  }

  const handlePointerCancel = () => {
    previousPointer.current = null
    hasMoved.current = false
  }

  return (
    <div
      className="pointer-events-auto absolute flex
                 -translate-x-1/2 -translate-y-1/2
                 items-center justify-center rounded-full
                 border border-slate-300 bg-white text-slate-900 shadow-sm
                 cursor-grab active:cursor-grabbing select-none touch-none"
      style={{
        left: node.x,
        top: node.y,
        width: radius * 2,
        height: radius * 2,
      }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
      onContextMenu={(event) => {
        event.preventDefault()
        event.stopPropagation()

        onContextMenu?.(node.id, event.clientX, event.clientY)
      }}
      data-graph-node="true"
    >
      {children ?? node.label}

      {onConnectStart && connectionHandleAngle !== null && (
        <button
          type="button"
          data-graph-connect-handle={node.id}
          aria-label="Utwórz połączenie"
          title="Utwórz połączenie"
          className="pointer-events-auto absolute z-10 flex h-5 w-5 -translate-x-1/2 -translate-y-1/2 cursor-crosshair items-center justify-center rounded-full border border-slate-400 bg-white text-base leading-none text-slate-700 shadow-sm hover:border-slate-700"
          style={{
            left: `calc(50% + ${radius * Math.cos(connectionHandleAngle)}px)`,
            top: `calc(50% + ${radius * Math.sin(connectionHandleAngle)}px)`,
          }}
          onPointerDown={(event) => event.stopPropagation()}
          onPointerUp={(event) => event.stopPropagation()}
          onClick={(event) => {
            event.stopPropagation()
            onConnectStart(node.id, event.clientX, event.clientY)
          }}
        >
          +
        </button>
      )}
    </div>
  )
}
