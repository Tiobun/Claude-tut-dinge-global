// Plays thousands of random games through the real engine and checks invariants at every step.
import test from 'node:test'
import assert from 'node:assert/strict'
import { act, infoValid, newGame, presets, ready, step } from '../src/engine/index.js'
import { SCRIPTS } from '../src/engine/scripts.js'
import { R } from '../src/engine/roles.js'
import { seemsAlive, team, P } from '../src/engine/core.js'
import { problems } from '../src/engine/setup.js'
import { dayOptions, canVote, statements } from '../src/engine/day.js'
import { advice } from '../src/engine/balance.js'
import { recap, dawnScene, nightScene, executionScene } from '../src/engine/story.js'
import { publicState } from '../src/engine/public.js'
import { pack, unpack } from '../src/engine/savefile.js'
import { sheet } from '../src/engine/night.js'

const rnd = a => a[Math.floor(Math.random() * a.length)], maybe = p => Math.random() < p
export function answer(s, st) {
  if (st.optional && maybe(0.6)) return { skip: true }
  let a = presets(st)
  for (let k = 0; k < 4; k++) for (const i of st.inputs(a)) {
    if (a[i.id] != null) continue
    if (i.optional && maybe(0.5)) continue
    if (i.type === 'player') { let c = s.players.filter(p => (i.only ? i.only.includes(p.id) : !i.dim?.(p)) && !Object.values(a).includes(p.id)); if (!c.length) c = s.players.filter(p => !Object.values(a).includes(p.id)); a = { ...a, [i.id]: rnd(c).id } }
    if (i.type === 'role') a = { ...a, [i.id]: rnd(SCRIPTS.find(x => x.id === s.script).roles.filter(r => (!i.teams || i.teams.includes(R[r].team)) && !i.dim?.(r))) }
    if (i.type === 'choice') a = { ...a, [i.id]: rnd(i.options).v }
  }
  return { inputs: a }
}
const secrets = new RegExp(Object.values(R).map(r => r.name).join('|') + '|Gift|poison|betrunken|drunk|Scherge|Minion')
/** Scenes are shown to everyone, so no character, team or cause may slip in. */
const publicOnly = scene => { const txt = JSON.stringify(scene); assert.doesNotMatch(txt, secrets); assert.doesNotMatch(txt, /undefined|\{n\}|\{own\}/) }
export function play(s, seen = {}) {
  let eve = null
  for (let turn = 0; turn < 1500; turn++) {
    const pub = publicState(s); publicOnly(pub)
    // The TV must not change overnight.
    const dead = pub.players.filter(p => p.dead).map(p => p.id).join()
    if (['night', 'dawn'].includes(s.phase)) { if (eve?.n === s.n) assert.equal(dead, eve.dead, 'the public screen gives away a death at night'); else eve = { n: s.n, dead } }
    if (turn % 40 === 0) assert.deepEqual(unpack(pack(s)).players, JSON.parse(JSON.stringify(s.players)))
    if (s.over) return s
    if (s.win) { if (maybe(0.1)) { s = act(s, { type: 'dismissWin' }); continue } return act(s, { type: 'finish', side: s.win.side, text: s.win.text }) }
    const st = step(s)
    if (st) {
      seen[st.key] = (seen[st.key] ?? 0) + 1
      const ans = answer(s, st)
      if (!ans.skip) {
        assert.ok(ready(st, ans.inputs), `inputs not fillable: ${s.script} ${st.key} ${JSON.stringify(ans)} ${JSON.stringify(st.inputs(ans.inputs))}`)
        const inf = st.info?.(ans.inputs)
        if (st.info) assert.ok(inf, 'info missing ' + st.key)
        if (inf) {
          assert.ok(infoValid(inf, inf.suggest), `bad suggestion ${s.script} n${s.players.length} ${st.key} ${JSON.stringify(inf)}`)
          const ok = inf.isTrue(inf.suggest)
          if (st.real && !st.lie && !/keine wahre/.test(inf.why?.de)) assert.notEqual(ok, false, `sober player gets a lie: ${st.key} ${JSON.stringify(inf)}`)
          if (st.lie && ok !== null) assert.equal(ok, false, `Vortox info is true: ${st.key} ${JSON.stringify(inf)}`)
          ans.info = inf.suggest
        }
        st.card?.(ans.inputs)
      }
      sheet(s)
      s = act(s, { type: 'confirm', ...ans })
    } else if (s.phase === 'dawn') { publicOnly(dawnScene(s)); publicOnly(nightScene(s)); s = act(s, { type: maybe(0.05) ? 'toggleDeath' : 'startDay', pid: rnd(s.players).id }) }
    else if (s.phase === 'day') {
      if (s.day.executed && !s.queue.length) publicOnly(executionScene(s))
      const r = Math.random(), o = dayOptions(s), living = s.players.filter(seemsAlive)
      if (r < 0.12) s = act(s, rnd([{ type: 'setRole', pid: rnd(s.players).id, role: rnd(SCRIPTS.find(x => x.id === s.script).roles) }, { type: 'addEffect', pid: rnd(s.players).id, effect: rnd(['drunk', 'poison']) }, { type: 'kill', pid: rnd(s.players).id }, { type: 'revive', pid: rnd(s.players).id }].slice(maybe(0.9) ? 1 : 0, 2)))
      else if (r < 0.4 && o.length) {
        const { kind, by } = rnd(o), target = rnd(s.players).id
        assert.ok(statements(s).some(x => x.ok) && statements(s).length > 3); advice(s)
        s = act(s, { type: 'dayact', kind, by, target, text: { de: 'x', en: 'x' }, truth: maybe(0.5), lines: [{ de: 'a', en: 'a' }], answer: 'yes', heat: 'warm', guesses: [{ pid: target, role: 'imp' }] })
      } else if (r < 0.8 && !s.day.over && living.length) {
        const by = rnd(living).id, who = rnd(s.players).id
        if (s.day.nominators.includes(by) || s.day.nominated.includes(who)) continue
        s = act(s, { type: 'nominate', by, who })
        if (s.day.current && !s.queue.length) s = act(s, { type: 'vote', votes: s.players.filter(p => canVote(s, p) && maybe(0.6)).map(p => p.id) })
      } else if (s.day.block && !s.day.over) s = act(s, { type: 'execute', pid: s.day.block })
      else s = act(s, { type: 'dusk' })
    } else assert.fail('stuck in phase ' + s.phase)
    for (const p of s.players) { assert.ok(R[p.role], 'unknown role'); assert.ok(p.alive || !p.fakeDead) }
  }
  assert.fail('game never ended')
}
/** The retelling must be complete sentences in both languages for any game. */
function checkStory(s) {
  const pages = recap(s), txt = JSON.stringify(pages)
  assert.ok(pages.length >= 3); assert.doesNotMatch(txt, /undefined|null|NaN|\(\?\)|\bthe \?/)
  for (const p of pages) for (const i of p.items) assert.ok(i.de && i.en)
}
const names = n => Array.from({ length: n }, (_, i) => ({ name: 'S' + i }))
const N = +(process.env.GAMES ?? 25)
const seen = {}
for (const sc of SCRIPTS.filter(x => !process.env.ONLY || process.env.ONLY.split(',').includes(x.id))) test(`random games on ${sc.name}`, () => {
  for (let n = sc.min; n <= sc.max; n++) for (let g = 0; g < N; g++) {
    const extra = g % 5 === 0 ? sc.travellers.slice(0, 5).map((r, i) => ({ name: 'T' + i, traveller: r, align: i % 2 ? 'evil' : 'good' })) : []
    let s = newGame({ script: sc.id, entries: [...names(n), ...extra], style: ['easy', 'balanced', 'wild'][g % 3], recent: [] })
    assert.deepEqual(problems(sc.id, s.players.filter(p => !p.traveller).map(p => p.role)), [])
    const m = s.players.filter(p => !p.traveller), i = m.findIndex(p => p.role === 'marionette')
    if (i >= 0) assert.ok([m[(i + 1) % n], m[(i + n - 1) % n]].some(p => team(p) === 'demon'), 'marionette not next to demon')
    s = act(s, { type: 'begin' })
    checkStory(play(s, seen))
  }
})
if (!process.env.ONLY) test('every character with a night action was exercised', () => {
  const skip = ['marionette', 'scarletwoman', 'sweetheart', 'damsel', 'recluse']
  const all = [...new Set(SCRIPTS.flatMap(x => x.roles))]
  const nightly = 'washerwoman librarian investigator chef empath fortuneteller undertaker monk ravenkeeper butler poisoner spy imp grandmother sailor chambermaid exorcist innkeeper gambler gossip courtier professor tinker moonchild lunatic godfather devilsadvocate assassin zombuul pukka shabaloth po clockmaker dreamer snakecharmer mathematician flowergirl towncrier oracle seamstress philosopher juggler sage barber eviltwin witch cerenovus pithag fanggu vigormortis nodashii vortox pixie balloonist noble huntsman widow highpriestess amnesiac'.split(' ')
  const missing = all.filter(r => nightly.includes(r) && !skip.includes(r) && !seen[r])
  assert.deepEqual(missing, [])
})
