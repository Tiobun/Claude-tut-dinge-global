// Night actions of the Carousel characters. Gets its helpers from night.js to avoid an import circle.
import { R } from './roles.js'
import { S, ofTeam } from './scripts.js'
import { decide, demonOf, lean, victim } from './balance.js'
import { baseCounts } from './setup.js'
import {
  ALCH_SKIP, L, P, addEffect, aliveNeighbours, anyWorld, attack, changeRole, core, die, fabled, gain, hasAbility, holders, impaired,
  inPlay, log, nameOf, notInPlay, ownsRole, pick, roleName, seemsAlive, settle, shuffle, team, tell, turnTo, wAlign, wTeam, worlds,
} from './core.js'

export const PHRASES = [L('Das kann kein Zufall sein', 'That cannot be a coincidence'), L('Ich habe da so ein Gefühl', 'I have a feeling about this'), L('Hört mir doch mal zu', 'Please just listen to me'), L('Am Ende wird alles gut', 'It will all work out in the end'), L('Da stimmt etwas nicht', 'Something is not right here')]
export const WORDS = [L('Laterne', 'Lantern'), L('Gewitter', 'Thunder'), L('Suppe', 'Soup'), L('Schlüssel', 'Key'), L('Nachbar', 'Neighbour'), L('Mitternacht', 'Midnight'), L('Kerze', 'Candle')]
/** The Demon must not get these from the Boffin: rule exceptions, or abilities that only matter in setup. */
const NO_GIFT = ['drunk', 'heretic', 'ogre', 'politician', 'huntsman', 'damsel', 'atheist', 'choirboy', 'king', 'bountyhunter', 'magician', 'poppygrower', 'lunatic', 'marionette', 'alchemist', 'hermit', 'plaguedoctor']
/** Minion abilities that a player receives instead of the Storyteller when the Plague Doctor dies. */
const TO_PLAYER = ['boomdandy', 'eviltwin', 'fearmonger', 'goblin', 'marionette', 'scarletwoman', 'spy', 'wraith']
const NO_PLAGUE = ['baron', 'xaan', 'summoner', 'marionette', 'boffin', 'wizard', 'organgrinder', 'psychopath']

