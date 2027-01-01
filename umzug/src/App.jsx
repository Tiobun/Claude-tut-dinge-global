import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Package, Truck, ListChecks, Settings } from 'lucide-react'
import { useKept } from './kept.js'
import { useStore } from '@store'
import BoxList from './BoxList.jsx'
import { NewBox, EditBox } from './BoxForm.jsx'
import MoveDay from './MoveDay.jsx'
import Checklist from './Checklist.jsx'
import More from './More.jsx'

const TABS = [
  { path: '#kartons', label: 'Kartons', Icon: Package },
  { path: '#umzugstag', label: 'Umzugstag', Icon: Truck },
  { path: '#checkliste', label: 'Checkliste', Icon: ListChecks },
  { path: '#mehr', label: 'Mehr', Icon: Settings },
]

function useRoute() {
  const [route, setRoute] = useState(window.location.hash || '#kartons')
  useEffect(() => {
    const onHash = () => setRoute(window.location.hash || '#kartons')
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])
  return route
}

export default function App() {
  const store = useStore()
  const route = useRoute()
  const [query, setQuery] = useKept('suche')
  const listScroll = useRef(0)

  // Liste merkt sich ihre Position, alle anderen Ansichten starten oben
  useLayoutEffect(() => {
    window.scrollTo(0, route === '#kartons' ? listScroll.current : 0)
    if (route !== '#kartons') return
    const onScroll = () => { listScroll.current = window.scrollY }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [route, store.ready])

  const boxNr = Number(route.match(/^#karton-(\d+)$/)?.[1])
  const isForm = route === '#neu' || !!boxNr

  let view = null
  if (store.ready) {
    if (route === '#neu') view = <NewBox store={store} />
    else if (boxNr) view = <EditBox key={boxNr} nr={boxNr} store={store} />
    else if (route === '#umzugstag') view = <MoveDay store={store} />
    else if (route === '#checkliste') view = <Checklist store={store} />
    else if (route === '#mehr') view = <More store={store} />
    else view = <BoxList store={store} query={query} setQuery={setQuery} />
  }

  return (
    <div className="mx-auto max-w-2xl pb-44">
      {store.error && (
        <p role="alert" className="bg-warnung px-4 py-3 font-semibold text-white">{store.error}</p>
      )}
      {view ?? (!store.error && <p role="status" className="px-4 pt-8 text-lg">Kartons werden geladen …</p>)}
      {!isForm && (
        <nav className="fixed inset-x-0 bottom-0 z-20 bg-decke pb-[env(safe-area-inset-bottom)] text-white">
          <div className="mx-auto grid max-w-2xl grid-cols-4">
            {TABS.map(({ path, label, Icon }) => {
              const active = route === path
              return (
                <a
                  key={path}
                  href={path}
                  aria-current={active ? 'page' : undefined}
                  className={`flex min-h-16 flex-col items-center justify-center gap-1 border-t-4 text-sm font-semibold focus-visible:-outline-offset-4 focus-visible:outline-white ${active ? 'border-gurt' : 'border-transparent text-halle'}`}
                >
                  <Icon size={22} aria-hidden />
                  {label}
                </a>
              )
            })}
          </div>
        </nav>
      )}
    </div>
  )
}
