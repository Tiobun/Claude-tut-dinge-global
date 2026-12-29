// Nominations, votes, executions and public day abilities.
import { R } from './roles.js'
import { demonOf, statements } from './balance.js'
import {
  L, P, actsAs, addEffect, alive, aliveNeighbours, changeRole, fabled, impaired, tell, attack, core, die, effectActive, enqueue, forceWin, hasAbility, holders, log, nameOf, note, pick,
  protection, roleName, seemsAlive, shifty, team, threshold,
} from './core.js'

export const newDay = () => ({ nominators: [], nominated: [], voters: [], roles: {}, votes: [], block: null, top: 0, tie: false, executed: null, executedDied: null, over: false, died: false, current: null, acts: [] })
const effectOn = (s, id, type) => s.effects.find(e => e.type === type && e.target === id && effectActive(s, e))

export const voudon = s => holders(s, 'voudon')[0]
export const needed = s => voudon(s) ? 1 : threshold(s)
export function canVote(s, p) {
  if (voudon(s)) return p.role === 'voudon' || !seemsAlive(p)
  return seemsAlive(p) || p.ghostVote || !!p.mem?.banshee
}
/** Who may still nominate today. A dead Banshee and the last victim of a riot are exceptions. */
export function canNominate(s, p) {
  if (s.day.riot) return s.day.riot === p.id
  const n = s.day.nominators.filter(x => x === p.id).length
  if (!seemsAlive(p)) return !!p.mem?.banshee && n < 2
  return n < 1 && !(p.role === 'golem' && p.used.golem)
}
/** On day 3 the Minions become Riot and nominations kill at once. */
export const rioting = s => s.phase === 'day' && s.n >= 3 && holders(s, 'riot').length > 0
export const secretVote = s => holders(s, 'organgrinder').length > 0
export const mustVote = (s, votes) => s.players.filter(seemsAlive).length >= 5 ? s.players.filter(p => seemsAlive(p) && hasAbility(s, p, 'zealot') && !votes.includes(p.id)) : []
export const voteWeight = (s, id) => (effectOn(s, id, 'vote3') ? 3 : 1) * (effectOn(s, id, 'voteneg') ? -1 : 1) * (P(s, id)?.mem?.banshee && !P(s, id).alive ? 2 : 1)
export const tally = (s, votes) => votes.reduce((n, id) => n + voteWeight(s, id), 0)
export const curse = (s, id) => effectOn(s, id, 'witch')
export const madness = s => s.effects.filter(e => e.type === 'mad' && effectActive(s, e))

