import { useState } from 'react'
import { ArrowLeft, Camera, Check, Images, Plus, Trash2, X } from 'lucide-react'
import { MARKS, STATUSES } from './defaults.js'
import { addItems, addRooms, nextNumber, roomNames, splitItems, tape, toggleRoom } from './logic.js'
import { ask } from './ask.js'
import { useKept } from './kept.js'
import { photoSrc } from '@store'
import { MARK_ICONS } from './BoxList.jsx'

function Photos({ photos, change, store }) {
  const busy = store.uploading > 0
  const [error, setError] = useState('')

  const add = async (e) => {
    const files = [...e.target.files]
    e.target.value = ''
    if (!files.length) return
    setError('')
    for (const file of files) {
      try {
        const photo = await store.addPhoto(file)
        change((b) => ({ photos: [...b.photos, photo] }))
      } catch (err) {
        setError(err.message)
      }
    }
  }
  const remove = async (photo) => {
    if (!(await ask('Dieses Foto löschen?', 'Löschen'))) return
    if (await change((b) => ({ photos: b.photos.filter((p) => p !== photo) }))) store.removePhotos([photo])
  }

  return (
    <section>
      {photos.length > 0 && (
        <div className="mb-3 grid gap-3">
          {photos.map((src, i) => (
            <div key={src.length + '-' + i} className="relative">
              <img src={photoSrc(src)} alt={`Inhalt, Foto ${i + 1}`} className="max-h-96 w-full rounded-md bg-halle-dark object-contain" />
              <button
                type="button"
                aria-label={`Foto ${i + 1} löschen`}
                onClick={() => remove(src)}
                className="absolute right-2 top-2 grid h-11 w-11 place-items-center rounded-md bg-white"
              >
                <Trash2 size={20} />
              </button>
            </div>
          ))}
        </div>
      )}
      <div className="grid grid-cols-2 gap-3">
        <label className="btn-plain cursor-pointer focus-within:outline focus-within:outline-[3px] focus-within:outline-decke">
          <Camera size={22} aria-hidden /> {busy ? 'Lädt …' : 'Foto machen'}
          <input type="file" accept="image/*" capture="environment" onChange={add} disabled={busy} className="sr-only" />
        </label>
        <label className="btn-plain cursor-pointer focus-within:outline focus-within:outline-[3px] focus-within:outline-decke">
          <Images size={22} aria-hidden /> Aus Galerie
          <input type="file" accept="image/*" multiple onChange={add} disabled={busy} className="sr-only" />
        </label>
      </div>
      {error && <p role="alert" className="mt-2 font-semibold text-warnung">{error}</p>}
    </section>
  )
}

