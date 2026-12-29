// A game as a file, for a flat battery or a second device.
import { step } from './index.js'
import { R } from './roles.js'
import { S } from './scripts.js'

export const pack = game => JSON.stringify({ app: 'glockenturm', v: 1, game })
/** Returns the game, or throws when the file is not a playable one. */
export function unpack(text) {
  const { app, v, game: g } = JSON.parse(text)
  if (app !== 'glockenturm' || v !== 1 || !g || !S[g.script] || !Array.isArray(g.players) || g.players.length < 5 || g.players.length > 20) throw new Error('not a game file')
  if (!g.players.every(p => typeof p.id === 'string' && typeof p.name === 'string' && R[p.role])) throw new Error('unknown players')
  if (!['setup', 'reveal', 'night', 'dawn', 'day', 'over'].includes(g.phase)) throw new Error('unknown phase')
  step(g)
  return { ...g, show: null, toast: null }
}
