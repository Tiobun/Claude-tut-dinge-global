// Builds a legal, balanced set of characters for any player count.
import { R, isEvilRole } from './roles.js'
import { S, ofTeam } from './scripts.js'
import { settle, rnd } from './core.js'

const COUNTS = { 5: [3, 0, 1], 6: [3, 1, 1], 7: [5, 0, 1], 8: [5, 1, 1], 9: [5, 2, 1], 10: [7, 0, 2], 11: [7, 1, 2], 12: [7, 2, 2], 13: [9, 0, 3], 14: [9, 1, 3], 15: [9, 2, 3] }
/** [townsfolk, outsiders, minions]; the demon is always one. */
export const baseCounts = n => COUNTS[Math.max(5, Math.min(15, n))]
const rand = Math.random
const take = (arr, n) => { const a = [...arr], out = []; while (out.length < n && a.length) out.push(a.splice(Math.floor(rand() * a.length), 1)[0]); return out }

const FREE = ['kazali', 'lordoftyphon', 'xaan'] // any number of Outsiders
const STACK = { villageidiot: 3, legion: 15 }
/** Off-seat characters nobody holds: Lil' Monsta lies in the middle, a Minion looks after it. */
export const OFFSEAT = ['lilmonsta']
/** Allowed outsider counts once character modifiers are applied. */
export function outsiderRange(n, roles, fabled = []) {
  const [t, base] = baseCounts(n)
  let set = [base]
  const shift = (...ds) => { set = [...new Set(set.flatMap(o => ds.map(d => o + d)))] }
  if (roles.includes('baron')) shift(2)
  if (roles.includes('godfather')) shift(1, -1)
  if (roles.includes('fanggu')) shift(1)
  if (roles.includes('vigormortis')) shift(-1)
  if (roles.includes('balloonist')) shift(0, 1)
  if (roles.includes('hermit')) shift(0, -1)
  if (roles.includes('huntsman') && roles.includes('damsel')) shift(0, 1)
  if (fabled.includes('sentinel')) shift(-1, 0, 1)
  return [...new Set(set.map(o => Math.max(0, Math.min(o, t + base))))].sort((a, b) => a - b)
}
/** How many of each type the characters in play allow: arrays of legal counts. */
export function shape(n, roles, { off = [], fabled = [] } = {}) {
  const [, , m] = baseCounts(n), has = r => roles.includes(r) || off.includes(r), any = Array.from({ length: n }, (_, i) => i)
  if (has('atheist')) return { demon: [0], minion: [0], outsider: any }
  if (has('legion')) return { demon: any.filter(x => x > n / 2 && x <= n - 1), minion: [0], outsider: any }
  return { demon: [has('lilmonsta') || has('summoner') ? 0 : 1], minion: [has('kazali') ? 0 : m + has('lordoftyphon') + has('lilmonsta')], outsider: FREE.some(has) ? any : outsiderRange(n, roles, fabled) }
}
const HERETIC = ['baron', 'godfather', 'lleech', 'pithag', 'spy', 'widow']
/** Checks a hand-made list and explains what is off. The Storyteller may ignore it. */
export function problems(script, roles, opt = {}) {
  const n = roles.length, of = k => roles.filter(r => R[r].team === k).length, out = [], sh = shape(n, roles, opt), or = a => a.length > 4 ? { de: 'beliebig vielen', en: 'any number' } : { de: a.join(' oder ') || '0', en: a.join(' or ') || '0' }
  const miss = (k, de, en) => { if (!sh[k].includes(of(k))) out.push({ de: `${of(k)} ${de} statt ${or(sh[k]).de}`, en: `${of(k)} ${en} instead of ${or(sh[k]).en}` }) }
  miss('demon', 'Dämonen', 'Demons'); miss('minion', 'Schergen', 'Minions'); miss('outsider', 'Außenseiter', 'Outsiders')
  const dup = [...new Set(roles.filter((r, i) => roles.indexOf(r) !== i))].filter(r => roles.filter(x => x === r).length > (STACK[r] ?? 1) && !(opt.fabled?.includes('pope') && !isEvilRole(r)))
  if (dup.length) out.push({ de: `Doppelt: ${dup.map(r => R[r].name).join(', ')}`, en: `Duplicate: ${dup.map(r => R[r].name).join(', ')}` })
  if (roles.includes('huntsman') && !roles.includes('damsel')) out.push({ de: 'Huntsman braucht die Damsel', en: 'The Huntsman needs the Damsel' })
  if (roles.includes('choirboy') && !roles.includes('king')) out.push({ de: 'Choirboy braucht den King', en: 'The Choirboy needs the King' })
  if (roles.includes('xaan') && !of('outsider')) out.push({ de: 'Xaan braucht mindestens einen Außenseiter', en: 'The Xaan needs at least one Outsider' })
  const clash = roles.includes('heretic') ? HERETIC.filter(r => roles.includes(r)) : []
  if (clash.length) out.push({ de: `Heretic und ${clash.map(r => R[r].name).join(', ')} schließen sich aus`, en: `The Heretic excludes ${clash.map(r => R[r].name).join(', ')}` })
  if (roles.includes('marionette') && (roles.some(r => ['kazali', 'summoner'].includes(r)) || opt.off?.length)) out.push({ de: 'Die Marionette braucht einen Dämon als Nachbarn', en: 'The Marionette needs a Demon as neighbour' })
  return out
}
const int = n => Math.floor(rand() * n)
function draw(script, n, { style, fabled = [] } = {}) {
  const [t, o, m] = baseCounts(n), of = k => ofTeam(script, k), town0 = of('townsfolk').filter(r => r !== 'atheist'), has = r => S[script].roles.includes(r)
  let off = [], evil = [], outs
  if (has('atheist') && style === 'wild' && rand() < 0.15) { outs = Math.min(o + int(2), of('outsider').length); evil = [] }
  else {
    const d = take(of('demon'), 1)[0], odd = ['kazali', 'lordoftyphon', 'lilmonsta', 'legion'].includes(d) || !d
    if (d === 'legion') evil = Array(Math.min(n - 2, Math.floor(n / 2) + 1 + int(2))).fill('legion')
    else {
      const pool = of('minion').filter(r => !(odd && (r === 'summoner' || (r === 'marionette' && d !== 'lordoftyphon')))), mins = d === 'kazali' ? [] : take(pool, m + (d === 'lordoftyphon') + (d === 'lilmonsta'))
      const summon = mins.includes('summoner')
      if (summon && mins.includes('marionette')) return { roles: [], off }
      if (d === 'lilmonsta') off = ['lilmonsta']
      evil = [...(summon || off.length || !d ? [] : [d]), ...mins]
    }
    const range = evil.some(r => FREE.includes(r)) ? [Math.max(evil.includes('xaan') ? 1 : 0, o - 1), Math.max(o, 1), o + 1] : evil[0] === 'legion' ? [0, 1] : outsiderRange(n, evil, fabled)
    outs = Math.min(range[int(range.length)], of('outsider').length)
  }
  const g = n - evil.length, atheist = !evil.length && !off.length
  let town = take(town0, g)
  if (atheist) town[0] = 'atheist'
  outs = Math.min(outs + (town.includes('balloonist') && rand() < 0.5 && outs < of('outsider').length ? 1 : 0), g)
  const bad = r => HERETIC.includes(r)
  let outsiders = take(of('outsider').filter(r => !(r === 'heretic' && evil.some(bad))), outs)
  if (outsiders.includes('hermit') && !evil.some(r => FREE.includes(r)) && evil[0] !== 'legion' && rand() < 0.5 && outsiders.length > 1) outsiders = ['hermit', ...outsiders.filter(r => r !== 'hermit').slice(1)]
  town = town.slice(0, g - outsiders.length)
  const swapIn = (r, list, keep) => { const i = list.findIndex(x => !keep.includes(x)); if (i >= 0) list[i] = r }
  if (town.includes('huntsman') && !outsiders.includes('damsel')) {
    if (!has('damsel')) swapIn(take(town0.filter(r => !town.includes(r)), 1)[0], town, town.filter(r => r !== 'huntsman'))
    else if (outsiders.length) swapIn('damsel', outsiders, ['hermit'])
    else { const i = town.findIndex(r => r !== 'huntsman' && r !== 'atheist'); if (i >= 0) { town.splice(i, 1); outsiders = ['damsel'] } }
  }
  if (town.includes('choirboy') && !town.includes('king') && has('king')) swapIn('king', town, ['choirboy', 'huntsman', 'atheist', 'balloonist'])
  if (town.includes('villageidiot')) for (let k = int(3); k > 0; k--) swapIn('villageidiot', town, ['villageidiot', 'king', 'choirboy', 'huntsman', 'atheist', 'balloonist'])
  return { roles: [...town, ...outsiders, ...evil].filter(Boolean), off }
}
/** Player counts this script can fill with legal line-ups, or null if it cannot be played yet. */
export function limits(script) {
  const ok = n => { for (let i = 0; i < 60; i++) { const x = draw(script, n); if (x.roles.length === n && !problems(script, x.roles, x).length) return true } return false }
  const good = []; for (let n = 5; n <= 15; n++) if (ok(n)) good.push(n)
  let end = 0; while (good[end + 1] === good[end] + 1) end++
  return good.length ? { min: good[0], max: good[end] } : null
}
const sum = a => a.reduce((x, y) => x + y, 0)
/** Rates a line-up from the angles that make a game exciting. */
export function rate(roles) {
  const good = roles.filter(r => !isEvilRole(r)), evil = roles.filter(isEvilRole), has = (r, t) => R[r].tags.includes(t)
  const town = good.filter(r => R[r].team === 'townsfolk'), n = roles.length
  return {
    diff: sum(good.map(r => R[r].power)) - sum(evil.map(r => R[r].power * 1.6)),
    first: town.filter(r => has(r, 'f')).length / (town.length || 1),
    ongoing: town.filter(r => has(r, 'o')).length / (town.length || 1),
    guard: town.filter(r => has(r, 'p')).length / (town.length || 1),
    fog: roles.filter(r => has(r, 'm')).length, kills: roles.filter(r => has(r, 'k')).length,
    complexity: sum(roles.map(r => R[r].complexity)) / n,
  }
}
const penalty = (x, lo, hi) => x < lo ? lo - x : x > hi ? x - hi : 0
/**
 * Samples many legal line-ups, uses their average as the script's own balance point and keeps
 * the one that is fair, varied, foggy enough to be interesting and different from recent games.
 */
