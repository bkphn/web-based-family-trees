import type { GraphRoutingMode } from '../../../graph/utils/getGraphEdgePath'

type EdgeRoutingToggleProps = {
  mode: GraphRoutingMode
  onChange: (mode: GraphRoutingMode) => void
}

export default function EdgeRoutingToggle({ mode, onChange }: EdgeRoutingToggleProps) {
  const orthogonal = mode === 'orthogonal'
  const label = orthogonal ? 'Włącz dowolne kąty' : 'Włącz kąty proste'

  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={orthogonal}
      title={label}
      className="pointer-events-auto absolute left-6 top-6 flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 shadow-sm hover:bg-slate-100"
      onClick={() => onChange(orthogonal ? 'straight' : 'orthogonal')}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className="h-6 w-6"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {orthogonal
          ? <path d="M3 19 C10 19 8 5 21 5" />
          : <path d="M3 19 H10 V5 H21" />}
      </svg>
    </button>
  )
}