export function nominate(s, { by, who }) {
  const d = s.day, a = P(s, by), t = P(s, who), aliveCount = core(s).filter(p => p.alive).length
  d.nominators.push(by); d.nominated.push(who); d.roles[by] = a.role
  d.current = { by, who }; d.riot = null
  log(s, L(`${a.name} nominiert ${t.name}.`, `${a.name} nominates ${t.name}.`), false)
  if (rioting(s) && t.alive) {
    d.current = null
    attack(s, who, 'ability', null)
    if (P(s, who).alive) s.toast = L(`${t.name} überlebt. Jetzt muss ${t.name} nominieren.`, `${t.name} survives. Now ${t.name} must nominate.`)
    else s.toast = L(`${t.name} stirbt und muss sofort nominieren.`, `${t.name} dies and must nominate at once.`)
    d.riot = who
    return
  }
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
    if (!seemsAlive(p) && !voudon(s) && !p.mem?.banshee) p.ghostVote = false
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
  // Fearmonger: their own nominee, executed, loses the game for that team.
  const last = [...s.day.votes].reverse().find(v => v.who === pid), fear = last && P(s, last.by)
  if (fear && fear.mem.fear === pid && hasAbility(s, fear, 'fearmonger')) forceWin(s, t.align === 'good' ? 'evil' : 'good', 'fear', L(`Fearmonger: ${t.name} wurde hingerichtet, das Team verliert.`, `Fearmonger: ${t.name} was executed, their team loses.`))
  log(s, L(`${t.name} wird hingerichtet.`, `${t.name} is executed.`), false)
  const goat = s.players.find(p => p.id !== pid && p.align === t.align && hasAbility(s, p, 'scapegoat'))
  if (goat) { enqueue(s, 'scapegoat', { pid, goat: goat.id }); return }
  finishExecution(s, pid)
}
export function finishExecution(s, pid) {
  const t = P(s, pid)
  s.day.executed = pid
  if (!t.alive) return
  const mine = [...s.day.votes].reverse().find(v => v.who === pid), onlyEvil = holders(s, 'legion').length && mine?.votes.length && mine.votes.every(id => P(s, id)?.align === 'evil')
  const spared = onlyEvil ? 'legion' : effectOn(s, pid, 'spared') ? 'devilsadvocate' : protection(s, t, 'execution')
  if (spared) { note(s, 'save', { pid, role: t.role, why: spared }); log(s, L(`${t.name} überlebt die Hinrichtung (${roleName(spared)}).`, `${t.name} survives the execution (${roleName(spared)}).`)); return }
  if (t.align === 'good' && holders(s, 'pacifist').length) { enqueue(s, 'pacifist', { pid }); return }
  if (hasAbility(s, t, 'psychopath') && !t.sitter) { enqueue(s, 'roshambo', { pid }); return }
  const goblin = t.mem.goblin === s.n && hasAbility(s, t, 'goblin'), kin = holders(s, 'grandmother').find(g => g.mem.grandchild === pid), big = holders(s, 'leviathan').length > 0
  if (t.align === 'good' && big) s.flags.levi = (s.flags.levi ?? 0) + 1
  die(s, pid, 'execution', null)
  if (goblin && !t.alive) forceWin(s, t.align, 'goblin', L(`${t.name} war der Goblin.`, `${t.name} was the Goblin.`))
  if (s.flags.levi > 1 && big) forceWin(s, 'evil', 'leviathan', L('Leviathan: Mehr als ein Guter wurde hingerichtet.', 'Leviathan: more than one good player was executed.'))
  if (kin && !t.alive && (big || holders(s, 'riot').length)) forceWin(s, 'evil', 'grandchild', L('Das Enkelkind wurde hingerichtet.', 'The grandchild was executed.'))
}

