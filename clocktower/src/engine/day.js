// Nominations, votes, executions and public day abilities.
import { R } from './roles.js'
import { demonOf, statements } from './balance.js'
import {
  L, P, actsAs, addEffect, alive, attack, core, die, effectActive, enqueue, forceWin, hasAbility, holders, log, nameOf, note, pick,
  protection, roleName, seemsAlive, shifty, team, threshold,
} from './core.js'

export const newDay = () => ({ nominators: [], nominated: [], voters: [], roles: {}, votes: [], block: null, top: 0, tie: false, executed: null, executedDied: null, over: false, died: false, current: null, acts: [] })
const effectOn = (s, id, type) => s.effects.find(e => e.type === type && e.target === id && effectActive(s, e))

export const voudon = s => holders(s, 'voudon')[0]
export const needed = s => voudon(s) ? 1 : threshold(s)
export function canVote(s, p) {
  if (voudon(s)) return p.role === 'voudon' || !seemsAlive(p)
  return seemsAlive(p) || p.ghostVote
}
export const voteWeight = (s, id) => (effectOn(s, id, 'vote3') ? 3 : 1) * (effectOn(s, id, 'voteneg') ? -1 : 1)
export const tally = (s, votes) => votes.reduce((n, id) => n + voteWeight(s, id), 0)
export const curse = (s, id) => effectOn(s, id, 'witch')
export const madness = s => s.effects.filter(e => e.type === 'mad' && effectActive(s, e))

export function nominate(s, { by, who }) {
  const d = s.day, a = P(s, by), t = P(s, who), aliveCount = core(s).filter(p => p.alive).length
  d.nominators.push(by); d.nominated.push(who); d.roles[by] = a.role
  d.current = { by, who }
  log(s, L(`${a.name} nominiert ${t.name}.`, `${a.name} nominates ${t.name}.`), false)
  if (curse(s, by) && aliveCount > 3) { log(s, L('Der Fluch der Witch schlägt zu.', 'The Witch’s curse strikes.')); if (!protection(s, a, 'ability')) die(s, by, 'ability', curse(s, by).source) }
  if (a.role === 'golem' || a.gained === 'golem') {
    const first = !a.used.golem
    a.used.golem = true
    if (first && hasAbility(s, a, 'golem') && team(t) !== 'demon' && t.alive) { attack(s, who, 'ability', by); if (!t.alive) d.current = null }
  }
  if (actsAs(t).includes('virgin') && !t.used.virgin) {
    t.used.virgin = true
    if (hasAbility(s, t, 'virgin') && a.alive && (team(a) === 'townsfolk')) {
      log(s, L(`Virgin: ${a.name} wird sofort hingerichtet.`, `Virgin: ${a.name} is executed at once.`), false)
      d.current = null
      execute(s, by)
    } else if (hasAbility(s, t, 'virgin') && a.alive && shifty(s, a) === 'spy') enqueue(s, 'spyvirgin', { pid: by })
  }
}
export function vote(s, { votes }) {
  const d = s.day, { by, who } = d.current, n = tally(s, votes), need = needed(s)
  for (const id of votes) {
    const p = P(s, id)
    if (!d.voters.includes(id)) d.voters.push(id)
    d.roles[id] = p.role
    if (!seemsAlive(p) && !voudon(s)) p.ghostVote = false
  }
  const enough = n >= need && n > 0, result = !enough ? 'low' : n > d.top ? 'block' : n === d.top ? 'tie' : 'low'
  if (result === 'block') { d.block = who; d.top = n; d.tie = false }
  if (result === 'tie') { d.block = null; d.tie = true }
  d.votes.push({ by, who, votes, n, need, result })
  note(s, 'vote', { pid: who, by, votes: [...votes] })
  d.current = null
  log(s, L(`${nameOf(s, who)}: ${n} Stimmen (nötig: ${need}).`, `${nameOf(s, who)}: ${n} votes (needed: ${need}).`), false)
}
export function execute(s, pid) {
  s.day.over = true; s.day.current = null; s.day.block = null
  s.day.executed = pid
  const t = P(s, pid)
  log(s, L(`${t.name} wird hingerichtet.`, `${t.name} is executed.`), false)
  const goat = s.players.find(p => p.id !== pid && p.align === t.align && hasAbility(s, p, 'scapegoat'))
  if (goat) { enqueue(s, 'scapegoat', { pid, goat: goat.id }); return }
  finishExecution(s, pid)
}
export function finishExecution(s, pid) {
  const t = P(s, pid)
  s.day.executed = pid
  if (!t.alive) return
  const spared = effectOn(s, pid, 'spared') ? 'devilsadvocate' : protection(s, t, 'execution')
  if (spared) { note(s, 'save', { pid, role: t.role, why: spared }); log(s, L(`${t.name} überlebt die Hinrichtung (${roleName(spared)}).`, `${t.name} survives the execution (${roleName(spared)}).`)); return }
  if (t.align === 'good' && holders(s, 'pacifist').length) { enqueue(s, 'pacifist', { pid }); return }
  die(s, pid, 'execution', null)
}

