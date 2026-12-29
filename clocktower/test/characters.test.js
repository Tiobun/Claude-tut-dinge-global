// One hand-written rules case for every Carousel character and Fabled, plus the fixes from the rules audit.
import test from 'node:test'
import assert from 'node:assert/strict'
import { act, newGame } from '../src/engine/index.js'
import { P, addEffect, core, hasAbility, impaired } from '../src/engine/core.js'
import { R } from '../src/engine/roles.js'
import { build, define, parseScript, toJSON, S } from '../src/engine/scripts.js'
import { canNominate, canVote, dayOptions, mustVote, tally } from '../src/engine/day.js'
import { limits, outsiderRange, problems, shape } from '../src/engine/setup.js'
import { JINXES, jinxesOf } from '../src/engine/jinx.js'
import { pack, unpack } from '../src/engine/savefile.js'
import { publicState } from '../src/engine/public.js'

import { T, alive, all, da, dusk, exec, first, game, id, later, night, nom, vote, day } from './tables.js'

// ---------- audit fixes ----------
test('Beggar is always sober and healthy', () => { const s = first(game(['imp', 'poisoner', 'chef', 'virgin', 'slayer', 'beggar'])); addEffect(s, { type: 'poison', target: 'p5' }); assert.equal(impaired(s, 'p5'), null) })
test('Zombuul that seems dead counts for Oracle and is skipped by Empath', () => {
  const seen = {}, s = later(exec(first(game(['empath', 'zombuul', 'oracle', 'poisoner', 'chef', 'virgin']), { poisoner: { t: 'p4' } }), 1), { poisoner: { t: 'p4' } }, seen)
  assert.equal(seen.oracle[0].inf.suggest, 1); assert.match(seen.empath[0].do.de, /S5/); assert.doesNotMatch(seen.empath[0].do.de, /S1/)
})
test('Pukka cannot poison the Soldier', () => { const s = night(game(['pukka', 'witch', 'soldier', 'virgin', 'slayer', 'chef']), { pukka: { t: 'p2' }, witch: { t: 'p5' } }); assert.equal(impaired(s, 'p2'), null) })
test('Fang Gu cannot jump to a protected Outsider', () => { const s = later(first(game(['fanggu', 'witch', 'klutz', 'innkeeper', 'slayer', 'chef', 'virgin'])), { innkeeper: { a: 'p2', b: 'p5', d: 'p5' }, fanggu: { t1: 'p2' }, witch: { t: 'p0' } }); assert.equal(P(s, 'p2').role, 'klutz'); assert.ok(alive(s, 2) && alive(s, 0)) })
test('Barista health beats the Vortox', () => { const seen = {}; night(game(['vortox', 'witch', 'empath', 'slayer', 'chef', 'virgin', 'barista']), { barista: { t: 'p2', k: 'healthy' } }, seen); assert.equal(seen.empath[0].lie, false) })
test('Godfather only reacts to today’s Outsider', () => {
  let s = first(game(['imp', 'godfather', 'saint', 'recluse', 'slayer', 'chef', 'virgin', 'butler']))
  s = exec(s, 3); assert.equal(s.flags.godfather, true); s = night(dusk(s), { imp: { t1: 'p5' }, godfather: { t: 'p6' } }); assert.equal(alive(s, 6), false)
  s = day(s); assert.equal(s.flags.godfather, false)
})

