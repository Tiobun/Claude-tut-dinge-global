// Every official character meets every other one in a complete game, plus random custom scripts.
import test from 'node:test'
import assert from 'node:assert/strict'
import { act, newGame } from '../src/engine/index.js'
import { R, isEvilRole } from '../src/engine/roles.js'
import { build, define } from '../src/engine/scripts.js'
import { limits, problems } from '../src/engine/setup.js'
import { core, settle } from '../src/engine/core.js'
import { checkStory, maybe, names, play, rnd } from './helpers.js'

const of = (...t) => Object.keys(R).filter(r => t.includes(R[r].team)), SEATED = of('townsfolk', 'outsider', 'minion', 'demon'), FAB = of('fabled', 'loric')
const mix = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] } return a }
const seen = {}
const all = define({ ...build({ name: 'Alles', roles: SEATED }), id: 'alles' })
/** Seats a pair by force with a plausible rest, whatever the setup rules would say. */
export function table(pair, n = 8, fabled = []) {
  let s = newGame({ script: 'tb', entries: names(n) })
  const base = ['chef', 'empath', 'butler', 'monk', 'ravenkeeper', 'imp', 'poisoner', 'fortuneteller', 'undertaker', 'washerwoman', 'virgin', 'slayer'], seat = pair.filter(r => r !== 'lilmonsta')
  const off = pair.includes('lilmonsta') ? ['lilmonsta'] : [], fill = base.filter(r => !pair.includes(r) && !(r === 'imp' && pair.some(x => R[x].team === 'demon')))
  if (off.length && !seat.some(r => R[r].team === 'minion')) seat.push('poisoner')
  const roles = mix([...seat, ...fill.filter(r => ['imp', 'poisoner'].includes(r) && !seat.includes(r)), ...fill.filter(r => !['imp', 'poisoner'].includes(r))].slice(0, n))
  s = { ...s, script: 'alles', def: all, off, fabled, effects: [], flags: {} }
  s.players.forEach((p, i) => { const role = roles[i], tf = ['drunk', 'marionette'].includes(role) ? 'chef' : role === 'lunatic' ? rnd(['imp', 'pukka', 'po', 'shabaloth']) : null; Object.assign(p, { role, believed: tf, gained: null, align: isEvilRole(role) ? 'evil' : 'good', mem: {}, used: {}, sitter: false }) })
  settle(s)
  return act(s, { type: 'begin' })
}
const run = (s, label) => { try { const e = play(s, seen); checkStory(e.over ? e : act(e, { type: 'finish', side: 'good' })) } catch (e) { e.message = `[${label}] ${e.message}`; throw e } }

const pairs = SEATED.flatMap((a, i) => SEATED.slice(i + 1).map(b => [a, b])), part = +(process.env.PART ?? 0), of_ = +(process.env.PARTS ?? 1)
test(`all ${pairs.length} pairs of characters`, () => {
  const bad = {}
  pairs.forEach((p, i) => { if (i % of_ !== part) return; try { run(table(p, 7 + i % 4), p.join('+')) } catch (e) { const k = e.stack.split('\n').slice(0, 4).join(' ').slice(0, 420).replace(/^\S*Error[^\]]*\] /, ''); (bad[k.replace(/\[.*?\]/g, '').slice(0, 110)] ??= []).push(p.join('+') + ' ' + k) } })
  const list = Object.values(bad).map(l => l.length + 'x ' + l[0])
  assert.equal(list.length, 0, '\n' + list.slice(0, 14).join('\n\n'))
})
test('every pair of a Fabled or Loric with a table', () => { for (const f of FAB) for (let k = 0; k < 6; k++) run(table(mix(SEATED).slice(0, 2), 8, [f]), f) })
test('random custom scripts: legal line-ups and full games', () => {
  const G = +(process.env.SCRIPTS ?? 250), used = new Set()
  for (let g = 0; g < G; g++) {
    const def = define(build({ name: 'Zufall ' + g, roles: [...mix(of('townsfolk')).slice(0, 13), ...mix(of('outsider')).slice(0, 4), ...mix(of('minion')).slice(0, 4), ...mix(of('demon')).slice(0, 1 + g % 4), ...mix(FAB).slice(0, g % 3)] }))
    const lim = limits(def.id); assert.ok(lim, 'unplayable: ' + def.roles)
    const n = lim.min + Math.floor(Math.random() * (lim.max - lim.min + 1)), fabled = maybe(0.5) ? def.fabled : []
    const s = newGame({ def, entries: names(n), style: rnd(['easy', 'balanced', 'wild']), fabled }), roles = core(s).map(p => p.role)
    assert.deepEqual(problems(def.id, roles, s), [], roles.join())
    if (roles.includes('lordoftyphon')) { const e = s.players.map(p => isEvilRole(p.role)), starts = e.filter((x, i) => x && !e[(i + n - 1) % n]).length; assert.equal(starts, 1, 'evil is not in one line: ' + roles) }
    for (const r of roles) used.add(r)
    run(act(s, { type: 'begin' }), roles.join())
  }
  if (process.env.SHOW) console.error('NEVER SEEN', SEATED.filter(r => !seen[r]).join(' '), '| DAY', Object.keys(seen).filter(k => k.startsWith('day:')).join(' '))
  assert.ok(used.size > 100)
})
test('Travellers and Fabled together at one table', () => {
  for (let g = 0; g < +(process.env.MIXED ?? 150); g++) {
    const def = define(build({ name: 'Bunt ' + g, roles: [...mix(of('townsfolk')).slice(0, 14), ...mix(of('outsider')).slice(0, 5), ...mix(of('minion')).slice(0, 5), ...mix(of('demon')).slice(0, 3)] }))
    const guests = mix(of('traveller')).slice(0, 1 + g % 4).map((traveller, i) => ({ name: 'T' + i, traveller, align: rnd(['good', 'evil']) }))
    const s = newGame({ def, entries: [...names(7 + g % 8), ...guests], style: 'wild', fabled: mix(FAB).slice(0, 3) })
    run(act(s, { type: 'begin' }), [...s.players.map(p => p.role), ...s.fabled].join())
  }
})
