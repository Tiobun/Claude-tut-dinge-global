// Public engine API: newGame(), act(state, action), step(state).
import { R, isEvilRole } from './roles.js'
import { S, define, ensure } from './scripts.js'
import { L, P, addEffect, alive, changeRole, fabled, turnTo, core, die, gain, log, note, roleName, seemsAlive, settle, team, tell, winner } from './core.js'
import { lean } from './balance.js'
import { acrobats, followStep, nightStep, revive, tidy } from './night.js'
import { DAY, duchessNight, dusk, execute, lateDusk, newDay, nominate, sunrise, vote } from './day.js'
import { believe, generate, seat } from './setup.js'

const freshNight = () => ({ idx: 0, done: {}, woke: [], force: [], again: [], lunatic: [], exorcised: null })
const newPlayer = (name, i, x = {}) => ({ id: 'p' + i, name, role: null, believed: null, align: 'good', alive: true, ghostVote: true, fakeDead: false, traveller: false, gained: null, used: {}, mem: {}, since: 1, note: '', diedAt: null, ...x })

/** entries: [{name, traveller?: roleId, align?}] in seating order */
export function newGame({ script, entries, style, recent, def, fabled: extras = [] }) {
  if (def) script = define(def).id
  const s = {
    v: 1, id: Math.random().toString(36).slice(2), seed: Math.random().toString(36).slice(2), script, style, phase: 'setup', n: 1, uid: 0, created: Date.now(),
    players: entries.map((e, i) => newPlayer(e.name, i, e.traveller ? { traveller: true, role: e.traveller, align: e.align ?? 'good' } : {})),
    effects: [], queue: [], dawnQueue: [], tells: [], deaths: [], revived: [], abnormal: [], info: [], log: [], flags: {}, dismissed: [],
    night: freshNight(), day: null, bluffs: null, off: [], fabled: extras, st: null, def: S[script].custom ? S[script] : undefined, win: null, over: null, show: null, toast: null, balance: 0,
  }
  return deal(s, recent)
}
function deal(s, recent = []) {
  const g = generate(s.script, core(s).length, { style: s.style, recent, fabled: s.fabled })
  s.off = g.off ?? []
  // Pope: one good character is in play twice.
  if (fabled(s, 'pope')) { const t = g.roles.filter(r => R[r].team === 'townsfolk' && !['king', 'huntsman', 'atheist', 'balloonist', 'choirboy', 'villageidiot'].includes(r)); if (t.length > 1) g.roles[g.roles.indexOf(t[0])] = t[1] }
  s.balance = g.balance; s.seed = Math.random().toString(36).slice(2)
  return seat(s, g.roles)
}

/** The decision currently waiting for the Storyteller, or null. */
export function step(s) {
  ensure(s)
  if (s.over || s.phase === 'setup' || s.phase === 'reveal') return null
  if (s.queue[0]) return followStep(s, s.queue[0])
  return s.phase === 'night' ? nightStep(s) : null
}
/** Storyteller presets for a step, so the default path is a single tap. */
export function presets(st) {
  let a = {}
  for (let k = 0; k < 3; k++) for (const i of st.inputs(a)) if (a[i.id] === undefined && i.suggest != null) a = { ...a, [i.id]: i.suggest }
  return a
}
export function ready(st, a) {
  const ins = st.inputs(a), picked = ins.filter(i => i.type === 'player' && !i.st && !i.twice).map(i => a[i.id]).filter(Boolean)
  return ins.every(i => i.optional || (a[i.id] !== undefined && a[i.id] !== null)) && new Set(picked).size === picked.length
}
export function infoValid(info, v) {
  if (!info) return true
  if (v === undefined || v === null) return false
  if (info.kind === 'players') return new Set(v).size === info.n && v.every(Boolean)
  if (info.kind === 'roles') return info.free || (v.length === info.n && v.every(Boolean))
  if (info.kind === 'playerrole') return (info.canNone && !v.role) || (!!v.role && v.players.length === info.n && v.players.every(Boolean) && new Set(v.players).size === info.n)
  return true
}