const card = (s, pid, title, sections = []) => { s.show = { pid, title, sections, uid: ++s.uid } }
export const DAY = {
  slayer(s, { by, target }) {
    const p = P(s, by), t = P(s, target), ready = actsAs(p).includes('slayer') && !p.used.slayer
    const real = ready && hasAbility(s, p, 'slayer')
    if (ready) p.used.slayer = true
    log(s, L(`${p.name} schießt als Slayer auf ${t.name}.`, `${p.name} uses the Slayer shot on ${t.name}.`), false)
    if (ready && !real && team(t) === 'demon') s.abnormal.push(by)
    const leech = real && s.players.find(x => x.alive && x.mem.host === target && hasAbility(s, x, 'lleech'))
    if (real && (team(t) === 'demon' || leech)) attack(s, target, 'ability', by)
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
    const rest = s.players.filter(q => q.id !== d?.id && q.id !== by), living = rest.filter(q => q.alive)
    // Without a Demon at the table (Atheist, Summoner) nobody is right, so show anyone.
    const x = (right && d) || pick(s, 'puz' + s.n, living.length ? living : rest)
    s.info.push({ n: s.n, pid: by, role: 'puzzlemaster', ok: right })
    card(s, by, L('Das ist der Dämon', 'This is the Demon'), [{ players: [x.id] }])
    log(s, L(`Puzzlemaster rät ${nameOf(s, target)}: ${right ? 'richtig' : 'falsch'}. Gezeigt: ${x.name}.`, `Puzzlemaster guesses ${nameOf(s, target)}: ${right ? 'right' : 'wrong'}. Shown: ${x.name}.`))
  },
  madness(s, { target }) { log(s, L(`${nameOf(s, target)} hat den Wahnsinn gebrochen.`, `${nameOf(s, target)} broke madness.`), false); execute(s, target) },
  alsaahir(s, { by, d, ms = [] }) {
    const p = P(s, by), same = (a, tm) => { const real = core(s).filter(x => x.alive && team(x) === tm).map(x => x.id); return real.length === new Set(a).size && real.every(x => a.includes(x)) }
    p.mem.alsa = s.n
    const right = same([d], 'demon') && same(ms, 'minion')
    log(s, L(`${p.name} (Alsaahir) rät: Dämon ${nameOf(s, d)}, Schergen ${ms.map(x => nameOf(s, x)).join(', ') || '–'}.`, `${p.name} (Alsaahir) guesses: Demon ${nameOf(s, d)}, Minions ${ms.map(x => nameOf(s, x)).join(', ') || '–'}.`), false)
    if (right && hasAbility(s, p, 'alsaahir')) forceWin(s, p.align, 'alsaahir', L('Der Alsaahir hat alle Bösen richtig benannt.', 'The Alsaahir named every evil player correctly.'))
    else s.toast = L('Nichts passiert.', 'Nothing happens.')
  },
  cultleader(s, { by, ok }) {
    const p = P(s, by); p.mem.cult = s.n
    log(s, L(`${p.name} ruft zum Kult auf: ${ok ? 'alle Guten treten bei' : 'nicht alle treten bei'}.`, `${p.name} calls for a cult: ${ok ? 'all good players join' : 'not everyone joins'}.`), false)
    if (ok && hasAbility(s, p, 'cultleader')) forceWin(s, p.align, 'cult', L('Alle Guten sind dem Kult beigetreten.', 'All good players joined the cult.'))
    else s.toast = L('Nichts passiert.', 'Nothing happens.')
  },
  mezepheles(s, { by, target }) { const p = P(s, by), t = P(s, target); if (t.align !== 'good') { s.toast = L('Nur Gute zählen.', 'Only good players count.'); return } p.mem.prey = target; log(s, L(`${t.name} hat das Wort des Mezepheles gesagt.`, `${t.name} said the word of the Mezepheles.`)) },
  harpy(s, { target }) { log(s, L(`${nameOf(s, target)} stirbt, weil der Wahnsinn der Harpy gebrochen wurde.`, `${nameOf(s, target)} dies because the Harpy’s madness was broken.`)); attack(s, target, 'ability', null) },
  psychopath(s, { by, target }) { P(s, by).mem.psycho = s.n; log(s, L(`${nameOf(s, by)} tötet öffentlich ${nameOf(s, target)}.`, `${nameOf(s, by)} publicly kills ${nameOf(s, target)}.`), false); if (hasAbility(s, P(s, by), 'psychopath')) attack(s, target, 'ability', by) },
  goblin(s, { by }) { P(s, by).mem.goblin = s.n; log(s, L(`${nameOf(s, by)} gibt sich als Goblin aus.`, `${nameOf(s, by)} claims to be the Goblin.`), false) },
  vizier(s, { by }) { const v = s.day.votes[s.day.votes.length - 1]; if (!v || !hasAbility(s, P(s, by), 'vizier')) return; log(s, L('Der Vizier erzwingt die Hinrichtung.', 'The Vizier forces the execution.'), false); execute(s, v.who) },
  gangster(s, { by, target }) { P(s, by).mem.gang = s.n; if (hasAbility(s, P(s, by), 'gangster')) attack(s, target, 'ability', by) },
  cacklejack(s, { by, target }) { P(s, by).mem.cackle = { n: s.n, t: target } },
  gnome(s, { by }) { const p = P(s, by), i = s.day.nominated.lastIndexOf(p.mem.amigo), t = s.day.nominators[i]; p.mem.gnomed = s.n; if (t && hasAbility(s, p, 'gnome')) attack(s, t, 'ability', by) },
  storyteller(s) { if (s.flags.atheist) forceWin(s, 'good', 'atheist', L('Der Spielleiter wurde hingerichtet, und der Atheist hatte recht: Es gab nie einen Dämon.', 'The Storyteller was executed and the Atheist was right: there never was a Demon.')); else forceWin(s, 'evil', 'atheist', L('Der Spielleiter wurde hingerichtet, aber es gab Böse im Spiel.', 'The Storyteller was executed, but there was evil in play.')) },
  // Fabled
  doomsayer(s, { by, target }) { const p = P(s, by), t = P(s, target); p.mem.doom = true; if (p.align !== t.align) { s.toast = L('Es muss jemand aus dem eigenen Team sein. Wähle selbst, wer stirbt.', 'It must be someone on their own team. Choose who dies yourself.'); p.mem.doom = false; return } log(s, L(`Doomsayer: ${p.name} ruft, ${t.name} stirbt.`, `Doomsayer: ${p.name} calls, ${t.name} dies.`), false); attack(s, target, 'ability', null) },
  duchess(s, { a, b, c }) { s.flags.duchess = { n: s.n, who: [a, b, c] } },
  fiddler(s, { side }) { s.flags.fiddler = true; forceWin(s, side, 'fiddler', L('Der Fiddler: Die Mehrheit hat entschieden.', 'The Fiddler: the majority has decided.')) },
  exile(s, { target }) { const t = P(s, target); log(s, L(`${t.name} wird verbannt.`, `${t.name} is exiled.`), false); if (t.alive) { t.alive = false; t.ghostVote = true; t.diedAt = { n: s.n, phase: s.phase, by: 'exile' } } },
}
/** Day abilities that can be used right now, one entry per player. */
export function dayOptions(s) {
  const out = []
  const voted = s.day.votes[s.day.votes.length - 1]
  for (const p of s.st ? [...s.players, s.st] : s.players) if (p.alive) for (const r of new Set(actsAs(p))) {
    const ok = {
      slayer: !p.used.slayer, juggler: !p.mem.juggle && (p.since === s.n || s.n === 1 || p.gained === 'juggler'), gossip: p.mem.gossip?.n !== s.n, savant: p.mem.savantDay !== s.n, artist: !p.used.artist,
      fisherman: !p.used.fisherman, amnesiac: p.mem.guessDay !== s.n, puzzlemaster: !p.used.puzzlemaster, gunslinger: p.mem.shotDay !== s.n && s.day.votes.length > 0,
      alsaahir: p.mem.alsa !== s.n, cultleader: p.mem.cult !== s.n, mezepheles: !!p.mem.word && !p.mem.prey, psychopath: p.mem.psycho !== s.n && !s.day.nominators.length && !s.day.over,
      goblin: s.day.nominated.includes(p.id) && p.mem.goblin !== s.n && !s.day.over, vizier: !s.day.over && !!voted && voted.result !== 'low' && voted.votes.some(id => P(s, id)?.align === 'good'),
      gangster: p.mem.gang !== s.n, cacklejack: p.mem.cackle?.n !== s.n, gnome: p.mem.gnomed !== s.n && s.day.nominated.includes(p.mem.amigo),
    }[r]
    if (ok) out.push({ kind: r, by: p.id })
  }
  return out
}

