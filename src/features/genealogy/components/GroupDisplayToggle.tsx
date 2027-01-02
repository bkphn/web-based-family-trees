import type { GroupDisplayMode } from '../utils/groupGeometry'

type GroupDisplayToggleProps = {
  mode: GroupDisplayMode
  onChange: (mode: GroupDisplayMode) => void
}

export default function GroupDisplayToggle({ mode, onChange }: GroupDisplayToggleProps) {
  const areas = mode === 'areas'
  const label = areas ? 'Grupy: przełącz na pierścienie' : 'Grupy: przełącz na obszary'

  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={areas}
      className="pointer-events-auto absolute left-[4.5rem] top-6 flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 shadow-sm hover:bg-slate-100"
      onClick={() => onChange(areas ? 'rings' : 'areas')}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className="h-6 w-6"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {areas ? (
          <>
            <rect x="2.5" y="5" width="19" height="14" rx="3" />
            <circle cx="8" cy="12" r="2.5" />
            <circle cx="16" cy="12" r="2.5" />
          </>
        ) : (
          <>
            <circle cx="12" cy="12" r="9" />
            <circle cx="12" cy="12" r="5.5" />
          </>
        )}
      </svg>
    </button>
  )
}