function confirm(s, { inputs = {}, info, skip }) {
  const st = step(s)
  if (!st) return
  // Only keep answers to questions that are still being asked.
  const live = st.inputs(inputs).map(i => i.id), a = Object.fromEntries(Object.entries(inputs).filter(([k]) => live.includes(k)))
  if (st.follow) { s.queue.shift(); st.resolve(a, true); return }
  if (st.tell) { s.tells.shift(); return }
  const p = st.pid && !st.pidless ? P(s, st.pid) : null
  if (st.forced) s.night.force.shift()
  else {
    s.night.idx = st.i
    const k = st.key + ':' + (p ? p.id : '*'), again = s.night.again.findIndex(x => p && x.key === st.key && x.pid === p.id)
    if (again >= 0) s.night.again.splice(again, 1)
    else if (!st.then) s.night.done[k] = true
  }
  if (p && st.wake) s.night.woke.push(p.id)
  if (skip) { st.onSkip?.(); return }
  if (st.mark && p) p.mem[st.mark] = true
  let real = st.real
  if (p && !p.believed) {
    // Goon: the first player to choose them each night gets drunk before their ability resolves.
    for (const i of st.inputs(a)) if (i.type === 'player' && !i.st && a[i.id]) {
      const g = P(s, a[i.id])
      if (g.role === 'goon' && g.id !== p.id && g.alive && s.night.goon !== g.id && !s.effects.some(e => e.target === g.id && ['drunk', 'poison'].includes(e.type))) {
        s.night.goon = g.id; real = false
        addEffect(s, { type: 'drunk', target: p.id, source: g.id, role: 'goon', tied: 'alive', dusk: s.n })
        log(s, L(`${p.name} wählt den Goon und ist betrunken.`, `${p.name} chooses the Goon and is drunk.`))
        turnTo(s, g, p.align, 'goon')
      }
    }
  }
  const inf = st.info?.(a), ok = inf ? inf.isTrue(info) : null
  if (inf && p) {
    s.info.push({ n: s.n, pid: p.id, role: st.key, ok })
    if (ok === false && (st.broken || st.lie)) s.abnormal.push(p.id)
    if (ok === false) note(s, 'lie', { pid: p.id, role: st.key, type: st.lie ? 'vortox' : st.broken?.type, cause: st.broken?.role })
  }
  if (st.acts && !real && p) s.abnormal.push(p.id)
  log(s, describe(s, st, a, inf, info, ok))
  st.resolve(a, real, info)
}
function describe(s, st, a, inf, v, ok) {
  const who = st.pid ? P(s, st.pid).name + ' ' : '', line = lang => {
    const name = id => P(s, id)?.name ?? '', bits = []
    for (const i of st.inputs(a)) { const x = a[i.id]; if (x == null) continue; bits.push(i.type === 'player' ? name(x) : i.type === 'role' ? roleName(x) : i.options.find(o => o.v === x)?.text[lang]) }
    let r = ''
    if (inf) {
      const yn = { de: ['Nein', 'Ja'], en: ['No', 'Yes'] }[lang]
      r = inf.kind === 'number' ? v : inf.kind === 'option' ? inf.options.find(o => o.v === v)?.text[lang] ?? '' : inf.kind === 'yesno' ? yn[+v] : inf.kind === 'text' ? v : inf.kind === 'players' ? v.map(name).join(', ')
        : inf.kind === 'playerrole' ? (v.role ? `${v.players.map(name).join(' / ')}: ${roleName(v.role)}` : yn[0]) : v.map(roleName).join(', ')
      if (ok === false) r += lang === 'de' ? ' (falsch)' : ' (false)'
    }
    const title = { minioninfo: { de: 'Schergen-Info', en: 'Minion info' }, demoninfo: { de: 'Dämonen-Info', en: 'Demon info' } }[st.key]?.[lang] ?? roleName(st.key)
    return `${who}[${title}]${bits.length ? ' → ' + bits.join(', ') : ''}${r !== '' ? ' = ' + r : ''}`
  }
  return L(line('de'), line('en'))
}
/** Snapshot of who is ahead, so the retelling can find the turning point. */
const mark = s => { (s.curve ??= []).push({ n: s.n, day: s.phase === 'day', v: lean(s).v }) }
function startDay(s) {
  s.phase = 'day'; s.day = newDay(); s.abnormal = []; s.flags.godfather = false
  s.effects = s.effects.filter(e => !(e.dawn <= s.n))
  s.queue.push(...s.dawnQueue); s.dawnQueue = []; s.flags.haircut = false
  s.dawnDeaths = s.deaths; s.deaths = []; s.revived = []
  sunrise(s)
  mark(s)
}
function toNight(s) {
  s.effects = s.effects.filter(e => !(e.dusk <= s.n))
  s.n++; s.phase = 'night'; s.eve = { dead: s.players.filter(p => !seemsAlive(p)).map(p => p.id), ghost: s.players.filter(p => p.ghostVote).map(p => p.id) }; s.night = freshNight(); s.deaths = []; s.revived = []
  if (s.flags.princess === s.n) s.night.noKill = 'princess'
  duchessNight(s)
  mark(s)
}

