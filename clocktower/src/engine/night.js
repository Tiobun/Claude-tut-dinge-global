// One entry per night action. build() describes the step (what to ask, what to show);
// resolve() applies it. Steps are derived from state, so manual changes never break the flow.
import { R, isEvilRole, isGoodRole } from './roles.js'
import { FIRST, OTHER } from './order.js'
import { S, ofTeam } from './scripts.js'
import { advice, decide, demonOf, lean, mercy, victim } from './balance.js'
import {
  L, P, actsAs, addEffect, aliveNeighbours, anyWorld, attack, changeRole, core, die, distance, effectActive, enqueue, gain, hasAbility,
  impaired, inPlay, isActing, keepsAbility, log, nameOf, note, notInPlay, pick, promote, rnd, roleName, settle, shifty, showsAs, shuffle, team, tell,
  threshold, townsfolkNeighbours, demonProof, protection, fabled, giftBroken, holders, seemsAlive, turnTo, vortex, wAlign, wTeam, works, worlds, forceWin,
} from './core.js'

import { execute, finishExecution } from './day.js'
import { acrobats, more } from './night-more.js'

const range = (a, b) => Array.from({ length: Math.max(0, b - a + 1) }, (_, i) => a + i)
const uniq = a => [...new Set(a)]
const pairs = a => a.flatMap((x, i) => a.slice(i + 1).map(y => [x, y]))
const player = (id, label, o = {}) => ({ id, type: 'player', label, ...o })
const role = (id, label, o = {}) => ({ id, type: 'role', label, ...o })
const choice = (id, label, options, o = {}) => ({ id, type: 'choice', label, options, ...o })
const yes = L('Ja', 'Yes'), no = L('Nein', 'No')
const LB = { player: L('Spieler', 'Player'), one: L('Spieler 1', 'Player 1'), two: L('Spieler 2', 'Player 2'), role: L('Charakter', 'Character'), victim: L('Opfer', 'Victim') }
const isAlive = p => p.alive

// ---------- info builders ----------
/** Number info. truth: value in a given registration world. */
const numberInfo = (s, c, max, truth, extra = {}) => {
  const trues = uniq((c.lie ? [{}] : worlds(s)).map(truth)).filter(v => v != null)
  const near = range(0, max).filter(v => !trues.includes(v)).sort((a, b) => Math.abs(a - trues[0]) - Math.abs(b - trues[0])).slice(0, 2)
  const d = decide(s, c.key, { trues, falses: near, real: c.real, mustLie: c.lie })
  return { kind: 'number', min: 0, max, suggest: d.v, why: d.why, isTrue: v => trues.includes(v), truth: L(trues.join(' / '), trues.join(' / ')), ...extra }
}
const yesnoInfo = (s, c, truth) => {
  const trues = uniq((c.lie ? [{}] : worlds(s)).map(truth))
  const d = decide(s, c.key, { trues, falses: [true, false].filter(v => !trues.includes(v)), real: c.real, mustLie: c.lie })
  const w = v => v ? yes : no
  return { kind: 'yesno', suggest: d.v, why: d.why, isTrue: v => trues.includes(v), truth: L(trues.map(v => w(v).de).join(' / '), trues.map(v => w(v).en).join(' / ')) }
}
/** "One of these two players is the X" */
function oneOfTwo(s, c, p, tm) {
  const cands = s.players.filter(x => x.id !== p.id)
  const real = cands.filter(x => team(x) === tm)
  const sly = cands.filter(x => (tm === 'minion' && shifty(s, x) === 'recluse') || (['townsfolk', 'outsider'].includes(tm) && shifty(s, x) === 'spy'))
  const make = (x, r) => {
    const rest = cands.filter(y => y.id !== x.id && y.role !== r)
    // A decoy from the other side keeps both players interesting.
    const spicy = rest.filter(y => tm === 'minion' ? y.align === 'good' : y.align === 'evil' || y.believed)
    const y = pick(s, c.key + 'decoy' + x.id, spicy.length && rnd(s, c.key + 'sp') < 0.45 ? spicy : rest)
    return { players: shuffle(s, c.key + 'o', [x.id, y.id]), role: r }
  }
  const trues = real.map(x => make(x, x.role))
  if (rnd(s, c.key + 'sly') < 0.35 || (tm === 'minion' && !real.length)) for (const x of sly) trues.push(make(x, pick(s, c.key + 'r', ofTeam(s.script, tm).filter(r => tm === 'minion' || !inPlay(s, r))) ?? ofTeam(s.script, tm)[0]))
  if (tm === 'outsider' && !real.length) trues.push({ players: [], role: null })
  const isTrue = v => !v.role ? tm === 'outsider' && !anyRole(s, 'outsider') : v.players.some(id => P(s, id) && showsAs(s, P(s, id), v.role))
  const falses = []
  for (const r of shuffle(s, c.key + 'fr', ofTeam(s.script, tm)).slice(0, 6)) {
    const ok = shuffle(s, c.key + r, cands.filter(x => !showsAs(s, x, r)))
    if (ok.length >= 2) falses.push({ players: [ok[0].id, ok[1].id], role: r })
  }
  const d = decide(s, c.key, { trues, falses, real: c.real, mustLie: c.lie })
  return { kind: 'playerrole', n: 2, teams: [tm], canNone: tm === 'outsider', suggest: d.v, why: d.why, isTrue, truth: truthList(s, real) }
}
const anyRole = (s, tm) => s.players.some(p => team(p) === tm)
const truthList = (s, list) => { const t = list.map(x => `${x.name} = ${roleName(x.role)}`).join(', ') || '–'; return L(t, t) }
/** "This player's character is X" */
function characterInfo(s, c, t) {
  const trues = [[t.role]]
  if (shifty(s, t)) trues.push([pick(s, c.key + 'reg', ofTeam(s.script, ...(shifty(s, t) === 'recluse' ? ['minion', 'demon'] : ['townsfolk', 'outsider'])))])
  const pool = t.align === 'good' ? ofTeam(s.script, 'minion', 'demon', 'outsider') : notInPlay(s, 'townsfolk', 'outsider')
  let falses = pool.filter(r => !showsAs(s, t, r)).map(r => [r])
  // A Spy can seem to be any good character, so only an evil one is a sure lie.
  if (!falses.length) falses = S[s.script].roles.filter(r => !showsAs(s, t, r)).map(r => [r])
  const d = decide(s, c.key, { trues, falses, real: c.real, mustLie: c.lie })
  return { kind: 'roles', n: 1, suggest: d.v, why: d.why, isTrue: v => showsAs(s, t, v[0]), truth: truthList(s, [t]) }
}
const combos = (a, n) => n ? a.flatMap((x, i) => combos(a.slice(i + 1), n - 1).map(r => [x, ...r])) : [[]]
const playersInfo = (s, c, n, trues, falses, isTrue, truth, extra) => {
  // Tiny tables can lack the planned answer, so look for any true one before giving up.
  trues = trues.filter(v => v.length === n && v.every(Boolean))
  if (!trues.length && !c.lie) trues = shuffle(s, c.key + 't', combos(ids(s.players), n).filter(v => isTrue(v) === true)).slice(0, 1)
  // A Spy or Recluse can make a planned lie accidentally true, so check and widen the search.
  falses = falses.filter(v => !isTrue(v))
  if (!falses.length && (!c.real || c.lie)) falses = shuffle(s, c.key + 'w', combos(ids(s.players), n).filter(v => !isTrue(v))).slice(0, 12)
  const d = decide(s, c.key, { trues, falses, real: c.real, mustLie: c.lie })
  if (!d.v) return { kind: 'players', n, suggest: ids(s.players.slice(0, n)), why: L('Es gibt gerade keine wahre Auswahl. Zeig, wen du willst.', 'There is no true answer right now. Show whomever you like.'), isTrue: v => isTrue(v), truth, ...extra }
  return { kind: 'players', n, suggest: d.v, why: d.why, isTrue, truth, ...extra }
}
const ids = l => l.map(p => p.id)

// ---------- demon helpers ----------
const kill = (n = 1, o = {}) => ({
  when: (s, p) => s.n > 1 && s.night.exorcised !== p.id,
  build: (s, p) => ({
    do: n === 1 ? L('Der Dämon wählt einen Spieler. Er stirbt.', 'The Demon chooses a player. They die.') : L('Der Dämon wählt 2 Spieler. Sie sterben.', 'The Demon chooses 2 players. They die.'),
    inputs: () => range(1, n).map(i => player('t' + i, n > 1 ? L('Opfer ' + i, 'Victim ' + i) : LB.victim, { dim: x => !x.alive })),
    note: demonNote(s, p), acts: true,
    resolve: (a, real) => { if (real) for (const i of range(1, n)) attack(s, a['t' + i], 'demon', p.id) },
  }), ...o,
})
const demonNote = (s, p) => {
  if (p.believed || !s.night.lunatic?.length) return null
  const x = s.night.lunatic.map(id => nameOf(s, id)).join(', ')
  return L(`Der Lunatic hat gewählt: ${x}. Zeig das dem Dämon.`, `The Lunatic chose: ${x}. Show this to the Demon.`)
}
/** Up to 3 Village Idiots may exist at once, everything else only once. */
const taken = (s, r) => r === 'villageidiot' ? s.players.filter(p => p.role === r).length > 2 : inPlay(s, r)
const once = r => (s, p) => !p.used[r]
const fresh = r => (s, p) => !p.mem['done:' + r]
const infoOnce = r => ({ when: fresh(r), mark: 'done:' + r })

