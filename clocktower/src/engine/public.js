// The only data that may leave the Storyteller's screen: what everyone at the table already knows.
import { deadAtDusk, seemsAlive } from './core.js'
import { needed } from './day.js'

export function publicState(s, { scene = null, votes = [], lang = 'de' } = {}) {
  const secret = ['night', 'dawn'].includes(s.phase) && scene?.kind !== 'dawn'
  // Until dawn is announced the screen keeps showing yesterday, or it would give away who just died.
  const eve = secret ? deadAtDusk(s) : null, dead = p => eve ? eve.includes(p.id) : !seemsAlive(p), ghost = p => secret && s.eve ? s.eve.ghost.includes(p.id) : !!p.ghostVote
  const d = s.phase === 'day' ? s.day : null
  return {
    lang, scene, n: s.n, phase: ['setup', 'reveal'].includes(s.phase) ? 'intro' : s.phase === 'dawn' ? 'night' : s.phase, over: s.phase === 'over' ? s.over.side : null,
    players: s.players.map(p => ({ id: p.id, name: p.name, dead: dead(p), ghostVote: ghost(p), traveller: !!p.traveller })),
    need: d ? needed(s) : null, block: d?.block ?? null, top: d?.top ?? 0, tie: !!d?.tie, closed: !!d?.over,
    current: d?.current ? { by: d.current.by, who: d.current.who, hands: [...votes] } : null,
    votes: d ? d.votes.map(v => ({ by: v.by, who: v.who, n: v.n })) : [],
  }
}
