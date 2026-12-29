// Plays thousands of random games on the built-in scripts.
import test from 'node:test'
import assert from 'node:assert/strict'
import { act, newGame } from '../src/engine/index.js'
import { SCRIPTS } from '../src/engine/scripts.js'
import { team } from '../src/engine/core.js'
import { problems } from '../src/engine/setup.js'
import { checkStory, names, play } from './helpers.js'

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