export const AMNESIA = [
  { id: 'woke', text: L('Wähle jede Nacht einen Spieler: Du erfährst, ob er heute Nacht aufgewacht ist.', 'Each night choose a player: you learn if they woke tonight.') },
  { id: 'evil', text: L('Du erfährst jede Nacht, wie viele Böse noch leben.', 'Each night you learn how many evil players are alive.') },
  { id: 'pair', text: L('Wähle jede Nacht 2 Spieler: Du erfährst, ob mindestens einer böse ist.', 'Each night choose 2 players: you learn if at least one is evil.') },
  { id: 'demon', text: L('Du erfährst jede Nacht, wie viele Plätze du vom Dämon entfernt sitzt.', 'Each night you learn how many steps you are from the Demon.') },
  { id: 'free', text: L('Eigene Fähigkeit: Du bestimmst als Spielleiter, was passiert.', 'Your own idea: you decide as Storyteller what happens.') },
]
export const amnesia = (s, p) => p.mem.amn ?? pick(s, 'amn' + p.id, AMNESIA.slice(0, 4)).id

// ---------- the night sheet ----------
export const NIGHT = {
  // Travellers
  bureaucrat: { build: (s, p) => effectStep(s, p, 'vote3', L('Wählt einen Spieler, dessen Stimme morgen dreifach zählt.', 'Chooses a player whose vote counts three times tomorrow.')) },
  thief: { build: (s, p) => effectStep(s, p, 'voteneg', L('Wählt einen Spieler, dessen Stimme morgen negativ zählt.', 'Chooses a player whose vote counts negatively tomorrow.')) },
  apprentice: { ...infoOnce('apprentice'), build: (s, p) => ({
    do: L('Du gibst dem Apprentice eine Fähigkeit.', 'You give the Apprentice an ability.'), wake: false,
    inputs: () => [role('r', LB.role, { st: true, teams: [p.align === 'evil' ? 'minion' : 'townsfolk'], suggest: pick(s, 'app' + p.id, notInPlay(s, p.align === 'evil' ? 'minion' : 'townsfolk')) })],
    resolve: a => { gain(s, p.id, a.r, 'Apprentice'); tell(s, p.id, L(`Du hast die Fähigkeit von ${roleName(a.r)}.`, `You have the ${roleName(a.r)} ability.`), a.r) },
  }) },
  barista: { build: (s, p) => ({
    do: L('Du wählst, wer den Kaffee bekommt.', 'You choose who gets the coffee.'), wake: false,
    inputs: () => [player('t', LB.player, { st: true, suggest: (s.players.find(x => x.alive && x.id !== p.id && impaired(s, x.id)) ?? pick(s, 'bar' + s.n, s.players.filter(x => x.alive && x.id !== p.id)))?.id }),
      choice('k', L('Wirkung', 'Effect'), [{ v: 'healthy', text: L('nüchtern & gesund', 'sober & healthy') }, { v: 'twice', text: L('Fähigkeit wirkt doppelt', 'ability works twice') }], { st: true, suggest: 'healthy' })],
    resolve: (a, real) => {
      if (real && a.k === 'healthy') addEffect(s, { type: 'healthy', target: a.t, source: p.id, role: 'barista', tied: 'alive', dusk: s.n })
      if (a.k === 'twice') for (const r of actsAs(P(s, a.t))) s.night.again.push({ key: r, pid: a.t })
      tell(s, a.t, a.k === 'healthy' ? L('Barista: Du bist nüchtern und gesund.', 'Barista: you are sober and healthy.') : L('Barista: Deine Fähigkeit wirkt heute doppelt.', 'Barista: your ability works twice tonight.'))
    },
  }) },
  harlot: { build: (s, p) => ({
    do: L('Wählt einen lebenden Spieler. Frag ihn, ob er zustimmt.', 'Chooses a living player. Ask them if they agree.'),
    inputs: a => [player('t', LB.player, { dim: x => !x.alive || x.id === p.id }), choice('ok', L('Stimmt zu?', 'Agrees?'), [{ v: true, text: yes }, { v: false, text: no }]),
      ...(a.ok ? [choice('kill', L('Sterben beide?', 'Do both die?'), [{ v: true, text: yes }, { v: false, text: no }], { st: true, suggest: rnd(s, 'har' + s.n) < 0.25 })] : [])],
    resolve: (a, real) => { if (!a.ok) return; tell(s, p.id, L(`${nameOf(s, a.t)} ist ${roleName(P(s, a.t).role)}.`, `${nameOf(s, a.t)} is the ${roleName(P(s, a.t).role)}.`), P(s, a.t).role); if (real && a.kill) { attack(s, a.t, 'ability', p.id); attack(s, p.id, 'ability', p.id) } },
  }) },
  bonecollector: { when: (s, p) => !p.used.bonecollector && s.players.some(x => !x.alive), build: (s, p) => ({
    do: L('Darf einmal einen Toten wählen: Er hat seine Fähigkeit bis zur Dämmerung.', 'May once choose a dead player: they have their ability until dusk.'), optional: true,
    inputs: () => [player('t', LB.player, { dim: x => x.alive })],
    resolve: (a, real) => { p.used.bonecollector = true; if (real) { addEffect(s, { type: 'keeps', target: a.t, source: p.id, role: 'bonecollector', tied: 'alive', dusk: s.n }); tell(s, a.t, L('Du hast deine Fähigkeit bis zur Dämmerung zurück.', 'You have your ability back until dusk.')) } },
  }) },

  // Setup knowledge
  philosopher: { when: once('philosopher'), build: (s, p) => ({
    do: L('Darf einmal einen guten Charakter wählen und erhält dessen Fähigkeit.', 'May once choose a good character and gain their ability.'), optional: true,
    inputs: () => [role('r', LB.role, { teams: ['townsfolk', 'outsider'] })],
    resolve: (a, real) => {
      p.used.philosopher = true
      if (!real) { p.mem.fakePhil = a.r; return }
      gain(s, p.id, a.r, 'Philosopher')
      for (const x of s.players) if (x.id !== p.id && x.role === a.r) addEffect(s, { type: 'drunk', target: x.id, source: p.id, role: 'philosopher', tied: 'alive' })
    },
  }) },
  lunatic: { build: (s, p) => s.n === 1 && s.night.lunaticInfo !== true ? {
    do: L('Weck den Lunatic, als wäre er der Dämon. Zeig ihm falsche Schergen und falsche Bluffs.', 'Wake the Lunatic as if they were the Demon. Show false Minions and false bluffs.'), wake: false,
    info: () => ({ kind: 'bluffs', n: 3, players: core(s).length >= 7 ? shuffle(s, 'lunmin', core(s).filter(x => x.id !== p.id)).slice(0, core(s).filter(x => team(x) === 'minion').length).map(x => x.id) : [], suggest: core(s).length >= 7 ? shuffle(s, 'lunbl', ofTeam(s.script, 'townsfolk', 'outsider')).slice(0, 3) : [], isTrue: () => null }),
    then: true, resolve: () => { s.night.lunaticInfo = true },
  } : {
    do: L(`Hält sich für ${roleName(p.believed)}. Lass ihn wählen, es passiert aber nichts.`, `Thinks they are the ${roleName(p.believed)}. Let them choose, but nothing happens.`),
    skip: s.n === 1 && p.believed !== 'pukka',
    optional: true, inputs: () => range(1, p.believed === 'shabaloth' ? 2 : 1).map(i => player('t' + i, LB.player, { dim: x => !x.alive })),
    resolve: a => { s.night.lunatic = Object.values(a) },
  } },
  marionette: { when: (s, p) => p.role === 'marionette' && !p.believed, build: () => ({ skip: true }) },
  sailor: { build: (s, p) => ({
    do: L('Wählt einen lebenden Spieler. Du bestimmst, wer von beiden betrunken ist.', 'Chooses a living player. You decide which of the two is drunk.'), acts: true,
    inputs: a => [player('t', LB.player, { dim: x => !x.alive }), ...(a.t ? [player('d', L('Betrunken ist', 'Drunk is'), { st: true, only: [a.t, p.id], suggest: lean(s).v < -0.2 && P(s, a.t).align === 'good' ? p.id : a.t })] : [])],
    resolve: (a, real) => { if (real) addEffect(s, { type: 'drunk', target: a.d, source: p.id, role: 'sailor', tied: a.d === p.id ? null : 'alive', dusk: s.n }) },
  }) },
  poisoner: { build: (s, p) => ({ ...effectStep(s, p, 'poison', L('Wählt einen Spieler. Er ist heute Nacht und morgen vergiftet.', 'Chooses a player. They are poisoned tonight and tomorrow.'), { self: true }), acts: true }) },
  widow: { ...infoOnce('widow'), build: (s, p) => ({
    do: L('Zeig das Grimoire. Dann wählt die Widow einen Spieler zum Vergiften.', 'Show the Grimoire. Then the Widow chooses a player to poison.'), grimoire: !holders(s, 'poppygrower').length, note: holders(s, 'poppygrower').length ? L('Der Poppy Grower wirkt: Zeig das Grimoire nicht.', 'The Poppy Grower is active: do not show the Grimoire.') : hush(s), acts: true,
    inputs: () => [player('t', L('Vergiftet', 'Poisoned')), player('k', L('Ein Guter erfährt es', 'A good player learns it'), { st: true, dim: x => x.align !== 'good', suggest: pick(s, 'wid' + s.n, s.players.filter(x => x.alive && x.align === 'good'))?.id })],
    resolve: (a, real) => { if (!real) return; addEffect(s, { type: 'poison', target: a.t, source: p.id, role: 'widow', tied: 'alive' }); tell(s, a.k, L('Eine Widow ist im Spiel.', 'A Widow is in play.'), 'widow') },
  }) },
  courtier: { when: once('courtier'), build: (s, p) => ({
    do: L('Darf einmal einen Charakter wählen: Er ist 3 Nächte und Tage betrunken.', 'May once choose a character: they are drunk for 3 nights and days.'), optional: true, acts: true,
    inputs: () => [role('r', LB.role)],
    resolve: (a, real) => { p.used.courtier = true; if (real) for (const x of s.players.filter(x => x.role === a.r)) addEffect(s, { type: 'drunk', target: x.id, source: p.id, role: 'courtier', tied: 'alive', dusk: s.n + 2 }) },
  }) },
  innkeeper: { when: s => s.n > 1, build: (s, p) => ({
    do: L('Wählt 2 Spieler, die heute nicht sterben. Einer davon ist betrunken.', 'Chooses 2 players who cannot die tonight. One of them is drunk.'), acts: true,
    inputs: a => [player('a', LB.one, { dim: x => !x.alive }), player('b', LB.two, { dim: x => !x.alive }), ...(a.a && a.b ? [player('d', L('Betrunken ist', 'Drunk is'), { st: true, only: [a.a, a.b], suggest: victim(s, 'inn' + s.n, [P(s, a.a), P(s, a.b)]).v ?? a.a })] : [])],
    resolve: (a, real) => {
      if (!real) return
      for (const t of [a.a, a.b]) addEffect(s, { type: 'safe', target: t, source: p.id, role: 'innkeeper', tied: a.d === p.id ? null : 'alive', dawn: s.n })
      addEffect(s, { type: 'drunk', target: a.d, source: p.id, role: 'innkeeper', tied: a.d === p.id ? null : 'alive', dusk: s.n })
    },
  }) },
  gambler: { when: s => s.n > 1, build: (s, p) => ({
    do: L('Wählt einen Spieler und rät seinen Charakter. Falsch geraten: Der Gambler stirbt.', 'Chooses a player and guesses their character. Wrong guess: the Gambler dies.'), acts: true,
    inputs: () => [player('t', LB.player), role('r', LB.role)],
    resolve: (a, real) => { if (real && !showsAs(s, P(s, a.t), a.r)) attack(s, p.id, 'ability', p.id) },
  }) },
  snakecharmer: { build: (s, p) => ({
    do: L('Wählt einen lebenden Spieler. Ist es der Dämon, tauschen beide Charakter und Team.', 'Chooses a living player. If it is the Demon, both swap character and team.'), acts: true,
    inputs: () => [player('t', LB.player, { dim: x => !x.alive })],
    resolve: (a, real) => {
      const t = P(s, a.t)
      if (!real || team(t) !== 'demon' || t.id === p.id) return
      const r = t.role, evil = t.align, good = p.align
      changeRole(s, p.id, r, { align: evil }); changeRole(s, t.id, 'snakecharmer', { align: good })
      s.night.done['snakecharmer:' + t.id] = true
      addEffect(s, { type: 'poison', target: t.id, source: p.id, role: 'snakecharmer' })
    },
  }) },
  monk: { when: s => s.n > 1, build: (s, p) => effectStep(s, p, 'monk', L('Wählt einen anderen Spieler, der heute vor dem Dämon sicher ist.', 'Chooses another player who is safe from the Demon tonight.'), { dawn: true }) },
  godfather: { when: (s, p) => fresh('godfather')(s, p) || s.flags.godfather, build: (s, p) => fresh('godfather')(s, p) ? {
    do: L('Zeig die Außenseiter im Spiel.', 'Show the Outsiders in play.'), mark: 'done:godfather', then: s.flags.godfather,
    info: () => { const t = s.players.filter(x => team(x) === 'outsider').map(x => x.role); return { kind: 'roles', n: Math.max(t.length, 0), free: true, teams: ['outsider'], suggest: t, isTrue: v => v.length === t.length && v.every(r => t.includes(r)), truth: L(t.map(roleName).join(', ') || 'keine', t.map(roleName).join(', ') || 'none') } },
    resolve: () => {},
  } : {
    do: L('Heute starb ein Außenseiter. Der Godfather wählt ein Opfer.', 'An Outsider died today. The Godfather chooses a victim.'), acts: true,
    inputs: () => [player('t', LB.victim, { dim: x => !x.alive })],
    resolve: (a, real) => { s.flags.godfather = false; if (real) attack(s, a.t, 'ability', p.id) },
  } },
  devilsadvocate: { build: (s, p) => ({
    do: L('Wählt einen lebenden Spieler (nicht wie letzte Nacht). Er überlebt morgen eine Hinrichtung.', 'Chooses a living player (not last night’s). They survive execution tomorrow.'), acts: true,
    inputs: () => [player('t', LB.player, { dim: x => !x.alive || x.id === p.mem.last })],
    resolve: (a, real) => { p.mem.last = a.t; if (real) addEffect(s, { type: 'spared', target: a.t, source: p.id, role: 'devilsadvocate', tied: 'alive', dusk: s.n }) },
  }) },
  eviltwin: { when: (s, p) => !p.mem.twin, build: (s, p) => ({
    do: L('Weck beide Zwillinge. Sie sehen sich an und erfahren den Charakter des anderen.', 'Wake both twins. They look at each other and learn each other’s character.'), wake: false,
    inputs: () => { const c = s.players.filter(x => x.id !== p.id && x.align !== p.align && !x.traveller); return [player('t', L('Der andere Zwilling', 'The other twin'), { st: true, dim: x => x.align === p.align, suggest: pick(s, 'twin' + p.id, c.filter(x => !x.believed).length ? c.filter(x => !x.believed) : c)?.id })] },
    card: a => ({ title: L('Ihr seid Zwillinge', 'You are twins'), sections: [{ players: [p.id], roles: ['eviltwin'] }, ...(a.t ? [{ players: [a.t], roles: [P(s, a.t).believed ?? P(s, a.t).role] }] : [])] }),
    resolve: a => { p.mem.twin = a.t },
  }) },
  witch: { when: s => core(s).filter(isAlive).length > 3, build: (s, p) => ({ ...effectStep(s, p, 'witch', L('Verflucht einen Spieler: Nominiert er morgen, stirbt er.', 'Curses a player: if they nominate tomorrow, they die.'), { self: true }), acts: true }) },
  cerenovus: { build: (s, p) => ({
    do: L('Wählt einen Spieler und einen guten Charakter, den er morgen vorspielen muss.', 'Chooses a player and a good character they must claim to be tomorrow.'), acts: true,
    inputs: () => [player('t', LB.player), role('r', LB.role, { teams: ['townsfolk', 'outsider'] })],
    resolve: (a, real) => { if (real) addEffect(s, { type: 'mad', target: a.t, source: p.id, role: 'cerenovus', as: a.r, tied: 'alive', dusk: s.n }); tell(s, a.t, L(`Cerenovus: Gib dich morgen als ${roleName(a.r)} aus, sonst droht dir die Hinrichtung.`, `Cerenovus: claim to be the ${roleName(a.r)} tomorrow or you might be executed.`), a.r) },
  }) },
  pithag: { when: s => s.n > 1, build: (s, p) => ({
    do: L('Wählt einen Spieler und einen Charakter. Ist dieser nicht im Spiel, wird der Spieler dazu.', 'Chooses a player and a character. If it is not in play, the player becomes it.'), acts: true,
    inputs: () => [player('t', LB.player), role('r', LB.role, { dim: r => taken(s, r) })],
    resolve: (a, real) => {
      if (!real) return
      if (taken(s, a.r)) { log(s, L(`${roleName(a.r)} ist schon im Spiel, nichts passiert.`, `${roleName(a.r)} is already in play, nothing happens.`)); return }
      changeRole(s, a.t, a.r)
      if (R[a.r].team === 'demon') enqueue(s, 'chaos', { pid: a.t })
    },
  }) },
  scarletwoman: { when: () => false, build: () => ({ skip: true }) },
  exorcist: { when: s => s.n > 1, build: (s, p) => ({
    do: L('Wählt einen Spieler (nicht wie letzte Nacht). Der Dämon wacht dann nicht auf.', 'Chooses a player (not last night’s). A chosen Demon does not wake.'), acts: true,
    inputs: () => [player('t', LB.player, { dim: x => x.id === p.mem.lastSpared })],
    resolve: (a, real) => { p.mem.lastSpared = a.t; if (real && team(P(s, a.t)) === 'demon') { s.night.exorcised = a.t; tell(s, a.t, L(`${p.name} ist der Exorcist. Du wachst heute Nacht nicht auf.`, `${p.name} is the Exorcist. You do not wake tonight.`), 'exorcist') } },
  }) },

  // Demons
  imp: kill(), nodashii: kill(), vortox: kill(), vigormortis: kill(),
  zombuul: kill(1, { when: (s, p) => s.n > 1 && s.night.exorcised !== p.id && !s.day?.died }),
  fanggu: { ...kill(), build: (s, p) => ({ ...kill().build(s, p), resolve: (a, real) => {
    const t = P(s, a.t1)
    if (!real) return
    if (t.alive && team(t) === 'outsider' && !s.flags.fanggu) {
      // Whoever cannot be killed tonight cannot be jumped to either.
      const why = demonProof(s, t) ?? protection(s, t, 'demon')
      if (why) { log(s, L(`${t.name} überlebt dank ${roleName(why)}.`, `${t.name} survives thanks to the ${roleName(why)}.`)); return }
      s.flags.fanggu = true
      promote(s, t.id, 'fanggu')
      die(s, p.id, 'ability', p.id)
    } else attack(s, a.t1, 'demon', p.id)
  } }) },
  shabaloth: { ...kill(2), build: (s, p) => {
    const back = (p.mem.lastMeal ?? []).filter(id => P(s, id) && !P(s, id).alive), base = kill(2).build(s, p)
    const want = back.length && mercy(s, 'shab' + s.n, 0.3)
    return { ...base, inputs: a => [...base.inputs(a), ...(back.length ? [player('back', L('Kehrt zurück (optional)', 'Comes back (optional)'), { st: true, only: back, optional: true, suggest: want ? back[0] : null })] : [])],
      resolve: (a, real) => { if (a.back && real) revive(s, a.back); p.mem.lastMeal = [a.t1, a.t2]; base.resolve(a, real) } }
  } },
  po: { ...kill(), build: (s, p) => {
    const n = p.mem.charged ? 3 : 1
    return { do: n === 3 ? L('Po ist geladen: Er wählt 3 Spieler.', 'Po is charged: they choose 3 players.') : L('Po wählt einen Spieler oder niemanden, um sich aufzuladen.', 'Po chooses a player, or nobody to charge up.'),
      optional: n === 1, skipLabel: L('Niemand (aufladen)', 'Nobody (charge up)'), onSkip: () => { p.mem.charged = true }, acts: true, note: demonNote(s, p),
      inputs: () => range(1, n).map(i => player('t' + i, n > 1 ? L('Opfer ' + i, 'Victim ' + i) : LB.victim, { dim: x => !x.alive })),
      resolve: (a, real) => { p.mem.charged = false; if (real) for (const i of range(1, n)) attack(s, a['t' + i], 'demon', p.id) } }
  } },
  pukka: { when: () => true, build: (s, p) => {
    const old = s.effects.filter(e => e.role === 'pukka' && e.source === p.id), out = s.night.exorcised === p.id
    const release = real => { for (const e of old) { if (real) attack(s, e.target, 'demon', p.id); s.effects = s.effects.filter(x => x.uid !== e.uid) } }
    return { do: out ? L('Vom Exorcist gebannt: Pukka wacht nicht auf, das alte Opfer stirbt trotzdem.', 'Exorcised: Pukka does not wake, but the old victim still dies.') : L('Wählt einen Spieler: Er ist vergiftet. Das vorige Opfer stirbt.', 'Chooses a player: they are poisoned. The previous victim dies.'),
      wake: !out, acts: true, note: demonNote(s, p), inputs: () => out ? [] : [player('t', L('Vergiftet', 'Poisoned'), { dim: x => !x.alive })],
      resolve: (a, real) => { if (a.t && real && !demonProof(s, P(s, a.t))) addEffect(s, { type: 'poison', target: a.t, source: p.id, role: 'pukka', tied: 'alive' }); release(real) } }
  } },

  assassin: { when: (s, p) => s.n > 1 && !p.used.assassin, build: (s, p) => ({
    do: L('Darf einmal einen Spieler töten, egal was ihn schützt.', 'May once kill a player, whatever protects them.'), optional: true, acts: true,
    inputs: () => [player('t', LB.victim, { dim: x => !x.alive })],
    resolve: (a, real) => { p.used.assassin = true; if (real) attack(s, a.t, 'assassin', p.id) },
  }) },
  gossip: { when: (s, p) => p.mem.gossip?.n === s.n - 1 && p.mem.gossip.truth && works(s, p, 'gossip'), build: (s, p) => {
    const v = victim(s, 'gos' + s.n, s.players.filter(x => x.alive))
    return { do: L('Die Behauptung war wahr. Du bestimmst, wer stirbt.', 'The statement was true. You decide who dies.'), wake: false, why: v.why,
      inputs: () => [player('t', LB.victim, { st: true, dim: x => !x.alive, suggest: v.v })], resolve: a => { p.mem.gossip = null; attack(s, a.t, 'ability', p.id) } }
  } },
  barber: { special: true, when: s => s.flags.haircut && demonOf(s)?.alive, build: s => ({
    do: L('Der Barber ist tot: Der Dämon darf 2 Spieler ihre Charaktere tauschen lassen.', 'The Barber is dead: the Demon may make 2 players swap characters.'), optional: true, wake: false, onSkip: () => { s.flags.haircut = false },
    inputs: () => [player('a', LB.one), player('b', LB.two)],
    resolve: a => {
      s.flags.haircut = false
      const x = P(s, a.a), y = P(s, a.b), rx = x.role, ry = y.role
      if ([x, y].some(p => team(p) === 'demon' && p.id !== demonOf(s)?.id)) return
      changeRole(s, x.id, ry); changeRole(s, y.id, rx)
      for (const p of [x, y]) if (team(p) === 'demon') s.night.done[p.role + ':' + p.id] = true
    },
  }) },
  sweetheart: { when: () => false, build: () => ({ skip: true }) },
  professor: { when: (s, p) => s.n > 1 && !p.used.professor && s.players.some(x => !x.alive), build: (s, p) => ({
    do: L('Darf einmal einen Toten wählen. War er ein Dorfbewohner, lebt er wieder.', 'May once choose a dead player. A Townsfolk comes back to life.'), optional: true, acts: true,
    inputs: () => [player('t', LB.player, { dim: x => x.alive })],
    resolve: (a, real) => { p.used.professor = true; if (real && team(P(s, a.t)) === 'townsfolk') revive(s, a.t) },
  }) },
  huntsman: { when: once('huntsman'), build: (s, p) => ({
    do: L('Darf einmal einen Spieler wählen. Ist es die Damsel, wird sie gerettet.', 'May once choose a player. If it is the Damsel, she is saved.'), optional: true, acts: true,
    inputs: a => [player('t', LB.player, { dim: x => !x.alive }), ...(P(s, a.t)?.role === 'damsel' ? [role('r', L('Damsel wird zu', 'Damsel becomes'), { st: true, teams: ['townsfolk'], dim: r => inPlay(s, r), suggest: pick(s, 'hunt', notInPlay(s, 'townsfolk')) })] : [])],
    resolve: (a, real) => { p.used.huntsman = true; if (real && a.r) changeRole(s, a.t, a.r) },
  }) },
  damsel: { when: () => false, build: () => ({ skip: true }) },
  tinker: { when: (s, p) => s.n > 1 && works(s, p, 'tinker'), build: (s, p) => {
    const v = lean(s).v, go = rnd(s, 'tink' + s.n) < (v > 0.2 ? 0.35 : 0.12)
    return { do: L('Der Tinker kann jederzeit sterben. Du entscheidest.', 'The Tinker might die at any time. You decide.'), wake: false,
      inputs: () => [choice('die', L('Stirbt heute Nacht?', 'Dies tonight?'), [{ v: true, text: yes }, { v: false, text: no }], { st: true, suggest: go })], resolve: a => { if (a.die) attack(s, p.id, 'ability', p.id) } }
  } },
  moonchild: { special: true, when: s => s.flags.moon?.length, build: s => {
    const m = s.flags.moon[0], t = P(s, m.target)
    return { do: L(`Der Moonchild hat ${t.name} gewählt.`, `The Moonchild chose ${t.name}.`), wake: false, then: s.flags.moon.length > 1, resolve: () => { s.flags.moon.shift(); if (m.real && t.align === 'good') attack(s, t.id, 'ability', m.pid) } }
  } },

  // Information
  pixie: { ...infoOnce('pixie'), build: (s, p, c) => ({
    do: L('Zeig einen Dorfbewohner, der im Spiel ist.', 'Show a Townsfolk that is in play.'),
    info: () => { const t = s.players.filter(x => x.id !== p.id && team(x) === 'townsfolk').map(x => [x.role]); const d = decide(s, c.key, { trues: t, falses: notInPlay(s, 'townsfolk').map(r => [r]), real: c.real, mustLie: c.lie }); return { kind: 'roles', n: 1, teams: ['townsfolk'], suggest: d.v, why: d.why, isTrue: v => inPlay(s, v[0]), truth: L(t.map(x => roleName(x[0])).join(', '), t.map(x => roleName(x[0])).join(', ')) } },
    resolve: (a, real, v) => { p.mem.pixie = v[0] },
  }) },
  washerwoman: { ...infoOnce('washerwoman'), build: (s, p, c) => ({ do: L('Zeig 2 Spieler und einen Dorfbewohner.', 'Show 2 players and a Townsfolk.'), info: () => oneOfTwo(s, c, p, 'townsfolk') }) },
  librarian: { ...infoOnce('librarian'), build: (s, p, c) => ({ do: L('Zeig 2 Spieler und einen Außenseiter, oder dass es keine gibt.', 'Show 2 players and an Outsider, or that there are none.'), info: () => oneOfTwo(s, c, p, 'outsider') }) },
  investigator: { ...infoOnce('investigator'), build: (s, p, c) => ({ do: L('Zeig 2 Spieler und einen Schergen.', 'Show 2 players and a Minion.'), info: () => oneOfTwo(s, c, p, 'minion') }) },
  chef: { ...infoOnce('chef'), build: (s, p, c) => ({ do: L('Zeig die Zahl der bösen Paare.', 'Show the number of evil pairs.'), info: () => numberInfo(s, c, 4, w => s.players.filter((x, i) => wAlign(w, x) === 'evil' && wAlign(w, s.players[(i + 1) % s.players.length]) === 'evil').length) }) },
  empath: { build: (s, p, c) => { const nb = aliveNeighbours(s, p.id); return { do: L(`Lebende Nachbarn: ${nb.map(x => x.name).join(' und ')}.`, `Living neighbours: ${nb.map(x => x.name).join(' and ')}.`), info: () => numberInfo(s, c, 2, w => nb.filter(x => wAlign(w, x) === 'evil').length) } } },
  fortuneteller: { build: (s, p, c) => ({
    do: L(`Wählt 2 Spieler. Falsche Fährte: ${nameOf(s, p.mem.herring)}.`, `Chooses 2 players. Red herring: ${nameOf(s, p.mem.herring)}.`), inputs: () => [player('a', LB.one), player('b', LB.two)],
    info: a => a.a && a.b ? yesnoInfo(s, c, w => [a.a, a.b].some(id => wTeam(w, P(s, id)) === 'demon' || id === p.mem.herring)) : null,
  }) },
  butler: { build: (s, p) => ({ do: L('Wählt seinen Herrn. Morgen darf er nur mit ihm zusammen stimmen.', 'Chooses a master. Tomorrow they may only vote together with them.'), inputs: () => [player('t', L('Herr', 'Master'), { dim: x => x.id === p.id })], resolve: a => { p.mem.master = a.t } }) },
  grandmother: { ...infoOnce('grandmother'), build: (s, p, c) => ({
    do: L('Zeig den Enkel und seinen Charakter.', 'Show the grandchild and their character.'),
    info: () => { const g = s.players.filter(x => x.id !== p.id && x.align === 'good' && !x.traveller), sober = g.filter(x => !x.believed); const isTrue = v => { const x = P(s, v.players[0]); return !!x && (x.align === 'good' || shifty(s, x) === 'spy') && showsAs(s, x, v.role) }; const d = decide(s, c.key, { trues: (sober.length ? sober : g).map(x => ({ players: [x.id], role: x.role })), falses: s.players.filter(x => x.id !== p.id).flatMap(x => notInPlay(s, 'townsfolk').slice(0, 3).map(r => ({ players: [x.id], role: r }))).filter(v => !isTrue(v)), real: c.real, mustLie: c.lie }); return { kind: 'playerrole', n: 1, teams: ['townsfolk', 'outsider'], suggest: d.v, why: d.why, isTrue, truth: truthList(s, g) } },
    resolve: (a, real, v) => { if (!p.believed) p.mem.grandchild = v.players[0] },
  }) },
  clockmaker: { ...infoOnce('clockmaker'), build: (s, p, c) => ({ do: L('Zeig die Entfernung vom Dämon zum nächsten Schergen.', 'Show the distance from the Demon to the nearest Minion.'), info: () => numberInfo(s, c, Math.floor(s.players.length / 2), w => {
    // Without a Demon the Summoner counts as one.
    const lone = !core(s).some(x => team(x) === 'demon'), of = t => s.players.filter(x => (lone && x.role === 'summoner' ? 'demon' : wTeam(w, x)) === t), d = of('demon').flatMap(x => of('minion').map(y => distance(s, x.id, y.id))).filter(Boolean)
    return d.length ? Math.min(...d) : 0
  }) }) },
  dreamer: { build: (s, p, c) => ({
    do: L('Wählt einen Spieler. Zeig einen guten und einen bösen Charakter, einer stimmt.', 'Chooses a player. Show one good and one evil character, one is right.'), inputs: () => [player('t', LB.player, { dim: x => x.id === p.id || x.traveller })],
    info: a => { if (!a.t) return null
      const t = P(s, a.t), evil = isEvilRole(t.role), key = c.key + a.t
      const wrongEvil = shuffle(s, key + 'e', ofTeam(s.script, 'minion', 'demon').filter(r => r !== t.role)), wrongGood = shuffle(s, key + 'g', [...notInPlay(s, 'townsfolk', 'outsider'), ...ofTeam(s.script, 'townsfolk')].filter(r => r !== t.role && r !== p.role))
      const truth = evil ? [wrongGood[0], t.role] : [t.role, wrongEvil[0]]
      const d = decide(s, key, { trues: [truth], falses: [[wrongGood[0], wrongEvil[0]], [wrongGood[1] ?? wrongGood[0], wrongEvil[1] ?? wrongEvil[0]]], real: c.real, mustLie: c.lie })
      return { kind: 'roles', n: 2, suggest: d.v, why: d.why, isTrue: v => v.some(r => showsAs(s, t, r)), truth: truthList(s, [t]) } },
  }) },
  seamstress: { when: once('seamstress'), build: (s, p, c) => ({
    do: L('Darf einmal 2 Spieler wählen: Sind sie im selben Team?', 'May once choose 2 players: are they on the same team?'), optional: true, inputs: () => [player('a', LB.one, { dim: x => x.id === p.id }), player('b', LB.two, { dim: x => x.id === p.id })],
    info: a => a.a && a.b ? yesnoInfo(s, c, w => wAlign(w, P(s, a.a)) === wAlign(w, P(s, a.b))) : null, resolve: () => { p.used.seamstress = true },
  }) },
  noble: { ...infoOnce('noble'), build: (s, p, c) => ({ do: L('Zeig 3 Spieler, genau einer davon ist böse.', 'Show 3 players, exactly one of them evil.'), info: () => {
    const o = shuffle(s, c.key, s.players.filter(x => x.id !== p.id)), g = o.filter(x => x.align === 'good'), e = o.filter(x => x.align === 'evil')
    const falses = [ids(g.slice(0, 3)), ...(e.length > 1 && g.length ? [ids([e[0], e[1], g[0]])] : [])].filter(x => x.length === 3)
    return playersInfo(s, c, 3, [shuffle(s, c.key + 'x', ids([e[0] ?? g[2], g[0], g[1]].filter(Boolean)))], falses, v => anyWorld(s, w => v.filter(id => wAlign(w, P(s, id)) === 'evil').length === 1), L(`Böse: ${e.map(x => x.name).join(', ')}`, `Evil: ${e.map(x => x.name).join(', ')}`))
  } }) },
  balloonist: { build: (s, p, c) => ({
    do: p.mem.lastTeam ? L(`Letzte Nacht: ${nameOf(s, p.mem.lastBall)}. Zeig heute einen Spieler anderer Art.`, `Last night: ${nameOf(s, p.mem.lastBall)}. Tonight show a player of a different type.`) : L('Zeig einen beliebigen Spieler.', 'Show any player.'),
    info: () => { const o = s.players.filter(x => !p.mem.lastTeam || team(x) !== p.mem.lastTeam), f = s.players.filter(x => p.mem.lastTeam && team(x) === p.mem.lastTeam && x.id !== p.mem.lastBall), v = lean(s).v
      const seen = p.mem.seenBall ?? [], pool = o.filter(x => !seen.includes(x.id)), nice = v < -0.2 ? pool.filter(x => ['demon', 'minion'].includes(team(x))) : pool.filter(x => team(x) !== 'demon')
      return playersInfo(s, c, 1, (nice.length ? nice : pool.length ? pool : o).map(x => [x.id]), f.map(x => [x.id]), x => o.some(y => y.id === x[0]), null) },
    resolve: (a, real, v) => { p.mem.lastTeam = team(P(s, v[0])); p.mem.lastBall = v[0]; p.mem.seenBall = [...(p.mem.seenBall ?? []), v[0]] },
  }) },
  spy: { build: s => holders(s, 'poppygrower').length ? { do: L('Der Poppy Grower wirkt: Der Spy sieht das Grimoire heute nicht.', 'The Poppy Grower is active: the Spy does not see the Grimoire tonight.') } : { do: L('Zeig dem Spy das Grimoire.', 'Show the Spy the Grimoire.'), grimoire: true, note: hush(s) } },
  highpriestess: { build: (s, p, c) => ({ do: L('Zeig den Spieler, mit dem ein Gespräch am meisten hilft.', 'Show the player who is most worth talking to.'), info: () => {
    const v = lean(s).v, o = s.players.filter(x => x.id !== p.id && x.id !== p.mem.lastHp && x.alive), good = o.filter(x => x.align === 'good' && /[ofd]/.test(R[x.role].tags) && !impaired(s, x.id) && !x.believed), evil = o.filter(x => x.align === 'evil')
    const best = c.real ? (v < -0.3 && evil.length ? evil : good.length ? good : o) : o.filter(x => x.align === 'evil' || x.believed || impaired(s, x.id))
    const t = pick(s, c.key, best.length ? best : o.length ? o : s.players.filter(x => x.id !== p.id))
    return { kind: 'players', n: 1, suggest: t ? [t.id] : [], isTrue: () => null, why: c.real ? L('Dieses Gespräch bringt Gut voran.', 'This conversation helps good.') : L('Gestört: Dieses Gespräch führt in die Irre.', 'Malfunctioning: this conversation misleads.') }
  }, resolve: (a, r, v) => { p.mem.lastHp = v[0] } }) },
  chambermaid: { build: (s, p, c) => ({
    do: L('Wählt 2 andere lebende Spieler: Wie viele sind heute wegen ihrer Fähigkeit aufgewacht?', 'Chooses 2 other living players: how many woke tonight due to their ability?'), inputs: () => [player('a', LB.one, { dim: x => x.id === p.id || !x.alive }), player('b', LB.two, { dim: x => x.id === p.id || !x.alive })],
    info: a => a.a && a.b ? numberInfo(s, c, 2, () => [a.a, a.b].filter(id => s.night.woke.includes(id) || actsAs(P(s, id)).includes('mathematician')).length) : null,
  }) },
  mathematician: { build: (s, p, c) => ({ do: L('Zeig, wie viele Fähigkeiten seit dem Morgengrauen gestört waren.', 'Show how many abilities have malfunctioned since dawn.'), info: () => { const l = uniq(s.abnormal).filter(id => id !== p.id); return { ...numberInfo(s, c, Math.min(6, s.players.length), () => l.length), truth: L(`${l.length}${l.length ? ': ' + l.map(i => nameOf(s, i)).join(', ') : ''}`, `${l.length}${l.length ? ': ' + l.map(i => nameOf(s, i)).join(', ') : ''}`) } } }) },
  undertaker: { when: s => s.n > 1 && s.day?.executedDied, build: (s, p, c) => ({ do: L(`Heute hingerichtet: ${nameOf(s, s.day.executedDied.pid)}.`, `Executed today: ${nameOf(s, s.day.executedDied.pid)}.`), info: () => characterInfo(s, c, { ...P(s, s.day.executedDied.pid), role: s.day.executedDied.role }) }) },
  flowergirl: { when: s => s.n > 1, build: (s, p, c) => ({ do: L('Hat heute ein Dämon mitgestimmt?', 'Did a Demon vote today?'), info: () => yesnoInfo(s, c, w => (s.day?.voters ?? []).some(id => wTeam(w, { ...P(s, id), role: s.day.roles?.[id] ?? P(s, id).role }) === 'demon')) }) },
  towncrier: { when: s => s.n > 1, build: (s, p, c) => ({ do: L('Hat heute ein Scherge nominiert?', 'Did a Minion nominate today?'), info: () => yesnoInfo(s, c, w => (s.day?.nominators ?? []).some(id => wTeam(w, { ...P(s, id), role: s.day.roles?.[id] ?? P(s, id).role }) === 'minion')) }) },
  oracle: { when: s => s.n > 1, build: (s, p, c) => ({ do: L('Zeig, wie viele Tote böse sind.', 'Show how many dead players are evil.'), info: () => numberInfo(s, c, Math.min(6, s.players.filter(x => !seemsAlive(x)).length + 1), w => s.players.filter(x => !seemsAlive(x) && wAlign(w, x) === 'evil').length) }) },
  juggler: { when: (s, p) => p.mem.juggle && !p.mem.juggled, build: (s, p, c) => ({ do: L('Zeig, wie viele Tipps richtig waren.', 'Show how many guesses were right.'), info: () => numberInfo(s, c, 5, () => p.mem.juggle.filter(g => g.ok).length), resolve: () => { p.mem.juggled = true } }) },
  ravenkeeper: { dead: true, when: (s, p) => p.mem.raven === s.n, build: (s, p, c) => ({ do: L('Heute gestorben: Wählt einen Spieler und erfährt seinen Charakter.', 'Died tonight: chooses a player and learns their character.'), inputs: () => [player('t', LB.player)], info: a => a.t ? characterInfo(s, { ...c, key: c.key + a.t }, P(s, a.t)) : null }) },
  sage: { dead: true, when: (s, p) => p.mem.sage === s.n, build: (s, p, c) => ({ do: L('Vom Dämon getötet: Zeig 2 Spieler, einer ist der Dämon.', 'Killed by the Demon: show 2 players, one is the Demon.'), info: () => {
    const d = demonOf(s), o = shuffle(s, c.key, s.players.filter(x => x.alive && x.id !== p.id && x.id !== d?.id && team(x) !== 'demon'))
    const isTrue = v => anyWorld(s, w => v.some(id => wTeam(w, P(s, id)) === 'demon'))
    const falses = pairs(ids(o)).filter(v => !isTrue(v)).slice(0, 8)
    return playersInfo(s, c, 2, d && o[0] ? [shuffle(s, c.key + 'y', [d.id, o[0].id])] : [], falses, isTrue, L(d?.name ?? '–', d?.name ?? '–'))
  } }) },
  amnesiac: { build: (s, p, c) => {
    const k = amnesia(s, p), opt = choice('k', L('Geheime Fähigkeit', 'Secret ability'), AMNESIA.map(a => ({ v: a.id, text: a.text })), { st: true, suggest: k, long: true })
    return { do: L('Der Amnesiac kennt seine Fähigkeit nicht. Du bestimmst sie einmal und bleibst dabei.', 'The Amnesiac does not know their ability. Pick it once and stick with it.'), mystery: true,
      inputs: a => { const m = a.k ?? k; return [...(s.night.amnOpen || !p.mem.amn ? [opt] : []), ...(m === 'woke' ? [player('t', LB.player)] : m === 'pair' ? [player('a', LB.one), player('b', LB.two)] : [])] },
      info: a => { const m = p.mem.amn ?? a.k ?? k
        if (m === 'woke') return a.t ? yesnoInfo(s, c, () => s.night.woke.includes(a.t)) : null
        if (m === 'pair') return a.a && a.b ? yesnoInfo(s, c, w => [a.a, a.b].some(id => wAlign(w, P(s, id)) === 'evil')) : null
        if (m === 'evil') return numberInfo(s, c, 5, () => s.players.filter(x => x.alive && x.align === 'evil').length)
        if (m === 'demon') return numberInfo(s, c, Math.floor(s.players.length / 2), () => demonOf(s) ? distance(s, p.id, demonOf(s).id) : 0)
        return { kind: 'text', suggest: '', isTrue: () => null } },
      resolve: a => { p.mem.amn ??= a.k ?? k } }
  } },
}
const hush = s => holders(s, 'magician').length ? L('Der Magician ist im Spiel: Verdecke ihn und den Dämon, bevor du das Grimoire zeigst.', 'The Magician is in play: cover them and the Demon before showing the Grimoire.') : null
const SOURCE = { poison: 'poisoner', witch: 'witch', monk: 'monk', vote3: 'bureaucrat', voteneg: 'thief' }
function effectStep(s, p, type, text, { self = false, dawn = false } = {}) {
  return { do: text, acts: true, inputs: () => [player('t', LB.player, { dim: x => !self && x.id === p.id })],
    resolve: (a, real) => { if (real) addEffect(s, { type, target: a.t, source: p.id, role: SOURCE[type], tied: a.t === p.id ? null : 'alive', ...(dawn ? { dawn: s.n } : { dusk: s.n }) }) } }
}
export function revive(s, id) {
  const t = P(s, id)
  Object.assign(t, { alive: true, ghostVote: true, used: {}, fakeDead: false, diedAt: null })
  t.mem = Object.fromEntries(['herring', 'puzzle', 'twin', 'all', 'paw', 'boffin', 'loyal', 'told', 'amigo', 'amn', 'done:alchemist'].filter(k => t.mem[k] !== undefined).map(k => [k, t.mem[k]]))
  s.deaths = s.deaths.filter(x => x !== id); s.revived.push(id)
  note(s, 'back', { pid: id, role: t.role })
  log(s, L(`${t.name} lebt wieder.`, `${t.name} is alive again.`))
}

