// Builds a legal, balanced set of characters for any player count.
import { R, isEvilRole } from './roles.js'
import { S, ofTeam } from './scripts.js'
import { settle, rnd } from './core.js'

const COUNTS = { 5: [3, 0, 1], 6: [3, 1, 1], 7: [5, 0, 1], 8: [5, 1, 1], 9: [5, 2, 1], 10: [7, 0, 2], 11: [7, 1, 2], 12: [7, 2, 2], 13: [9, 0, 3], 14: [9, 1, 3], 15: [9, 2, 3] }
/** [townsfolk, outsiders, minions]; the demon is always one. */
export const baseCounts = n => COUNTS[Math.max(5, Math.min(15, n))]
const rand = Math.random
const take = (arr, n) => { const a = [...arr], out = []; while (out.length < n && a.length) out.push(a.splice(Math.floor(rand() * a.length), 1)[0]); return out }

/** Allowed outsider counts once character modifiers are applied. */
export function outsiderRange(n, roles) {
  const [t, base] = baseCounts(n)
  let set = [base]
  const shift = (...ds) => { set = [...new Set(set.flatMap(o => ds.map(d => o + d)))] }
  if (roles.includes('baron')) shift(2)
  if (roles.includes('godfather')) shift(1, -1)
  if (roles.includes('fanggu')) shift(1)
  if (roles.includes('vigormortis')) shift(-1)
  if (roles.includes('balloonist')) shift(0, 1)
  if (roles.includes('huntsman') && roles.includes('damsel')) shift(0, 1)
  return [...new Set(set.map(o => Math.max(0, Math.min(o, t + base))))].sort((a, b) => a - b)
}
/** Checks a hand-made list and explains what is off. The Storyteller may ignore it. */
export function problems(script, roles) {
  const n = roles.length, [t, o, m] = baseCounts(n), of = k => roles.filter(r => R[r].team === k).length, out = []
  const range = outsiderRange(n, roles)
  if (of('demon') !== 1) out.push({ de: `${of('demon')} Dämonen statt 1`, en: `${of('demon')} Demons instead of 1` })
  if (of('minion') !== m) out.push({ de: `${of('minion')} Schergen statt ${m}`, en: `${of('minion')} Minions instead of ${m}` })
  if (!range.includes(of('outsider'))) out.push({ de: `${of('outsider')} Außenseiter statt ${range.join(' oder ')}`, en: `${of('outsider')} Outsiders instead of ${range.join(' or ')}` })
  const dup = roles.filter((r, i) => roles.indexOf(r) !== i)
  if (dup.length) out.push({ de: `Doppelt: ${dup.map(r => R[r].name).join(', ')}`, en: `Duplicate: ${dup.map(r => R[r].name).join(', ')}` })
  if (roles.includes('huntsman') && !roles.includes('damsel')) out.push({ de: 'Huntsman braucht die Damsel', en: 'The Huntsman needs the Damsel' })
  return out
}
function draw(script, n) {
  const [t, o, m] = baseCounts(n), demon = take(ofTeam(script, 'demon'), 1), minions = take(ofTeam(script, 'minion'), m)
  let town = take(ofTeam(script, 'townsfolk'), t + o)
  const evil = [...demon, ...minions]
  const wanted = outsiderRange(n, evil), extra = town.includes('balloonist') && rand() < 0.5 ? 1 : 0
  const outs = Math.min(wanted[Math.floor(rand() * wanted.length)] + extra, ofTeam(script, 'outsider').length, t + o)
  let outsiders = take(ofTeam(script, 'outsider'), outs)
  town = town.slice(0, t + o - outs)
  if (extra && !town.includes('balloonist')) town[0] = 'balloonist'
  if (town.includes('huntsman') && !outsiders.includes('damsel')) {
    if (outsiders.length) outsiders[0] = 'damsel'
    else { const i = town.findIndex(r => r !== 'huntsman'); town.splice(i, 1); outsiders = ['damsel'] }
  }
  return [...town, ...outsiders, ...evil]
}
const sum = a => a.reduce((x, y) => x + y, 0)
/** Rates a line-up from the angles that make a game exciting. */
export function rate(roles) {
  const good = roles.filter(r => !isEvilRole(r)), evil = roles.filter(isEvilRole), has = (r, t) => R[r].tags.includes(t)
  const town = good.filter(r => R[r].team === 'townsfolk'), n = roles.length
  return {
    diff: sum(good.map(r => R[r].power)) - sum(evil.map(r => R[r].power * 1.6)),
    first: town.filter(r => has(r, 'f')).length / town.length,
    ongoing: town.filter(r => has(r, 'o')).length / town.length,
    guard: town.filter(r => has(r, 'p')).length / town.length,
    fog: roles.filter(r => has(r, 'm')).length, kills: roles.filter(r => has(r, 'k')).length,
    complexity: sum(roles.map(r => R[r].complexity)) / n,
  }
}
const penalty = (x, lo, hi) => x < lo ? lo - x : x > hi ? x - hi : 0
/**
 * Samples many legal line-ups, uses their average as the script's own balance point and keeps
 * the one that is fair, varied, foggy enough to be interesting and different from recent games.
 */