// ---------- Townsfolk ----------
test('Steward, Knight, Shugenja, Noble start with true info', () => {
  const seen = {}; night(game(['steward', 'imp', 'knight', 'chef', 'shugenja', 'butler', 'virgin', 'poisoner']), { poisoner: { t: 'p5' } }, seen)
  assert.equal(R[game(['steward', 'imp', 'chef', 'slayer', 'virgin']).players[0].role].team, 'townsfolk')
  assert.ok(seen.steward[0].inf.isTrue(['p3'])); assert.ok(!seen.steward[0].inf.isTrue(['p1'])); assert.ok(!seen.knight[0].inf.isTrue(['p1', 'p3'])); assert.ok(seen.knight[0].inf.isTrue(['p7', 'p3']))
  assert.equal(seen.shugenja[0].inf.isTrue('cw') && seen.shugenja[0].inf.isTrue('ccw'), true, '3 steps each way: both true')
  const t = {}; night(game(['shugenja', 'chef', 'imp', 'butler', 'virgin', 'slayer', 'mayor']), {}, t); assert.equal(t.shugenja[0].inf.suggest, 'cw')
})
test('Bounty Hunter gets a new name once the old one is dead', () => {
  const seen = {}; let s = first(game(['bountyhunter', 'imp', 'witch', ...T]), { bountyhunter: { info: ['p2'] }, witch: { t: 'p0' } }, seen)
  s = later(s, { imp: { t1: 'p4' }, witch: { t: 'p0' } }, seen); assert.equal(seen.bountyhunter.length, 1)
  s = later(exec(s, 2), { imp: { t1: 'p5' } }, seen); assert.equal(seen.bountyhunter.length, 2); assert.deepEqual(seen.bountyhunter[1].inf.suggest, ['p1'])
})
test('Bounty Hunter in play turns one Townsfolk evil at setup', () => {
  const d = define(build({ name: 'BH', roles: ['bountyhunter', 'chef', 'noble', 'saint', 'imp', 'poisoner'] })); let hit = 0
  for (let i = 0; i < 30; i++) { const s = newGame({ def: d, entries: Array.from({ length: 5 }, (_, i) => ({ name: 'a' + i })) }); const e = s.players.filter(p => R[p.role].team === 'townsfolk' && p.align === 'evil').length; if (s.players.some(p => p.role === 'bountyhunter')) { assert.equal(e, 1); hit++ } else assert.equal(e, 0) }
  assert.ok(hit)
})
test('General, Village Idiot', () => { const seen = {}, s = game(['imp', 'general', 'villageidiot', 'villageidiot', 'chef', 'slayer', 'poisoner'], {}); const drunk = s.players.filter(p => impaired(s, p.id)); assert.equal(drunk.length, 1); assert.equal(drunk[0].role, 'villageidiot'); night(s, { villageidiot: { t: 'p0' }, poisoner: { t: 'p4' } }, seen); assert.equal(seen.general[0].inf.kind, 'option'); const sober = seen.villageidiot.find(x => x.real); assert.equal(sober.inf.suggest, 'evil') })
test('Preacher silences a Minion for good, until the Preacher dies', () => {
  const seen = {}; let s = first(game(['imp', 'poisoner', 'preacher', ...T]), { preacher: { t: 'p1' }, poisoner: { t: 'p3' } }, seen)
  assert.equal(impaired(s, 'p1').role, 'preacher'); assert.equal(impaired(s, 'p3'), null)
  s = act(s, { type: 'kill', pid: 'p2' }); assert.equal(impaired(s, 'p1'), null)
})
test('King: Demon learns him, later he learns living characters', () => {
  const seen = {}; let s = first(game(['imp', 'king', 'chef', 'virgin', 'slayer', 'butler']), {}, seen); assert.deepEqual(seen.king[0].wakes, ['p0'])
  for (const p of ['p2', 'p3', 'p4']) s = act(s, { type: 'killQuiet', pid: p }); s = night(dusk(s), { imp: { t1: 'p2' } }, seen); assert.equal(seen.king.length, 2); assert.ok(seen.king[1].inf.isTrue(['imp'])); assert.ok(!seen.king[1].inf.isTrue(['chef']))
})
test('Choirboy learns the Demon who killed the King', () => { const seen = {}; later(first(game(['imp', 'king', 'choirboy', ...T])), { imp: { t1: 'p1' } }, seen); assert.deepEqual(seen.choirboy[0].inf.suggest, ['p0']) })
test('Cult Leader follows a neighbour and wins with a full cult', () => {
  let s = first(game(['cultleader', 'imp', 'chef', 'virgin', 'slayer', 'butler']), { cultleader: { t: 'p1' } }); assert.equal(P(s, 'p0').align, 'evil')
  assert.equal(da(s, 'cultleader', 0, { ok: true }).win.side, 'evil'); assert.equal(da(s, 'cultleader', 0, { ok: false }).win, null)
})
test('Acrobat dies when their player is poisoned, also later that night', () => {
  const g = () => first(game(['pukka', 'acrobat', 'chef', 'virgin', 'slayer', 'butler', 'mayor']), { pukka: { t: 'p2' } })
  assert.equal(alive(night(dusk(g()), { acrobat: { t: 'p2' }, pukka: { t: 'p3' } }), 1), false); assert.equal(alive(night(dusk(g()), { acrobat: { t: 'p4' }, pukka: { t: 'p4' } }), 1), false, 'poisoned after the choice')
  assert.equal(alive(night(dusk(g()), { acrobat: { t: 'p5' }, pukka: { t: 'p4' } }), 1), true)
})
test('Lycanthrope kills a good player and stops the Demon', () => {
  const g = () => first(game(['imp', 'lycanthrope', ...T], { mem: { 1: { paw: 'p7' } } }))
  let s = night(dusk(g()), { lycanthrope: { t: 'p3' }, imp: { t1: 'p4' } }); assert.ok(!alive(s, 3) && alive(s, 4))
  s = night(dusk(g()), { lycanthrope: { t: 'p7' }, imp: { t1: 'p4' } }); assert.ok(alive(s, 7) && !alive(s, 4), 'faux paw survives')
  s = night(dusk(g()), { lycanthrope: { t: 'p0' }, imp: { t1: 'p4' } }); assert.ok(alive(s, 0) && !alive(s, 4))
})
test('Alsaahir wins with an exact guess only', () => { const s = first(game(['imp', 'witch', 'alsaahir', ...T])); assert.equal(da(s, 'alsaahir', 2, { d: 'p0', ms: ['p1'] }).win.side, 'good'); assert.equal(da(s, 'alsaahir', 2, { d: 'p0', ms: [] }).win, null); assert.equal(da(s, 'alsaahir', 2, { d: 'p1', ms: ['p0'] }).win, null) })
test('Engineer swaps the Demon or the Minions once', () => {
  let s = night(game(['imp', 'witch', 'engineer', ...T]), { engineer: { k: 'demon', d: 'pukka' } }); assert.equal(P(s, 'p0').role, 'pukka'); assert.ok(P(s, 'p2').used.engineer)
  s = night(game(['imp', 'witch', 'engineer', ...T]), { engineer: { k: 'minion', m0: 'poisoner' } }); assert.equal(P(s, 'p1').role, 'poisoner')
})
test('Nightwatchman tells a player', () => { const seen = {}; night(game(['imp', 'nightwatchman', 'chef', 'virgin', 'slayer']), { nightwatchman: { t: 'p2' } }, seen); assert.equal(seen.tell[0].pid, 'p2'); assert.match(seen.tell[0].card().title.de, /S1 ist der Nightwatchman/) })
test('Princess: her nominee executed on day 1 means no Demon kill', () => {
  const g = () => first(game(['imp', 'princess', ...T]))
  assert.ok(alive(night(dusk(exec(vote(g(), 1, 3), 3)), { imp: { t1: 'p5' } }), 5)); assert.ok(!alive(night(dusk(exec(vote(g(), 2, 3), 3)), { imp: { t1: 'p5' } }), 5), 'someone else nominated')
})
test('Alchemist gets a Minion ability that works', () => { const s = night(game(['imp', 'alchemist', ...T]), { alchemist: { r: 'poisoner' }, poisoner: { t: 'p3' } }); assert.equal(impaired(s, 'p3').role, 'poisoner'); assert.equal(P(s, 'p1').align, 'good') })
test('Farmer passes on at night, not by execution', () => { const s = first(game(['imp', 'farmer', ...T])); assert.equal(night(dusk(s), { imp: { t1: 'p1' }, farmer: { t: 'p3' } }).players[3].role, 'farmer'); assert.equal(exec(s, 1).players.filter(p => p.role === 'farmer').length, 1) })
test('Banshee: announced, double vote, two nominations', () => {
  const seen = {}; let s = day(night(dusk(first(game(['imp', 'banshee', ...T]))), { imp: { t1: 'p1' } }), {}, seen); const b = P(s, 'p1')
  assert.ok(canNominate(s, b) && canVote(s, b)); assert.equal(tally(s, ['p1', 'p2']), 3); s = vote(s, 1, 2, [1]); assert.ok(canNominate(s, P(s, 'p1'))); s = vote(s, 1, 3, [1]); assert.ok(!canNominate(s, P(s, 'p1'))); assert.ok(canVote(s, P(s, 'p1')))
})
test('Magician blurs the evil team', () => { const seen = {}; night(game(['imp', 'witch', 'magician', ...T]), {}, seen); assert.deepEqual(seen.minioninfo[0].card().sections[0].players, ['p0', 'p2']); assert.deepEqual(seen.demoninfo[0].inf.players, ['p1', 'p2']) })
test('Poppy Grower hides the team until dead', () => { const seen = {}; let s = first(game(['imp', 'witch', 'poppygrower', ...T]), {}, seen); assert.ok(!seen.minioninfo); assert.deepEqual(seen.demoninfo[0].inf.players, []); later(exec(s, 2), { imp: { t1: 'p4' } }, seen); assert.deepEqual(seen.poppygrower[0].wakes, ['p0', 'p1']) })
test('Atheist: no evil, Storyteller executed means good wins', () => { const s = first(game(['atheist', ...T])); assert.equal(s.win, null); assert.equal(da(s, 'storyteller').win.side, 'good'); assert.equal(da(first(game(['imp', 'witch', ...T])), 'storyteller').win.side, 'evil') })