export function generate(script, n, { style = 'balanced', recent = [], fabled = [] } = {}) {
  const pool = Array.from({ length: 260 }, () => draw(script, n, { style, fabled })).filter(x => x.roles.length === n && !problems(script, x.roles, { off: x.off, fabled }).length).map(x => ({ ...x, r: rate(x.roles) }))
  if (!pool.length) throw new Error('This script cannot seat ' + n + ' players')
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
const NEVER = ['huntsman', 'atheist', 'alchemist', 'choirboy', 'king', 'magician']
/** Turns characters into seated players, including who believes what. */
export function seat(s, roles) {
  const n = s.players.filter(p => !p.traveller).length, idx = s.players.map((p, i) => i).filter(i => !s.players[i].traveller)
  let best = null
  for (let k = 0; k < 40; k++) {
    const order = take(roles, n), len = order.length
    const runs = order.filter((r, i) => isEvilRole(r) && isEvilRole(order[(i + 1) % len])).length
    const d = order.findIndex(r => R[r].team === 'demon'), m = order.indexOf('marionette')
    const ok = m < 0 || d < 0 || Math.abs(d - m) === 1 || Math.abs(d - m) === len - 1
    if (!ok) { const to = (d + 1) % len; [order[to], order[m]] = [order[m], order[to]] }
    const score = -Math.max(0, runs - 1) + rand()
    if (!best || score > best.score) best = { order, score }
  }
  if (best.order.includes('lordoftyphon')) {
    // Evil sits in one line with the Demon in the middle.
    const mins = best.order.filter(r => R[r].team === 'minion').sort(r => r === 'marionette' ? 1 : -1), rest = best.order.filter(r => !isEvilRole(r)), half = Math.ceil(mins.length / 2)
    const line = [...mins.slice(half), 'lordoftyphon', ...mins.slice(0, half).reverse(), ...rest], turn = int(n)
    if (mins.includes('marionette') && ![-1, 1].includes(line.indexOf('marionette') - line.indexOf('lordoftyphon'))) { const i = line.indexOf('marionette'), j = line.indexOf('lordoftyphon') + 1; [line[i], line[j]] = [line[j], line[i]] }
    best.order = line.map((_, i) => line[(i + turn) % n])
  }
  best.order.forEach((r, i) => Object.assign(s.players[idx[i]], { role: r, align: isEvilRole(r) ? 'evil' : 'good', believed: null, gained: null, used: {}, mem: {}, since: 1, alive: true, ghostVote: true, fakeDead: false, sitter: false }))
  s.effects = []; s.flags = {}
  believe(s)
  return s
}
/** Gives Drunk, Marionette and Lunatic a character they think they are. */
export function believe(s) {
  for (const p of s.players) if (!p.traveller) { p.align = isEvilRole(p.role) ? 'evil' : 'good'; p.sitter = false; p.gained = null }
  for (const p of s.players) {
    if (!['drunk', 'marionette', 'lunatic'].includes(p.role)) { p.believed = null; continue }
    if (p.believed) continue
    const taken = s.players.flatMap(x => [x.role, x.believed])
    if (p.role === 'lunatic') p.believed = take(ofTeam(s.script, 'demon'), 1)[0]
    else {
      const free = ofTeam(s.script, 'townsfolk').filter(r => !taken.includes(r) && !NEVER.includes(r)), live = free.filter(r => /[od]/.test(R[r].tags))
      p.believed = take(live.length && rand() < 0.65 ? live : free.length ? free : ofTeam(s.script, 'townsfolk'), 1)[0]
    }
  }
  s.effects = []; s.flags = {}
  for (const p of s.players) p.mem = {}
  settle(s)
  // The Bounty Hunter turns one Townsfolk evil. They see it on their character card.
  if (s.players.some(p => p.role === 'bountyhunter')) { const x = take(s.players.filter(p => R[p.role].team === 'townsfolk' && p.role !== 'bountyhunter'), 1)[0]; if (x) { x.align = 'evil'; s.flags.bounty = x.id } }
}
export const maxPlayers = script => S[script].max
export { rnd }