export function generate(script, n, { style = 'balanced', recent = [] } = {}) {
  const pool = Array.from({ length: 260 }, () => { const roles = draw(script, n); return { roles, r: rate(roles) } }).filter(x => !problems(script, x.roles).length)
  const mean = sum(pool.map(x => x.r.diff)) / pool.length, sd = Math.sqrt(sum(pool.map(x => (x.r.diff - mean) ** 2)) / pool.length) || 1
  const cx = sum(pool.map(x => x.r.complexity)) / pool.length, fogAim = n < 7 ? [1, 2] : n < 10 ? [1, 3] : [2, 5]
  const last = recent.slice(0, 3)
  for (const x of pool) {
    const { r } = x
    x.balance = (r.diff - mean) / sd
    x.score = -Math.abs(x.balance) * 1.6 - penalty(r.ongoing, 0.25, 0.6) * 3 - penalty(r.first, 0.15, 0.55) * 2.5 - penalty(r.guard, 0, 0.35) * 3
      - penalty(r.fog, ...fogAim) * 0.6 - penalty(r.kills, 0, n < 8 ? 1 : 3) * 0.6
      - sum(last.map((l, i) => x.roles.filter(q => l.includes(q)).length / n * (1.2 - i * 0.35)))
      - (style === 'easy' ? Math.max(0, r.complexity - cx + 0.15) * 6 : style === 'wild' ? Math.max(0, cx + 0.12 - r.complexity) * 5 + (r.fog < fogAim[1] ? 0.4 : 0) : 0)
      + rand() * 0.9
  }
  return pool.sort((a, b) => b.score - a.score)[0]
}
const DRUNKABLE = r => R[r].team === 'townsfolk'
/** Turns characters into seated players, including who believes what. */
export function seat(s, roles) {
  const n = s.players.filter(p => !p.traveller).length, idx = s.players.map((p, i) => i).filter(i => !s.players[i].traveller)
  let best = null
  for (let k = 0; k < 40; k++) {
    const order = take(roles, n), len = order.length
    const runs = order.filter((r, i) => isEvilRole(r) && isEvilRole(order[(i + 1) % len])).length
    const d = order.findIndex(r => R[r].team === 'demon'), m = order.indexOf('marionette')
    const ok = m < 0 || Math.abs(d - m) === 1 || Math.abs(d - m) === len - 1
    if (!ok) { const to = (d + 1) % len; [order[to], order[m]] = [order[m], order[to]] }
    const score = -Math.max(0, runs - 1) + rand()
    if (!best || score > best.score) best = { order, score }
  }
  best.order.forEach((r, i) => Object.assign(s.players[idx[i]], { role: r, align: isEvilRole(r) ? 'evil' : 'good', believed: null, gained: null, used: {}, mem: {}, since: 1, alive: true, ghostVote: true, fakeDead: false }))
  s.effects = []; s.flags = {}
  believe(s)
  return s
}
/** Gives Drunk, Marionette and Lunatic a character they think they are. */
export function believe(s) {
  for (const p of s.players) {
    if (!['drunk', 'marionette', 'lunatic'].includes(p.role)) { p.believed = null; continue }
    if (p.believed) continue
    const taken = s.players.flatMap(x => [x.role, x.believed])
    if (p.role === 'lunatic') p.believed = take(ofTeam(s.script, 'demon'), 1)[0]
    else {
      const free = ofTeam(s.script, 'townsfolk').filter(r => DRUNKABLE(r) && !taken.includes(r) && r !== 'huntsman'), live = free.filter(r => /[od]/.test(R[r].tags))
      p.believed = take(live.length && rand() < 0.65 ? live : free.length ? free : ofTeam(s.script, 'townsfolk'), 1)[0]
    }
  }
  s.effects = []; s.flags = {}
  for (const p of s.players) p.mem = {}
  settle(s)
}
export const maxPlayers = script => S[script].max
export { rnd }