// ---------- Outsiders ----------
test('Hermit has the script’s Outsider abilities', () => { const s = first(game(['imp', 'hermit', 'witch', ...T])); assert.ok(hasAbility(s, P(s, 'p1'), 'saint')); assert.equal(exec(s, 1).win.side, 'evil') })
test('Ogre joins the chosen team in secret, Spy counts as evil', () => { const seen = {}; let s = night(game(['imp', 'ogre', 'witch', ...T]), { ogre: { t: 'p2' } }, seen); assert.equal(P(s, 'p1').align, 'evil'); assert.ok(!seen.tell); s = night(game(['imp', 'ogre', 'chef', 'virgin', 'slayer']), { ogre: { t: 'p2' } }); assert.equal(P(s, 'p1').align, 'good') })
test('Plague Doctor: the Storyteller poisons from then on', () => { let s = exec(first(game(['imp', 'witch', 'plaguedoctor', ...T])), 2, { plaguedoctor: { r: 'poisoner' } }); assert.equal(s.st.role, 'poisoner'); s = night(dusk(s), { poisoner: { t: 'p4' }, imp: { t1: 'p5' } }); assert.equal(impaired(s, 'p4').role, 'poisoner') })
test('Plague Doctor: a jinxed ability goes to a player', () => { const s = exec(first(game(['imp', 'witch', 'plaguedoctor', ...T])), 2, { plaguedoctor: { r: 'goblin', t: 'p1' } }); assert.equal(P(s, 'p1').gained, 'goblin'); assert.equal(s.st, null) })
test('Hatter lets evil pick new characters', () => { const s = night(dusk(exec(first(game(['imp', 'witch', 'hatter', ...T])), 2)), { hatter: { rp0: 'pukka', rp1: 'poisoner' }, imp: { t1: 'p5' } }); assert.equal(P(s, 'p0').role, 'pukka'); assert.equal(P(s, 'p1').role, 'poisoner') })
test('Zealot must vote while 5 live', () => { const s = first(game(['imp', 'zealot', 'chef', 'virgin', 'slayer'])); assert.deepEqual(mustVote(s, []).map(p => p.id), ['p1']); assert.equal(mustVote(act(s, { type: 'killQuiet', pid: 'p4' }), []).length, 0) })
test('Snitch gives the Minions bluffs', () => { const seen = {}; night(game(['imp', 'witch', 'snitch', ...T]), {}, seen); assert.equal(seen.snitch[0].inf.suggest.length, 3); assert.deepEqual(seen.snitch[0].wakes, ['p1']) })
test('Heretic turns the result around, even when dead, not when poisoned', () => { let s = first(game(['imp', 'witch', 'heretic', ...T])); assert.equal(exec(s, 0).win.side, 'evil'); s = act(s, { type: 'killQuiet', pid: 'p2' }); assert.equal(exec(s, 0).win.side, 'evil'); s = act(s, { type: 'addEffect', pid: 'p2', effect: 'poison' }); assert.equal(exec(s, 0).win.side, 'good') })
test('Politician is a reminder, never changes the engine’s result', () => assert.equal(exec(first(game(['imp', 'witch', 'politician', ...T])), 0).win.side, 'good'))