const card = (s, pid, title, sections = []) => { s.show = { pid, title, sections, uid: ++s.uid } }
export const DAY = {
  slayer(s, { by, target }) {
    const p = P(s, by), t = P(s, target), ready = actsAs(p).includes('slayer') && !p.used.slayer
    const real = ready && hasAbility(s, p, 'slayer')
    if (ready) p.used.slayer = true
    log(s, L(`${p.name} schießt als Slayer auf ${t.name}.`, `${p.name} uses the Slayer shot on ${t.name}.`), false)
    if (ready && !real && team(t) === 'demon') s.abnormal.push(by)
    if (real && team(t) === 'demon') attack(s, target, 'ability', by)
    else if (real && shifty(s, t) === 'recluse' && t.alive) { enqueue(s, 'recluseshot', { pid: target, by }); return }
    s.toast = !t.alive && t.diedAt?.n === s.n ? L(`${t.name} stirbt!`, `${t.name} dies!`) : L('Nichts passiert.', 'Nothing happens.')
  },
  gunslinger(s, { by, target }) { P(s, by).mem.shotDay = s.n; if (hasAbility(s, P(s, by), 'gunslinger')) attack(s, target, 'ability', by) },
  juggler(s, { by, guesses }) {
    const p = P(s, by)
    p.mem.juggle = guesses.map(g => ({ ...g, ok: P(s, g.pid).role === g.role }))
    log(s, L(`${p.name} tippt: ${guesses.map(g => `${nameOf(s, g.pid)} = ${roleName(g.role)}`).join(', ')}.`, `${p.name} guesses: ${guesses.map(g => `${nameOf(s, g.pid)} = ${roleName(g.role)}`).join(', ')}.`), false)
  },
  gossip(s, { by, text, truth }) { P(s, by).mem.gossip = { n: s.n, truth: !!truth, text }; log(s, L(`Gossip ${P(s, by).name}: „${text || '…'}“ (${truth ? 'wahr' : 'falsch'})`, `Gossip ${P(s, by).name}: “${text || '…'}” (${truth ? 'true' : 'false'})`)) },
  savant(s, { by, lines }) {
    const p = P(s, by); p.mem.savantDay = s.n
    s.info.push({ n: s.n, pid: by, role: 'savant', ok: !p.believed })
    card(s, by, L('Eine Aussage ist wahr, eine ist falsch', 'One statement is true, one is false'), lines.map(t => ({ label: t })))
    log(s, L(`Savant ${p.name}: ${lines.map(l => l.de).join(' | ')}`, `Savant ${p.name}: ${lines.map(l => l.en).join(' | ')}`))
  },
  artist(s, { by, question, answer }) {
    P(s, by).used.artist = true
    const w = { yes: L('Ja', 'Yes'), no: L('Nein', 'No'), unsure: L('Ich weiß es nicht', 'I don’t know') }[answer]
    card(s, by, w, question ? [{ label: L(question, question) }] : [])
    log(s, L(`Artist fragt: „${question || '…'}“ Antwort: ${w.de}`, `Artist asks: “${question || '…'}” Answer: ${w.en}`))
  },
  fisherman(s, { by, text }) { P(s, by).used.fisherman = true; card(s, by, text, []); log(s, L(`Rat an ${nameOf(s, by)}: ${text.de}`, `Advice for ${nameOf(s, by)}: ${text.en}`)) },
  amnesiac(s, { by, heat }) {
    const w = { cold: L('Kalt', 'Cold'), warm: L('Warm', 'Warm'), hot: L('Heiß', 'Hot'), bingo: L('Bingo', 'Bingo') }[heat]
    P(s, by).mem.guessDay = s.n; card(s, by, w, []); log(s, L(`Amnesiac rät: ${w.de}`, `Amnesiac guess: ${w.en}`))
  },
  damsel(s, { by, target }) {
    const p = P(s, by), t = P(s, target)
    log(s, L(`${p.name} hält ${t.name} für die Damsel.`, `${p.name} guesses that ${t.name} is the Damsel.`), false)
    if (team(p) !== 'minion' || s.flags.damselUsed) { s.toast = L('Nichts passiert.', 'Nothing happens.'); return }
    s.flags.damselUsed = true
    if (hasAbility(s, t, 'damsel')) forceWin(s, t.align === 'good' ? 'evil' : 'good', 'damsel', L('Die Damsel wurde erraten.', 'The Damsel was guessed.'))
    else s.toast = L('Nichts passiert.', 'Nothing happens.')
  },
  puzzlemaster(s, { by, target }) {
    const p = P(s, by); p.used.puzzlemaster = true
    const right = p.mem.puzzle === target && hasAbility(s, p, 'puzzlemaster'), d = demonOf(s)
    const x = right ? d : pick(s, 'puz' + s.n, alive(s).filter(q => q.id !== d?.id && q.id !== by))
    s.info.push({ n: s.n, pid: by, role: 'puzzlemaster', ok: right })
    card(s, by, L('Das ist der Dämon', 'This is the Demon'), [{ players: [x.id] }])
    log(s, L(`Puzzlemaster rät ${nameOf(s, target)}: ${right ? 'richtig' : 'falsch'}. Gezeigt: ${x.name}.`, `Puzzlemaster guesses ${nameOf(s, target)}: ${right ? 'right' : 'wrong'}. Shown: ${x.name}.`))
  },
  madness(s, { target }) { log(s, L(`${nameOf(s, target)} hat den Wahnsinn gebrochen.`, `${nameOf(s, target)} broke madness.`), false); execute(s, target) },
  exile(s, { target }) { const t = P(s, target); log(s, L(`${t.name} wird verbannt.`, `${t.name} is exiled.`), false); if (t.alive) { t.alive = false; t.ghostVote = true; t.diedAt = { n: s.n, phase: s.phase, by: 'exile' } } },
}
/** Day abilities that can be used right now, one entry per player. */
export function dayOptions(s) {
  const out = []
  for (const p of s.players) if (p.alive) for (const r of actsAs(p)) {
    const ok = {
      slayer: !p.used.slayer, juggler: !p.mem.juggle && (p.since === s.n || s.n === 1 || p.gained === 'juggler'), gossip: p.mem.gossip?.n !== s.n, savant: p.mem.savantDay !== s.n, artist: !p.used.artist,
      fisherman: !p.used.fisherman, amnesiac: p.mem.guessDay !== s.n, puzzlemaster: !p.used.puzzlemaster, gunslinger: p.mem.shotDay !== s.n && s.day.votes.length > 0,
    }[r]
    if (ok) out.push({ kind: r, by: p.id })
  }
  return out
}

/** End-of-day win conditions, checked before night falls. */
export function dusk(s) {
  const d = s.day, living = core(s).filter(p => p.alive)
  if (s.flags.mastermind === s.n) {
    if (d.executed) { const t = P(s, d.executed); forceWin(s, t.align === 'good' ? 'evil' : 'good', 'mastermind', L(`Mastermind: ${t.name} wurde hingerichtet, das Team verliert.`, `Mastermind: ${t.name} was executed, their team loses.`)) }
    else forceWin(s, 'good', 'mastermind', L('Der Dämon ist tot und niemand wurde hingerichtet.', 'The Demon is dead and nobody was executed.'))
    return
  }
  if (!d.executed) {
    const v = holders(s, 'vortox')[0], m = holders(s, 'mayor')[0]
    if (v) forceWin(s, 'evil', 'vortox', L('Vortox: Niemand wurde hingerichtet.', 'Vortox: nobody was executed.'))
    else if (m && living.length === 3) forceWin(s, m.align, 'mayor', L('Mayor: Drei Lebende und keine Hinrichtung.', 'Mayor: three alive and no execution.'))
  }
}
export { statements, addEffect, R }