function Items({ items, change }) {
  const [text, setText] = useKept('stichworte')
  const commit = (value) => {
    const added = splitItems(value)
    if (added.length) change((b) => ({ items: addItems(b.items, added) }))
    setText('')
  }
  return (
    <section>
      <label htmlFor="items" className="mb-2 block text-lg font-bold">Was ist drin?</label>
      <form onSubmit={(e) => { e.preventDefault(); commit(text) }}>
        <input
          id="items"
          className="field"
          value={text}
          enterKeyHint="enter"
          autoComplete="off"
          placeholder="Wasserkocher, Töpfe, Sieb"
          onChange={(e) => (/[,;\n]/.test(e.target.value) ? commit(e.target.value) : setText(e.target.value))}
          onBlur={() => commit(text)}
        />
      </form>
      {items.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-2">
          {items.map((item) => (
            <li key={item} className="inline-flex max-w-full items-center rounded-md bg-white pl-3 font-semibold">
              <span className="min-w-0 break-words">{item}</span>
              <button
                type="button"
                aria-label={`${item} entfernen`}
                onClick={() => change((b) => ({ items: b.items.filter((i) => i !== item) }))}
                className="grid h-11 w-10 shrink-0 place-items-center text-edding-soft"
              >
                <X size={18} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function Choices({ title, hint, children }) {
  return (
    <fieldset>
      <legend className="mb-2 text-lg font-bold">{title}{hint && <span className="block text-base font-normal text-edding-soft">{hint}</span>}</legend>
      <div className="flex flex-wrap gap-2">{children}</div>
    </fieldset>
  )
}

function Rooms({ box, rooms, change, store }) {
  const [open, setOpen] = useState(false)
  const [text, setText] = useKept('neuer-raum')
  const add = (e) => {
    e.preventDefault()
    if (text.trim()) {
      const { rooms: next, ids } = addRooms(store.settings.rooms, text)
      store.setSettings(() => ({ rooms: next }))
      change((b) => ({ rooms: [...new Set([...(b.auto ? [] : b.rooms), ...ids])], auto: false }))
    }
    setText('')
    setOpen(false)
  }
  return (
    <div>
      <Choices title="In welche Räume?" hint="Du kannst mehrere auswählen.">
        {rooms.map((r) => {
          const on = box.rooms.includes(r.id)
          return (
            <button key={r.id} type="button" className="choice" aria-pressed={on} onClick={() => change((b) => toggleRoom(b, r.id))}>
              <span className="h-5 w-3 rounded-sm ring-1 ring-white" style={{ background: r.color }} aria-hidden /> {r.name}
              {on && <Check size={18} aria-hidden />}
            </button>
          )
        })}
        {!open && (
          <button type="button" className="choice border-dashed" onClick={() => setOpen(true)}><Plus size={18} aria-hidden /> Neuer Raum</button>
        )}
      </Choices>
      {open && (
        <form onSubmit={add} className="mt-3 flex gap-2">
          <input autoFocus aria-label="Name des neuen Raums" className="field" value={text} onChange={(e) => setText(e.target.value)} placeholder="Balkon, Garage" autoComplete="off" />
          <button type="submit" className="btn-plain shrink-0">Hinzufügen</button>
        </form>
      )}
    </div>
  )
}

function Fields({ box, rooms, change, store }) {
  return (
    <>
      <Photos photos={box.photos} change={change} store={store} />
      <Rooms box={box} rooms={rooms} change={change} store={store} />
      <Items items={box.items} change={change} />
      <Choices title="Besonderheiten">
        {MARKS.map(({ id, label }) => {
          const Icon = MARK_ICONS[id]
          const on = box.marks.includes(id)
          return (
            <button
              key={id}
              type="button"
              className="choice"
              aria-pressed={on}
              onClick={() => change((b) => ({ marks: b.marks.includes(id) ? b.marks.filter((m) => m !== id) : [...b.marks, id] }))}
            >
              <Icon size={18} aria-hidden /> {label}
            </button>
          )
        })}
      </Choices>
    </>
  )
}

function Header({ nr, color, hint }) {
  return (
    <header className="karton rounded-none px-4 pb-5 pt-[calc(1.6rem+env(safe-area-inset-top))]" style={{ '--tape': color }}>
      <a href="#kartons" aria-label="Zurück zu den Kartons" className="-ml-2 grid h-11 w-11 place-items-center"><ArrowLeft size={26} /></a>
      <h1 className="text-center font-marker text-8xl leading-none"><span className="sr-only">Karton </span>{nr}</h1>
      <p className="mt-2 min-h-6 text-center font-semibold">{hint}</p>
    </header>
  )
}

const emptyDraft = (boxes, rooms) => {
  const last = boxes.reduce((a, b) => (!a || b.nr > a.nr ? b : a), null)
  return { rooms: last?.rooms ?? [rooms[0].id], auto: true, items: [], photos: [], marks: [] }
}

export function NewBox({ store }) {
  const { boxes, settings: { rooms, draft } } = store
  const [savedNr, setSavedNr] = useState(null)
  const [saving, setSaving] = useState(null) // Nummer, die gerade gespeichert wird
  const box = draft ?? emptyDraft(boxes, rooms)
  const nr = saving ?? nextNumber(boxes)
  const filled = box.items.length || box.photos.length || box.marks.length

  // Der Entwurf wird laufend gesichert, auch wenn Android die App für die Kamera beendet
  const change = (fn) => {
    setSavedNr(null)
    return store.setSettings((s) => {
      const current = s.draft ?? emptyDraft(boxes, rooms)
      return { draft: { ...current, ...fn(current) } }
    })
  }
  const discard = async () => {
    if (!(await ask('Eingaben für diesen Karton verwerfen?', 'Verwerfen'))) return
    if (await store.setSettings(() => ({ draft: null }))) store.removePhotos(box.photos)
  }
  const save = async () => {
    setSaving(nr)
    const created = await store.createFromDraft(box)
    setSaving(null)
    if (created) { setSavedNr(created); window.scrollTo(0, 0) }
  }

  return (
    <>
      <Header nr={nr} color={tape(box, rooms)} hint="Schreib diese Nummer groß auf den Karton." />
      {savedNr && (
        <p role="status" className="flex items-center justify-between bg-decke px-4 py-2 font-semibold text-white">
          Karton {savedNr} gespeichert. <a href="#kartons" className="grid min-h-11 place-items-center px-2 underline">Fertig</a>
        </p>
      )}
      <main className="grid gap-7 px-4 pt-5">
        <Fields key={nr} box={box} rooms={rooms} change={change} store={store} />
        {!!filled && (
          <button type="button" className="btn text-warnung" onClick={discard}>
            <Trash2 size={20} aria-hidden /> Eingaben verwerfen
          </button>
        )}
      </main>
      <div className="fixed inset-x-0 bottom-0 z-10 mx-auto max-w-2xl bg-halle px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-3">
        <button type="button" disabled={!!saving || store.uploading > 0} onClick={save} className="btn-main min-h-14 w-full text-lg">{store.uploading > 0 ? 'Foto lädt …' : `Karton ${nr} speichern`}</button>
      </div>
    </>
  )
}

export function EditBox({ nr, store }) {
  const { boxes, settings: { rooms } } = store
  const box = boxes.find((b) => b.nr === nr)
  if (!box) {
    return (
      <main className="px-4 pt-10">
        <p className="mb-4 text-lg">Karton {nr} gibt es nicht.</p>
        <a href="#kartons" className="btn-plain">Zu den Kartons</a>
      </main>
    )
  }
  const change = (fn) => store.updateBox(nr, fn)
  const remove = async () => {
    if (!(await ask(`Karton ${nr} mit Fotos und Stichworten löschen?`, 'Löschen'))) return
    store.removeBox(nr)
    window.location.hash = '#kartons'
  }
  return (
    <>
      <Header nr={nr} color={tape(box, rooms)} hint={roomNames(box, rooms)} />
      <main className="grid gap-7 px-4 pt-5">
        <Choices title="Wie weit ist er?">
          {STATUSES.map((s) => (
            <button key={s.id} type="button" className="choice" aria-pressed={box.status === s.id} onClick={() => change(() => ({ status: s.id }))}>{s.label}</button>
          ))}
        </Choices>
        <Fields box={box} rooms={rooms} change={change} store={store} />
        <p className="text-edding-soft">Änderungen werden sofort gespeichert.</p>
        <button type="button" onClick={remove} className="btn text-warnung"><Trash2 size={20} aria-hidden /> Karton löschen</button>
      </main>
    </>
  )
}