// ---------- Minions ----------
test('Mezepheles turns the first good speaker evil', () => { let s = first(game(['imp', 'mezepheles', ...T])); assert.ok(P(s, 'p1').mem.word); s = da(s, 'mezepheles', 1, { target: 'p3' }); assert.ok(!dayOptions(s).some(o => o.kind === 'mezepheles')); s = night(dusk(s), { imp: { t1: 'p5' } }); assert.equal(P(s, 'p3').align, 'evil') })
test('Harpy: broken madness can kill', () => { const s = first(game(['imp', 'harpy', ...T]), { harpy: { t: 'p2', b: 'p3' } }); assert.ok(s.effects.some(e => e.type === 'mad' && e.target === 'p2' && e.about === 'p3')); assert.equal(alive(da(s, 'harpy', null, { target: 'p3' }), 3), false) })
test('Fearmonger wins only with their own nomination', () => { const g = () => first(game(['imp', 'fearmonger', ...T]), { fearmonger: { t: 'p3' } }); assert.equal(exec(vote(g(), 1, 3), 3).win.side, 'evil'); assert.equal(exec(vote(g(), 2, 3), 3).win, null) })
test('Fearmonger choice is announced only when it changes', () => { let s = night(game(['imp', 'fearmonger', ...T]), { fearmonger: { t: 'p3' } }); assert.equal(s.dawnQueue.length, 1); s = night(dusk(day(s)), { fearmonger: { t: 'p3' }, imp: { t1: 'p5' } }); assert.equal(s.dawnQueue.length, 0) })
test('Psychopath kills before nominations and duels when executed', () => { let s = first(game(['imp', 'psychopath', ...T])); assert.ok(dayOptions(s).some(o => o.kind === 'psychopath')); s = da(s, 'psychopath', 1, { target: 'p2' }); assert.ok(!alive(s, 2)); assert.ok(!dayOptions(s).some(o => o.kind === 'psychopath')); assert.ok(alive(exec(s, 1, { roshambo: { lost: false } }), 1)); assert.ok(!alive(exec(s, 1, { roshambo: { lost: true } }), 1)) })
test('Xaan poisons all Townsfolk on night X', () => { let s = first(game(['imp', 'xaan', 'saint', 'chef', ...T])); assert.equal(impaired(s, 'p4'), null); s = night(dusk(s), { imp: { t1: 'p9' } }); assert.equal(impaired(s, 'p4').role, 'xaan'); assert.equal(impaired(s, 'p2'), null) })
test('Wraith wakes along with evil', () => { const seen = {}; night(game(['imp', 'wraith', 'poisoner', ...T]), {}, seen); assert.match(seen.poisoner[0].also.de, /S1/) })
test('Wizard makes one wish', () => { const s = night(game(['imp', 'wizard', ...T]), { wizard: { ok: true } }); assert.ok(P(s, 'p1').used.wizard) })
test('Summoner: no Demon until night 3, then one appears', () => {
  let s = first(game(['summoner', ...T, 'saint'])); assert.equal(s.win, null); s = later(s); assert.equal(s.win, null)
  const w = later(s, { summoner: { t: 'p2', r: 'zombuul' } }); assert.equal(P(w, 'p2').role, 'zombuul'); assert.equal(P(w, 'p2').align, 'evil'); assert.equal(w.win, null)
  assert.equal(exec(s, 0).win.side, 'good', 'dead Summoner, no Demon'); const pois = act(s, { type: 'addEffect', pid: 'p0', effect: 'poison' }); assert.equal(night(dusk(pois)).win.side, 'good')
})
test('Goblin wins only after claiming', () => { const s = vote(first(game(['imp', 'goblin', ...T])), 2, 1); assert.equal(exec(s, 1).win, null); assert.equal(exec(da(s, 'goblin', 1), 1).win.side, 'evil') })
test('Vizier survives the day and forces executions', () => { const s = first(game(['imp', 'vizier', ...T])); assert.ok(alive(exec(s, 1), 1)); const v = vote(s, 2, 3); assert.ok(dayOptions(v).some(o => o.kind === 'vizier')); assert.ok(!alive(da(v, 'vizier', 1), 3)); assert.ok(!dayOptions(vote(s, 0, 3, [0, 1])).some(o => o.kind === 'vizier')) })
test('Organ Grinder hides the vote from the public screen', () => { let s = vote(first(game(['imp', 'organgrinder', ...T])), 2, 3); const p = publicState(s); assert.ok(p.hush && !p.votes.length && !p.block && !p.top); s = vote(first(game(['imp', 'organgrinder', ...T]), { organgrinder: { d: true } }), 2, 3); assert.equal(publicState(s).votes.length, 1) })
test('Boffin gives the Demon a good ability that survives poison', () => { const s = night(game(['imp', 'boffin', 'poisoner', ...T]), { boffin: { r: 'soldier' }, poisoner: { t: 'p0' } }); assert.ok(impaired(s, 'p0')); assert.ok(hasAbility(s, P(s, 'p0'), 'soldier')); const d = act(s, { type: 'addEffect', pid: 'p1', effect: 'drunk' }); assert.ok(!hasAbility(d, P(d, 'p0'), 'soldier')) })

