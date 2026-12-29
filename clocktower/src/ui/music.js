// The group's own music: two files kept on this device, one for the night and one for the day.
import { audio, output } from './sound.js'

const open = () => new Promise((ok, no) => { const r = indexedDB.open('glockenturm', 1); r.onupgradeneeded = () => r.result.createObjectStore('music'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error) })
const tx = async (mode, f) => { const db = await open(); try { return await new Promise((ok, no) => { const r = f(db.transaction('music', mode).objectStore('music')); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error) }) } finally { db.close() } }
export const getTrack = slot => tx('readonly', s => s.get(slot)).catch(() => undefined)
export async function setTrack(slot, file) { await tx('readwrite', s => file ? s.put({ name: file.name, blob: file }, slot) : s.delete(slot)); if (now?.slot === slot) stop(); await play(want.slot, want.duck) }

let now = null, want = { slot: null, duck: false }, turn = 0
function stop() { if (!now) return; const n = now, c = audio(); now = null; if (c) n.gain.gain.setTargetAtTime(0, c.currentTime, 0.6); setTimeout(() => { n.el.pause(); URL.revokeObjectURL(n.url); n.gain.disconnect() }, 2600) }
/** slot: 'night', 'day' or null for silence. duck lowers the music while bells ring or a line is read out. */
export async function play(slot, duck = false) {
  want = { slot, duck }
  const mine = ++turn
  if (now && now.slot === slot) { const c = audio(); if (c) now.gain.gain.setTargetAtTime(duck ? 0.15 : 0.6, c.currentTime, 0.5); return }
  stop()
  if (!slot) return
  const track = await getTrack(slot), c = track && audio()
  if (!c || mine !== turn) return
  const url = URL.createObjectURL(track.blob), el = new Audio(url), gain = c.createGain()
  el.loop = true; gain.gain.value = 0; gain.gain.setTargetAtTime(duck ? 0.15 : 0.6, c.currentTime, 1.2)
  c.createMediaElementSource(el).connect(gain); gain.connect(output())
  now = { slot, el, url, gain }
  el.play().catch(() => { if (now?.el === el) now = null })
}