// ---------- evil team info ----------
const seated = (s, list) => s.players.filter(p => list.some(x => x?.id === p.id)).map(p => p.id)
const large = s => core(s).length >= 7 || fabled(s, 'toymaker')
const TEAMINFO = {
  minioninfo: s => {
    const mins = core(s).filter(p => R[p.role].team === 'minion' && !p.believed), d = demonOf(s), off = s.off?.includes('lilmonsta')
    if (!large(s) || !mins.length || holders(s, 'poppygrower').length || (!d && mins.length < 2)) return null
    // The Magician looks like a second Demon to the Minions.
    const demons = off ? [] : seated(s, [d, ...holders(s, 'magician')])
    return { do: L('Weck alle Schergen. Sie sehen einander und den Dämon.', 'Wake all Minions. They see each other and the Demon.'), wakes: ids(mins), wake: false,
      card: () => ({ title: L('Das ist euer Team', 'This is your team'), sections: [...(demons.length ? [{ label: TEAM.demon, players: demons }] : []), { label: TEAM.minions, players: ids(mins) }, ...(off ? [{ label: L('Euer Dämon ist Lil’ Monsta', 'Your Demon is Lil’ Monsta'), roles: ['lilmonsta'] }] : []), ...(inPlay(s, 'damsel') ? [{ label: L('Es ist eine Damsel im Spiel', 'A Damsel is in play'), roles: ['damsel'] }] : [])] }), resolve: () => {} }
  },
  demoninfo: s => {
    const lg = core(s).filter(p => p.role === 'legion'), d = demonOf(s), off = s.off?.includes('lilmonsta'), mins = core(s).filter(p => R[p.role].team === 'minion'), lun = core(s).find(p => p.role === 'lunatic'), mar = core(s).find(p => p.role === 'marionette'), big = large(s), poppy = holders(s, 'poppygrower').length > 0
    if (!d || (!big && !lun && !mar)) return null
    const extra = [...(lun ? [{ label: L('Der Lunatic', 'The Lunatic'), players: [lun.id] }] : []), ...(mar && !poppy ? [{ label: L('Die Marionette', 'The Marionette'), players: [mar.id] }] : []), ...(lg.length ? [{ label: L('Ihr seid Legion', 'You are Legion'), players: ids(lg) }] : [])]
    const known = big && !poppy && !off ? seated(s, [...mins.filter(m => m.role !== 'marionette'), ...holders(s, 'magician')]) : [], b = big ? bluffs(s) : []
    return { do: lg.length ? L('Weck alle Legion. Zeig ihnen einander und 3 Charaktere, die nicht im Spiel sind.', 'Wake all Legion. Show them each other and 3 characters not in play.') : L('Weck den Dämon. Zeig seine Schergen und 3 Charaktere, die nicht im Spiel sind.', 'Wake the Demon. Show their Minions and 3 characters not in play.'), wakes: lg.length ? ids(lg) : off ? ids(mins.filter(m => !m.believed)) : [d.id], wake: false,
      note: poppy ? L('Der Poppy Grower wirkt: Der Dämon erfährt seine Schergen nicht.', 'The Poppy Grower is active: the Demon does not learn their Minions.') : null,
      info: () => ({ kind: 'bluffs', n: b.length, players: known, extra, suggest: b, isTrue: v => v.every(r => !inPlay(s, r)), truth: null }),
      resolve: (a, r, v) => { s.bluffs = v } }
  },
}
const TEAM = { demon: L('Dämon', 'Demon'), minions: L('Schergen', 'Minions') }
export function bluffs(s, k = '') {
  const seen = s.players.map(p => p.believed), t = shuffle(s, k + 'blT', notInPlay(s, 'townsfolk').filter(r => !seen.includes(r))), o = shuffle(s, k + 'blO', notInPlay(s, 'outsider').filter(r => !['drunk', 'lunatic', 'goon'].includes(r)))
  // Two Townsfolk with different rhythms plus, often, an Outsider: easier to live with than three first-night roles.
  const later = t.filter(r => !/f/.test(R[r].tags)), out = rnd(s, k + 'blx') < 0.4 && o.length ? [o[0]] : []
  return uniq([...later.slice(0, 1), ...t, ...later, ...o].filter(r => !out.includes(r))).slice(0, 3 - out.length).concat(out)
}