// ---------- Demons ----------
test('Yaggababble kills as often as the phrase was said', () => { const s = first(game(['yaggababble', 'witch', ...T])); assert.ok(P(s, 'p0').mem.phrase); assert.equal(night(dusk(s), { yaggababble: { k: 2, v1: 'p4', v2: 'p5' } }).players.filter(p => !p.alive).length, 2); assert.equal(night(dusk(s), { yaggababble: { k: 0 } }).players.filter(p => !p.alive).length, 0) })
test('Lil’ Monsta: the babysitter is the Demon', () => {
  let s = first(game(['witch', 'poisoner', ...T], { off: ['lilmonsta'] }), { lilmonsta: { t: 'p1' } }); assert.equal(s.win, null); assert.ok(P(s, 'p1').sitter && !P(s, 'p0').sitter)
  assert.equal(exec(s, 1).win.side, 'good'); assert.equal(exec(s, 0).win, null)
  s = night(dusk(s), { lilmonsta: { t: 'p0', v: 'p5' } }); assert.ok(P(s, 'p0').sitter); assert.ok(!alive(s, 5))
})
test('Lil’ Monsta moves to the Scarlet Woman', () => { const s = exec(first(game(['witch', 'scarletwoman', ...T], { off: ['lilmonsta'] }), { lilmonsta: { t: 'p0' } }), 0); assert.equal(s.win, null); assert.ok(P(s, 'p1').sitter) })
test('Ojo kills by character', () => { const s = first(game(['ojo', 'witch', ...T])); assert.ok(!alive(night(dusk(s), { ojo: { r: 'virgin' } }), 4)); assert.ok(!alive(night(dusk(s), { ojo: { r: 'monk', v: 'p3' } }), 3)) })
test('Kazali creates the Minions', () => { const seen = {}, s = night(game(['kazali', ...T]), { kazali: { t1: 'p3', r1: 'poisoner', t2: 'p4', r2: 'witch' } }, seen); assert.equal(P(s, 'p3').role, 'poisoner'); assert.equal(P(s, 'p3').align, 'evil'); assert.ok(seen.poisoner) })
test('Legion: only evil votes fail, all good dead means evil wins', () => { const s = first(game(['legion', 'legion', 'legion', 'legion', 'chef', 'virgin'])); assert.ok(alive(exec(vote(s, 0, 4, [0, 1, 2, 3]), 4), 4)); assert.ok(!alive(exec(vote(s, 0, 4, [0, 1, 2, 5]), 4), 4)); let x = act(s, { type: 'killQuiet', pid: 'p4' }); x = act(x, { type: 'killQuiet', pid: 'p5' }); assert.equal(x.win.side, 'evil') })
test('Lord of Typhon, Legion, Kazali, Summoner, Lil’ Monsta set the right shape', () => {
  assert.deepEqual(shape(10, ['lordoftyphon']).minion, [3]); assert.deepEqual(shape(10, ['kazali']).minion, [0]); assert.deepEqual(shape(10, ['summoner']).demon, [0]); assert.deepEqual(shape(10, [], { off: ['lilmonsta'] }).minion, [3]); assert.ok(shape(10, ['legion']).demon.every(x => x > 5)); assert.deepEqual(shape(8, ['atheist']).minion, [0])
  assert.deepEqual(outsiderRange(10, [], ['sentinel']), [0, 1]); assert.deepEqual(outsiderRange(9, ['hermit']), [1, 2])
})
test('Lleech lives as long as the host', () => { const s = first(game(['lleech', 'witch', ...T]), { lleech: { t: 'p4' } }); assert.equal(impaired(s, 'p4').role, 'lleech'); assert.ok(alive(exec(s, 0), 0)); const d = exec(s, 4); assert.ok(!alive(d, 0)); assert.equal(d.win.side, 'good') })
test('Al-Hadikhia: all choose life, all die', () => { const s = first(game(['alhadikhia', 'witch', ...T])), a = l => night(dusk(s), { alhadikhia: { t1: 'p3', t2: 'p4', t3: 'p5', l1: l[0], l2: l[1], l3: l[2] } }); assert.deepEqual([3, 4, 5].map(i => alive(a([true, true, true]), i)), [false, false, false]); assert.deepEqual([3, 4, 5].map(i => alive(a([true, false, true]), i)), [true, false, true]) })
test('Riot: from day 3 nominations kill and pass on', () => { let s = later(later(first(game(['riot', 'witch', ...T])))); assert.equal(P(s, 'p1').role, 'riot'); s = nom(s, 2, 3); assert.ok(!alive(s, 3)); assert.ok(canNominate(s, P(s, 'p3')) && !canNominate(s, P(s, 'p4'))); s = nom(s, 3, 0); assert.ok(!alive(s, 0)); assert.equal(s.win, null); assert.equal(nom(s, 0, 1).win.side, 'good') })
test('Leviathan: second good execution or day 5', () => { let s = first(game(['leviathan', 'witch', ...T.filter(r => r !== 'mayor')])); s = later(exec(s, 3)); assert.equal(s.win, null); assert.equal(exec(s, 4).win.side, 'evil'); for (let i = 0; i < 3; i++) s = later(s); assert.equal(s.n, 5); assert.equal(dusk(s).win.side, 'evil') })

