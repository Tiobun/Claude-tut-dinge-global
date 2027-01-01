import test from 'node:test'
import assert from 'node:assert/strict'
import { nextNumber, searchBoxes, dueDate, daysBetween, progress, parseBackup, makeBackup, splitItems, addItems, addRooms, toggleRoom, tape, upgradeBox, upgradeSettings } from '../src/logic.js'
import { DEFAULT_ROOMS, DEFAULT_TASKS } from '../src/defaults.js'

const rooms = [{ id: 'k', name: 'Küche', color: '#111111' }, { id: 'b', name: 'Bad', color: '#222222' }]
const box = (nr, over = {}) => ({ nr, rooms: ['k'], items: [], photos: [], marks: [], status: 'packed', ...over })
const settings = { v: 2, moveDate: '2027-03-01', rooms, tasks: [], draft: null }

test('nächste Nummer folgt auf die höchste', () => {
  assert.equal(nextNumber([]), 1)
  assert.equal(nextNumber([box(2), box(7), box(3)]), 8)
})

test('Suche findet Stichworte trotz Umlaut-Schreibweise und Großschreibung', () => {
  const boxes = [box(1, { items: ['Töpfe', 'Wasserkocher'] }), box(2, { rooms: ['b'], items: ['Föhn'] })]
  for (const q of ['topfe', 'TOEPFE', 'töpfe', 'kocher']) {
    assert.deepEqual(searchBoxes(boxes, rooms, q).map((r) => r.box.nr), [1], q)
  }
  assert.deepEqual(searchBoxes(boxes, rooms, 'wasser')[0].hits, ['Wasserkocher'])
  assert.deepEqual(searchBoxes(boxes, rooms, 'küche').map((r) => r.box.nr), [1])
  assert.deepEqual(searchBoxes(boxes, rooms, 'bad föhn').map((r) => r.box.nr), [2])
  assert.deepEqual(searchBoxes(boxes, rooms, 'Steuer'), [])
})

test('Zahlensuche meint die Kartonnummer, findet aber auch Stichworte', () => {
  const boxes = [box(1, { items: ['Ordner 14'] }), box(4), box(14), box(140)]
  assert.deepEqual(searchBoxes(boxes, rooms, '14').map((r) => r.box.nr), [14, 1])
})

test('Fristen rechnen über Monats-, Jahres- und Zeitumstellungsgrenzen', () => {
  assert.equal(dueDate('2027-03-01', -1), '2027-02-28')
  assert.equal(dueDate('2027-01-05', -14), '2026-12-22')
  assert.equal(dueDate('2027-03-27', 2), '2027-03-29')
  assert.equal(daysBetween('2027-03-27', '2027-03-29'), 2)
})

test('Fortschritt: ausgepackt zählt als angekommen', () => {
  const p = progress([box(3), box(1), box(2, { status: 'arrived' }), box(4, { status: 'unpacked' })])
  assert.deepEqual(p, { total: 4, arrived: 2, missing: [1, 3] })
})

test('Stichworte werden getrennt und nicht doppelt aufgenommen', () => {
  assert.deepEqual(splitItems(' Töpfe, Sieb ,,\nToaster'), ['Töpfe', 'Sieb', 'Toaster'])
  assert.deepEqual(addItems(['Sieb'], ['sieb', 'Topf', 'Topf']), ['Sieb', 'Topf'])
})

test('Backup übersteht Export und Import', () => {
  const boxes = [box(1, { photos: ['data:image/jpeg;base64,AAAA'], marks: ['fragile'] })]
  assert.deepEqual(parseBackup(JSON.stringify(makeBackup(boxes, settings))), { boxes, settings })
})

test('Kaputte oder fremde Dateien werden abgelehnt', () => {
  const ok = makeBackup([box(1)], settings)
  const bad = [
    'kein json', 'null', '{}', JSON.stringify({ ...ok, app: 'x' }),
    JSON.stringify({ ...ok, boxes: [box(1), box(1)] }),
    JSON.stringify({ ...ok, boxes: [box(1, { status: 'weg' })] }),
    JSON.stringify({ ...ok, boxes: [box(1, { rooms: ['gibtsnicht'] })] }),
    JSON.stringify({ ...ok, boxes: [box(1, { rooms: [] })] }),
    JSON.stringify({ ...ok, boxes: [box(1, { photos: ['https://example.com/x.jpg'] })] }),
    JSON.stringify({ ...ok, settings: { ...settings, rooms: [] } }),
    JSON.stringify({ ...ok, settings: { ...settings, moveDate: 'morgen' } }),
  ]
  for (const text of bad) assert.throws(() => parseBackup(text), /./, text)
})

test('Vorgaben haben eindeutige IDs', () => {
  for (const list of [DEFAULT_ROOMS, DEFAULT_TASKS]) assert.equal(new Set(list.map((x) => x.id)).size, list.length)
})

test('Karton mit mehreren Räumen wird über jeden davon gefunden', () => {
  const boxes = [box(1, { rooms: ['k', 'b'] })]
  for (const q of ['küche', 'bad', 'bad küche']) assert.equal(searchBoxes(boxes, rooms, q).length, 1, q)
  assert.equal(tape(boxes[0], rooms), 'linear-gradient(90deg, #111111 0% 50%, #222222 50% 100%)')
  assert.equal(tape(box(2), rooms), '#111111')
})

test('Raumwahl: Vorschlag wird ersetzt, danach kommen Räume dazu, einer bleibt immer', () => {
  let b = { rooms: ['k'], auto: true }
  const tap = (id) => { b = { ...b, ...toggleRoom(b, id) } }
  tap('b'); assert.deepEqual(b.rooms, ['b'])
  tap('k'); assert.deepEqual(b.rooms, ['b', 'k'])
  tap('b'); tap('k'); assert.deepEqual(b.rooms, ['k'])
})

test('Mehrere Räume auf einmal anlegen, ohne Doppelte, vor Sonstiges', () => {
  const r = addRooms(DEFAULT_ROOMS, 'Balkon, küche, Garage, balkon')
  assert.deepEqual(r.rooms.slice(-3).map((x) => x.name), ['Balkon', 'Garage', 'Sonstiges'])
  assert.equal(r.ids.length, 3)
  assert.equal(new Set(r.rooms.map((x) => x.id)).size, r.rooms.length)
  assert.equal(new Set(r.rooms.map((x) => x.color)).size, r.rooms.length)
})

test('Alte Daten werden übernommen, gelöschtes Sonstiges bleibt gelöscht', () => {
  assert.deepEqual(upgradeBox({ nr: 1, room: 'k', items: [] }), { nr: 1, rooms: ['k'], items: [] })
  const old = { moveDate: null, rooms, tasks: [], draft: { room: 'b', items: [], photos: [], marks: [] } }
  const up = upgradeSettings(old)
  assert.equal(up.rooms.at(-1).name, 'Sonstiges')
  assert.deepEqual(up.draft.rooms, ['b'])
  const without = { ...up, rooms }
  assert.equal(upgradeSettings(without), without)
  const { rooms: _, ...oldBox } = box(1)
  const back = parseBackup(JSON.stringify({ app: 'umzug', version: 1, boxes: [{ ...oldBox, room: 'k' }], settings: old }))
  assert.deepEqual(back.boxes[0].rooms, ['k'])
})
