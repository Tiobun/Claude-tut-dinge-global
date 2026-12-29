// Shared rules helpers. State is plain JSON; every function here either reads it or mutates a draft.
import { R, isEvilRole } from './roles.js'
import { ofTeam, S } from './scripts.js'

export const L = (de, en) => ({ de, en })
const hash = str => { let h = 2166136261; for (const c of str) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0 }
/** Deterministic random in [0,1) so suggestions stay stable between renders and after reload. */
export const rnd = (s, key) => {
  let t = (hash(s.seed + '|' + key) + 0x6d2b79f5) >>> 0
  t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
export const pick = (s, key, arr) => arr[Math.floor(rnd(s, key) * arr.length)]
export const shuffle = (s, key, arr) => arr.map((x, i) => [rnd(s, key + ':' + i), x]).sort((a, b) => a[0] - b[0]).map(x => x[1])

export const P = (s, id) => s.players.find(p => p.id === id)
export const nameOf = (s, id) => P(s, id)?.name ?? '?'
export const roleName = id => R[id]?.name ?? '?'
export const team = p => R[p.role].team
export const core = s => s.players.filter(p => !p.traveller)
export const alive = s => s.players.filter(p => p.alive)
/** Alive as the table sees it: a Zombuul that "died" once counts as dead for votes. */
export const seemsAlive = p => p.alive && !p.fakeDead
/** Who the village believed dead when night fell. Dawn may only announce differences to that. */
export const deadAtDusk = s => s.eve?.dead ?? s.players.filter(p => !seemsAlive(p) && !s.deaths.includes(p.id) || s.revived.includes(p.id)).map(p => p.id)
export const inPlay = (s, role) => s.players.some(p => p.role === role)
export const notInPlay = (s, ...teams) => ofTeam(s.script, ...teams).filter(r => !inPlay(s, r))
export const log = (s, text, secret = true) => { s.log.push({ n: s.n, phase: s.phase, text, secret }) }
/** Structured events for the retelling after the game. Optional so older saved games still load. */
export const note = (s, k, data) => { (s.story ??= []).push({ k, n: s.n, day: s.phase === 'day', ...data }) }
export const tell = (s, pid, text, role = null) => { s.tells.push({ pid, text, role }) }
export const enqueue = (s, type, data = {}) => { s.queue.push({ type, ...data, uid: ++s.uid }) }

// ---------- effects ----------
export const addEffect = (s, e) => {
  s.effects.push({ uid: ++s.uid, n: s.n, ...e })
  if (['drunk', 'poison'].includes(e.type) && e.role !== 'minstrel' && s.phase !== 'setup') note(s, 'fog', { pid: e.target, src: e.source, srcRole: e.role, role: P(s, e.target).role, type: e.type })
}
export const keepsAbility = (s, p, stack = []) => s.effects.some(e => e.type === 'keeps' && e.target === p.id && effectActive(s, e, stack))
const ownsRole = (p, role) => (p.role === role && !p.believed) || p.gained === role
/**
 * tied: 'alive' = lasts while the source lives, is sober and still holds the role
 *       'sober' = same, but survives the source's death (Puzzlemaster)
 *       falsy   = independent of the source
 */
export function effectActive(s, e, stack = []) {
  if (!e.tied) return true
  const src = P(s, e.source)
  if (!src || !ownsRole(src, e.role)) return false
  if (e.tied === 'alive' && !src.alive && !(e.type !== 'keeps' && keepsAbility(s, src, stack))) return false
  return !impaired(s, src.id, stack)
}
export function townsfolkNeighbours(s, pid) {
  const n = s.players.length, i = s.players.findIndex(p => p.id === pid), out = []
  for (const dir of [1, -1]) for (let k = 1; k < n; k++) {
    const p = s.players[(i + dir * k + n * k) % n]
    if (team(p) === 'townsfolk') { out.push(p.id); break }
  }
  return [...new Set(out)]
}
/** Returns why a player is drunk or poisoned, or null. The stack breaks circular poisoning. */
export function impaired(s, pid, stack = []) {
  if (stack.includes(pid)) return null
  const next = [...stack, pid], mine = s.effects.filter(e => e.target === pid)
  if (mine.some(e => e.type === 'healthy')) return null
  for (const e of mine) if ((e.type === 'drunk' || e.type === 'poison') && effectActive(s, e, next)) return { type: e.type, role: e.role }
  for (const d of s.players) {
    if (d.role === 'nodashii' && !d.believed && d.alive && d.id !== pid && townsfolkNeighbours(s, d.id).includes(pid) && !impaired(s, d.id, next)) return { type: 'poison', role: 'nodashii' }
  }
  if (P(s, pid).role === 'damsel' && s.flags.grimSeen) return { type: 'poison', role: s.flags.grimSeen }
  return null
}
export const hasAbility = (s, p, role) => !!p && ownsRole(p, role) && (p.alive || keepsAbility(s, p)) && !impaired(s, p.id)
export const holders = (s, role) => s.players.filter(p => hasAbility(s, p, role))
/** Characters this player acts as at night: what they believe they are, or what they really have. */
export const actsAs = p => p.believed ? [p.role === 'lunatic' ? 'lunatic' : p.believed] : [p.role, p.gained].filter(Boolean)
export const isActing = (s, p) => p.alive || keepsAbility(s, p)
/** Whether the player's ability for this role works right now. */
export const works = (s, p, role) => ownsRole(p, role) && !impaired(s, p.id)
export const vortex = (s, p) => holders(s, 'vortox').length > 0 && team(p) === 'townsfolk'

// ---------- registration (Recluse, Spy) ----------
const REG = {
  recluse: [['good', 'outsider'], ['evil', 'minion'], ['evil', 'demon']],
  spy: [['evil', 'minion'], ['good', 'townsfolk'], ['good', 'outsider']],
}
export const shifty = (s, p) => (REG[p.role] && !impaired(s, p.id) ? p.role : null)
/** Every way the board may register. Any answer that is right in one world is a legal "true" answer. */
export function worlds(s) {
  let out = [{}]
  for (const p of s.players) if (shifty(s, p)) out = out.flatMap(w => REG[p.role].map(([a, t]) => ({ ...w, [p.id]: { a, t } })))
  return out
}
export const wAlign = (w, p) => w[p.id]?.a ?? p.align
export const wTeam = (w, p) => w[p.id]?.t ?? team(p)
export const anyWorld = (s, fn) => worlds(s).some(fn)
/** Could this player truthfully be shown as this character? */
export const showsAs = (s, p, role) => p.role === role ||
  (shifty(s, p) === 'recluse' && isEvilRole(role)) || (shifty(s, p) === 'spy' && ['townsfolk', 'outsider'].includes(R[role]?.team))

// ---------- geometry ----------
export function aliveNeighbours(s, pid) {
  const n = s.players.length, i = s.players.findIndex(p => p.id === pid), out = []
  for (const dir of [1, -1]) for (let k = 1; k < n; k++) {
    const p = s.players[(i + dir * k + n * k) % n]
    if (p.alive) { out.push(p); break }
  }
  return out.length === 2 && out[0].id === out[1].id ? [out[0]] : out
}
export const distance = (s, a, b) => {
  const n = s.players.length, d = Math.abs(s.players.findIndex(p => p.id === a) - s.players.findIndex(p => p.id === b))
  return Math.min(d, n - d)
}

// ---------- character changes ----------
export function changeRole(s, pid, role, { align, quiet, text } = {}) {
  const p = P(s, pid), old = p.role
  Object.assign(p, { role, believed: null, gained: null, used: {}, mem: {}, since: s.n, fakeDead: false })
  if (align) p.align = align
  if (role === 'drunk') p.believed = R[old].team === 'townsfolk' ? old : pick(s, 'bel' + pid + s.n, notInPlay(s, 'townsfolk'))
  if (role === 'marionette') p.believed = R[old].team === 'townsfolk' ? old : pick(s, 'bel' + pid + s.n, notInPlay(s, 'townsfolk'))
  if (role === 'lunatic') p.believed = pick(s, 'bel' + pid + s.n, ofTeam(s.script, 'demon'))
  if (old !== role) note(s, 'turn', { pid, from: old, role })
  log(s, L(`${p.name} ist jetzt ${roleName(role)}.`, `${p.name} is now the ${roleName(role)}.`))
  const shown = p.believed ?? role
  if (!quiet && !(role === 'drunk' && shown === old)) tell(s, pid, text ?? L(
    `Du bist jetzt ${roleName(shown)} und ${p.believed ? (role === 'lunatic' ? 'böse' : 'gut') : p.align === 'evil' ? 'böse' : 'gut'}.`,
    `You are now the ${roleName(shown)} and ${p.believed ? (role === 'lunatic' ? 'evil' : 'good') : p.align}.`), shown)
  settle(s)
}
export function gain(s, pid, role, why) {
  const p = P(s, pid)
  p.gained = role
  delete p.used[role]; delete p.mem['done:' + role]
  log(s, L(`${p.name} hat jetzt die Fähigkeit: ${roleName(role)}${why ? ` (${why})` : ''}.`, `${p.name} now has the ability: ${roleName(role)}${why ? ` (${why})` : ''}.`))
  settle(s)
}
/** Fills in hidden Storyteller choices (red herring, Puzzlemaster drunk, …) whenever they are missing. */
export function settle(s) {
  for (const p of s.players) {
    const has = r => p.role === r || p.gained === r || p.believed === r
    if (has('fortuneteller') && !p.mem.herring) {
      const c = s.players.filter(x => x.align === 'good' && x.id !== p.id && !['recluse'].includes(x.role))
      p.mem.herring = (pick(s, 'herring' + p.id, c) ?? p).id
    }
    if (p.role === 'puzzlemaster' && !p.mem.puzzle) {
      const c = s.players.filter(x => x.id !== p.id && x.align === 'good' && team(x) === 'townsfolk')
      const t = pick(s, 'puzzle' + p.id, c.length ? c : s.players.filter(x => x.id !== p.id))
      p.mem.puzzle = t.id
      addEffect(s, { type: 'drunk', target: t.id, source: p.id, role: 'puzzlemaster', tied: 'sober' })
    }
    if (['spy', 'widow'].includes(p.role) && !s.flags.grimSeen) s.flags.grimSeen = p.role
  }
}

// ---------- death ----------
/** Why this player cannot die right now, or null. "by" is demon | ability | execution. */
export function protection(s, t, by, { spend = true } = {}) {
  const eff = type => s.effects.some(e => e.type === type && e.target === t.id && effectActive(s, e))
  if (by === 'demon' && hasAbility(s, t, 'soldier')) return 'soldier'
  if (by === 'demon' && eff('monk')) return 'monk'
  if (s.phase === 'night' && eff('safe')) return 'innkeeper'
  if (hasAbility(s, t, 'sailor')) return 'sailor'
  if (t.alive) for (const lady of holders(s, 'tealady')) {
    const nb = aliveNeighbours(s, lady.id)
    if (nb.some(x => x.id === t.id) && nb.every(x => x.align === 'good')) return 'tealady'
  }
  if (hasAbility(s, t, 'fool') && !t.used.fool) { if (spend) t.used.fool = true; return 'fool' }
  return null
}
export function attack(s, tid, by, src, opt = {}) {
  const t = P(s, tid)
  if (!t || !t.alive) return 'dead'
  if (by !== 'assassin') {
    const why = protection(s, t, by)
    if (why) {
      note(s, 'save', { pid: tid, role: t.role, why })
      log(s, L(`${t.name} überlebt dank ${roleName(why)}.`, `${t.name} survives thanks to the ${roleName(why)}.`))
      return why
    }
    if (s.phase === 'night' && hasAbility(s, t, 'mayor') && !opt.noMayor) { enqueue(s, 'mayor', { pid: tid, by, src }); return 'mayor' }
  }
  die(s, tid, by, src)
  return null
}

export function die(s, tid, by, src) {
  const t = P(s, tid), night = s.phase !== 'day'
  if (!t.alive) return
  if (t.role === 'zombuul' && !t.believed && !t.fakeDead && !impaired(s, tid)) {
    t.fakeDead = true; t.ghostVote = true
    s.deaths.push(tid)
    note(s, 'fake', { pid: tid })
    if (!night) s.day.died = true
    log(s, L(`${t.name} (Zombuul) stirbt nur scheinbar.`, `${t.name} (Zombuul) only seems to die.`))
    return
  }
  const before = core(s).filter(p => p.alive).length
  const was = r => hasAbility(s, t, r)
  const had = Object.fromEntries(['sweetheart', 'barber', 'klutz', 'moonchild', 'scarletwoman'].map(r => [r, was(r)]))
  const saint = was('saint'), boom = was('boomdandy')
  const twins = by === 'execution' ? holders(s, 'eviltwin').filter(x => x.mem.twin === tid && x.align !== t.align) : []
  const demonHadImp = was('imp'), masters = holders(s, 'mastermind'), minstrels = holders(s, 'minstrel').filter(p => p.id !== tid)
  const srcP = P(s, src)
  if (by === 'demon' && srcP && hasAbility(s, srcP, 'vigormortis') && team(t) === 'minion') {
    addEffect(s, { type: 'keeps', target: tid, source: src, role: 'vigormortis', tied: 'alive' })
    enqueue(s, 'vigorpoison', { pid: tid, src })
  }
  const swBefore = holders(s, 'scarletwoman').filter(p => p.id !== tid)
  const nannies = holders(s, 'grandmother').filter(g => g.id !== tid && g.mem.grandchild === tid)
  note(s, 'die', { pid: tid, by, src: src ?? null, srcRole: srcP?.role, role: t.role, align: t.align })
  t.alive = false
  t.fakeDead = false
  t.ghostVote = true
  t.diedAt = { n: s.n, phase: s.phase, by }
  if (!s.deaths.includes(tid)) s.deaths.push(tid)
  log(s, L(`${t.name} (${roleName(t.role)}) stirbt.`, `${t.name} (${roleName(t.role)}) dies.`))
  if (!night) {
    s.day.died = true
    if (team(t) === 'outsider') s.flags.godfather = true
  }
  if (had.sweetheart) enqueue(s, 'sweetheart', { pid: tid })
  if (had.barber) s.flags.haircut = true
  if (night && (actsAs(t).includes('ravenkeeper'))) t.mem.raven = s.n
  if (by === 'demon' && actsAs(t).includes('sage')) t.mem.sage = s.n
  for (const r of ['klutz', 'moonchild']) if (t.role === r || t.gained === r) (night ? s.dawnQueue : s.queue).push({ type: r, pid: tid, real: had[r], uid: ++s.uid })
  if (by === 'demon') for (const g of nannies) attack(s, g.id, 'ability', g.id)
  for (const p of s.players) if (p.alive && (p.role === 'pixie' || p.believed === 'pixie') && p.mem.pixie === t.role && !p.gained) enqueue(s, 'pixie', { pid: p.id, role: t.role })
  if (by === 'execution') {
    if (saint) forceWin(s, t.align === 'good' ? 'evil' : 'good', 'saint', L(`${t.name} (Saint) wurde hingerichtet.`, `${t.name} (Saint) was executed.`))
    if (twins[0]) forceWin(s, twins[0].align, 'twin', L('Der gute Zwilling wurde hingerichtet.', 'The good twin was executed.'))
    if (boom) enqueue(s, 'boomdandy', { pid: tid })
    if (team(t) === 'minion') for (const m of minstrels) for (const x of s.players) if (x.id !== m.id && !x.traveller)
      addEffect(s, { type: 'drunk', target: x.id, source: m.id, role: 'minstrel', tied: 'alive', dusk: s.n + 1 })
    s.day.executedDied = { pid: tid, role: t.role }
    for (const c of s.players.filter(p => p.alive && p.role === 'cannibal')) {
      s.effects = s.effects.filter(e => !(e.role === 'cannibal' && e.target === c.id && t.align === 'good'))
      c.gained = null
      if (t.align === 'good' && !t.traveller && !t.believed && t.role !== 'cannibal') gain(s, c.id, t.role, 'Cannibal')
      else if (!t.traveller) enqueue(s, 'cannibal', { pid: c.id, dead: tid })
    }
  }
  if (team(t) === 'demon' && !core(s).some(p => p.alive && team(p) === 'demon')) {
    if (demonHadImp && by === 'demon' && src === tid && core(s).some(p => p.alive && team(p) === 'minion')) {
      const sw = before >= 5 && swBefore[0]
      if (sw) promote(s, sw.id, 'imp')
      else enqueue(s, 'starpass', { pid: tid })
    } else if (before >= 5 && swBefore[0]) promote(s, swBefore[0].id, t.role)
    else if (by === 'execution' && masters[0]) {
      s.flags.mastermind = s.n + 1
      log(s, L('Mastermind: Das Spiel läuft noch einen Tag weiter.', 'Mastermind: the game goes on for one more day.'))
    }
  }
}
/** A minion takes over as the Demon and does not attack again in the same night. */
export function promote(s, pid, role) {
  changeRole(s, pid, role, { align: 'evil' })
  s.night.done[role + ':' + pid] = true
}
export const forceWin = (s, side, key, text) => { s.flags.force = { side, key: key + s.n, text } }

export function winner(s) {
  if (s.phase === 'setup' || s.phase === 'reveal' || s.queue.length) return null
  const out = []
  const add = (side, key, text) => out.push({ side, key, text })
  if (s.flags.force) out.push(s.flags.force)
  const living = core(s).filter(p => p.alive), demon = living.some(p => team(p) === 'demon')
  if (!demon && !(s.flags.mastermind >= s.n)) add('good', 'demon' + s.n, L('Der Dämon ist tot.', 'The Demon is dead.'))
  if (demon && living.length <= 2) add('evil', 'two' + s.n, L('Nur noch zwei Spieler leben.', 'Only two players are left alive.'))
  const twinLock = holders(s, 'eviltwin').some(t => P(s, t.mem.twin)?.alive && P(s, t.mem.twin).align !== t.align)
  return out.find(w => !(w.side === 'good' && twinLock) && !s.dismissed.includes(w.key)) ?? null
}
export const threshold = s => Math.ceil(s.players.filter(seemsAlive).length / 2)
export const scriptOf = s => S[s.script]