// ---------- Travellers and Fabled ----------
test('Cacklejack, Gangster, Gnome', () => {
  let s = first(game(['imp', 'witch', 'cacklejack', 'gangster', 'gnome', ...T], { mem: { 4: { amigo: 'p6' } } }))
  assert.ok(!alive(da(s, 'gangster', 3, { target: 'p4' }), 4)); const n = vote(s, 7, 6); assert.ok(dayOptions(n).some(o => o.kind === 'gnome')); assert.ok(!alive(da(n, 'gnome', 4), 7))
  s = night(dusk(da(s, 'cacklejack', 2, { target: 'p5' })), { cacklejack: { t: 'p8', r: 'monk' }, imp: { t1: 'p9' } }); assert.equal(P(s, 'p8').role, 'monk')
})
test('Fabled: Doomsayer, Ferryman, Fiddler, Storm Catcher, Toymaker, Duchess, Hindu', () => {
  const g = (f, r = ['imp', 'witch', ...T]) => first(game(r, { fabled: [f] }), { stormcatcher: { r: 'virgin' } })
  assert.ok(!alive(da(g('doomsayer'), 'doomsayer', 2, { target: 'p3' }), 3)); assert.ok(alive(da(g('doomsayer'), 'doomsayer', 2, { target: 'p0' }), 0))
  let s = g('ferryman'); for (const i of [2, 3, 4, 5, 6]) { s = act(s, { type: 'killQuiet', pid: id(i) }); P(s, id(i)).ghostVote = false } s = later(s, { imp: { t1: 'p7' } }); assert.ok(P(s, 'p3').ghostVote)
  assert.equal(da(g('fiddler'), 'fiddler', null, { side: 'evil' }).win.side, 'evil')
  s = night(dusk(g('stormcatcher')), { imp: { t1: 'p4' } }); assert.ok(alive(s, 4))
  s = night(dusk(g('toymaker')), { imp: 'skip' }); assert.equal(s.players.filter(p => !p.alive).length, 0)
  const seen = {}; night(dusk(da(g('duchess'), 'duchess', null, { a: 'p0', b: 'p2', c: 'p3' })), { imp: { t1: 'p5' } }, seen); assert.equal(seen.tell.length, 3); assert.equal(seen.tell.filter(x => /^Duchess: 1 /.test(x.card().title.de)).length, 2)
  s = exec(g('hindu'), 3); assert.ok(P(s, 'p3').traveller && alive(s, 3))
})
test('Sentinel and Pope change setup legally', () => { const e = Array.from({ length: 9 }, (_, i) => ({ name: 'a' + i })); let dup = 0; const set = new Set(); for (let i = 0; i < 40; i++) { const s = newGame({ script: 'tb', entries: e, fabled: ['sentinel', 'pope'] }), r = core(s).map(p => p.role); assert.deepEqual(problems('tb', r, s), []); dup += new Set(r).size < r.length; if (!r.includes('baron')) set.add(r.filter(x => R[x].team === 'outsider').length) } assert.ok(dup > 30); assert.ok(set.size > 1) })