const ACTIONS = {
  reroll: (s, { recent }) => deal(s, recent),
  reseat: s => seat(s, core(s).map(p => p.role)),
  setupRole: (s, { pid, role }) => { const p = P(s, pid), o = s.players.find(x => x.role === role && x.id !== pid); if (o && !p.traveller) { o.role = p.role; o.align = isEvilRole(o.role) ? 'evil' : 'good'; o.believed = null } p.role = role; if (!p.traveller) p.align = isEvilRole(role) ? 'evil' : 'good'; p.believed = null; believe(s) },
  setupBelieve: (s, { pid, role }) => { P(s, pid).believed = role; believe(s) },
  reveal: s => { s.phase = 'reveal' },
  begin: s => { s.phase = 'night'; s.n = 1; const real = r => s.players.some(p => p.role === r && !p.believed); s.flags.atheist = real('atheist') && !core(s).some(p => isEvilRole(p.role)); if (real('xaan')) s.flags.xaan = core(s).filter(p => R[p.role].team === 'outsider').length; settle(s); s.story = []; s.curve = []; s.cast = s.players.map(p => ({ pid: p.id, role: p.role, believed: p.believed, align: p.align })); mark(s); log(s, L('Das Spiel beginnt.', 'The game begins.'), false) },
  confirm,
  toggleDeath: (s, { pid }) => { const p = P(s, pid); if (s.deaths.includes(pid)) { s.deaths = s.deaths.filter(x => x !== pid); s.dawnQueue = s.dawnQueue.filter(q => q.pid !== pid); p.alive = true; p.fakeDead = false; p.diedAt = null } else die(s, pid, 'ability', null) },
  startDay,
  nominate, vote,
  cancelNomination: s => { const c = s.day.current; if (c) { s.day.nominators.splice(s.day.nominators.lastIndexOf(c.by), 1); s.day.nominated.splice(s.day.nominated.lastIndexOf(c.who), 1); s.day.current = null } },
  execute: (s, { pid }) => execute(s, pid),
  dayact: (s, a) => { DAY[a.kind](s, a); s.day.acts.push(a.kind) },
  reopen: s => { s.day.over = false },
  setBlock: (s, { pid }) => { s.day.block = pid; s.day.tie = false },
  dusk: s => { dusk(s); lateDusk(s); if (!winner(s)) toNight(s) },
  setFabled: (s, { id, on }) => { s.fabled = (s.fabled ?? []).filter(x => x !== id); if (on) s.fabled.push(id) },
  setOff: (s, { off }) => { s.off = off; for (const p of s.players) p.sitter = false; settle(s) },
  // Storyteller overrides: allowed at any moment.
  kill: (s, { pid }) => die(s, pid, 'ability', null),
  killQuiet: (s, { pid }) => { const p = P(s, pid); p.alive = false; p.ghostVote = true; p.diedAt = { n: s.n, phase: s.phase, by: 'st' }; log(s, L(`${p.name} stirbt (Spielleiter).`, `${p.name} dies (Storyteller).`)) },
  revive: (s, { pid }) => revive(s, pid),
  ghost: (s, { pid }) => { const p = P(s, pid); p.ghostVote = !p.ghostVote },
  setAlign: (s, { pid, align }) => { const p = P(s, pid); p.align = align; log(s, L(`${p.name} ist jetzt ${align === 'evil' ? 'böse' : 'gut'}.`, `${p.name} is now ${align}.`)) },
  setRole: (s, { pid, role, align }) => changeRole(s, pid, role, { align }),
  setBelieved: (s, { pid, role }) => { P(s, pid).believed = role; settle(s) },
  setGained: (s, { pid, role }) => { if (role) gain(s, pid, role); else P(s, pid).gained = null },
  setMem: (s, { pid, key, value }) => { P(s, pid).mem[key] = value },
  // Red herring or Puzzlemaster drunk chosen by hand.
  setHidden: (s, { pid, key, value }) => { P(s, pid).mem[key] = value; if (key === 'puzzle') { s.effects = s.effects.filter(e => !(e.role === 'puzzlemaster' && e.source === pid)); addEffect(s, { type: 'drunk', target: value, source: pid, role: 'puzzlemaster', tied: 'sober' }) } },
  resetUsed: (s, { pid }) => { P(s, pid).used = {} },
  addEffect: (s, { pid, effect }) => { addEffect(s, { type: effect, target: pid, source: null, role: null }); log(s, L(`${P(s, pid).name}: Status „${effect}“ gesetzt.`, `${P(s, pid).name}: status “${effect}” set.`)) },
  removeEffect: (s, { uid }) => { s.effects = s.effects.filter(e => e.uid !== uid) },
  wake: (s, { pid, key }) => { s.night.force.push({ pid, key }) },
  rename: (s, { pid, name }) => { P(s, pid).name = name },
  note: (s, { pid, note }) => { P(s, pid).note = note },
  move: (s, { pid, to }) => { const i = s.players.findIndex(p => p.id === pid), [p] = s.players.splice(i, 1); s.players.splice(to, 0, p) },
  addTraveller: (s, { name, role, align }) => { const id = Math.max(...s.players.map(p => +p.id.slice(1))) + 1; s.players.push(newPlayer(name, id, { traveller: true, role, align, since: s.n })) },
  dropPlayer: (s, { pid }) => { s.players = s.players.filter(p => p.id !== pid) },
  tell: (s, { pid, text }) => tell(s, pid, L(text, text)),
  dismissWin: s => { if (s.win) { s.dismissed.push(s.win.key); s.flags.force = null; const wasDusk = s.phase === 'day' && s.win.dusk; s.win = null; if (wasDusk) toNight(s) } },
  finish: (s, { side, text }) => { mark(s); s.over = { side, text: text ?? null }; s.phase = 'over'; s.win = null; s.queue = []; s.tells = [] },
  clearShow: s => { s.show = null }, clearToast: s => { s.toast = null },
}
export function act(state, action) {
  const s = ensure(structuredClone(state))
  if (action.type !== 'clearToast') s.toast = null
  const { type, ...data } = action
  if (!ACTIONS[type]) throw new Error('Unknown action ' + type)
  ACTIONS[type](s, data)
  if (s.over) return s
  acrobats(s)
  tidy(s)
  const w = winner(s)
  s.win = w ? { ...w, dusk: type === 'dusk' || (state.win?.dusk ?? false) } : null
  if (s.phase === 'night' && !s.win && !step(s)) s.phase = 'dawn'
  // A late trigger (e.g. a manual wake) can pull dawn back into the night.
  else if (s.phase === 'dawn' && (s.night.force.length || s.tells.length)) s.phase = 'night'
  return s
}
export const publicSummary = s => ({ alive: alive(s).length, total: s.players.length })
export { R, S, team }
