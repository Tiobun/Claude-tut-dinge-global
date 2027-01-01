import { Check } from 'lucide-react'
import { progress } from './logic.js'

export const PageTitle = ({ children }) => (
  <header className="bg-decke px-4 pb-4 pt-[calc(1.25rem+env(safe-area-inset-top))] text-white">
    <h1 className="text-2xl font-bold">{children}</h1>
  </header>
)

export default function MoveDay({ store }) {
  const { boxes, settings: { rooms } } = store
  const { total, arrived, missing } = progress(boxes)
  const roomById = Object.fromEntries(rooms.map((r) => [r.id, r]))

  return (
    <>
      <PageTitle>Umzugstag</PageTitle>
      {total === 0 ? (
        <main className="px-4 pt-6 text-lg">
          <p className="mb-4">Sobald du Kartons angelegt hast, hakst du sie hier beim Reintragen ab und siehst, was noch fehlt.</p>
          <a href="#/neu" className="btn-main">Ersten Karton anlegen</a>
        </main>
      ) : (
        <main className="px-4 pt-5">
          <p role="status" className="text-xl font-bold">
            {missing.length ? `${arrived} von ${total} angekommen` : `Alle ${total} Kartons sind da`}
          </p>
          <progress value={arrived} max={total} aria-label="Angekommene Kartons" className="mt-2 h-3 w-full" />
          {missing.length > 0 && missing.length <= 12 && (
            <p className="mt-2 text-lg">Es {missing.length === 1 ? 'fehlt' : 'fehlen'} noch: <strong>{missing.join(', ')}</strong></p>
          )}
          <p className="mb-4 mt-2 text-edding-soft">Tipp einen Karton an, sobald er in der neuen Wohnung steht. Nochmal tippen nimmt es zurück.</p>
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-5">
            {[...boxes].sort((a, b) => a.nr - b.nr).map((b) => {
              const here = b.status !== 'packed'
              const room = roomById[b.room]
              return (
                <button
                  key={b.nr}
                  type="button"
                  aria-pressed={here}
                  aria-label={`Karton ${b.nr}, ${room?.name}, ${here ? 'angekommen' : 'noch unterwegs'}`}
                  disabled={b.status === 'unpacked'}
                  onClick={() => store.updateBox(b.nr, () => ({ status: here ? 'packed' : 'arrived' }))}
                  style={{ '--tape': room?.color }}
                  className={here
                    ? 'flex min-h-28 flex-col items-center justify-center rounded-[3px] border-2 border-dashed border-halle-dark px-1 text-edding-soft'
                    : 'karton flex min-h-28 flex-col items-center justify-center px-1 pt-4'}
                >
                  <span className="flex items-center gap-1 font-marker text-4xl leading-none">{here && <Check size={24} aria-hidden />}{b.nr}</span>
                  <span className="mt-1 w-full truncate text-center font-semibold">{room?.name}</span>
                </button>
              )
            })}
          </div>
        </main>
      )}
    </>
  )
}
