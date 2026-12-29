// All sounds are synthesised here: no files, no licences, works offline.
import { load, save } from './kit.jsx'

export const DEFAULTS = { volume: 'mid', bells: true, ambience: true, lines: true, scenes: true }
let fx = { ...DEFAULTS, ...load('fx', {}) }, ctx = null, master = null, bed = null, wantBed = false
const LEVEL = { off: 0, low: 0.35, mid: 0.75, high: 1.3 }
const subs = new Set()
export const getFx = () => fx
export const subscribe = f => { subs.add(f); return () => subs.delete(f) }
export function setFx(patch) {
  fx = { ...fx, ...patch }; save('fx', fx); subs.forEach(f => f())
  if (master) master.gain.setTargetAtTime(LEVEL[fx.volume], ctx.currentTime, 0.1)
  ambience(wantBed)
}
function audio() {
  if (!ctx) {
    const C = window.AudioContext || window.webkitAudioContext
    if (!C) return null
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback' } catch { /* older Safari */ }
    ctx = new C()
    const limiter = ctx.createDynamicsCompressor(); master = ctx.createGain(); master.gain.value = LEVEL[fx.volume]
    master.connect(limiter); limiter.connect(ctx.destination)
  }
  if (ctx.state === 'suspended' && document.visibilityState === 'visible') ctx.resume().catch(() => {})
  return ctx
}
// Browsers only allow sound after a tap, and phones pause it when the app is in the background.
if (typeof window !== 'undefined') {
  addEventListener('pointerdown', () => { if (fx.volume !== 'off') audio() }, { passive: true })
  document.addEventListener('visibilitychange', () => { if (!ctx) return; document.visibilityState === 'visible' ? ctx.resume().catch(() => {}) : ctx.suspend().catch(() => {}) })
}
const env = (at, peak, decay, attack = 0.005) => { const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(peak, at + attack); g.gain.exponentialRampToValueAtTime(0.0001, at + attack + decay); g.connect(master); return g }
const tone = (at, freq, peak, decay, { type = 'sine', attack, slide } = {}) => { const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, at); if (slide) o.frequency.exponentialRampToValueAtTime(slide, at + decay * 0.6); o.connect(env(at, peak, decay, attack)); o.start(at); o.stop(at + decay + (attack ?? 0) + 0.1) }
let noiseBuf
const noise = () => {
  if (!noiseBuf) { noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1 }
  const n = ctx.createBufferSource(); n.buffer = noiseBuf; n.loop = true; return n
}
const on = () => fx.volume !== 'off' && fx.bells && audio()
export const TOLL = 1.9 // seconds between strokes; the dawn scene reveals names in the same rhythm

// Partials of a real church bell: hum, prime, minor third, fifth, nominal and above.
const stroke = (at, f, loud = 1) => { for (const [m, a, d] of [[0.5, 0.2, 6], [1, 0.24, 4.5], [1.19, 0.15, 3.2], [1.5, 0.08, 2.4], [2, 0.18, 2.2], [2.67, 0.06, 1.2], [4.1, 0.035, 0.6]]) tone(at, f * m, a * loud, d) }
export function bells(n) {
  if (!on()) return
  const t = ctx.currentTime + 0.7
  if (n) for (let i = 0; i < n; i++) stroke(t + i * TOLL, 196)
  else [784, 988, 1175].forEach((f, i) => tone(t + i * 0.28, f, 0.07, 1.6))
}
export function thud() {
  if (!on()) return
  const t = ctx.currentTime + 0.35
  tone(t, 95, 0.75, 0.9, { slide: 34 })
  const n = noise(), f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420; n.connect(f); f.connect(env(t, 0.35, 0.3)); n.start(t); n.stop(t + 0.5)
  stroke(t + 1.1, 147, 0.7)
}
export function relief() { if (on()) { const t = ctx.currentTime + 0.4; [294, 370, 440].forEach((f, i) => tone(t + i * 0.12, f, 0.12, 2, { type: 'triangle', attack: 0.04 })) } }
export function nightfall() { if (on()) { const t = ctx.currentTime + 0.4; stroke(t, 131, 0.6); tone(t + 0.3, 65, 0.16, 4, { type: 'triangle', attack: 0.8 }) } }
export function finale(side) {
  if (!on()) return
  const t = ctx.currentTime + 0.4
  if (side === 'good') { [[0, 262, 330, 392], [1.1, 349, 440, 523], [2.2, 392, 494, 587], [3.3, 523, 659, 784]].forEach(([d, ...c]) => c.forEach(f => tone(t + d, f, 0.09, 2.4, { type: 'triangle', attack: 0.05 }))); [523, 659, 784].forEach((f, i) => stroke(t + 3.4 + i * 0.35, f, 0.35)) }
  else { [[0, 110, 131, 165], [1.4, 104, 131, 156], [2.8, 87, 104, 123]].forEach(([d, ...c]) => c.forEach(f => tone(t + d, f, 0.11, 3, { type: 'sawtooth', attack: 0.25 }))); stroke(t + 4.2, 98, 1.1) }
}

/** Night bed: wind, crickets and a far-off clockwork. It also covers the sound of footsteps and taps. */
export function ambience(play) {
  wantBed = play
  const should = play && fx.ambience && fx.volume !== 'off'
  if (!should) { if (bed) { const b = bed; bed = null; b.out.gain.setTargetAtTime(0, ctx.currentTime, 0.5); clearInterval(b.timer); setTimeout(() => { b.nodes.forEach(n => n.stop()); b.out.disconnect() }, 3000) } return }
  if (bed || !audio()) return
  const out = ctx.createGain(); out.gain.value = 0; out.gain.setTargetAtTime(1, ctx.currentTime, 1.5); out.connect(master)
  const nodes = [], wind = (freq, q, level, speed) => {
    const n = noise(), f = ctx.createBiquadFilter(), g = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain(), lf = ctx.createGain()
    f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q; g.gain.value = level; lfo.frequency.value = speed; lg.gain.value = level * 0.6; lf.gain.value = freq * 0.35
    lfo.connect(lg); lg.connect(g.gain); lfo.connect(lf); lf.connect(f.frequency); n.connect(f); f.connect(g); g.connect(out); n.start(); lfo.start(); nodes.push(n, lfo)
  }
  wind(320, 0.7, 0.3, 0.07); wind(850, 1.6, 0.08, 0.11)
  // Short sounds are scheduled a little ahead, at random, so they never line up with what the Storyteller does.
  let tick = ctx.currentTime + 1, chirp = ctx.currentTime + 2, k = 0
  const blip = (at, f, peak, d) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = f; g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(peak, at + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, at + d); o.connect(g); g.connect(out); o.start(at); o.stop(at + d + 0.02) }
  const plan = () => {
    const now = ctx.currentTime, end = now + 1.5
    if (tick < now) tick = now + 0.1
    if (chirp < now) chirp = now + 0.3
    for (; tick < end; tick += 1) blip(tick, k++ % 2 ? 1500 : 1900, 0.018, 0.035)
    while (chirp < end) { const f = 4100 + Math.random() * 500, n = 3 + Math.floor(Math.random() * 4); for (let i = 0; i < n; i++) blip(chirp + i * 0.055, f, 0.014, 0.045); chirp += 0.7 + Math.random() * 2.6 }
  }
  plan(); bed = { out, nodes, timer: setInterval(plan, 500) }
}
export const SCENE_SOUND = { dawn: s => bells(s.tolls), night: nightfall, execution: thud, spared: relief, goodwin: () => finale('good'), evilwin: () => finale('evil') }
