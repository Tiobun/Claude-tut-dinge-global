import { useEffect, useRef, useState } from 'react'
import * as db from './db.js'
import { DEFAULT_ROOMS, DEFAULT_TASKS } from './defaults.js'
import { nextNumber, upgradeBox, upgradeSettings } from './logic.js'
import { shrinkPhoto } from './photo.js'

export const photoSrc = (photo) => photo

const FRESH = { v: 2, moveDate: null, rooms: DEFAULT_ROOMS, tasks: DEFAULT_TASKS, draft: null }

export function useStore() {
  const [state, setState] = useState(null)
  const [error, setError] = useState(null)
  const [uploading, setUploading] = useState(0)
  const ref = useRef(null) // aktueller Stand, auch zwischen zwei Renders

  const apply = (next) => { ref.current = next; setState(next) }
  const save = (promise) => promise.then(
    () => { setError(null); return true },
    (e) => {
      console.error(e)
      setError('Speichern fehlgeschlagen. Vermutlich ist der Speicher voll. Sichere deine Daten unter „Mehr“ und lösche dann Fotos.')
      return false
    },
  )

  useEffect(() => {
    db.loadAll().then(
      ({ boxes, settings }) => apply({ boxes: boxes.map(upgradeBox), settings: upgradeSettings(settings ?? FRESH) }),
      (e) => {
        console.error(e)
        setError('Der Speicher im Browser ist nicht erreichbar. Öffne die App außerhalb des privaten Modus.')
      },
    )
  }, [])

  const setSettings = (change) => {
    const settings = { ...ref.current.settings, ...change(ref.current.settings) }
    apply({ ...ref.current, settings })
    return save(db.putSettings(settings))
  }

  return {
    ready: !!state,
    error,
    uploading,
    ...state,
    setSettings,
    updateBox(nr, change) {
      const old = ref.current.boxes.find((b) => b.nr === nr)
      if (!old) return
      const box = { ...old, ...change(old) }
      apply({ ...ref.current, boxes: ref.current.boxes.map((b) => (b.nr === nr ? box : b)) })
      return save(db.putBox(box))
    },
    async createFromDraft(draft) {
      const before = ref.current
      const { auto, ...content } = draft
      const box = { ...content, nr: nextNumber(before.boxes), status: 'packed' }
      const settings = { ...before.settings, draft: null }
      apply({ boxes: [...before.boxes, box], settings })
      navigator.storage?.persist?.().catch(() => {})
      if (await save(db.createBox(box, settings))) return box.nr
      apply(before) // Entwurf behalten, damit nichts verloren geht
      return null
    },
    removeBox(nr) {
      apply({ ...ref.current, boxes: ref.current.boxes.filter((b) => b.nr !== nr) })
      return save(db.deleteBox(nr))
    },
    async addPhoto(file) {
      setUploading((n) => n + 1)
      try {
        return (await shrinkPhoto(file)).toDataURL('image/jpeg', 0.72)
      } finally {
        setUploading((n) => n - 1)
      }
    },
    removePhotos() {}, // Fotos stecken im Karton selbst
    async importAll({ boxes, settings }) {
      const ok = await save(db.replaceAll(boxes, settings))
      if (ok) apply({ boxes, settings })
      return ok
    },
  }
}
