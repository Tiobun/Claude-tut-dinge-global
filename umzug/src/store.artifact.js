// Speicher im Claude-Artefakt: Datenbank des Artefakts, Fotos als Assets.
// Gleiche Schnittstelle wie store.js.
import { useEffect, useRef, useState } from 'react'
import { DEFAULT_ROOMS, DEFAULT_TASKS } from './defaults.js'
import { nextNumber, upgradeBox, upgradeSettings } from './logic.js'
import { shrinkPhoto } from './photo.js'

const FRESH = { v: 2, moveDate: null, rooms: DEFAULT_ROOMS, tasks: DEFAULT_TASKS, draft: null }
const SETTINGS = 'app/settings'
const WAIT = 10000
const OFFLINE = 'Keine Verbindung. Du siehst den zuletzt geladenen Stand, Änderungen sind gerade nicht möglich.'

export const photoSrc = (id) => `/_blob/${id}`

function createStore(onChange) {
  let db = null
  let assets = null
  let boxDocs = null // letzter Stand vom Server: Map nr → Karton
  let settingsDoc = null
  const synced = { boxes: false, settings: false }
  const pending = new Map() // noch nicht bestätigte Schreibvorgänge: Pfad → Daten, null = löschen
  const queue = new Map()
  const stops = []
  let state = null
  let error = null
  let uploading = 0

  const isSynced = () => synced.boxes && synced.settings
  const emit = () => {
    if (boxDocs && settingsDoc) {
      const boxes = new Map(boxDocs)
      for (const [path, data] of pending) {
        if (path === SETTINGS) continue
        const nr = Number(path.split('/')[1])
        if (data) boxes.set(nr, data)
        else boxes.delete(nr)
      }
      state = { boxes: [...boxes.values()], settings: pending.get(SETTINGS) ?? settingsDoc }
    }
    // Ein leerer Zwischenspeicher heißt nicht, dass es keine Kartons gibt
    const ready = !!state && (isSynced() || state.boxes.length > 0)
    onChange({ ...state, ready, error, uploading })
  }
  const setError = (text) => { error = text; emit() }

  const send = (path, data) => (data ? db.doc(path).set(data) : db.doc(path).delete())
  // Je Dokument immer nur ein Schreibvorgang gleichzeitig, der neueste gewinnt
  function write(path, data) {
    if (!isSynced()) { setError(OFFLINE); return Promise.resolve(false) }
    pending.set(path, data)
    emit()
    const job = (queue.get(path) ?? Promise.resolve()).then(async () => {
      if (pending.get(path) !== data) return true
      const slow = setTimeout(() => setError('Noch nicht gespeichert, die Verbindung hakt. Lass die App offen.'), WAIT)
      let ok = true
      try {
        await send(path, data).catch(async (e) => {
          if (e?.code !== 'unavailable') throw e
          await new Promise((r) => setTimeout(r, 500 + Math.random() * 1000))
          return send(path, data)
        })
        error = null
      } catch (e) {
        ok = false
        console.error(e)
        error = e?.code === 'quota_exceeded'
          ? 'Der Speicher ist voll. Lösche Kartons, die du nicht mehr brauchst.'
          : 'Die letzte Änderung wurde nicht gespeichert. Prüf die Verbindung und versuch es noch einmal.'
      }
      clearTimeout(slow)
      if (pending.get(path) === data) pending.delete(path)
      emit()
      return ok
    })
    queue.set(path, job)
    return job
  }

  async function start() {
    const late = setTimeout(() => setError(OFFLINE), WAIT)
    const fail = (e) => {
      console.error(e)
      clearTimeout(late)
      synced.boxes = false
      setError('Die Verbindung zum Speicher ist abgebrochen. Lade die Seite neu.')
    }
    const arrived = (key, snap) => {
      if (!snap.metadata.fromCache) synced[key] = true
      if (isSynced()) { clearTimeout(late); if (error === OFFLINE) error = null }
      emit()
    }
    ;[db, assets] = await Promise.all([window.claude?.use?.('db'), window.claude?.use?.('assets')])
    if (!db) {
      clearTimeout(late)
      return setError('Hier kann die App nichts speichern. Öffne sie angemeldet in Claude.')
    }
    stops.push(
      db.doc(SETTINGS).onSnapshot((snap) => {
        settingsDoc = upgradeSettings(snap.exists ? snap.data() : FRESH)
        arrived('settings', snap)
      }, fail),
      db.collection('boxes').onSnapshot((snap) => {
        boxDocs = new Map(snap.docs.map((d) => [Number(d.id), upgradeBox(d.data())]))
        arrived('boxes', snap)
      }, fail),
    )
  }

  const removePhotos = (ids) => ids.forEach((id) => assets?.delete(id).catch(console.error))
  const setSettings = (change) => write(SETTINGS, { ...state.settings, ...change(state.settings) })

  return {
    start,
    stop: () => stops.forEach((s) => s()),
    actions: {
      setSettings,
      updateBox(nr, change) {
        const old = state.boxes.find((b) => b.nr === nr)
        return old && write(`boxes/${nr}`, { ...old, ...change(old) })
      },
      async createFromDraft(draft) {
        const { auto, ...content } = draft
        const box = { ...content, nr: nextNumber(state.boxes), status: 'packed' }
        if (!(await write(`boxes/${box.nr}`, box))) return null // Entwurf bleibt
        await setSettings(() => ({ draft: null }))
        return box.nr
      },
      async removeBox(nr) {
        const box = state.boxes.find((b) => b.nr === nr)
        const ok = await write(`boxes/${nr}`, null)
        if (ok && box) removePhotos(box.photos)
        return ok
      },
      async addPhoto(file) {
        if (!isSynced()) throw new Error(OFFLINE)
        if (!assets) throw new Error('Fotos lassen sich hier nicht hochladen. Notier den Inhalt als Stichworte.')
        uploading++
        emit()
        try {
          const canvas = await shrinkPhoto(file)
          const blob = await new Promise((r) => canvas.toBlob(r, 'image/jpeg', 0.72))
          return await assets.upload(blob, { type: 'image/jpeg' }).then((a) => a.id, (e) => {
            console.error(e)
            throw new Error(e?.code === 'quota_or_state'
              ? 'Der Fotospeicher ist voll. Lösche alte Fotos.'
              : 'Das Foto wurde nicht hochgeladen. Versuch es noch einmal.')
          })
        } finally {
          uploading--
          emit()
        }
      },
      removePhotos,
    },
  }
}

export function useStore() {
  const [view, setView] = useState({ ready: false, error: null, uploading: 0 })
  const ref = useRef(null)
  ref.current ??= createStore((v) => setView(v))
  useEffect(() => {
    ref.current.start()
    return () => ref.current.stop()
  }, [])
  return { ...view, ...ref.current.actions }
}
