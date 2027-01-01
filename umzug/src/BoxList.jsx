import { Plus, Search, X, Wine, Weight, Star } from 'lucide-react'
import { roomNames, searchBoxes, tape } from './logic.js'
import { MARKS, STATUSES } from './defaults.js'

export const MARK_ICONS = { fragile: Wine, heavy: Weight, first: Star }
const STATUS_LABEL = Object.fromEntries(STATUSES.map((s) => [s.id, s.label]))

function BoxTile({ box, rooms, hits }) {
  const shown = hits?.length ? hits : box.items
  return (
    <a
      href={`#karton-${box.nr}`}
      style={{ '--tape': tape(box, rooms) }}
      className={`karton flex min-h-36 flex-col px-3 pb-3 pt-6 ${box.status === 'unpacked' ? 'opacity-60' : ''}`}
    >
      <span className="flex items-start justify-between">
        <span className="font-marker text-5xl leading-none">{box.nr}</span>
        <span className="flex gap-1 pt-1">
          {MARKS.filter((m) => box.marks.includes(m.id)).map((m) => {
            const Icon = MARK_ICONS[m.id]
            return <Icon key={m.id} size={20} aria-label={m.label} />
          })}
        </span>
      </span>
      {(hits || box.rooms.length > 1) && <span className="mt-1 break-words font-bold leading-snug">{roomNames(box, rooms)}</span>}
      <span className={`mt-1 line-clamp-2 break-words leading-snug ${hits?.length ? 'font-bold' : ''}`}>
        {shown.join(', ') || (box.photos.length ? 'Nur Foto' : 'Noch nichts notiert')}
      </span>
      {box.status !== 'packed' && (
        <span className="mt-auto pt-1 text-sm font-semibold">{STATUS_LABEL[box.status]}</span>
      )}
    </a>
  )
}

const Grid = ({ children }) => <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{children}</div>

export default function BoxList({ store, query, setQuery }) {
  const { boxes, settings: { rooms } } = store
  const searching = query.trim() !== ''
  const results = searching ? searchBoxes(boxes, rooms, query) : []

  return (
    <>
      <header className="sticky top-0 z-10 bg-decke px-4 pb-4 pt-[calc(1rem+env(safe-area-inset-top))]">
        <h1 className="sr-only">Kartons</h1>
        <div className="relative">
          <Search size={22} className="pointer-events-none absolute left-3 top-4 text-edding-soft" aria-hidden />
          <input
            type="text"
            inputMode="search"
            enterKeyHint="search"
            autoComplete="off"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
            aria-label="Kartons durchsuchen"
            placeholder="Was suchst du?"
            className="h-14 w-full rounded-md bg-white pl-11 pr-12 text-lg placeholder:text-edding-soft focus-visible:outline-gurt"
          />
          {query && (
            <button type="button" onClick={() => setQuery('')} aria-label="Suche leeren" className="absolute right-0 top-0 grid h-14 w-12 place-items-center">
              <X size={22} />
            </button>
          )}
        </div>
      </header>

      <main className="px-4 pt-5">
        {searching && (
          <>
            <p role="status" className="mb-3 font-semibold">
              {results.length === 0
                ? `„${query.trim()}“ steht in keinem Karton. Vielleicht hilft ein anderes Wort oder ein Raum.`
                : results.length === 1 ? '1 Karton' : `${results.length} Kartons`}
            </p>
            <Grid>{results.map(({ box, hits }) => <BoxTile key={box.nr} box={box} hits={hits} rooms={rooms} />)}</Grid>
          </>
        )}

        {!searching && boxes.length === 0 && (
          <div className="karton mt-4 px-5 pb-6 pt-10" style={{ '--tape': '#1D3B63' }}>
            <p className="font-marker text-3xl">Karton 1 wartet</p>
            <p className="mt-2 text-lg leading-snug">
              Pack ihn, mach ein Foto vom Inhalt und schreib die Nummer drauf. Später suchst du hier nach „Wasserkocher“ und weißt, wo er steckt.
            </p>
          </div>
        )}

        {!searching && rooms.map((room) => {
          const own = boxes.filter((b) => b.rooms.includes(room.id)).sort((a, b) => a.nr - b.nr)
          if (!own.length) return null
          return (
            <section key={room.id} className="mb-7">
              <h2 className="mb-2 flex items-baseline justify-between text-xl font-bold">
                {room.name}
                <span className="text-base font-normal text-edding-soft">{own.length === 1 ? '1 Karton' : `${own.length} Kartons`}</span>
              </h2>
              <Grid>{own.map((b) => <BoxTile key={b.nr} box={b} rooms={rooms} />)}</Grid>
            </section>
          )
        })}
      </main>

      <div className="pointer-events-none fixed inset-x-0 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-10 mx-auto max-w-2xl px-4">
        <a href="#neu" className="btn-main pointer-events-auto min-h-14 w-full text-lg shadow-[0_4px_14px_rgba(29,59,99,.35)]">
          <Plus size={24} aria-hidden /> Neuer Karton
        </a>
      </div>
    </>
  )
}
