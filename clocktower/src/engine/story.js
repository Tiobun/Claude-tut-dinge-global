// Read-aloud lines and the retelling after the game. Lines meant for the table use names only:
// they must never hint at a character, a team or a cause of death.
import { L, P, core, deadAtDusk, rnd, roleName, seemsAlive } from './core.js'

const own = n => /[sßxz]$/i.test(n) ? n + '’' : n + 's'
const ownEn = n => n + '’s'
const line = (de, en) => name => L(de.replaceAll('{own}', own(name)).replaceAll('{n}', name), en.replaceAll('{own}', ownEn(name)).replaceAll('{n}', name))

export const DEATHS = [
  line('Als der Nebel sich lichtet, bleibt {own} Fensterladen geschlossen.', 'As the fog lifts, {own} shutters stay closed.'),
  line('Am Brunnen wartet heute niemand mehr auf {n}. Die Tür steht offen, die Kerze ist erloschen.', 'Nobody at the well waits for {n} any more. The door stands open, the candle has gone out.'),
  line('Am Fuß des Glockenturms liegt ein einzelner Schuh. Er gehört {n}.', 'A single shoe lies at the foot of the clock tower. It belongs to {n}.'),
  line('{own} Stuhl bleibt beim Frühstück leer.', '{own} chair stays empty at breakfast.'),
  line('In {own} Haus tickt noch die Taschenuhr. Sonst regt sich dort nichts.', 'In {own} house the pocket watch still ticks. Nothing else stirs.'),
  line('Jemand hat mit Kreide ein Kreuz an {own} Tür gemalt. Die Warnung kam zu spät.', 'Someone chalked a cross on {own} door. The warning came too late.'),
  line('Die Krähen sitzen still auf {own} Dach. Sie wissen es schon.', 'The crows sit silent on {own} roof. They already know.'),
  line('Der Bäcker klopft dreimal bei {n}. Das Brot wird kalt.', 'The baker knocks three times for {n}. The bread goes cold.'),
  line('Über Nacht ist {own} Laterne ausgebrannt. Niemand wird sie wieder anzünden.', 'Overnight {own} lantern burned out. Nobody will light it again.'),
  line('Der Fluss hat {own} Hut ans Ufer gespült.', 'The river has washed {own} hat ashore.'),
]
const QUIET = [
  L('Alle Türen öffnen sich. Ihr zählt nach, zweimal. Niemand fehlt.', 'Every door opens. You count, twice. Nobody is missing.'),
  L('Die Glocke bleibt stumm. War das Glück, oder Absicht?', 'The bell stays silent. Was that luck, or intent?'),
  L('Das Dorf erwacht vollzählig. Das beunruhigt mehr, als es tröstet.', 'The whole village wakes. That worries more than it comforts.'),
  L('Kein Schrei in dieser Nacht. Nur das Ticken der Turmuhr.', 'No scream this night. Only the ticking of the tower clock.'),
  L('Die Sonne geht auf, als wäre nichts gewesen.', 'The sun rises as if nothing had happened.'),
]
const NIGHTS = [
  L('Die Lichter gehen aus, eins nach dem anderen. Irgendwo knarrt eine Diele.', 'The lights go out, one by one. Somewhere a floorboard creaks.'),
  L('Der Mond steht über dem Turm. Wer jetzt noch wach ist, hat einen Grund.', 'The moon stands above the tower. Whoever is still awake has a reason.'),
  L('Nebel kriecht durch die Gassen. Verriegelt die Türen, falls das hilft.', 'Fog creeps through the lanes. Bolt your doors, if that helps.'),
  L('Die Turmuhr schlägt Mitternacht. Einer unter euch hat darauf gewartet.', 'The tower clock strikes midnight. One of you has been waiting for it.'),
  L('Der Wind trägt ein Flüstern durchs Dorf. Morgen will es niemand gehört haben.', 'The wind carries a whisper through the village. Tomorrow nobody will admit to hearing it.'),
  L('Ihr wünscht euch eine gute Nacht. Mindestens einer meint es nicht so.', 'You wish each other a good night. At least one of you does not mean it.'),
]
const HANGED = [
  line('Das Dorf hat entschieden. {n} sagt nichts mehr.', 'The village has decided. {n} speaks no more.'),
  line('Die Menge verstummt. Für {n} schlägt die Glocke zum letzten Mal.', 'The crowd falls silent. For {n} the bell tolls one last time.'),
  line('Einer nach dem anderen senkt den Blick. {n} ist tot. War es richtig?', 'One by one, eyes turn to the ground. {n} is dead. Was it right?'),
  line('{own} letzte Worte verwehen über dem Platz.', '{own} last words drift across the square.'),
  line('Es geht schnell. Danach will niemand die Hand gehoben haben, als es um {n} ging.', 'It is over quickly. Afterwards nobody admits to raising a hand against {n}.'),
]
const SPARED = [
  line('Ein Raunen geht über den Platz: {n} lebt.', 'A murmur crosses the square: {n} is alive.'),
  line('Die Glocke schlägt, doch {n} steht noch immer da.', 'The bell tolls, yet {n} still stands.'),
  line('Es hätte das Ende sein müssen. {n} blinzelt und geht nach Hause.', 'It should have been the end. {n} blinks and walks home.'),
]
const BACK = line('Und dann geht eine Tür auf, die für immer zu sein schien: {n} lebt.', 'And then a door opens that seemed shut forever: {n} is alive.')
const at = (s, key, list, step) => list[(Math.floor(rnd(s, 'story' + key) * list.length) + step) % list.length]

