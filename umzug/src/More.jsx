import { useState } from 'react'
import { Download, Trash2, Upload } from 'lucide-react'
import { ask } from './ask.js'
import { useKept } from './kept.js'
import { ROOM_COLORS } from './defaults.js'
import { makeBackup, parseBackup, today } from './logic.js'
import { PageTitle } from './MoveDay.jsx'

// Im Claude-Artefakt liegen die Daten im Konto, Sicherung und Installation entfallen
const HOSTED = import.meta.env.MODE === 'artifact'

function RoomRow({ room, count, last, store }) {
  const [name, setName] = useState(room.name)
  const setRooms = (fn) => store.setSettings((s) => ({ rooms: fn(s.rooms) }))
  const rename = () => {
    const clean = name.trim()
    if (!clean) return setName(room.name)
    setName(clean)
    if (clean !== room.name) setRooms((list) => list.map((r) => (r.id === room.id ? { ...r, name: clean } : r)))
  }
  const blocked = count > 0 || last
  return (
    <li className="flex items-center gap-2">
      <span className="h-12 w-3 shrink-0 rounded-sm" style={{ background: room.color }} aria-hidden />
      <input aria-label={`Raum ${room.name} umbenennen`} className="field" value={name} onChange={(e) => setName(e.target.value)} onBlur={rename} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />
      {blocked ? (
        <span className="w-24 shrink-0 text-sm text-edding-soft">{count === 1 ? '1 Karton' : count ? `${count} Kartons` : ''}</span>
      ) : (
        <span className="w-24 shrink-0">
          <button
            type="button"
            aria-label={`Raum ${room.name} löschen`}
            className="grid h-12 w-11 place-items-center text-edding-soft"
            onClick={async () => (await ask(`Raum „${room.name}“ löschen?`, 'Löschen')) && store.setSettings((s) => {
              const rooms = s.rooms.filter((r) => r.id !== room.id)
              // ein angefangener Karton darf nicht auf einen gelöschten Raum zeigen
              const draft = s.draft?.room === room.id ? { ...s.draft, room: rooms[0].id } : s.draft
              return { rooms, draft }
            })}
          >
            <Trash2 size={20} />
          </button>
        </span>
      )}
    </li>
  )
}

export default function More({ store }) {
  const { boxes, settings } = store
  const [room, setRoom] = useKept('raum')
  const [message, setMessage] = useState(null)

  const addRoom = (e) => {
    e.preventDefault()
    const name = room.trim()
    if (!name) return
    store.setSettings((s) => {
      const color = ROOM_COLORS.find((c) => !s.rooms.some((r) => r.color === c)) ?? ROOM_COLORS[s.rooms.length % ROOM_COLORS.length]
      return { rooms: [...s.rooms, { id: `raum-${Date.now()}`, name, color }] }
    })
    setRoom('')
  }

  const exportAll = async () => {
    setMessage(null)
    const name = `umzug-sicherung-${today()}.json`
    const json = JSON.stringify(makeBackup(boxes, settings))
    // Android teilt keine .json-Dateien, .txt mit gleichem Inhalt geht überall
    const file = new File([json], name.replace('.json', '.txt'), { type: 'text/plain' })
    const isPhone = window.matchMedia('(pointer: coarse)').matches
    if (isPhone && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file] })
        return
      } catch (e) {
        if (e.name === 'AbortError') return
      }
    }
    const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }))
    const a = Object.assign(document.createElement('a'), { href: url, download: name })
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 10000)
  }

  const importAll = async (e) => {
    const file = e.target.files[0]
    e.target.value = ''
    if (!file) return
    setMessage(null)
    try {
      const data = parseBackup(await file.text())
      const text = `Die Sicherung enthält ${data.boxes.length} Kartons. Sie ersetzt alles, was jetzt in der App ist (${boxes.length} Kartons). Fortfahren?`
      if (!(await ask(text, 'Ersetzen'))) return
      if (await store.importAll(data)) setMessage({ text: `Sicherung geladen: ${data.boxes.length} Kartons.` })
    } catch (err) {
      setMessage({ text: err.message, bad: true })
    }
  }

  return (
    <>
      <PageTitle>Mehr</PageTitle>
      <main className="grid gap-9 px-4 pt-5">
        {HOSTED && (
          <section>
            <h2 className="text-xl font-bold">Deine Daten</h2>
            <p className="mt-1 leading-snug">
              Kartons und Fotos liegen in diesem Artefakt in deinem Claude-Konto. Du kannst es auf Handy und Computer öffnen und siehst überall denselben Stand.
              Zum Speichern brauchst du Internet. Löschst du das Artefakt, sind auch die Kartons weg.
            </p>
          </section>
        )}
        {!HOSTED && <><section>
          <h2 className="text-xl font-bold">Sicherung</h2>
          <p className="mb-3 mt-1 leading-snug">
            Alles liegt nur auf diesem Gerät. Sichere es vor dem Umzugstag einmal, zum Beispiel in deine Cloud oder per Mail an dich selbst.
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <button type="button" onClick={exportAll} className="btn-main"><Download size={20} aria-hidden /> Sicherung speichern</button>
            <label className="btn-plain cursor-pointer focus-within:outline focus-within:outline-[3px] focus-within:outline-decke">
              <Upload size={20} aria-hidden /> Sicherung laden
              <input type="file" accept=".json,.txt,application/json,text/plain" onChange={importAll} className="sr-only" />
            </label>
          </div>
          {message && <p role={message.bad ? 'alert' : 'status'} className={`mt-3 font-semibold ${message.bad ? 'text-warnung' : ''}`}>{message.text}</p>}
        </section>

        <section>
          <h2 className="text-xl font-bold">Auf den Home-Bildschirm</h2>
          <p className="mt-1 leading-snug">
            Installiere die App, bevor du Kartons anlegst. Dann läuft sie ohne Netz und das Handy räumt die Daten nicht weg.
            iPhone: in Safari auf Teilen, dann „Zum Home-Bildschirm“. Android: im Chrome-Menü „Zum Startbildschirm hinzufügen“.
          </p>
        </section></>}

        <section>
          <h2 className="mb-3 text-xl font-bold">Räume</h2>
          <ul className="grid gap-2">
            {settings.rooms.map((r) => (
              <RoomRow key={r.id + r.name} room={r} store={store} last={settings.rooms.length === 1} count={boxes.filter((b) => b.room === r.id).length} />
            ))}
          </ul>
          <form onSubmit={addRoom} className="mt-3 flex gap-2">
            <input aria-label="Neuer Raum" className="field" value={room} onChange={(e) => setRoom(e.target.value)} placeholder="Neuer Raum" autoComplete="off" />
            <button type="submit" className="btn-plain shrink-0">Hinzufügen</button>
          </form>
        </section>
      </main>
    </>
  )
}