// ---------- custom scripts ----------
test('Script Tool JSON in and out, with homebrew and unknown ids', () => {
  const txt = JSON.stringify([{ id: '_meta', name: 'Test', author: 'Me' }, 'chef', { id: 'fortune_teller' }, 'al-hadikhia', 'pit-hag', 'empath', 'monk', 'saint', 'imp', 'baron', 'angel', 'nonsense', { id: 'my_role', name: 'My Role', team: 'townsfolk', ability: 'Does things', otherNight: 12, otherNightReminder: 'Ask' }])
  const { def, unknown } = parseScript(txt); assert.deepEqual(unknown, ['nonsense']); assert.ok(def.roles.includes('fortuneteller') && def.roles.includes('alhadikhia') && def.roles.includes('x_myrole')); assert.deepEqual(def.fabled, ['angel'])
  const back = parseScript(toJSON(def)).def; assert.deepEqual(back.roles, def.roles); assert.equal(back.id, def.id)
  define(def); assert.ok(limits(def.id)); assert.throws(() => parseScript('{}')); assert.throws(() => parseScript('[]')); assert.throws(() => parseScript('nope'))
  let s = first({ ...game(['imp', 'witch', ...T]) }); s = { ...s, script: def.id, def }; P(s, 'p4').role = 'x_myrole'; const seen = {}; night(dusk(s), { imp: { t1: 'p3' } }, seen); assert.equal(seen.x_myrole[0].do.en, 'Ask')
})
test('a saved game brings its custom script along', () => { const def = build({ name: 'Mit', roles: ['chef', 'empath', 'monk', 'saint', 'steward', 'imp', 'poisoner'] }), s = newGame({ def, entries: Array.from({ length: 5 }, (_, i) => ({ name: 'a' + i })) }), txt = pack(act(s, { type: 'begin' })); delete S[def.id]; assert.equal(unpack(txt).script, def.id); assert.ok(S[def.id]) })
test('a hostile file cannot replace official characters', () => { define({ id: 'cx', roles: [], travellers: [], brew: [{ id: 'imp', name: 'X', team: 'townsfolk', text: {} }] }); assert.equal(R.imp.name, 'Imp') })

