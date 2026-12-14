
import type { ReactNode } from 'react'

type GraphWorldProps = {
  children: ReactNode
  offsetX: number
  offsetY: number
  zoom: number
}

export default function GraphWorld({
  children,
  offsetX,
  offsetY,
  zoom,
}: GraphWorldProps) {
  return (
    <div
      className="absolute inset-0"
      style={{
        transform: `translate(${offsetX}px, ${offsetY}px) scale(${zoom})`,
        transformOrigin: `0 0`,
      }}
    >
      {children}
    </div>
  )
}