/** What the table may see when the night ends. */
export function dawnScene(s) {
  const eve = deadAtDusk(s), dead = s.players.filter(p => s.deaths.includes(p.id) && !seemsAlive(p) && !eve.includes(p.id)), before = s.players.filter(p => !seemsAlive(p)).length - dead.length
  const last = s.n > 1 && core(s).filter(seemsAlive).length === 3
  return { kind: 'dawn', call: last ? L('Nur noch drei leben. Das könnte der letzte Tag sein.', 'Only three are left alive. This could be the last day.') : null, title: dead.length ? L('Der Morgen graut', 'Dawn breaks') : L('Niemand ist gestorben', 'Nobody died'), tolls: dead.length,
    lines: [...dead.map((p, i) => ({ name: p.name, text: at(s, 'death', DEATHS, before + i)(p.name) })), ...(dead.length ? [] : [{ text: at(s, 'quiet', QUIET, s.n) }]),
      ...s.players.filter(p => s.revived.includes(p.id) && seemsAlive(p) && eve.includes(p.id)).map(p => ({ name: p.name, alive: true, text: BACK(p.name) }))] }
}
export function nightScene(s) {
  const last = core(s).filter(seemsAlive).length <= 3
  return { kind: 'night', title: L(`Nacht ${s.n}`, `Night ${s.n}`), call: L('Schließt alle die Augen.', 'Everyone, close your eyes.'), lines: [{ text: s.n === 1 ? L('Ein Dämon trägt eines eurer Gesichter. Heute Nacht lernt er eure Namen.', 'A Demon wears one of your faces. Tonight it learns your names.')
    : last ? L('Nur noch wenige Fenster sind erleuchtet. Morgen fällt die Entscheidung.', 'Only a few windows are still lit. Tomorrow decides everything.') : at(s, 'night', NIGHTS, s.n) }] }
}
export function executionScene(s) {
  const p = P(s, s.day.executed), dead = !seemsAlive(p)
  return { kind: dead ? 'execution' : 'spared', title: dead ? L(`${p.name} wurde hingerichtet`, `${p.name} was executed`) : L(`${p.name} lebt noch`, `${p.name} is still alive`), lines: [{ text: at(s, 'exec', dead ? HANGED : SPARED, s.n)(p.name) }] }
}
export function endScene(s) {
  const good = s.over.side === 'good'
  return { kind: good ? 'goodwin' : 'evilwin', title: good ? L('Gut gewinnt', 'Good wins') : L('Böse gewinnt', 'Evil wins'), lines: [{ text: good ? L('Die Sonne steigt über den Turm. Heute Nacht darf das Dorf schlafen.', 'The sun climbs above the tower. Tonight the village may sleep.') : L('Die Turmuhr bleibt stehen. Niemand ist mehr da, der sie aufzieht.', 'The tower clock stops. Nobody is left to wind it.') }] }
}

