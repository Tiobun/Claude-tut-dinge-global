// Hand-written cases for the interactions that go wrong most often at the table.
import test from 'node:test'
import assert from 'node:assert/strict'
import { act, newGame, presets, step } from '../src/engine/index.js'
import { wTeam, worlds, P, core, impaired, addEffect } from '../src/engine/core.js'
import { awards, dawnScene, recap } from '../src/engine/story.js'
import { pack, unpack } from '../src/engine/savefile.js'
import { lean } from '../src/engine/balance.js'
import { generate, problems, seat } from '../src/engine/setup.js'
import { SCRIPTS, build, define } from '../src/engine/scripts.js'
import { isEvilRole } from '../src/engine/roles.js'
import { names } from './helpers.js'

/** Seats exactly these characters: 'empath' or 'drunk:chef' (true character : believed). */
function game(script, ...roles) {
  const s = newGame({ script, entries: roles.map((_, i) => ({ name: 'S' + i })) })
  s.effects = []; s.flags = {}
  roles.forEach((r, i) => { const [role, believed = null] = r.split(':'); Object.assign(s.players[i], { role, believed, align: isEvilRole(role) ? 'evil' : 'good', mem: {} }) })
  return act(s, { type: 'begin' })
}
const id = i => 'p' + i
/** Plays the night; answers: {roleKey: inputs | 'skip'}. Everything else takes the app's suggestion. */
function night(s, answers = {}, seen = {}) {
  for (let i = 0; i < 80 && s.phase === 'night' && !s.win; i++) {
    const st = step(s), a = answers[st.key]
    if (a === 'skip' || (a === undefined && st.optional)) { s = act(s, { type: 'confirm', skip: true }); continue }
    let inputs = { ...presets(st), ...(typeof a === 'function' ? a(st) : a) }
    for (const inp of st.inputs(inputs)) if (inputs[inp.id] == null && !inp.optional) inputs[inp.id] = inp.type === 'player' ? id(0) : inp.type === 'role' ? 'imp' : inp.options[0].v
    const inf = st.info?.(inputs)
    seen[st.key] = { ...st, inf, inputs }
    s = act(s, { type: 'confirm', inputs, info: inf?.suggest })
  }
  return s
}
const day = s => act(s, { type: 'startDay' })
const vote = (s, by, who, n) => act(act(s, { type: 'nominate', by: id(by), who: id(who) }), { type: 'vote', votes: s.players.filter(p => p.alive).slice(0, n).map(p => p.id) })
const exec = (s, i) => act(s, { type: 'execute', pid: id(i) })
const dusk = s => act(s, { type: 'dusk' })
const next = (s, ans, seen) => night(dusk(s), ans, seen)
const none = { imp: { t1: null } }