export function more({ player, role, choice, yes, no, LB, range, uniq, ids, playersInfo, kill, demonNote, infoOnce, revive, bluffs, TEAM }) {
  const side = [{ v: 'good', text: L('Gut', 'Good') }, { v: 'evil', text: L('Böse', 'Evil') }]
  /** Info out of a short list of labelled answers. */
  const optionInfo = (s, c, options, trues) => {
    const t = uniq(trues), d = decide(s, c.key, { trues: t, falses: options.map(o => o.v).filter(v => !t.includes(v)), real: c.real, mustLie: c.lie }), txt = lang => t.map(v => options.find(o => o.v === v).text[lang]).join(' / ') || '–'
    return { kind: 'option', options, suggest: d.v, why: d.why, isTrue: v => t.includes(v), truth: L(txt('de'), txt('en')) }
  }
  const all = (s, c) => c.lie ? [{}] : worlds(s)
  const text = (s, key, list) => { const x = pick(s, key, list); return { kind: 'text', suggest: x.de, isTrue: () => null, options: list } }
  const canDie = s => s.players.filter(x => x.alive)
  const stKill = (s, key, id = 'v', o = {}) => { const v = victim(s, key, canDie(s).filter(x => x.align === 'good')); return player(id, LB.victim, { st: true, optional: true, dim: x => !x.alive, suggest: v.v, ...o }) }

  const NIGHT = {
    // ---------- Townsfolk ----------
    steward: { ...infoOnce('steward'), build: (s, p, c) => ({ do: L('Zeig einen guten Spieler.', 'Show a good player.'), info: () => {
      const o = s.players.filter(x => x.id !== p.id), g = o.filter(x => x.align === 'good'), e = o.filter(x => x.align !== 'good')
      return playersInfo(s, c, 1, g.map(x => [x.id]), e.map(x => [x.id]), v => anyWorld(s, w => wAlign(w, P(s, v[0])) === 'good'), null)
    } }) },
    knight: { ...infoOnce('knight'), build: (s, p, c) => ({ do: L('Zeig 2 Spieler, die nicht der Dämon sind.', 'Show 2 players who are not the Demon.'), info: () => {
      const o = shuffle(s, c.key, s.players.filter(x => x.id !== p.id && !x.traveller)), d = o.filter(x => team(x) === 'demon'), r = o.filter(x => team(x) !== 'demon'), e = r.find(x => x.align === 'evil') ?? r[1], g = r.filter(x => x !== e)
      return playersInfo(s, c, 2, g.length > 1 ? [ids([g[0], g[1]]), ids([e, g[0]])] : e && g[0] ? [ids([e, g[0]])] : [], d.length ? [ids([d[0], r[0] ?? d[1]]), ids([r[1] ?? d[1] ?? r[0], d[0]])].filter(x => new Set(x).size === 2) : [], v => anyWorld(s, w => v.every(id => wTeam(w, P(s, id)) !== 'demon')), L(`Dämon: ${d.map(x => x.name).join(', ') || '–'}`, `Demon: ${d.map(x => x.name).join(', ') || '–'}`))
    } }) },
    shugenja: { ...infoOnce('shugenja'), build: (s, p, c) => ({ do: L('Zeig, in welcher Richtung der nächste Böse sitzt. Bei gleicher Entfernung entscheidest du.', 'Show in which direction the closest evil player sits. If equal, you decide.'), info: () => {
      const n = s.players.length, i = s.players.indexOf(P(s, p.id)), far = (w, dir) => { for (let k = 1; k < n; k++) if (wAlign(w, s.players[(i + dir * k + n * k) % n]) === 'evil') return k; return 99 }
      return optionInfo(s, c, [{ v: 'cw', text: L('Im Uhrzeigersinn', 'Clockwise') }, { v: 'ccw', text: L('Gegen den Uhrzeigersinn', 'Anti-clockwise') }], all(s, c).flatMap(w => { const a = far(w, 1), b = far(w, -1); return a === 99 && b === 99 ? [] : a < b ? ['cw'] : a > b ? ['ccw'] : ['cw', 'ccw'] }))
    } }) },
    bountyhunter: { when: (s, p) => !p.mem.quarry || !P(s, p.mem.quarry)?.alive, build: (s, p, c) => ({ do: L('Zeig einen Bösen.', 'Show an evil player.'), info: () => {
      const seen = p.mem.quarries ?? [], o = s.players.filter(x => x.id !== p.id && x.alive), e = o.filter(x => x.align === 'evil'), fresh = e.filter(x => !seen.includes(x.id)), soft = (fresh.length ? fresh : e).filter(x => team(x) !== 'demon')
      return playersInfo(s, c, 1, (soft.length && lean(s).v > -0.4 ? soft : fresh.length ? fresh : e).map(x => [x.id]), o.filter(x => x.align === 'good').map(x => [x.id]), v => anyWorld(s, w => wAlign(w, P(s, v[0])) === 'evil'), L(e.map(x => x.name).join(', ') || '–', e.map(x => x.name).join(', ') || '–'))
    }, resolve: (a, r, v) => { p.mem.quarry = v[0]; (p.mem.quarries ??= []).push(v[0]) } }) },
    general: { build: (s, p, c) => ({ do: L('Zeig, wer nach deiner Einschätzung gewinnt.', 'Show who you think is winning.'), info: () => { const v = lean(s).v; return optionInfo(s, c, [...side, { v: 'none', text: L('Keiner von beiden', 'Neither') }], [v > 0.2 ? 'good' : v < -0.2 ? 'evil' : 'none']) } }) },
    preacher: { build: (s, p) => ({
      do: L('Wählt einen Spieler. Ein Scherge erfährt es und verliert seine Fähigkeit.', 'Chooses a player. A Minion learns this and loses their ability.'), acts: true, inputs: () => [player('t', LB.player)],
      resolve: (a, real) => {
        const t = P(s, a.t)
        if (!real || !(team(t) === 'minion' || R[t.role].team === 'minion')) return
        addEffect(s, { type: 'muted', target: t.id, source: p.id, role: 'preacher', tied: 'alive' })
        if (!t.believed) tell(s, t.id, L('Der Preacher hat dich gewählt. Du hast keine Fähigkeit.', 'The Preacher chose you. You have no ability.'), 'preacher')
      },
    }) },
    villageidiot: { build: (s, p, c) => ({ do: L('Wählt einen Spieler und erfährt sein Team.', 'Chooses a player and learns their team.'), inputs: () => [player('t', LB.player)], info: a => a.t ? optionInfo(s, { ...c, key: c.key + a.t }, side, all(s, c).map(w => wAlign(w, P(s, a.t)))) : null }) },
    king: { build: (s, p, c) => {
      const d = demonOf(s)
      if (!p.mem['done:king'] && c.real && d?.alive) return { do: L('Weck den Dämon und zeig ihm den King.', 'Wake the Demon and show them the King.'), mark: 'done:king', then: true, wake: false, wakes: [d.id], card: () => ({ title: L('Das ist der King', 'This is the King'), sections: [{ players: [p.id], roles: ['king'] }] }) }
      const dead = s.players.filter(x => !seemsAlive(x)).length, live = s.players.length - dead, early = [...holders(s, 'leviathan'), ...holders(s, 'riot')].length > 0
      if (s.n === 1 || !(dead >= live || (early && dead))) return { skip: true }
      return { do: L('Zeig einen lebenden Charakter.', 'Show a living character.'), info: () => {
        const o = s.players.filter(x => x.alive && x.id !== p.id), t = o.map(x => [x.role]), x = decide(s, c.key, { trues: t, falses: notInPlay(s, 'townsfolk', 'outsider', 'minion').map(r => [r]), real: c.real, mustLie: c.lie }), names = uniq(o.map(q => roleName(q.role))).join(', ')
        return { kind: 'roles', n: 1, suggest: x.v, why: x.why, isTrue: v => s.players.some(q => q.alive && q.role === v[0]), truth: L(names, names) }
      } }
    } },
    cultleader: { build: (s, p) => { const nb = aliveNeighbours(s, p.id); return !nb.length ? { skip: true } : {
      do: L('Nimmt das Team eines lebenden Nachbarn an. Du bestimmst, welcher zählt. Ändert sich etwas, sag es ihm.', 'Takes the team of a living neighbour. You decide which one counts. If it changes, let them know.'), acts: true, wake: false,
      inputs: () => [player('t', L('Dieser Nachbar zählt', 'This neighbour counts'), { st: true, only: ids(nb), suggest: (nb.find(x => x.align === 'good') ?? nb[0]).id })],
      resolve: (a, real) => { if (real) turnTo(s, p, P(s, a.t).align, 'cultleader') },
    } } },
    acrobat: { when: s => s.n > 1, build: (s, p) => ({ do: L('Wählt einen Spieler. Ist oder wird er heute betrunken oder vergiftet, stirbt der Acrobat. Die App passt auf.', 'Chooses a player. If they are or become drunk or poisoned tonight, the Acrobat dies. The app keeps watch.'), acts: true, inputs: () => [player('t', LB.player, { dim: x => x.id === p.id })], resolve: (a, real) => { if (real) p.mem.acro = { n: s.n, t: a.t } } }) },
    lycanthrope: { when: s => s.n > 1, build: (s, p) => ({
      do: L(`Wählt einen lebenden Spieler. Ein Guter stirbt und der Dämon tötet heute nicht. ${nameOf(s, p.mem.paw)} wirkt böse.`, `Chooses a living player. A good one dies and the Demon does not kill tonight. ${nameOf(s, p.mem.paw)} seems evil.`), acts: true,
      inputs: () => [player('t', LB.player, { dim: x => !x.alive || x.id === p.id })],
      resolve: (a, real) => { const t = P(s, a.t); if (!real || t.align !== 'good' || t.id === p.mem.paw || !t.alive) return; attack(s, t.id, 'ability', p.id); s.night.noKill = 'lycanthrope' },
    }) },
    engineer: { when: (s, p) => !p.used.engineer, build: (s, p) => {
      const mins = core(s).filter(x => R[x.role].team === 'minion'), d = demonOf(s)
      return { do: L('Darf einmal bestimmen, welche Schergen oder welcher Dämon im Spiel sind.', 'May once choose which Minions or which Demon is in play.'), optional: true, acts: true,
        inputs: a => [choice('k', L('Was wird geändert?', 'What changes?'), [{ v: 'demon', text: L('Dämon', 'Demon') }, { v: 'minion', text: L('Schergen', 'Minions') }]), ...(a.k === 'demon' ? [role('d', TEAM.demon, { teams: ['demon'] })] : a.k === 'minion' ? mins.map((m, i) => role('m' + i, L(`Scherge ${i + 1}`, `Minion ${i + 1}`), { teams: ['minion'], dim: r => ['summoner', 'marionette'].includes(r) })) : [])],
        resolve: (a, real) => {
          p.used.engineer = true
          if (!real || holders(s, 'legion').length) return
          if (a.k === 'demon' && d && d.role !== a.d) changeRole(s, d.id, a.d, { align: 'evil' })
          if (a.k === 'minion') mins.forEach((m, i) => { if (a['m' + i] && m.role !== a['m' + i]) changeRole(s, m.id, a['m' + i], { align: 'evil' }) })
        } }
    } },
    nightwatchman: { when: (s, p) => !p.used.nightwatchman, build: (s, p) => ({ do: L('Darf einmal einen Spieler wählen, der dann weiß, wer der Nightwatchman ist.', 'May once choose a player, who then learns who the Nightwatchman is.'), optional: true, acts: true, inputs: () => [player('t', LB.player, { dim: x => x.id === p.id })],
      resolve: (a, real) => { p.used.nightwatchman = true; if (real) tell(s, a.t, L(`${p.name} ist der Nightwatchman.`, `${p.name} is the Nightwatchman.`), 'nightwatchman') } }) },
    alchemist: { ...infoOnce('alchemist'), when: (s, p) => !p.believed && !p.mem['done:alchemist'], build: (s, p) => ({
      do: L('Du gibst dem Alchemist eine Schergenfähigkeit und zeigst sie ihm.', 'You give the Alchemist a Minion ability and show it to them.'), wake: false,
      inputs: () => [role('r', L('Fähigkeit', 'Ability'), { st: true, teams: ['minion'], dim: r => ALCH_SKIP.includes(r) || inPlay(s, r), suggest: p.gained })],
      card: a => ({ title: L('Du hast diese Schergenfähigkeit', 'You have this Minion ability'), sections: [{ roles: [a.r] }] }),
      resolve: a => { p.gained = a.r; settle(s) },
    }) },
    choirboy: { when: (s, p) => p.mem.choir === s.n, build: (s, p, c) => ({ do: L('Der Dämon hat den King getötet: Zeig dem Choirboy den Dämon.', 'The Demon killed the King: show the Choirboy the Demon.'), info: () => {
      const d = core(s).filter(x => x.alive && team(x) === 'demon'), o = s.players.filter(x => x.alive && x.id !== p.id && team(x) !== 'demon'), n = d.map(x => x.name).join(', ') || '–'
      return playersInfo(s, c, 1, d.map(x => [x.id]), o.map(x => [x.id]), v => anyWorld(s, w => wTeam(w, P(s, v[0])) === 'demon'), L(n, n))
    } }) },
    poppygrower: { special: true, when: s => s.flags.poppy, build: s => {
      const d = demonOf(s), mins = core(s).filter(x => x.alive && team(x) === 'minion' && !x.believed)
      return { do: L('Der Poppy Grower ist tot: Schergen und Dämon lernen sich jetzt kennen.', 'The Poppy Grower is dead: Minions and Demon now learn who each other are.'), wake: false, wakes: ids([d, ...mins].filter(Boolean)), card: () => ({ title: L('Das ist euer Team', 'This is your team'), sections: [...(d ? [{ label: TEAM.demon, players: [d.id] }] : []), ...(mins.length ? [{ label: TEAM.minions, players: ids(mins) }] : [])] }), resolve: () => { s.flags.poppy = false } }
    } },
    atheist: { special: true, when: s => s.flags.atheist && s.n > 1, build: s => ({ do: L('Atheist: Es gibt keine Bösen. Du darfst jemanden sterben lassen, als gäbe es einen Dämon.', 'Atheist: there is no evil. You may let someone die as if there were a Demon.'), wake: false, inputs: () => [stKill(s, 'ath' + s.n)], resolve: a => { if (a.v) attack(s, a.v, 'demon', null) } }) },

    // ---------- Outsiders ----------
    ogre: { ...infoOnce('ogre'), build: (s, p) => ({
      do: L('Wählt einen Spieler und wechselt in dessen Team. Verrate ihm nicht, welches es ist.', 'Chooses a player and joins their team. Do not tell them which it is.'), acts: true,
      inputs: a => [player('t', LB.player, { dim: x => x.id === p.id }), ...(a.t && ownsRole(P(s, a.t), 'recluse') ? [choice('e', L('Gilt der Recluse als böse?', 'Does the Recluse register as evil?'), [{ v: true, text: yes }, { v: false, text: no }], { st: true, suggest: false })] : [])],
      // Whatever impairs the Ogre, the switch itself always happens on the first night.
      resolve: a => { const t = P(s, a.t); if (p.believed) return; turnTo(s, p, a.e || t.role === 'spy' ? 'evil' : t.align, 'ogre', { secret: !a.e }) },
    }) },
    hatter: { special: true, when: s => s.flags.hatter, build: s => {
      const ev = core(s).filter(x => x.alive && x.align === 'evil' && ['minion', 'demon'].includes(team(x)))
      return { do: L('Der Hatter ist tot: Schergen und Dämon dürfen neue Charaktere wählen. Leer lassen heißt: bleibt gleich.', 'The Hatter is dead: Minions and Demon may choose new characters. Leave empty to stay the same.'), optional: true, wake: false, wakes: ids(ev), onSkip: () => { s.flags.hatter = false },
        inputs: () => ev.map(x => role('r' + x.id, L(x.name, x.name), { optional: true, teams: [team(x)], dim: r => ev.some(y => y.role === r) })),
        resolve: a => { s.flags.hatter = false; for (const x of ev) { const r = a['r' + x.id], was = team(x); if (r && r !== x.role && ['demon', 'minion'].includes(R[r].team)) { changeRole(s, x.id, r, { align: 'evil' }); if (was === 'demon') s.night.done[r + ':' + x.id] = true } } } }
    } },
    snitch: { special: true, when: s => s.n === 1 && holders(s, 'snitch').length && core(s).some(x => team(x) === 'minion' && !x.believed), build: s => ({
      do: L('Snitch: Zeig jedem Schergen 3 Charaktere, die nicht im Spiel sind.', 'Snitch: show each Minion 3 characters that are not in play.'), wake: false, wakes: ids(core(s).filter(x => team(x) === 'minion' && !x.believed)),
      info: () => { const b = bluffs(s, 'sn'); return { kind: 'bluffs', n: b.length, players: [], suggest: b, isTrue: v => v.every(r => !inPlay(s, r)), truth: null } },
    }) },

    // ---------- Minions ----------
    mezepheles: { build: (s, p) => !p.mem.word ? { do: L('Gib dem Mezepheles sein geheimes Wort.', 'Give the Mezepheles their secret word.'), info: () => text(s, 'mez' + p.id, WORDS), resolve: (a, r, v) => { p.mem.word = v } }
      : p.mem.prey && !p.used.mezepheles ? { do: L(`${nameOf(s, p.mem.prey)} hat das Wort gesagt und wird böse.`, `${nameOf(s, p.mem.prey)} said the word and turns evil.`), wake: false, acts: true, resolve: (a, real) => { p.used.mezepheles = true; if (real) turnTo(s, P(s, p.mem.prey), 'evil') } } : { skip: true } },
    harpy: { build: (s, p) => ({ do: L('Wählt 2 Spieler: Der erste muss morgen den zweiten für böse erklären.', 'Chooses 2 players: tomorrow the first must claim the second is evil.'), acts: true, inputs: () => [player('t', L('Muss beschuldigen', 'Must accuse')), player('b', L('Wird beschuldigt', 'Is accused'))],
      resolve: (a, real) => { if (real) addEffect(s, { type: 'mad', target: a.t, about: a.b, source: p.id, role: 'harpy', tied: 'alive', dusk: s.n }); tell(s, a.t, L(`Harpy: Erkläre ${nameOf(s, a.b)} morgen für böse, sonst könnt ihr sterben.`, `Harpy: claim that ${nameOf(s, a.b)} is evil tomorrow, or you might die.`), 'harpy') } }) },
    fearmonger: { build: (s, p) => ({ do: L('Wählt einen Spieler. Bei einer neuen Wahl erfahren es morgen alle, aber nicht wen.', 'Chooses a player. If it is a new choice, everyone learns that tomorrow, but not who.'), acts: true, inputs: () => [player('t', LB.player, { suggest: p.mem.fear })],
      resolve: a => { if (p.mem.fear === a.t) return; p.mem.fear = a.t; s.dawnQueue.push({ type: 'announce', pid: p.id, role: 'fearmonger', uid: ++s.uid, text: L('Der Fearmonger hat jemanden gewählt.', 'The Fearmonger has chosen a player.') }) } }) },
    wizard: { when: (s, p) => !p.used.wizard, build: (s, p) => ({ do: L('Darf sich einmal etwas wünschen. Du entscheidest über Preis und Spur und setzt den Wunsch von Hand um.', 'May make one wish. You decide on a price and a clue and carry the wish out by hand.'), optional: true, inputs: () => [choice('ok', L('Wunsch erfüllt?', 'Wish granted?'), [{ v: true, text: yes }, { v: false, text: no }], { st: true, suggest: true })], resolve: () => { p.used.wizard = true } }) },
    xaan: { when: s => s.flags.xaan === s.n, build: (s, p) => ({ do: L(`Es ist Nacht ${s.n}: Alle Dorfbewohner sind bis zur nächsten Dämmerung vergiftet.`, `It is night ${s.n}: all Townsfolk are poisoned until dusk.`), wake: false, acts: true, resolve: (a, real) => { if (real) for (const x of s.players) if (team(x) === 'townsfolk') addEffect(s, { type: 'poison', target: x.id, source: p.id, role: 'xaan', tied: 'alive', dusk: s.n }) } }) },
    wraith: { ...infoOnce('wraith'), build: () => ({ do: L('Darf nachts die Augen öffnen. Weck ihn mit, wenn andere Böse aufwachen, die App erinnert dich.', 'May open their eyes at night. Wake them when other evil players wake, the app reminds you.') }) },
    summoner: { when: (s, p) => !p.used.summoner && (s.n === 1 || s.n >= 3), build: (s, p, c) => {
      if (s.n === 1) return { do: L('Zeig 3 Charaktere, die nicht im Spiel sind.', 'Show 3 characters that are not in play.'), info: () => { const b = bluffs(s); return { kind: 'bluffs', n: b.length, players: [], suggest: b, isTrue: v => v.every(r => !inPlay(s, r)), truth: null } }, resolve: (a, r, v) => { s.bluffs = v } }
      // Official exception: a silenced Summoner still leads to a Demon, chosen by the Storyteller.
      const by = c.broken && ['courtier', 'preacher', 'engineer'].includes(c.broken.role), poppy = holders(s, 'poppygrower').length > 0
      return { do: by ? L('Der Summoner hat keine Fähigkeit: Du beschwörst den Dämon selbst.', 'The Summoner has no ability: you summon the Demon yourself.') : poppy ? L('Der Summoner wählt nur den Dämon. Den Spieler bestimmst du, weil der Poppy Grower lebt.', 'The Summoner only picks the Demon. You pick the player, because the Poppy Grower is alive.') : L('Wählt einen Spieler und einen Dämon: Der Spieler wird zu diesem bösen Dämon.', 'Chooses a player and a Demon: the player becomes that evil Demon.'), acts: true,
        inputs: () => [player('t', LB.player, { st: by || poppy, dim: x => x.id === p.id }), role('r', TEAM.demon, { st: by, teams: ['demon'] })],
        resolve: (a, real) => { p.used.summoner = true; if (real || by) changeRole(s, a.t, R[a.r].team === 'demon' ? a.r : 'imp', { align: 'evil' }) } }
    } },
    organgrinder: { build: (s, p) => ({ do: L('Entscheidet, ob er bis zur nächsten Dämmerung betrunken ist. Dann wird offen abgestimmt.', 'Chooses whether to be drunk until dusk. If so, votes are open.'), inputs: () => [choice('d', L('Betrunken?', 'Drunk?'), [{ v: false, text: no }, { v: true, text: yes }], { suggest: false })], resolve: (a, real) => { if (real && a.d) addEffect(s, { type: 'drunk', target: p.id, source: null, role: 'organgrinder', dusk: s.n }) } }) },
    boffin: { ...infoOnce('boffin'), build: (s, p) => { const c = notInPlay(s, 'townsfolk', 'outsider').filter(r => !NO_GIFT.includes(r)), pow = c.filter(r => R[r].power >= 3 || /[op]/.test(R[r].tags)); return { do: L('Du gibst dem Dämon die Fähigkeit eines guten Charakters, der nicht im Spiel ist. Boffin und Dämon erfahren sie.', 'You give the Demon the ability of a good character not in play. Boffin and Demon both learn it.'), acts: true,
      inputs: () => [role('r', L('Fähigkeit des Dämons', 'The Demon’s ability'), { st: true, teams: ['townsfolk', 'outsider'], dim: r => NO_GIFT.includes(r) || (inPlay(s, r) && r !== 'villageidiot'), suggest: pick(s, 'bof' + p.id, pow.length ? pow : c) ?? 'soldier' })],
      card: a => ({ title: L('Der Dämon hat diese Fähigkeit', 'The Demon has this ability'), sections: [{ roles: [a.r] }] }), resolve: a => { p.mem.boff = a.r; settle(s) } } } },

    // ---------- Demons ----------
    yaggababble: { build: (s, p) => !p.mem.phrase ? { do: L('Gib dem Dämon seinen geheimen Satz.', 'Give the Demon their secret phrase.'), info: () => text(s, 'yag' + p.id, PHRASES), resolve: (a, r, v) => { p.mem.phrase = v }, then: s.n > 1 }
      : s.n === 1 || s.night.exorcised === p.id ? { skip: true } : { do: L(`Der Satz: „${p.mem.phrase}“. Wie oft wurde er heute gesagt? So viele können sterben.`, `The phrase: “${p.mem.phrase}”. How often was it said today? That many players might die.`), wake: false, acts: true,
        inputs: a => [choice('k', L('Wie oft gesagt?', 'Said how often?'), range(0, 4).map(v => ({ v, text: L(String(v), String(v)) })), { st: true, suggest: Math.min(1, s.n) }), ...range(1, a.k ?? 0).map(i => stKill(s, 'yag' + s.n + i, 'v' + i, { label: L('Opfer ' + i, 'Victim ' + i), twice: true }))],
        resolve: (a, real) => { if (real) for (const i of range(1, a.k ?? 0)) if (a['v' + i]) attack(s, a['v' + i], 'demon', p.id) } } },
    lilmonsta: { special: true, when: s => s.off?.includes('lilmonsta') && !s.flags.monstaDead && s.players.some(x => x.alive && R[x.role].team === 'minion'), build: s => {
      const mins = s.players.filter(x => x.alive && R[x.role].team === 'minion'), fix = s.flags.monstaFixed && P(s, s.flags.monstaFixed)?.alive, now = mins.find(x => x.sitter) ?? mins[0]
      return { do: fix ? L('Lil’ Monsta bleibt bei derselben Person. Du bestimmst, ob heute jemand stirbt.', 'Lil’ Monsta stays with the same player. You decide whether someone dies tonight.') : L('Weck die Schergen: Wer passt heute auf Lil’ Monsta auf? Diese Person ist der Dämon.', 'Wake the Minions: who babysits Lil’ Monsta tonight? That player is the Demon.'), wake: false, wakes: ids(mins),
        inputs: () => [...(fix ? [] : [player('t', L('Passt auf', 'Babysits'), { only: ids(mins), suggest: now.id })]), ...(s.n > 1 && !s.night.exorcised ? [stKill(s, 'lil' + s.n)] : [])],
        resolve: a => { if (a.t) for (const x of s.players) x.sitter = x.id === a.t; settle(s); if (a.v) attack(s, a.v, 'demon', s.players.find(x => x.sitter)?.id) } }
    } },
    ojo: { ...kill(), build: (s, p) => ({ do: L('Wählt einen Charakter: Wer ihn hat, stirbt. Ist er nicht im Spiel, bestimmst du das Opfer.', 'Chooses a character: whoever has it dies. If it is not in play, you choose the victim.'), acts: true, note: demonNote(s, p),
      inputs: a => { const h = s.players.filter(x => x.role === a.r); return [role('r', LB.role), ...(a.r && !h.length ? [stKill(s, 'ojo' + s.n)] : h.length > 1 ? [player('h', LB.victim, { st: true, only: ids(h), suggest: h.find(x => x.alive)?.id ?? h[0].id })] : [])] },
      resolve: (a, real) => { if (!real) return; const t = a.h ?? a.v ?? s.players.find(x => x.role === a.r)?.id; if (t) attack(s, t, 'demon', p.id) } }) },
    kazali: { when: (s, p) => s.n === 1 || s.night.exorcised !== p.id, build: (s, p) => {
      if (s.n > 1) return kill().build(s, p)
      const m = baseCounts(core(s).length)[2], sug = shuffle(s, 'kaz', ofTeam(s.script, 'minion').filter(r => !['marionette', 'summoner', 'xaan', 'baron', 'godfather'].includes(r)))
      return { do: L('Der Dämon bestimmt, wer welcher Scherge wird. Diese Spieler werden böse.', 'The Demon chooses who becomes which Minion. Those players turn evil.'), acts: true,
        inputs: () => range(1, m).flatMap(i => [player('t' + i, L('Spieler ' + i, 'Player ' + i), { dim: x => x.id === p.id || x.traveller }), role('r' + i, L('wird zu', 'becomes'), { teams: ['minion'], dim: r => ['marionette', 'summoner'].includes(r), suggest: sug[i - 1] ?? sug[0] })]),
        resolve: (a, real) => { if (real) for (const i of range(1, m)) if (R[a['r' + i]].team === 'minion' && a['t' + i] !== p.id) changeRole(s, a['t' + i], a['r' + i], { align: 'evil' }) } }
    } },
    legion: { special: true, when: s => s.n > 1 && holders(s, 'legion').length && !holders(s, 'legion').some(x => x.id === s.night.exorcised), build: s => ({ do: L('Legion: Du bestimmst, ob heute Nacht jemand stirbt.', 'Legion: you decide whether someone dies tonight.'), wake: false, inputs: () => [player('v', LB.victim, { st: true, optional: true, dim: x => !x.alive, suggest: victim(s, 'leg' + s.n, canDie(s).filter(x => x.align === (core(s).filter(y => y.alive && y.align === 'good').length > 1 ? 'good' : 'evil'))).v ?? canDie(s)[0]?.id })], resolve: a => { if (a.v) attack(s, a.v, 'demon', holders(s, 'legion')[0]?.id) } }) },
    lordoftyphon: kill(),
    lleech: { when: (s, p) => !p.mem.host || (s.n > 1 && s.night.exorcised !== p.id), build: (s, p) => p.mem.host ? kill().build(s, p) : {
      do: L('Wählt einen lebenden Spieler als Wirt: Er ist vergiftet. Der Lleech stirbt nur, wenn der Wirt tot ist.', 'Chooses a living player as host: they are poisoned. The Lleech only dies if the host is dead.'), acts: true, then: s.n > 1,
      inputs: () => [player('t', L('Wirt', 'Host'), { dim: x => !x.alive || x.id === p.id })], resolve: (a, real) => { p.mem.host = a.t; if (real) addEffect(s, { type: 'poison', target: a.t, source: p.id, role: 'lleech', tied: 'alive' }) },
    } },
    alhadikhia: { ...kill(), build: (s, p) => ({
      do: L('Darf 3 Spieler wählen. Nenn sie laut. Weck dann jeden einzeln: Leben oder Tod? Wollen alle leben, sterben alle.', 'May choose 3 players. Name them aloud. Then wake each in turn: live or die? If all choose life, all die.'), optional: true, skipLabel: L('Wählt niemanden', 'Chooses nobody'), acts: true, note: demonNote(s, p),
      inputs: a => range(1, 3).flatMap(i => [player('t' + i, L('Spieler ' + i, 'Player ' + i)), ...(a['t' + i] ? [choice('l' + i, L(`${nameOf(s, a['t' + i])} wählt`, `${nameOf(s, a['t' + i])} chooses`), [{ v: true, text: L('Leben', 'Live') }, { v: false, text: L('Tod', 'Die') }])] : [])]),
      resolve: (a, real) => { if (!real) return; const r = [1, 2, 3], none = r.every(i => a['l' + i]); for (const i of r) { const t = P(s, a['t' + i]); if (a['l' + i] && !none) { if (!t.alive) revive(s, t.id) } else attack(s, t.id, 'demon', p.id) } },
    }) },

    // ---------- Travellers and public characters ----------
    cacklejack: { when: (s, p) => p.mem.cackle?.n === s.n - 1, build: (s, p) => ({ do: L(`Gewählt wurde ${nameOf(s, p.mem.cackle.t)}. Ein anderer Spieler wechselt den Charakter, du bestimmst wer.`, `${nameOf(s, p.mem.cackle.t)} was chosen. A different player changes character, you decide who.`), wake: false, acts: true,
      inputs: a => { const o = s.players.filter(x => x.alive && x.id !== p.mem.cackle.t && x.id !== p.id && team(x) !== 'demon' && !x.traveller), t = pick(s, 'cack' + s.n, o); return [player('t', LB.player, { st: true, dim: x => x.id === p.mem.cackle.t || x.traveller, suggest: t?.id }), role('r', L('wird zu', 'becomes'), { st: true, dim: r => inPlay(s, r), suggest: pick(s, 'cackr' + s.n, notInPlay(s, team(P(s, a.t) ?? t ?? p) === 'minion' ? 'minion' : 'townsfolk')) })] },
      resolve: (a, real) => { p.mem.cackle = null; if (real) changeRole(s, a.t, a.r) } }) },
    stormcatcher: { special: true, when: s => s.n === 1 && fabled(s, 'stormcatcher') && !s.flags.storm, build: s => ({ do: L('Storm Catcher: Nenn laut einen guten Charakter. Ist er im Spiel, zeig den Bösen, wer es ist.', 'Storm Catcher: name a good character aloud. If it is in play, show evil who it is.'), wake: false,
      inputs: () => [role('r', LB.role, { st: true, teams: ['townsfolk', 'outsider'], suggest: pick(s, 'storm', core(s).filter(x => team(x) === 'townsfolk'))?.role ?? ofTeam(s.script, 'townsfolk')[0] })],
      card: a => { const x = s.players.filter(q => q.role === a.r); return x.length ? { title: L('Dieser Spieler stirbt nur durch Hinrichtung', 'This player only dies by execution'), sections: [{ players: ids(x), roles: [a.r] }] } : null }, resolve: a => { s.flags.storm = a.r } }) },
  }
  /** Homebrew characters: the app reminds, the Storyteller does the rest. */
  const brewStep = id => ({ build: s => { const b = R[id], x = s.n === 1 ? b.first : b.other; return x ? { do: x, acts: true, inputs: () => [player('t', L('Betrifft (optional)', 'Affects (optional)'), { optional: true })] } : { skip: true } } })

  const gone = { skip: true }
  const FOLLOW = {
    announce: (s, q) => ({ pid: P(s, q.pid) ? q.pid : null, role: q.role, do: L(`Sag laut: ${q.text.de}`, `Say aloud: ${q.text.en}`), resolve: () => log(s, q.text, false) }),
    farmer: (s, q) => { const c = s.players.filter(x => x.alive && x.align === 'good' && !x.traveller), mild = c.filter(x => team(x) !== 'townsfolk' || R[x.role].power <= 2)
      return !c.length ? gone : { pid: q.pid, do: L('Der Farmer ist nachts gestorben. Welcher Gute wird zum Farmer?', 'The Farmer died at night. Which good player becomes the Farmer?'), inputs: () => [player('t', LB.player, { st: true, dim: x => !x.alive || x.align !== 'good', suggest: pick(s, 'farm' + s.n, mild.length ? mild : c).id })], resolve: a => changeRole(s, a.t, 'farmer') } },
    plaguedoctor: (s, q) => { const c = notInPlay(s, 'minion').filter(r => !NO_PLAGUE.includes(r)), nice = c.filter(r => !TO_PLAYER.includes(r) && /poisoner|witch|devil|cerenovus|assassin|harpy|godfather/.test(r))
      return { pid: q.pid, do: L('Der Plague Doctor ist tot: Du erhältst eine Schergenfähigkeit.', 'The Plague Doctor is dead: you gain a Minion ability.'),
        inputs: a => [role('r', L('Fähigkeit', 'Ability'), { st: true, teams: ['minion'], dim: r => !c.includes(r), suggest: pick(s, 'pla', nice.length ? nice : c) ?? 'poisoner' }), ...(TO_PLAYER.includes(a.r) ? [player('t', L('Dieser Spieler erhält sie', 'This player gains it'), { st: true, dim: x => !x.alive, suggest: core(s).find(x => x.alive && team(x) === 'minion')?.id ?? core(s).find(x => x.alive)?.id })] : [])],
        resolve: a => { if (a.t) { gain(s, a.t, a.r, 'Plague Doctor'); tell(s, a.t, L(`Du hast zusätzlich die Fähigkeit von ${roleName(a.r)}.`, `You also have the ${roleName(a.r)} ability.`), a.r) } else s.st = { id: 'st', name: 'Storyteller', role: a.r, believed: null, gained: null, align: 'evil', alive: true, ghostVote: false, fakeDead: false, traveller: false, used: {}, mem: { ['done:' + a.r]: a.r === 'godfather' }, since: s.n, note: '' } } } },
    hindu: (s, q) => ({ pid: q.pid, do: L('Hindu: Dieser Spieler kehrt sofort als Reisender im selben Team zurück.', 'Hindu: this player returns at once as a Traveller on the same team.'), inputs: () => [role('r', L('Reisender', 'Traveller'), { st: true, teams: ['traveller'], travellers: true, suggest: pick(s, 'hin' + q.pid, S[s.script].travellers) })],
      resolve: a => { const p = P(s, q.pid), al = p.align; changeRole(s, p.id, a.r, { align: al, quiet: true }); Object.assign(p, { traveller: true, alive: true, ghostVote: true }) } }),
    roshambo: (s, q) => ({ pid: q.pid, do: L('Der Psychopath spielt Schere, Stein, Papier gegen den, der ihn nominiert hat. Hat er verloren?', 'The Psychopath plays rock paper scissors against their nominator. Did they lose?'), inputs: () => [choice('lost', L('Verloren?', 'Lost?'), [{ v: true, text: L('Ja, er stirbt', 'Yes, they die') }, { v: false, text: L('Nein, er lebt', 'No, they live') }])], resolve: a => { if (a.lost) die(s, q.pid, 'execution', null); else log(s, L(`${nameOf(s, q.pid)} überlebt die Hinrichtung (Psychopath).`, `${nameOf(s, q.pid)} survives the execution (Psychopath).`), false) } }),
  }
  return { NIGHT, FOLLOW, brewStep }
}

/** Runs after every action at night: an Acrobat falls as soon as their player is impaired. */
export function acrobats(s) {
  if (!['night', 'dawn'].includes(s.phase)) return
  for (const p of s.players) if (p.mem.acro?.n === s.n && p.alive && hasAbility(s, p, 'acrobat')) {
    const t = P(s, p.mem.acro.t)
    if (t && t.id !== p.id && (impaired(s, t.id) || t.role === 'drunk')) { p.mem.acro = null; attack(s, p.id, 'ability', p.id) }
  }
}

