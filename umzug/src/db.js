// Kleine Hülle um IndexedDB: 'boxes' (inkl. Fotos) und 'meta' (Einstellungen)
let opening
const open = () => (opening ??= new Promise((resolve, reject) => {
  const req = indexedDB.open('umzug', 1)
  req.onupgradeneeded = () => {
    req.result.createObjectStore('boxes', { keyPath: 'nr' })
    req.result.createObjectStore('meta')
  }
  req.onsuccess = () => resolve(req.result)
  req.onerror = () => reject(req.error)
}))

async function write(fn) {
  const db = await open()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(['boxes', 'meta'], 'readwrite')
    tx.oncomplete = () => resolve()
    tx.onerror = tx.onabort = () => reject(tx.error)
    fn(tx.objectStore('boxes'), tx.objectStore('meta'))
  })
}

export async function loadAll() {
  const db = await open()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(['boxes', 'meta'])
    const boxes = tx.objectStore('boxes').getAll()
    const settings = tx.objectStore('meta').get('settings')
    tx.oncomplete = () => resolve({ boxes: boxes.result, settings: settings.result })
    tx.onerror = () => reject(tx.error)
  })
}

export const putBox = (box) => write((boxes) => boxes.put(box))
export const deleteBox = (nr) => write((boxes) => boxes.delete(nr))
export const putSettings = (s) => write((_, meta) => meta.put(s, 'settings'))
// Karton anlegen und Entwurf leeren gehören zusammen
export const createBox = (box, s) => write((boxes, meta) => { boxes.add(box); meta.put(s, 'settings') })
export const replaceAll = (list, s) => write((boxes, meta) => {
  boxes.clear()
  list.forEach((b) => boxes.put(b))
  meta.put(s, 'settings')
})