test('Imp kills, Monk and Soldier stop it', () => {
  const g = () => day(night(game('tb', 'imp', 'poisoner', 'monk', 'soldier', 'chef', 'empath', 'mayor'), { poisoner: { t: id(0) } }))
  assert.equal(P(next(g(), { imp: { t1: id(4) }, poisoner: { t: id(1) }, monk: { t: id(5) } }), 'p4').alive, false)
  assert.equal(P(next(g(), { imp: { t1: id(3) }, poisoner: { t: id(1) } }), 'p3').alive, true)
  assert.equal(P(next(g(), { imp: { t1: id(4) }, poisoner: { t: id(1) }, monk: { t: id(4) } }), 'p4').alive, true)
  assert.equal(P(next(g(), { imp: { t1: id(4) }, poisoner: { t: id(2) }, monk: { t: id(4) } }), 'p4').alive, false, 'poisoned Monk protects nobody')
  assert.equal(P(next(g(), { imp: { t1: id(3) }, poisoner: { t: id(3) } }), 'p3').alive, false, 'poisoned Soldier dies')
})
test('poison ends at dusk and as soon as the Poisoner dies', () => {
  let s = day(night(game('tb', 'imp', 'poisoner', 'monk', 'soldier', 'chef', 'empath', 'mayor'), { poisoner: { t: id(5) } }))
  assert.ok(impaired(s, 'p5'))
  const dead = act(s, { type: 'kill', pid: 'p1' })
  assert.equal(impaired(dead, 'p5'), null)
  assert.equal(dusk(s).effects.length, 0)
})
test('Imp star-pass: a Minion takes over and does not kill again tonight', () => {
  let s = day(night(game('tb', 'imp', 'poisoner', 'monk', 'soldier', 'chef', 'empath', 'mayor')))
  s = next(s, { imp: { t1: id(0) }, poisoner: { t: id(4) }, monk: { t: id(5) } })
  assert.equal(P(s, 'p0').alive, false); assert.equal(P(s, 'p1').role, 'imp')
  assert.equal(s.players.filter(p => !p.alive).length, 1); assert.equal(s.win, null)
})
test('Scarlet Woman steps in with 5+ alive, not with 4', () => {
  const five = game('tb', 'imp', 'scarletwoman', 'monk', 'soldier', 'chef')
  let s = exec(day(night(five)), 0)
  assert.equal(P(s, 'p1').role, 'imp'); assert.equal(s.win, null)
  s = act(day(night(five)), { type: 'killQuiet', pid: 'p4' })
  assert.equal(exec(s, 0).win.side, 'good')
})
test('Saint, two players left, Mayor', () => {
  let s = day(night(game('tb', 'imp', 'poisoner', 'saint', 'soldier', 'chef'), { poisoner: { t: id(4) } }))
  assert.equal(exec(s, 2).win.side, 'evil')
  let m = day(night(game('tb', 'imp', 'poisoner', 'mayor', 'soldier', 'chef'), { poisoner: { t: id(4) } }))
  for (const p of ['p3', 'p4']) m = act(m, { type: 'killQuiet', pid: p })
  assert.equal(m.win, null)
  assert.equal(dusk(m).win.side, 'good')
  assert.equal(act(m, { type: 'killQuiet', pid: 'p1' }).win.side, 'evil')
})
test('Mayor bounce asks who is hit', () => {
  let s = dusk(day(night(game('tb', 'imp', 'poisoner', 'mayor', 'chef', 'empath'), { poisoner: { t: id(3) } })))
  s = night(s, { poisoner: { t: id(3) }, imp: { t1: id(2) }, mayor: { t: id(4) } })
  assert.equal(P(s, 'p2').alive, true); assert.equal(P(s, 'p4').alive, false)
})
test('Virgin executes a Townsfolk nominator and ends nominations', () => {
  let s = day(night(game('tb', 'imp', 'poisoner', 'virgin', 'soldier', 'chef'), { poisoner: { t: id(4) } }))
  s = act(s, { type: 'nominate', by: id(3), who: id(2) })
  assert.equal(P(s, 'p3').alive, false); assert.equal(s.day.over, true)
  let e = day(night(game('tb', 'imp', 'poisoner', 'virgin', 'soldier', 'chef'), { poisoner: { t: id(4) } }))
  e = act(e, { type: 'nominate', by: id(1), who: id(2) })
  assert.equal(P(e, 'p1').alive, true); assert.equal(P(e, 'p2').used.virgin, true)
})
test('Slayer kills the Demon, bluffed shot does nothing', () => {
  const s = day(night(game('tb', 'imp', 'poisoner', 'slayer', 'soldier', 'chef'), { poisoner: { t: id(4) } }))
  assert.equal(act(s, { type: 'dayact', kind: 'slayer', by: id(2), target: id(0) }).win.side, 'good')
  assert.equal(act(s, { type: 'dayact', kind: 'slayer', by: id(3), target: id(0) }).win, null)
})
test('votes: majority, tie frees both, ghost vote is spent', () => {
  let s = day(night(game('tb', 'imp', 'poisoner', 'monk', 'soldier', 'chef', 'empath', 'mayor')))
  s = vote(s, 0, 1, 3); assert.equal(s.day.block, null)
  s = vote(s, 1, 2, 4); assert.equal(s.day.block, 'p2')
  s = vote(s, 2, 3, 4); assert.equal(s.day.block, null)
  s = vote(s, 3, 4, 5); assert.equal(s.day.block, 'p4')
  s = act(s, { type: 'killQuiet', pid: 'p6' })
  s = act(act(s, { type: 'nominate', by: id(4), who: id(5) }), { type: 'vote', votes: ['p6'] })
  assert.equal(P(s, 'p6').ghostVote, false)
})
test('info: Empath skips the dead, Chef counts pairs, Recluse widens the truth', () => {
  const seen = {}
  let s = night(game('tb', 'imp', 'spy', 'chef', 'recluse', 'empath', 'soldier'), {}, seen)
  assert.ok(seen.chef.inf.isTrue(1)); assert.ok(seen.chef.inf.isTrue(0)); assert.ok(!seen.chef.inf.isTrue(3))
  assert.ok(seen.empath.inf.isTrue(1)); assert.ok(seen.empath.inf.isTrue(0)); assert.ok(!seen.empath.inf.isTrue(2))
  s = act(day(s), { type: 'killQuiet', pid: 'p5' }); const b = {}
  next(s, { imp: { t1: id(2) } }, b)
  assert.ok(b.empath.inf.isTrue(2), 'dead neighbour skipped: Recluse and Imp are now next to the Empath')
})
test('Drunk is woken as what they believe and gets unreliable info', () => {
  const seen = {}
  night(game('tb', 'imp', 'poisoner', 'drunk:empath', 'soldier', 'chef'), {}, seen)
  assert.equal(seen.empath.real, false); assert.equal(seen.empath.broken.role, 'drunk')
})
test('fewer than 7 players: no evil info; 7: Demon gets 3 bluffs not in play', () => {
  const a = {}, b = {}
  night(game('tb', 'imp', 'poisoner', 'monk', 'soldier', 'chef'), {}, a)
  const s = night(game('tb', 'imp', 'poisoner', 'monk', 'soldier', 'chef', 'empath', 'mayor'), {}, b)
  assert.ok(!a.demoninfo && !a.minioninfo); assert.ok(b.minioninfo)
  assert.equal(s.bluffs.length, 3); assert.ok(s.bluffs.every(r => !s.players.some(p => p.role === r)))
})
test('Undertaker learns the executed, Ravenkeeper wakes on death', () => {
  let s = day(night(game('tb', 'imp', 'spy', 'undertaker', 'ravenkeeper', 'chef', 'empath', 'mayor'))); const seen = {}
  s = next(exec(s, 4), { imp: { t1: id(3) }, ravenkeeper: { t: id(0) } }, seen)
  assert.deepEqual(seen.undertaker.inf.suggest, ['chef']); assert.deepEqual(seen.ravenkeeper.inf.suggest, ['imp'])
})
test('Pukka: victim dies one night later', () => {
  let s = day(night(game('bmr', 'pukka', 'assassin', 'gambler', 'courtier', 'professor', 'minstrel', 'pacifist'), { pukka: { t: id(4) } }))
  assert.ok(impaired(s, 'p4')); assert.equal(P(s, 'p4').alive, true)
  s = next(s, { pukka: { t: id(5) }, gambler: { t: id(2), r: 'gambler' } })
  assert.equal(P(s, 'p4').alive, false); assert.ok(impaired(s, 'p5')); assert.equal(impaired(s, 'p4'), null)
})
test('Zombuul fakes the first death and only kills on quiet days', () => {
  let s = day(night(game('bmr', 'zombuul', 'assassin', 'gambler', 'courtier', 'professor', 'minstrel', 'fool')))
  s = exec(s, 0)
  assert.equal(P(s, 'p0').alive, true); assert.equal(P(s, 'p0').fakeDead, true); assert.equal(s.win, null)
  const seen = {}; s = next(s, { gambler: { t: id(2), r: 'gambler' } }, seen); assert.ok(!seen.zombuul)
  const q = {}; s = next(day(s), { zombuul: { t1: id(3) }, gambler: { t: id(2), r: 'gambler' } }, q)
  assert.ok(q.zombuul); assert.equal(P(s, 'p3').alive, false)
  assert.equal(exec(day(s), 0).win.side, 'good')
})
test('Po charges and then kills three', () => {
  let s = day(night(game('bmr', 'po', 'mastermind', 'grandmother', 'courtier', 'professor', 'minstrel', 'pacifist')))
  s = day(next(s, { po: 'skip' })); const seen = {}
  s = next(s, { po: { t1: id(3), t2: id(4), t3: id(5) } }, seen)
  assert.deepEqual(['p3', 'p4', 'p5'].map(i => P(s, i).alive), [false, false, false])
})
test('Sailor, Tea Lady, Fool, Innkeeper, Assassin', () => {
  let s = day(night(game('bmr', 'po', 'assassin', 'tealady', 'courtier', 'professor', 'fool', 'sailor'), { sailor: { t: id(0), d: id(0) } }))
  assert.equal(P(exec(s, 6), 'p6').alive, true)
  const f = exec(s, 5); assert.equal(P(f, 'p5').alive, true); assert.equal(P(exec(day(next(f, { po: 'skip', sailor: { t: id(0), d: id(0) } })), 5), 'p5').alive, false)
  let t = day(night(game('bmr', 'po', 'assassin', 'gambler', 'tealady', 'professor', 'fool', 'pacifist')))
  assert.equal(P(exec(t, 4), 'p4').alive, true)
  t = next(t, { po: 'skip', assassin: { t: id(4) }, gambler: { t: id(2), r: 'gambler' } }); assert.equal(P(t, 'p4').alive, false)
})
test('Goon makes the chooser drunk and changes sides', () => {
  let s = day(night(game('bmr', 'po', 'assassin', 'goon', 'courtier', 'professor', 'minstrel', 'pacifist')))
  s = next(s, { po: { t1: id(2) } })
  assert.equal(P(s, 'p2').alive, true); assert.equal(P(s, 'p2').align, 'evil'); assert.ok(impaired(s, 'p0'))
})
test('Courtier makes the Demon drunk for three nights', () => {
  let s = day(night(game('bmr', 'po', 'assassin', 'gambler', 'courtier', 'professor', 'minstrel', 'pacifist'), { courtier: { r: 'po' } }))
  const g = { gambler: { t: id(2), r: 'gambler' }, po: { t1: id(4) } }
  s = next(s, g); assert.equal(P(s, 'p4').alive, true)
  s = next(day(s), g); assert.equal(P(s, 'p4').alive, true)
  s = next(day(s), g); assert.equal(P(s, 'p4').alive, false)
})
test('Minstrel, Mastermind, Pacifist, Devil’s Advocate', () => {
  let s = day(night(game('bmr', 'po', 'mastermind', 'gambler', 'courtier', 'professor', 'minstrel', 'fool')))
  const m = exec(s, 1); assert.ok(impaired(m, 'p0')); assert.equal(impaired(m, 'p5'), null)
  let e = exec(s, 0); assert.equal(e.win, null)
  e = exec(day(next(e, { gambler: { t: id(2), r: 'gambler' } })), 3); assert.equal(dusk(e).win.side, 'evil')
  let d = day(night(game('bmr', 'po', 'devilsadvocate', 'gambler', 'courtier', 'professor', 'minstrel', 'fool'), { devilsadvocate: { t: id(0) } }))
  assert.equal(P(exec(d, 0), 'p0').alive, true)
  let p = exec(day(night(game('bmr', 'po', 'assassin', 'gambler', 'courtier', 'pacifist', 'minstrel', 'fool'))), 2)
  assert.equal(step(p).key, 'pacifist')
  assert.equal(P(act(p, { type: 'confirm', inputs: { save: false } }), 'p2').alive, false)
})
test('Grandmother dies with her grandchild; Godfather avenges an Outsider; Moonchild drags a good player down', () => {
  let s = day(night(game('bmr', 'po', 'godfather', 'grandmother', 'courtier', 'professor', 'moonchild', 'fool')))
  P(s, 'p2').mem.grandchild = 'p3'
  const a = next(s, { po: { t1: id(3) } }); assert.equal(P(a, 'p2').alive, false)
  s = exec(s, 5); assert.equal(step(s).key, 'moonchild')
  s = act(s, { type: 'confirm', inputs: { t: 'p4' } }); const seen = {}
  s = next(s, { po: 'skip', godfather: { t: id(3) } }, seen)
  assert.ok(seen.godfather); assert.equal(P(s, 'p3').alive, false); assert.equal(P(s, 'p4').alive, false)
})
test('Professor revives a Townsfolk', () => {
  let s = day(night(game('bmr', 'po', 'assassin', 'gambler', 'courtier', 'professor', 'minstrel', 'fool')))
  s = next(exec(s, 3), { po: 'skip', professor: { t: id(3) }, gambler: { t: id(2), r: 'gambler' } })
  assert.equal(P(s, 'p3').alive, true)
})
test('No Dashii poisons both Townsfolk neighbours, skipping others', () => {
  const s = night(game('snv', 'nodashii', 'witch', 'oracle', 'sage', 'dreamer', 'mutant', 'artist'))
  assert.ok(impaired(s, 'p2')); assert.ok(impaired(s, 'p6')); assert.equal(impaired(s, 'p3'), null)
  assert.equal(impaired(act(day(s), { type: 'killQuiet', pid: 'p0' }), 'p2'), null)
})
test('Vortox: false info and evil wins without execution', () => {
  const seen = {}, s = day(night(game('snv', 'vortox', 'witch', 'clockmaker', 'sage', 'dreamer', 'mutant', 'artist'), {}, seen))
  assert.equal(seen.clockmaker.inf.isTrue(seen.clockmaker.inf.suggest), false)
  assert.equal(dusk(s).win.side, 'evil')
  assert.equal(dusk(exec(s, 3)).win, null)
})
test('Fang Gu jumps into the first Outsider', () => {
  let s = day(night(game('snv', 'fanggu', 'witch', 'clockmaker', 'sage', 'dreamer', 'mutant', 'artist')))
  s = next(s, { fanggu: { t1: id(5) } })
  assert.equal(P(s, 'p0').alive, false); assert.equal(P(s, 'p5').role, 'fanggu'); assert.equal(P(s, 'p5').align, 'evil'); assert.equal(s.win, null)
})
test('Vigormortis: killed Minion keeps acting and poisons a neighbour', () => {
  let s = day(night(game('snv', 'vigormortis', 'witch', 'clockmaker', 'sage', 'dreamer', 'oracle', 'artist')))
  s = next(s, { vigormortis: { t1: id(1) } })
  assert.equal(P(s, 'p1').alive, false); assert.ok(impaired(s, 'p2') || impaired(s, 'p6'))
  const seen = {}; next(day(s), { vigormortis: { t1: id(3) } }, seen); assert.ok(seen.witch)
})
test('Snake Charmer swaps with the Demon and poisons them', () => {
  const s = night(game('snv', 'vortox', 'witch', 'snakecharmer', 'sage', 'dreamer', 'oracle', 'artist'), { snakecharmer: { t: id(0) } })
  assert.equal(P(s, 'p2').role, 'vortox'); assert.equal(P(s, 'p2').align, 'evil')
  assert.equal(P(s, 'p0').role, 'snakecharmer'); assert.equal(P(s, 'p0').align, 'good'); assert.ok(impaired(s, 'p0'))
})
test('Philosopher gains the ability and makes the original drunk', () => {
  const seen = {}, s = night(game('snv', 'vortox', 'witch', 'philosopher', 'sage', 'dreamer', 'oracle', 'artist'), { philosopher: { r: 'dreamer' } }, seen)
  assert.equal(P(s, 'p2').gained, 'dreamer'); assert.ok(impaired(s, 'p4'))
})
test('Evil Twin: executing the good twin loses, good cannot win while both live', () => {
  let s = day(night(game('snv', 'vigormortis', 'eviltwin', 'clockmaker', 'sage', 'dreamer', 'oracle', 'artist'), { eviltwin: { t: id(3) } }))
  assert.equal(exec(s, 3).win.side, 'evil'); assert.equal(exec(s, 0).win, null)
  assert.equal(exec(act(s, { type: 'killQuiet', pid: 'p1' }), 0).win.side, 'good')
})
test('Witch curse, Klutz, Sweetheart, Barber', () => {
  let s = day(night(game('snv', 'vigormortis', 'witch', 'klutz', 'sweetheart', 'barber', 'oracle', 'artist'), { witch: { t: id(5) } }))
  assert.equal(P(act(s, { type: 'nominate', by: id(5), who: id(0) }), 'p5').alive, false)
  const k = exec(s, 2); assert.equal(act(k, { type: 'confirm', inputs: { t: 'p1' } }).win.side, 'evil')
  let w = exec(s, 3); assert.equal(step(w).key, 'sweetheart'); w = act(w, { type: 'confirm', inputs: { t: 'p6' } }); assert.ok(impaired(w, 'p6'))
  const b = next(exec(s, 4), { barber: { a: id(5), b: id(6) }, vigormortis: { t1: id(2) }, witch: { t: id(2) } })
  assert.equal(P(b, 'p5').role, 'artist'); assert.equal(P(b, 'p6').role, 'oracle')
})
test('Pit-Hag changes a player; new character gets its start info', () => {
  let s = day(night(game('snv', 'vigormortis', 'pithag', 'mutant', 'sage', 'dreamer', 'oracle', 'artist'))); const seen = {}
  s = next(s, { pithag: { t: id(2), r: 'clockmaker' }, vigormortis: { t1: id(3) } }, seen)
  assert.equal(P(s, 'p2').role, 'clockmaker'); assert.ok(seen.clockmaker)
})
test('Mathematician counts malfunctions caused by others', () => {
  const seen = {}, s = night(game('snv', 'nodashii', 'witch', 'dreamer', 'mathematician', 'sage', 'mutant', 'oracle'), {}, seen)
  const lied = s.info.find(i => i.role === 'dreamer').ok === false
  assert.equal(seen.mathematician.inf.isTrue(lied ? 1 : 0), true)
})
test('Flowergirl and Town Crier read the day automatically', () => {
  let s = day(night(game('snv', 'vigormortis', 'witch', 'flowergirl', 'towncrier', 'dreamer', 'oracle', 'artist'), { witch: { t: id(6) } })); const seen = {}
  s = vote(s, 1, 3, 1); next(s, { vigormortis: { t1: id(6) } }, seen)
  assert.equal(seen.flowergirl.inf.suggest, true); assert.equal(seen.towncrier.inf.suggest, true)
})
test('Juggler guesses are scored', () => {
  let s = day(night(game('snv', 'vigormortis', 'witch', 'juggler', 'sage', 'dreamer', 'oracle', 'artist'), { witch: { t: id(6) } })); const seen = {}
  s = act(s, { type: 'dayact', kind: 'juggler', by: 'p2', guesses: [{ pid: 'p0', role: 'vigormortis' }, { pid: 'p3', role: 'witch' }] })
  next(s, { vigormortis: { t1: id(6) } }, seen); assert.equal(seen.juggler.inf.suggest, 1)
})
test('Cannibal gains a good executee’s ability, is poisoned by an evil one', () => {
  let s = day(night(game('ext', 'nodashii', 'poisoner', 'mutant', 'cannibal', 'soldier', 'artist', 'oracle'), { poisoner: { t: id(6) } }))
  assert.equal(P(exec(s, 5), 'p3').gained, 'artist')
  let e = exec(s, 1); assert.equal(step(e).key, 'cannibal'); e = act(e, { type: 'confirm', inputs: presets(step(e)) })
  assert.ok(P(e, 'p3').gained); assert.ok(impaired(e, 'p3'))
})
test('Damsel, Huntsman, Golem, Boomdandy, Puzzlemaster', () => {
  let s = day(night(game('booz', 'imp', 'baron', 'damsel', 'huntsman', 'golem', 'oracle', 'sage')))
  assert.equal(act(s, { type: 'dayact', kind: 'damsel', by: 'p1', target: 'p2' }).win.side, 'evil')
  assert.equal(P(act(s, { type: 'nominate', by: 'p4', who: 'p5' }), 'p5').alive, false)
  const h = next(s, { huntsman: { t: id(2) }, imp: { t1: id(6) } }); assert.notEqual(P(h, 'p2').role, 'damsel')
  let b = exec(day(night(game('ext', 'nodashii', 'boomdandy', 'puzzlemaster', 'artist', 'soldier', 'oracle', 'monk'))), 1)
  assert.equal(step(b).key, 'boomdandy'); b = act(b, { type: 'confirm', inputs: presets(step(b)) })
  assert.equal(b.players.filter(p => p.alive).length, 3); assert.equal(step(b).key, 'countdown')
  assert.equal(act(b, { type: 'confirm', inputs: { t: 'p0' } }).win.side, 'good')
})
test('Exorcist stops the Demon, Lunatic is told apart, Marionette acts as good', () => {
  let s = day(night(game('bmr', 'po', 'assassin', 'exorcist', 'lunatic:po', 'professor', 'minstrel', 'fool'))); const seen = {}
  s = next(s, { exorcist: { t: id(0) }, lunatic: { t1: id(4) } }, seen)
  assert.ok(!seen.po); assert.ok(seen.tell); assert.equal(P(s, 'p4').alive, true)
  const m = {}; night(game('ext', 'nodashii', 'marionette:empath', 'mutant', 'artist', 'soldier', 'oracle', 'monk'), {}, m)
  assert.equal(m.empath.real, false); assert.ok(!m.minioninfo)
})
test('manual changes mid-night never break the flow', () => {
  let s = dusk(day(night(game('tb', 'imp', 'poisoner', 'monk', 'soldier', 'chef', 'empath', 'mayor'))))
  s = act(s, { type: 'setRole', pid: 'p4', role: 'fortuneteller' })
  s = act(s, { type: 'kill', pid: 'p5' }); s = act(s, { type: 'wake', pid: 'p3', key: 'soldier' }); s = act(s, { type: 'wake', pid: 'p4', key: 'fortuneteller' })
  s = night(s, { imp: { t1: id(3) } }); assert.equal(s.phase, 'dawn')
})
test('balance meter reacts, line-ups are legal and vary', () => {
  let s = day(night(game('tb', 'imp', 'poisoner', 'monk', 'soldier', 'chef', 'empath', 'mayor')))
  const before = lean(s).v; let g = act(s, { type: 'killQuiet', pid: 'p1' }); assert.ok(lean(g).v > before)
  for (const p of ['p2', 'p3', 'p4']) s = act(s, { type: 'killQuiet', pid: p }); assert.ok(lean(s).v < before)
  for (const sc of SCRIPTS) for (let n = sc.min; n <= sc.max; n++) {
    const a = generate(sc.id, n), b = generate(sc.id, n, { recent: [a.roles] })
    assert.deepEqual(problems(sc.id, a.roles), []); assert.ok(Math.abs(a.balance) < 1, `unbalanced ${sc.id} ${n} ${a.balance}`)
    if (n < 12 && sc.id !== 'ngj') assert.ok(b.roles.filter(r => a.roles.includes(r)).length < n)
  }
})
test('scenes and retelling: one toll per death, nothing secret, causes only afterwards', () => {
  let s = day(night(game('tb', 'imp', 'poisoner', 'monk', 'soldier', 'chef', 'empath', 'mayor'), { poisoner: { t: id(5) } }))
  s = next(s, { imp: { t1: id(4) }, poisoner: { t: id(2) }, monk: { t: id(5) } })
  const d = dawnScene(s); assert.equal(d.tolls, 1); assert.equal(d.lines[0].name, 'S4')
  assert.equal(dawnScene(act(s, { type: 'toggleDeath', pid: 'p4' })).tolls, 0)
  s = act(exec(day(s), 0), { type: 'finish', side: 'good' })
  const txt = recap(s).flatMap(p => p.items.map(i => i.de)).join(' ')
  assert.match(txt, /S0 \(Imp\) hat S4 \(Chef\) getötet/); assert.match(txt, /S1 \(Poisoner\) hat S2 \(Monk\) vergiftet/); assert.match(txt, /hat S0 hingerichtet: Imp, böse/)
  const old = structuredClone(s); delete old.story; delete old.curve; delete old.cast; assert.ok(recap(old).length >= 3, 'games saved before this update still work')
})
test('awards, last day and save files', () => {
  let s = day(night(game('tb', 'imp', 'poisoner', 'monk', 'soldier', 'chef', 'empath', 'mayor')))
  s = act(act(s, { type: 'nominate', by: id(2), who: id(1) }), { type: 'vote', votes: [id(2), id(3), id(4), id(5)] })
  s = act(act(s, { type: 'nominate', by: id(3), who: id(6) }), { type: 'vote', votes: [id(3), id(4), id(5)] })
  s = act(s, { type: 'finish', side: 'good' })
  assert.match(awards(s).map(x => x.text.de).join(' '), /Beste Spürnase: S2/); assert.match(awards(s).map(x => x.text.de).join(' '), /Unter dem Radar: S0/)
  for (const bad of ['', '{}', 'null', '[]', '{"app":"glockenturm","v":1,"game":{"script":"tb","players":[]}}', JSON.stringify({ app: 'glockenturm', v: 1, game: { ...s, players: s.players.map(p => ({ ...p, role: 'nope' })) } })]) assert.throws(() => unpack(bad))
  assert.equal(unpack(pack(s)).over.side, 'good')
  assert.ok(dawnScene({ ...s, n: 3, phase: 'dawn', deaths: [], revived: [], players: s.players.map((p, i) => ({ ...p, alive: i < 3 })) }).call)
})
test('a Zombuul already believed dead is not announced again', () => {
  const g = day(night(game('tb', 'imp', 'poisoner', 'monk', 'soldier', 'chef', 'empath', 'mayor')))
  g.players[0].fakeDead = true
  const s = structuredClone(act(g, { type: 'dusk' })); s.phase = 'dawn'; s.players[0].alive = false; s.deaths = ['p0']; s.revived = []
  assert.equal(dawnScene(s).tolls, 0); assert.doesNotMatch(JSON.stringify(dawnScene(s)), /S0/)
})
void addEffect; void seat; void none
test('characters never share a memory slot', async () => {
  const { readFileSync } = await import('node:fs'), src = readFileSync(new URL('../src/engine/night.js', import.meta.url), 'utf8')
  assert.equal((src.match(/mem\.last\b/g) ?? []).length, 2)
})
test('the Pope never breaks the Outsider count', () => {
  const def = define(build({ name: 'Papst', roles: ['balloonist', 'chef', 'empath', 'monk', 'virgin', 'slayer', 'butler', 'saint', 'recluse', 'poisoner', 'spy', 'imp'] }))
  for (let i = 0; i < 40; i++) { const s = newGame({ def, entries: names(8), fabled: ['pope'] }), r = core(s).map(p => p.role); assert.deepEqual(problems(def.id, r, s), []); assert.ok(new Set(r).size < 8) }
})
test('a Spy who babysits Lil\' Monsta counts as the Demon', () => {
  const s = newGame({ script: 'tb', entries: names(7) }); Object.assign(s.players[0], { role: 'spy', believed: null, align: 'evil', sitter: true })
  assert.ok(worlds(s).some(w => wTeam(w, s.players[0]) === 'demon'))
})