// ---------- the retelling ----------
const list = (names, lang) => names.length < 2 ? names.join('') : names.slice(0, -1).join(', ') + (lang === 'de' ? ' und ' : ' and ') + names[names.length - 1]
function sentence(s, e) {
  const n = P(s, e.pid)?.name, x = P(s, e.src)?.name, r = e.role && roleName(e.role), sr = e.srcRole && roleName(e.srcRole)
  if (!n) return null
  switch (e.k) {
    case 'fog': {
      const pois = e.type === 'poison'
      if (!x || e.src === e.pid) return L(`${n} (${r}) war ${pois ? 'vergiftet' : 'betrunken'}.`, `${n} (${r}) was ${pois ? 'poisoned' : 'drunk'}.`)
      return L(`${x} (${sr}) hat ${n} (${r}) ${pois ? 'vergiftet' : 'betrunken gemacht'}.`, `${x} (${sr}) ${pois ? 'poisoned' : 'got'} ${n} (${r})${pois ? '' : ' drunk'}.`)
    }
    case 'lie': {
      const why = { believed: L(`war aber in Wahrheit ${roleName(e.cause)}`, `but was really the ${roleName(e.cause)}`), vortox: L('denn der Vortox verdreht alles', 'because the Vortox twists everything'), poison: L('denn die Fähigkeit war vergiftet', 'because the ability was poisoned') }[e.type] ?? L('denn die Fähigkeit war betrunken', 'because the ability was drunk')
      return L(`${n} bekam als ${r} eine falsche Info, ${why.de}.`, `${n} got false info as the ${r}, ${why.en}.`)
    }
    case 'save': return L(`${n} (${r}) wäre gestorben, überlebte aber dank ${roleName(e.why)}.`, `${n} (${r}) would have died but survived thanks to the ${roleName(e.why)}.`)
    case 'fake': return L(`${n} (Zombuul) stellte sich nur tot.`, `${n} (Zombuul) only played dead.`)
    case 'turn': return L(`${n} wurde von ${roleName(e.from)} zu ${r}.`, `${n} turned from ${roleName(e.from)} into the ${r}.`)
    case 'back': return L(`${n} (${r}) kehrte ins Leben zurück.`, `${n} (${r}) came back to life.`)
    case 'die':
      if (e.by === 'execution') return L(`Das Dorf hat ${n} hingerichtet: ${r}, ${e.align === 'evil' ? 'böse' : 'gut'}.`, `The village executed ${n}: ${r}, ${e.align}.`)
      if (x && e.src !== e.pid) return L(`${x} (${sr}) hat ${n} (${r}) getötet.`, `${x} (${sr}) killed ${n} (${r}).`)
      if (x) return L(`${n} (${r}) starb durch die eigene Fähigkeit.`, `${n} (${r}) died through their own ability.`)
      return L(`${n} (${r}) starb.`, `${n} (${r}) died.`)
    default: return null
  }
}
/** Small prizes, worked out from what really happened. Nobody gets two while others go without. */
export function awards(s) {
  const ev = s.story ?? [], start = s.cast ?? [], evil = new Set(start.filter(c => c.align === 'evil').map(c => c.pid)), out = [], won = new Set()
  const give = (scores, title, why, ties) => {
    const list = Object.entries(scores).filter(([id, v]) => v > 0 && P(s, id) && !won.has(id)).sort((a, b) => b[1] - a[1])
    if (list.length && (ties || list.length < 2 || list[0][1] > list[1][1])) { const [id, v] = list[0], n = P(s, id).name; won.add(id); out.push({ pid: id, text: L(`${title.de}: ${n}. ${why(v).de}`, `${title.en}: ${n}. ${why(v).en}`) }) }
  }
  const count = (list, key) => list.reduce((o, e) => (o[e[key]] = (o[e[key]] ?? 0) + 1, o), {}), votes = ev.filter(e => e.k === 'vote')
  const nose = {}; for (const v of votes) for (const id of v.votes) if (!evil.has(id)) nose[id] = (nose[id] ?? 0) + (evil.has(v.pid) ? 1 : -1)
  give(nose, L('Beste Spürnase', 'Sharpest nose'), () => L('Stimmte am häufigsten gegen die Richtigen.', 'Voted against the right people most often.'))
  give(count(ev.filter(e => e.k === 'die' && e.src && e.src !== e.pid && e.by !== 'execution'), 'src'), L('Tödlichste Hand', 'Deadliest hand'), v => L(v > 1 ? `${v} Opfer.` : 'Ein Opfer.', v > 1 ? `${v} victims.` : 'One victim.'))
  give(count(ev.filter(e => e.k === 'lie'), 'pid'), L('Am gründlichsten getäuscht', 'Most thoroughly fooled'), v => L(v > 1 ? `Bekam ${v} falsche Infos.` : 'Bekam eine falsche Info.', v > 1 ? `Got ${v} pieces of false info.` : 'Got one piece of false info.'))
  const calm = Object.fromEntries([...evil].filter(id => P(s, id)?.alive).map(id => [id, 100 - votes.filter(v => v.pid === id).reduce((n, v) => n + v.votes.length, 0)]))
  if (votes.length) give(calm, L('Unter dem Radar', 'Under the radar'), v => v === 100 ? L('Böse, am Leben und nie zur Abstimmung gestellt.', 'Evil, alive and never put to a vote.') : L('Böse und trotzdem am Leben.', 'Evil and still alive.'), true)
  const first = ev.find(e => e.k === 'die' && !evil.has(e.pid))
  if (first) give({ [first.pid]: 1 }, L('Tragischster Tod', 'Most tragic death'), () => L('Starb als Erstes von den Guten.', 'Was the first of the good players to die.'))
  return out
}
/** Pages for the reveal after the game: who was who, then round by round, then the turning point. */
export function recap(s) {
  const pages = [], ev = s.story ?? [], start = s.cast ?? s.players.map(p => ({ pid: p.id, role: p.role, believed: p.believed, align: p.align }))
  const evil = start.filter(c => c.align === 'evil'), fooled = start.filter(c => c.believed)
  pages.push({ title: L('Das waren die Bösen', 'These were the evil players'), people: evil.map(c => ({ pid: c.pid, role: c.role })),
    items: fooled.map(c => L(`${P(s, c.pid)?.name} war ${roleName(c.role)}, hielt sich aber für ${roleName(c.believed)}.`, `${P(s, c.pid)?.name} was the ${roleName(c.role)} but thought they were the ${roleName(c.believed)}.`)) })
  for (let n = 1; n <= s.n; n++) for (const day of [false, true]) {
    const items = ev.filter(e => e.n === n && e.day === day).map(e => ({ kind: e.k, text: sentence(s, e) })).filter(e => e.text)
    if (items.length) pages.push({ title: day ? L(`Tag ${n}`, `Day ${n}`) : L(`Nacht ${n}`, `Night ${n}`), night: !day, items: items.map(i => i.text) })
  }
  const c = s.curve ?? []
  let best = null
  for (let i = 1; i < c.length; i++) { const d = c[i].v - c[i - 1].v; if (!best || Math.abs(d) > Math.abs(best.d)) best = { d, day: c[i - 1].day, n: c[i - 1].n } }
  if (best && Math.abs(best.d) >= 0.12) {
    const fell = ev.filter(e => e.k === 'die' && e.n === best.n && e.day === best.day).map(e => P(s, e.pid)?.name).filter(Boolean)
    const side = best.d > 0 ? ['Gut', 'good'] : ['Böse', 'evil']
    pages.push({ title: L('Hier ist es gekippt', 'This is where it turned'), items: [
      L(`${best.day ? 'An Tag' : 'In Nacht'} ${best.n} verschob sich das Spiel am stärksten, zugunsten von ${side[0]}.`, `${best.day ? 'Day' : 'Night'} ${best.n} shifted the game the most, in favour of ${side[1]}.`),
      ...(fell.length ? [L(`Da starb${fell.length > 1 ? 'en' : ''} ${list(fell, 'de')}.`, `That is when ${list(fell, 'en')} died.`)] : []),
      ...((best.d > 0) !== (s.over?.side === 'good') ? [L(`Gewonnen hat trotzdem ${s.over?.side === 'good' ? 'Gut' : 'Böse'}.`, `${s.over?.side === 'good' ? 'Good' : 'Evil'} won all the same.`)] : [])] })
  } else pages.push({ title: L('Knapp bis zum Schluss', 'Close until the end'), items: [L('Kein einzelner Moment hat dieses Spiel entschieden.', 'No single moment decided this game.')] })
  const prizes = awards(s)
  if (prizes.length) pages.push({ title: L('Auszeichnungen', 'Awards'), prizes: true, items: prizes.map(p => p.text) })
  pages.push({ end: true, title: s.over?.side === 'evil' ? L('Böse gewinnt', 'Evil wins') : L('Gut gewinnt', 'Good wins'), people: s.players.map(p => ({ pid: p.id, role: p.role })), items: s.over?.text ? [s.over.text] : [] })
  return pages
}