// ---------- follow-ups: decisions triggered by other events ----------
const gone = { skip: true }
export const FOLLOW = {
  mayor: (s, q) => { const t = P(s, q.pid), c = s.players.filter(x => x.alive && x.id !== q.pid && x.id !== q.src && team(x) !== 'demon'), save = mercy(s, 'may' + s.n, 0.6), v = victim(s, 'mayv' + s.n, c)
    return !t.alive ? gone : { pid: q.pid, do: L('Der Mayor würde sterben. Wähle, wen es trifft.', 'The Mayor would die. Choose who is hit.'), why: save ? v.why : L('Gut steht stark da: Der Mayor darf sterben.', 'Good is strong: let the Mayor die.'),
      inputs: () => [player('t', LB.victim, { st: true, dim: x => !x.alive, suggest: save && v.v ? v.v : q.pid })], resolve: a => attack(s, a.t, q.by, q.src, { noMayor: true }) } },
  starpass: (s, q) => { const c = core(s).filter(p => p.alive && (team(p) === 'minion' || shifty(s, p) === 'recluse')); const m = c.filter(p => team(p) === 'minion')
    return { pid: q.pid, do: L('Der Imp hat sich selbst getötet. Welcher Scherge wird zum Imp?', 'The Imp killed themselves. Which Minion becomes the Imp?'), inputs: () => [player('t', LB.player, { st: true, only: ids(c), suggest: pick(s, 'star' + s.n, m.length ? m : c)?.id })], resolve: a => promote(s, a.t, 'imp') } },
  vigorpoison: (s, q) => { const o = townsfolkNeighbours(s, q.pid), best = o.map(i => P(s, i)).sort((a, b) => R[b.role].power - R[a.role].power)[0]
    return !o.length ? gone : { pid: q.pid, do: L('Dieser Scherge behält seine Fähigkeit. Welcher Dorfbewohner daneben wird vergiftet?', 'This Minion keeps their ability. Which neighbouring Townsfolk is poisoned?'), inputs: () => [player('t', L('Vergiftet', 'Poisoned'), { st: true, only: o, suggest: (lean(s).v < -0.2 ? P(s, o[o.length - 1]) : best).id })], resolve: a => addEffect(s, { type: 'poison', target: a.t, source: q.src, role: 'vigormortis', tied: 'alive' }) } },
  sweetheart: (s, q) => { const v = victim(s, 'swe', s.players.filter(x => x.alive && x.align === 'good' && team(x) === 'townsfolk'))
    return { pid: q.pid, do: L('Die Sweetheart ist tot. Wer ist ab jetzt betrunken?', 'The Sweetheart is dead. Who is drunk from now on?'), why: v.why, inputs: () => [player('t', L('Betrunken', 'Drunk'), { st: true, suggest: v.v ?? s.players.find(x => x.alive)?.id })], resolve: a => addEffect(s, { type: 'drunk', target: a.t, source: q.pid, role: 'sweetheart' }) } },
  klutz: (s, q) => ({ pid: q.pid, do: L('Der Klutz ist tot und wählt öffentlich einen lebenden Spieler. Ist er böse, verliert Gut.', 'The Klutz is dead and publicly chooses a living player. If evil, good loses.'), inputs: () => [player('t', LB.player, { dim: x => !x.alive })],
    resolve: a => { const t = P(s, a.t), k = P(s, q.pid); if (q.real && t.align === 'evil') forceWin(s, k.align === 'good' ? 'evil' : 'good', 'klutz', L(`Der Klutz hat ${t.name} gewählt.`, `The Klutz chose ${t.name}.`)) } }),
  moonchild: (s, q) => ({ pid: q.pid, do: L('Der Moonchild ist tot und wählt öffentlich einen lebenden Spieler. War er gut, stirbt er heute Nacht.', 'The Moonchild is dead and publicly chooses a living player. If good, they die tonight.'), inputs: () => [player('t', LB.player, { dim: x => !x.alive })], resolve: a => { (s.flags.moon ??= []).push({ target: a.t, real: q.real, pid: q.pid }) } }),
  pixie: (s, q) => ({ pid: q.pid, do: L(`${roleName(q.role)} ist tot. Hat sich die Pixie überzeugend dafür ausgegeben?`, `The ${roleName(q.role)} is dead. Did the Pixie claim to be them convincingly?`), inputs: () => [choice('ok', L('Fähigkeit erhalten?', 'Gain the ability?'), [{ v: true, text: yes }, { v: false, text: no }], { st: true, suggest: true })], resolve: a => { if (a.ok && works(s, P(s, q.pid), 'pixie')) { gain(s, q.pid, q.role, 'Pixie'); tell(s, q.pid, L(`Du hast jetzt die Fähigkeit von ${roleName(q.role)}.`, `You now have the ${roleName(q.role)} ability.`), q.role) } } }),
  cannibal: (s, q) => { const t = P(s, q.dead)
    return { pid: q.pid, do: L('Der Hingerichtete war böse oder betrunken: Der Cannibal ist vergiftet. Welche Fähigkeit soll er zu haben glauben?', 'The executed player was evil or drunk: the Cannibal is poisoned. Which ability should they seem to have?'), inputs: () => [role('r', LB.role, { st: true, teams: ['townsfolk', 'outsider'], suggest: t.believed && R[t.believed].team === 'townsfolk' ? t.believed : (s.bluffs ?? []).find(r => R[r].team === 'townsfolk') ?? pick(s, 'can' + s.n, notInPlay(s, 'townsfolk')) })],
      resolve: a => { gain(s, q.pid, a.r, 'Cannibal'); addEffect(s, { type: 'poison', target: q.pid, source: q.pid, role: 'cannibal' }) } } },
  chaos: (s, q) => ({ pid: q.pid, do: L('Ein neuer Dämon ist entstanden. Die Tode heute Nacht sind beliebig: Am Morgen kannst du die Liste frei anpassen.', 'A new Demon was made. Deaths tonight are arbitrary: you can freely adjust the list at dawn.'), inputs: () => [], resolve: () => {} }),
  pacifist: (s, q) => { const save = mercy(s, 'pac' + s.n, 0.45); return { pid: q.pid, do: L('Ein Guter wird hingerichtet und der Pacifist ist aktiv. Überlebt er?', 'A good player is executed and the Pacifist is active. Do they survive?'), why: save ? L('Das hält das Spiel spannend.', 'This keeps the game exciting.') : L('Gut braucht diese Hilfe gerade nicht.', 'Good does not need this help right now.'), inputs: () => [choice('save', L('Überlebt?', 'Survives?'), [{ v: true, text: yes }, { v: false, text: no }], { st: true, suggest: save })], resolve: a => { if (a.save) { note(s, 'save', { pid: q.pid, role: P(s, q.pid).role, why: 'pacifist' }); log(s,  L(`${nameOf(s, q.pid)} überlebt dank Pacifist.`, `${nameOf(s, q.pid)} survives thanks to the Pacifist.`), false) } else die(s, q.pid, 'execution', null) } } },
  scapegoat: (s, q) => ({ pid: q.goat, do: L(`${nameOf(s, q.pid)} wird hingerichtet. Trifft es stattdessen den Scapegoat?`, `${nameOf(s, q.pid)} is executed. Does the Scapegoat take their place?`), inputs: () => [choice('swap', L('Scapegoat opfern?', 'Sacrifice the Scapegoat?'), [{ v: true, text: yes }, { v: false, text: no }], { st: true, suggest: mercy(s, 'goat' + s.n, 0.4) })], resolve: a => finishExecution(s, a.swap ? q.goat : q.pid) }),
  spyvirgin: (s, q) => ({ pid: q.pid, do: L('Der Spy kann als Dorfbewohner erscheinen. Löst er die Virgin aus und wird hingerichtet?', 'The Spy might register as a Townsfolk. Does the Virgin trigger and execute them?'), inputs: () => [choice('die', L('Hinrichten?', 'Execute?'), [{ v: true, text: yes }, { v: false, text: no }], { st: true, suggest: false })], resolve: a => { if (a.die) execute(s, q.pid) } }),
  recluseshot: (s, q) => ({ pid: q.pid, do: L('Der Recluse kann als Dämon erscheinen. Stirbt er durch den Schuss?', 'The Recluse might register as the Demon. Does the shot kill them?'), inputs: () => [choice('die', L('Stirbt?', 'Dies?'), [{ v: true, text: yes }, { v: false, text: no }], { st: true, suggest: lean(s).v > 0.1 })], resolve: a => { if (a.die) attack(s, q.pid, 'ability', q.by) } }),
  boomdandy: (s, q) => { const v = shuffle(s, 'boom', s.players.filter(x => x.alive && x.id !== q.pid)), d = v.find(x => team(x) === 'demon'), keep = [d, ...v.filter(x => x !== d)].filter(Boolean).slice(0, 3)
    return { pid: q.pid, do: L('Boom! Alle bis auf 3 sterben. Wer überlebt?', 'Boom! All but 3 die. Who survives?'), inputs: () => range(1, keep.length).map(i => player('k' + i, L('Überlebt ' + i, 'Survivor ' + i), { st: true, dim: x => !x.alive, suggest: keep[i - 1].id })), resolve: a => { const k = Object.values(a); for (const x of s.players) if (x.alive && !k.includes(x.id)) die(s, x.id, 'ability', q.pid); enqueue(s, 'countdown', { pid: q.pid }) } } },
  countdown: (s, q) => ({ pid: q.pid, do: L('Zähl laut von 10 bis 1. Alle zeigen auf einen Spieler. Auf wen zeigen die meisten?', 'Count down from 10 to 1. Everyone points at a player. Who do most point at?'), inputs: () => [player('t', LB.victim, { dim: x => !x.alive })], resolve: a => die(s, a.t, 'ability', q.pid) }),
}