// ---------- jinxes ----------
test('all 131 official jinxes are listed once', () => { assert.equal(JINXES.length, 131); assert.equal(new Set(JINXES.map(j => [j.a, j.b].sort().join())).size, 131); for (const j of JINXES) assert.ok(R[j.a] && R[j.b] && j.text.de && j.text.en); assert.equal(jinxesOf(['spy', 'ogre', 'damsel']).length, 2) })
test('jinx: Spy counts as evil for the Ogre', () => assert.equal(P(night(game(['imp', 'ogre', 'spy', ...T]), { ogre: { t: 'p2' } }), 'p1').align, 'evil'))
test('jinx: Slayer kills the Lleech’s host', () => { const s = first(game(['lleech', 'slayer', 'chef', 'virgin', 'butler', 'mayor']), { lleech: { t: 'p2' } }); assert.ok(!alive(da(s, 'slayer', 1, { target: 'p2' }), 2)) })
test('jinx: host executed with a living Mastermind', () => { const s = exec(first(game(['lleech', 'mastermind', ...T]), { lleech: { t: 'p3' } }), 3); assert.ok(alive(s, 0)); assert.equal(impaired(s, 'p0').role, 'mastermind'); assert.equal(s.win, null) })
test('jinx: Legion created by the Pit-Hag turns all evil into Legion', () => { const s = night(dusk(first(game(['imp', 'pithag', 'witch', ...T]))), { pithag: { t: 'p0', r: 'legion' } }); assert.deepEqual([0, 1, 2].map(i => P(s, id(i)).role), ['legion', 'legion', 'legion']) })
test('jinx: evil player turned into a Goon stays evil', () => { const s = night(dusk(first(game(['imp', 'pithag', 'witch', ...T]))), { pithag: { t: 'p2', r: 'goon' }, imp: { t1: 'p5' } }); assert.ok(P(s, 'p2').mem.loyal) })
test('jinx: Yaggababble does not kill when exorcised', () => { const seen = {}; night(dusk(first(game(['yaggababble', 'exorcist', ...T]))), { exorcist: { t: 'p0' } }, seen); assert.ok(!seen.yaggababble) })
test('jinx: Leviathan with Mayor and Grandmother', () => { let s = first(game(['leviathan', 'mayor', 'chef', 'virgin', 'slayer', 'butler'])); for (let i = 0; i < 4; i++) s = later(s); assert.equal(dusk(s).win.side, 'good'); s = first(game(['leviathan', 'grandmother', 'chef', 'virgin', 'slayer']), { grandmother: { info: { players: ['p2'], role: 'chef' } } }); assert.equal(exec(s, 2).win.side, 'evil') })
test('jinx: Poppy Grower blinds the Spy, Heretic excludes the Baron', () => { const seen = {}; night(game(['imp', 'spy', 'poppygrower', ...T]), {}, seen); assert.ok(!seen.spy[0].grimoire); assert.ok(problems('alles', ['heretic', 'baron', 'imp', 'chef', 'monk', 'empath', 'virgin']).some(x => /Heretic/.test(x.de))) })
test('jinx: silenced Summoner still leads to a Demon', () => { let s = first(game(['summoner', 'preacher', ...T]), { preacher: { t: 'p0' } }); s = later(s, { preacher: { t: 'p0' } }); s = later(s, { preacher: { t: 'p0' }, summoner: { t: 'p3', r: 'imp' } }); assert.equal(P(s, 'p3').role, 'imp') })
test('every seated character has a case above or in rules.test.js', async () => { const { readFileSync } = await import('node:fs'); const src = readFileSync(new URL('./characters.test.js', import.meta.url), 'utf8') + readFileSync(new URL('./rules.test.js', import.meta.url), 'utf8') + readFileSync(new URL('./classics.test.js', import.meta.url), 'utf8'); const miss = all.roles.filter(r => !new RegExp(`['":]${r}['":]`).test(src)); assert.deepEqual(miss, []) })
test('Puzzlemaster may guess right while no Demon is in play', () => {
  const s = first(game(['puzzlemaster', 'chef', 'empath', 'monk', 'virgin', 'summoner', 'slayer'], { mem: { 0: { puzzle: 'p1' } } }))
  s.players[0].mem.puzzle = 'p1'
  assert.ok(act(s, { type: 'dayact', kind: 'puzzlemaster', by: 'p0', target: 'p1' }).show)
})
test('the last living Barista does not crash the night', () => {
  let s = first(game(['barista', 'chef', 'empath', 'monk', 'imp', 'poisoner', 'slayer'])); for (const p of s.players.slice(1)) p.alive = false
  s = act(s, { type: 'dismissWin' }); assert.doesNotThrow(() => later(s))
})