/** End-of-day win conditions, checked before night falls. */
export function dusk(s) {
  // Princess: her first day, her nominee, an execution. Then the Demon does not kill tonight.
  const v0 = [...s.day.votes].reverse().find(v => v.who === s.day.executed), pr = v0 && P(s, v0.by)
  if (pr) { const own = hasAbility(s, pr, 'princess') && (pr.role === 'princess' ? pr.since : pr.mem.gainedOn) === s.n; if (own || (pr.role === 'cannibal' && s.day.executedDied?.role === 'princess' && !impaired(s, pr.id))) s.flags.princess = s.n + 1 }
  const d = s.day, living = core(s).filter(p => p.alive)
  if (s.flags.mastermind === s.n) {
    if (d.executed) { const t = P(s, d.executed); forceWin(s, t.align === 'good' ? 'evil' : 'good', 'mastermind', L(`Mastermind: ${t.name} wurde hingerichtet, das Team verliert.`, `Mastermind: ${t.name} was executed, their team loses.`)) }
    else forceWin(s, 'good', 'mastermind', L('Der Dämon ist tot und niemand wurde hingerichtet.', 'The Demon is dead and nobody was executed.'))
    return
  }
  if (!d.executed) {
    const v = holders(s, 'vortox')[0], m = holders(s, 'mayor')[0]
    if (v) forceWin(s, 'evil', 'vortox', L('Vortox: Niemand wurde hingerichtet.', 'Vortox: nobody was executed.'))
    else if (m && s.n >= 5 && holders(s, 'leviathan').length) { forceWin(s, m.align, 'mayor', L('Mayor und Leviathan leben an Tag 5, niemand wurde hingerichtet.', 'Mayor and Leviathan are alive on day 5 and nobody was executed.')); return }
    else if (m && living.length === 3) forceWin(s, m.align, 'mayor', L('Mayor: Drei Lebende und keine Hinrichtung.', 'Mayor: three alive and no execution.'))
  }
}
/** Leviathan wins when day 5 ends. Checked last, so every other result of the day comes first. */
export const lateDusk = s => { if (s.n >= 5 && holders(s, 'leviathan').length && !s.flags.force) forceWin(s, 'evil', 'leviathan', L('Leviathan: Tag 5 ist vorbei.', 'Leviathan: day 5 is over.')) }
/** What changes at sunrise: riot, the Ferryman's last votes. */
export function sunrise(s) {
  if (s.n >= 3 && holders(s, 'riot').length) {
    for (const p of core(s)) if (p.alive && team(p) === 'minion') changeRole(s, p.id, 'riot', { align: 'evil', quiet: true })
    s.queue.push({ type: 'announce', role: 'riot', uid: ++s.uid, text: L('Der Aufstand beginnt! Wer nominiert wird, stirbt sofort und muss selbst nominieren.', 'The riot begins! Whoever is nominated dies at once and must nominate next.') })
  }
  if (fabled(s, 'ferryman') && !s.flags.ferry && core(s).filter(seemsAlive).length <= 3) { s.flags.ferry = true; for (const p of s.players) p.ghostVote = true; s.queue.push({ type: 'announce', role: 'ferryman', uid: ++s.uid, text: L('Letzter Tag: Alle Toten haben wieder eine Stimme.', 'Final day: all dead players have their vote back.') }) }
}
/** Duchess: each visitor learns the count of evil visitors, one of them a wrong one. */
export function duchessNight(s) {
  const d = s.flags.duchess
  if (d?.n !== s.n - 1) return
  const n = d.who.filter(id => P(s, id)?.align === 'evil').length, liar = pick(s, 'duch' + s.n, d.who)
  for (const id of d.who) if (P(s, id)) { const x = id === liar ? (n + 1 + Math.floor(s.n % 3)) % 4 === n ? (n + 1) % 4 : (n + 1 + Math.floor(s.n % 3)) % 4 : n; tell(s, id, L(`Duchess: ${x} der Besucher ${x === 1 ? 'ist' : 'sind'} böse.`, `Duchess: ${x} of the visitors ${x === 1 ? 'is' : 'are'} evil.`), 'duchess') }
  s.flags.duchess = null
}
export { statements, addEffect, R }
