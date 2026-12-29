// Builds exact tables and plays nights and days for the hand-written cases.
import { act, newGame, presets, step } from '../src/engine/index.js'
import { P, settle } from '../src/engine/core.js'
import { R, isEvilRole } from '../src/engine/roles.js'
import { build, define } from '../src/engine/scripts.js'

export const all = define({ ...build({ name: 'Alles', roles: Object.keys(R).filter(r => ['townsfolk', 'outsider', 'minion', 'demon'].includes(R[r].team)) }), id: 'alles' })
/** 'role', 'role:believed' or 'role@evil' */
export function game(roles, { off = [], fabled = [], mem = {} } = {}) {
  const s = { ...newGame({ script: 'tb', entries: roles.map((_, i) => ({ name: 'S' + i })) }), script: 'alles', def: all, effects: [], flags: {}, off, fabled }
  roles.forEach((x, i) => { const [, role, believed = null, al] = x.match(/^(\w+)(?::(\w+))?(?:@(\w+))?$/), tr = R[role].team === 'traveller'; Object.assign(s.players[i], { role, believed: believed ?? null, gained: null, sitter: false, traveller: tr, align: al ?? (isEvilRole(role) ? 'evil' : 'good'), mem: { ...mem[i] }, used: {} }) })
  settle(s)
  return act(s, { type: 'begin' })
}
export const id = i => 'p' + i
export function night(s, answers = {}, seen = {}) {
  for (let i = 0; i < 120 && (s.phase === 'night' || s.queue[0]) && !s.win; i++) {
    const st = step(s); let a = answers[st.key]
    if (Array.isArray(a)) a = a.shift()
    if (a === 'skip' || (a === undefined && st.optional)) { s = act(s, { type: 'confirm', skip: true }); continue }
    let inputs = { ...presets(st), ...a }
    for (let k = 0; k < 3; k++) for (const x of st.inputs(inputs)) if (inputs[x.id] == null && !x.optional) inputs[x.id] = x.type === 'player' ? (x.only ? x.only[0] : s.players.find(p => !x.dim?.(p) && !Object.values(inputs).includes(p.id))?.id ?? id(0)) : x.type === 'role' ? 'imp' : x.options[0].v
    const inf = st.info?.(inputs);
    (seen[st.key] ??= []).push({ ...st, inf, inputs })
    s = act(s, { type: 'confirm', inputs, info: a?.info ?? inf?.suggest })
  }
  return s
}
export const settleDay = (s, answers = {}) => { while (s.phase === 'day' && s.queue[0] && !s.win) { const st = step(s), inputs = { ...presets(st), ...answers[st.key] }; for (const x of st.inputs(inputs)) if (inputs[x.id] == null && !x.optional) inputs[x.id] = x.type === 'choice' ? x.options[0].v : id(0); s = act(s, { type: 'confirm', inputs }) } return s }
export const day = (s, ans) => settleDay(act(s, { type: 'startDay' }), ans)
export const first = (s, ans, seen) => day(night(s, ans, seen), ans)
export const dusk = s => act(s, { type: 'dusk' })
export const later = (s, ans, seen) => day(night(dusk(s), ans, seen), ans)
export const nom = (s, by, who) => act(s, { type: 'nominate', by: id(by), who: id(who) })
export const vote = (s, by, who, v) => act(nom(s, by, who), { type: 'vote', votes: (v ?? s.players.filter(p => p.alive).map(p => +p.id.slice(1))).map(id) })
export const exec = (s, i, ans) => settleDay(act(s, { type: 'execute', pid: id(i) }), ans)
export const da = (s, kind, by, x = {}) => act(s, { type: 'dayact', kind, by: by == null ? undefined : id(by), ...x })
export const alive = (s, i) => P(s, id(i)).alive
export const T = ['chef', 'butler', 'virgin', 'slayer', 'washerwoman', 'librarian', 'mayor']

