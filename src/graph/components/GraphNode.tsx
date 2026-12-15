import { useRef, type PointerEvent, type ReactNode } from 'react'
import type { GraphNodeData } from '../types'

type GraphNodeProps = {
  node: GraphNodeData
  onMove: (id: string, dx: number, dy: number) => void
  children?: ReactNode
}

export default function GraphNode({
  node,
  onMove,
  children,
}: GraphNodeProps) {
  const previousPointer = useRef<{ x: number; y: number } | null>(null)

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return

    event.stopPropagation()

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

    onMove(node.id, dx, dy)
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

  return (
    <div
      className="pointer-events-auto absolute flex h-16 w-16
                 -translate-x-1/2 -translate-y-1/2
                 items-center justify-center rounded-full
                 border border-slate-300 bg-white text-slate-900 shadow-sm
                 cursor-grab active:cursor-grabbing select-none touch-none"
      style={{ left: node.x, top: node.y }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
    >
      {children ?? node.label}
    </div>
  )
}
