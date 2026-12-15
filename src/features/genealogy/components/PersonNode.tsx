type PersonNodeProps = {
  name: string
  photoUrl?: string
  startDate?: string
  endDate?: string
}

export default function PersonNode({ name, photoUrl, startDate, endDate }: PersonNodeProps) {
  const initial = name.trim().charAt(0).toUpperCase() || '?'

  return (
    <>
        
      {photoUrl ? (
        <img
            src={photoUrl}
            alt={`Zdjęcie osoby ${name}`}
            draggable={false}
            className="pointer-events-none h-full w-full rounded-full object-cover"
          />
        ) : (
          <span className="pointer-events-none text-xl font-semibold">
            {initial}
          </span>
        )}

      <div
        className="pointer-events-none absolute top-full left-1/2
                  mt-2 flex -translate-x-1/2 flex-col items-center
                  whitespace-nowrap rounded-md bg-white/95
                  px-2 py-1 text-slate-800"
      >
        <span className="text-xs font-medium">
          {name}
        </span>

        {(startDate || endDate) && (
          <div className="flex flex-col items-center text-xs text-slate-500">
            {startDate && <span>* {startDate}</span>}
            {endDate && <span>† {endDate}</span>}
          </div>
        )}
      </div>
  </>
  )
}