import { MARKS, MISC_ROOM, ROOM_COLORS, STATUSES } from './defaults.js'

export const nextNumber = (boxes) => boxes.reduce((max, b) => Math.max(max, b.nr), 0) + 1

/* ── Räume ── */

/** Früher hatte ein Karton genau einen Raum (`room`), jetzt eine Liste (`rooms`). */
export function upgradeBox(box) {
  if (!box || box.rooms) return box
  const { room, ...rest } = box
  return { ...rest, rooms: [room] }
}

/** Bringt ältere Einstellungen auf Stand 2. „Sonstiges“ kommt nur einmal dazu und bleibt danach löschbar. */
export function upgradeSettings(s) {
  if (s.v >= 2) return s
  const known = s.rooms.some((r) => r.id === MISC_ROOM.id || lower(r.name) === lower(MISC_ROOM.name))
  return { ...s, v: 2, rooms: known ? s.rooms : [...s.rooms, MISC_ROOM], draft: upgradeBox(s.draft) }
}

/** Legt Räume aus „Balkon, Garage“ an. Gibt auch die IDs schon vorhandener Räume zurück. */
export function addRooms(rooms, text) {
  const list = [...rooms]
  const ids = splitItems(text).map((name) => {
    const existing = list.find((r) => lower(r.name) === lower(name))
    if (existing) return existing.id
    const color = ROOM_COLORS.find((c) => !list.some((r) => r.color === c)) ?? ROOM_COLORS[list.length % ROOM_COLORS.length]
    let n = list.length + 1
    while (list.some((r) => r.id === `raum-${n}`)) n++
    const room = { id: `raum-${n}`, name, color }
    const misc = list.findIndex((r) => r.id === MISC_ROOM.id)
    list.splice(misc < 0 ? list.length : misc, 0, room)
    return room.id
  })
  return { rooms: list, ids: [...new Set(ids)] }
}

/** Raum an- oder abwählen. Ein Vorschlag (`auto`) wird vom ersten Tipp ersetzt, ein Raum bleibt immer gewählt. */
export function toggleRoom(box, id) {
  if (box.auto) return { rooms: [id], auto: false }
  if (!box.rooms.includes(id)) return { rooms: [...box.rooms, id] }
  return box.rooms.length > 1 ? { rooms: box.rooms.filter((r) => r !== id) } : {}
}

/** Räume eines Kartons in der Reihenfolge der Raumliste */
export const roomsOf = (box, rooms) => rooms.filter((r) => box.rooms.includes(r.id))
export const roomNames = (box, rooms) => roomsOf(box, rooms).map((r) => r.name).join(' + ')

/** Klebeband: bei mehreren Räumen zu gleichen Teilen in deren Farben */
export function tape(box, rooms) {
  const colors = roomsOf(box, rooms).map((r) => r.color)
  if (colors.length < 2) return colors[0]
  const part = 100 / colors.length
  return `linear-gradient(90deg, ${colors.map((c, i) => `${c} ${i * part}% ${(i + 1) * part}%`).join(', ')})`
}

/* ── Suche ── */

const lower = (s) => s.toLocaleLowerCase('de').normalize('NFC')
const strip = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
// zwei Schreibweisen je Text: "töpfe" → "topfe" und "toepfe"
const variants = (s) => {
  const base = lower(s).replace(/ß/g, 'ss')
  return [
    strip(base),
    strip(base.replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue')),
  ]
}
const matches = (text, word) => {
  const words = variants(word)
  return variants(text).some((t) => words.some((w) => t.includes(w)))
}

/** Jedes Suchwort muss in Stichworten oder Raum vorkommen. Eine Zahl meint zuerst die Nummer. */
export function searchBoxes(boxes, rooms, query) {
  const words = query.trim().split(/\s+/).filter(Boolean)
  if (!words.length) return []
  const exact = /^\d+$/.test(query.trim()) ? Number(query.trim()) : null
  return boxes
    .filter((b) => b.nr === exact
      || words.every((w) => roomsOf(b, rooms).some((r) => matches(r.name, w)) || b.items.some((i) => matches(i, w))))
    .map((box) => ({ box, hits: box.items.filter((i) => words.some((w) => matches(i, w))) }))
    .sort((a, b) => (b.box.nr === exact) - (a.box.nr === exact) || a.box.nr - b.box.nr)
}

/* ── Stichworte ── */

export const splitItems = (text) => text.split(/[,;\n]/).map((s) => s.trim()).filter(Boolean)

export function addItems(items, added) {
  const out = [...items]
  for (const item of added) if (!out.some((i) => lower(i) === lower(item))) out.push(item)
  return out
}

/* ── Datum (immer YYYY-MM-DD, gerechnet in UTC) ── */

const DAY = 86400000
const toMs = (iso) => Date.parse(`${iso}T00:00:00Z`)
export const isDate = (s) => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s) && !Number.isNaN(toMs(s))
export const today = () => new Date().toLocaleDateString('sv')
export const dueDate = (moveDate, offset) => new Date(toMs(moveDate) + offset * DAY).toISOString().slice(0, 10)
export const daysBetween = (from, to) => Math.round((toMs(to) - toMs(from)) / DAY)

/* ── Umzugstag ── */

export function progress(boxes) {
  const missing = boxes.filter((b) => b.status === 'packed').map((b) => b.nr).sort((a, b) => a - b)
  return { total: boxes.length, arrived: boxes.length - missing.length, missing }
}

/* ── Backup ── */

export const makeBackup = (boxes, settings) => ({ app: 'umzug', version: 1, boxes, settings })

const isText = (x) => typeof x === 'string'
const isList = (x, check) => Array.isArray(x) && x.every(check)
const unique = (list) => new Set(list).size === list.length
const isPhoto = (p) => isText(p) && p.startsWith('data:image/')
const markIds = MARKS.map((m) => m.id)
const statusIds = STATUSES.map((s) => s.id)

export function parseBackup(text) {
  const fail = () => { throw new Error('Das ist keine gültige Sicherung dieser App.') }
  let d
  try { d = JSON.parse(text) } catch { fail() }
  if (d?.app !== 'umzug' || d.version !== 1 || !d.settings) fail()
  const s = d.settings

  const roomOk = (r) => r && isText(r.id) && isText(r.name) && /^#[0-9a-f]{6}$/i.test(r.color)
  if (!isList(s.rooms, roomOk) || !s.rooms.length || !unique(s.rooms.map((r) => r.id))) fail()
  const contentOk = (b) => b && isList(b.rooms, (id) => s.rooms.some((r) => r.id === id)) && b.rooms.length > 0
    && isList(b.items, isText) && isList(b.photos, isPhoto) && isList(b.marks, (m) => markIds.includes(m))
  const boxOk = (b) => contentOk(b) && Number.isInteger(b.nr) && b.nr > 0 && statusIds.includes(b.status)
  const taskOk = (t) => t && isText(t.id) && isText(t.text) && isText(t.note) && typeof t.done === 'boolean'
    && (Number.isInteger(t.offset) || t.date === null || isDate(t.date))

  const boxes = Array.isArray(d.boxes) ? d.boxes.map(upgradeBox) : null
  const draft = upgradeBox(s.draft)
  if (!isList(boxes, boxOk) || !unique(boxes.map((b) => b.nr))) fail()
  if (!isList(s.tasks, taskOk) || !unique(s.tasks.map((t) => t.id))) fail()
  if (s.moveDate !== null && !isDate(s.moveDate)) fail()
  if (draft !== null && !contentOk(draft)) fail()
  return { boxes, settings: upgradeSettings({ ...s, draft }) }
}