const extra = more({ player, role, choice, yes, no, LB, range, uniq, ids, playersInfo, kill, demonNote, infoOnce, revive, bluffs, TEAM })
Object.assign(NIGHT, extra.NIGHT); Object.assign(FOLLOW, extra.FOLLOW)
/** Night action of a character, including homebrew ones. */
const defOf = key => NIGHT[key] ?? (R[key]?.brew && !['traveller'].includes(R[key].team) ? extra.brewStep(key) : null)

// ---------- engine ----------
function assemble(s, key, p, c, raw) {
  return { id: `${s.n}:${key}:${p?.id ?? '*'}`, key, pid: p?.id ?? raw.pid ?? null, night: s.n, real: c.real, why: null, inputs: () => [], resolve: () => {}, wake: true, ...raw, broken: c.broken, lie: c.lie }
}
const brokenBy = (s, p, key) => giftBroken(s, p, key) !== undefined ? giftBroken(s, p, key) : p.believed && p.gained !== key ? { type: 'believed', role: p.role } : p.mem.fakePhil === key ? { type: 'fake', role: 'philosopher' } : impaired(s, p.id)
export function buildStep(s, key, p) {
  const def = defOf(key)
  if (!def) return null
  if (def.special) { if (!def.when(s)) return null; const raw = def.build(s); return raw.skip ? null : assemble(s, key, key === 'barber' ? demonOf(s) : null, { real: true }, raw) }
  if (!def.dead && !isActing(s, p)) return null
  if (def.when && !def.when(s, p)) return null
  const broken = brokenBy(s, p, key)
  const lie = vortex(s, p) && team(p) === 'townsfolk'
  const c = { real: !broken, broken, lie, key: `${s.n}:${key}:${p.id}` }
  const raw = def.build(s, p, c)
  if (!raw || raw.skip) return null
  const st = assemble(s, key, p, c, { mark: def.mark, ...raw })
  // Toymaker: the Demon may skip a kill. Wraith: wakes along with the other evil players.
  if (fabled(s, 'toymaker') && team(p) === 'demon' && s.n > 1 && st.acts && R[key]?.team === 'demon') { st.optional = true; st.skipLabel ??= L('Kein Angriff', 'No attack'); st.note ??= p.mem.toy ? null : L('Toymaker: Der Dämon muss mindestens einmal im Spiel auf den Angriff verzichten.', 'Toymaker: the Demon must skip the attack at least once per game.'); const old = st.onSkip; st.onSkip = () => { p.mem.toy = true; old?.() } }
  const w = p.align === 'evil' && st.wake && key !== 'wraith' && holders(s, 'wraith').find(x => x.id !== p.id)
  if (w) st.also = L(`Weck auch ${w.name}, den Wraith.`, `Also wake ${w.name}, the Wraith.`)
  return st
}
/** Players and, after the Plague Doctor's death, the Storyteller. */
const actors = s => s.st ? [...s.players, s.st] : s.players
const rolesOf = (s, p) => { const a = actsAs(p); return p.mem.fakePhil ? [...a, p.mem.fakePhil] : a }
export const order = s => { const o = s.n === 1 ? FIRST : OTHER, b = S[s.script].brew; return b?.length ? [...o, ...b.map(x => x.id)] : o }
/** The current night step, or null when the night is over. */
export function nightStep(s) {
  const q = s.queue[0]
  if (q) return followStep(s, q)
  if (s.tells[0]) { const t = s.tells[0]; return { id: 'tell' + s.tells.length + s.log.length + t.pid, key: 'tell', pid: t.pid, tell: true, real: true, wake: false, inputs: () => [], do: L('Sag diesem Spieler heimlich Bescheid.', 'Secretly let this player know.'), card: () => ({ title: t.text, sections: t.role ? [{ roles: [t.role] }] : [] }), resolve: () => {} } }
  if (s.night.force[0]) { const f = s.night.force[0], st = forced(s, f); if (st) return { ...st, forced: true, id: 'f' + st.id + s.night.force.length } }
  const ord = order(s)
  for (let i = s.night.idx; i < ord.length; i++) {
    const key = ord[i]
    if (TEAMINFO[key]) { if (!s.night.done[key + ':*']) { const raw = TEAMINFO[key](s); if (raw) return { ...assemble(s, key, null, { real: true }, raw), i } } continue }
    if (NIGHT[key]?.special) { if (!s.night.done[key + ':*']) { const st = buildStep(s, key, null); if (st) return { ...st, i, pidless: true } } continue }
    for (const p of actors(s)) {
      if (s.night.done[key + ':' + p.id] || !rolesOf(s, p).includes(key)) continue
      const st = buildStep(s, key, p)
      if (st) return { ...st, i }
    }
  }
  return null
}
/** Manual "wake now": ignores timing rules so the Storyteller can always do it. */
function forced(s, f) {
  const p = P(s, f.pid), def = defOf(f.key)
  if (!def || !p || def.special) return null
  const broken = brokenBy(s, p, f.key), c = { real: !broken, broken, lie: vortex(s, p), key: `${s.n}:${f.key}:${p.id}:x` + s.night.force.length }
  try { const raw = def.build(s, p, c); return raw && !raw.skip ? assemble(s, f.key, p, c, { mark: def.mark, ...raw }) : null } catch { return null }
}
export function followStep(s, q) {
  const raw = FOLLOW[q.type](s, q)
  return raw.skip ? { key: q.type, dead: true } : { id: 'q' + q.uid, key: q.type, follow: true, real: true, wake: false, inputs: () => [], ...raw }
}
/** Drops queue entries that no longer apply. */
export function tidy(s) {
  while (s.queue[0] && followStep(s, s.queue[0]).dead) s.queue.shift()
  while (s.night?.force[0] && !forced(s, s.night.force[0])) s.night.force.shift()
}
/** Everything on tonight's sheet, for the overview. */
export function sheet(s) {
  const out = []
  for (const key of order(s)) {
    if (TEAMINFO[key]) { if (TEAMINFO[key](s)) out.push({ key, pid: null, done: !!s.night.done[key + ':*'] }); continue }
    if (NIGHT[key]?.special) continue
    for (const p of actors(s)) if (rolesOf(s, p).includes(key)) { const done = !!s.night.done[key + ':' + p.id]; if (done || buildStep(s, key, p)) out.push({ key, pid: p.id, done }) }
  }
  return out
}
export { acrobats, advice, keepsAbility, settle, threshold, S }
