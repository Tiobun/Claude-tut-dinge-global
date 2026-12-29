import { R } from './roles.js'
const w = s => s.trim().split(/\s+/)
const tbGood = 'washerwoman librarian investigator chef empath fortuneteller undertaker monk ravenkeeper virgin slayer soldier mayor butler drunk recluse saint'
const snvEvil = 'eviltwin witch cerenovus pithag fanggu vigormortis nodashii vortox'
export const SCRIPTS = [
  { id: 'tb', name: 'Trouble Brewing', author: 'Steven Medway', base: true, level: 1, min: 5, max: 15,
    about: { de: 'Der Einstieg. Klare Infos, ein Imp und etwas Gift.', en: 'The place to start. Clear info, an Imp and a little poison.' },
    roles: w(tbGood + ' poisoner spy scarletwoman baron imp'), travellers: w('bureaucrat thief gunslinger scapegoat beggar') },
  { id: 'snv', name: 'Sects & Violets', author: 'Steven Medway', base: true, level: 3, min: 5, max: 15,
    about: { de: 'Viel Information, viel Wahnsinn. Charaktere wechseln im Spiel.', en: 'Lots of info, lots of madness. Characters change mid-game.' },
    roles: w('clockmaker dreamer snakecharmer mathematician flowergirl towncrier oracle savant seamstress philosopher artist juggler sage mutant sweetheart barber klutz ' + snvEvil), travellers: w('barista harlot butcher bonecollector deviant') },
  { id: 'bmr', name: 'Bad Moon Rising', author: 'Steven Medway', base: true, level: 2, min: 5, max: 15,
    about: { de: 'Viele Tode, viel Schutz. Wer überlebt, und warum?', en: 'Many deaths, much protection. Who survives, and why?' },
    roles: w('grandmother sailor chambermaid exorcist innkeeper gambler gossip courtier professor minstrel tealady pacifist fool tinker moonchild goon lunatic godfather devilsadvocate assassin mastermind zombuul pukka shabaloth po'), travellers: w('apprentice matron judge bishop voudon') },
  { id: 'cat', name: 'Catfishing', author: 'Emily', level: 3, min: 7, max: 15,
    about: { de: 'Starke Infos treffen auf mächtige Böse. Der Dauerbrenner der Community.', en: 'Strong info meets powerful evil. The community’s evergreen.' },
    roles: w('chef investigator grandmother balloonist snakecharmer dreamer fortuneteller gambler savant philosopher cannibal amnesiac ravenkeeper lunatic drunk recluse sweetheart mutant godfather cerenovus pithag widow imp vigormortis fanggu'), travellers: w('barista harlot bonecollector apprentice beggar') },
  { id: 'ext', name: 'Extension Cord', author: 'Viva La Sam', level: 3, min: 7, max: 15,
    about: { de: 'Ein No Dashii, überall Gift. Findet die Quelle.', en: 'One No Dashii, poison everywhere. Find the source.' },
    roles: w('investigator pixie empath dreamer mathematician oracle monk artist fisherman huntsman soldier ravenkeeper cannibal puzzlemaster recluse mutant damsel barber poisoner spy scarletwoman boomdandy marionette nodashii'), travellers: w('bishop bonecollector bureaucrat butcher matron') },
  { id: 'booz', name: 'Boozling', author: 'Lau', level: 2, min: 7, max: 15,
    about: { de: 'Sieger der Script World Cup. Wer ist wirklich nüchtern?', en: 'Script World Cup winner. Who is really sober?' },
    roles: w('noble pixie highpriestess balloonist fortuneteller oracle savant philosopher huntsman fisherman slayer sage cannibal drunk mutant damsel klutz golem baron cerenovus scarletwoman marionette nodashii fanggu imp'), travellers: w('bureaucrat thief gunslinger scapegoat beggar') },
  { id: 'tv', name: 'Trouble With Violets', author: 'Ben Burns', level: 2, min: 5, max: 15,
    about: { de: 'Die Guten aus Trouble Brewing gegen die Bösen aus Sects & Violets.', en: 'Trouble Brewing’s good side against Sects & Violets’ evil side.' },
    roles: w(tbGood + ' ' + snvEvil), travellers: w('bureaucrat thief gunslinger scapegoat beggar') },
  { id: 'ecp', name: 'Everyone Can Play', author: 'Ben Burns', level: 1, min: 5, max: 15,
    about: { de: 'Einsteigerfreundlich, aber frischer als Trouble Brewing.', en: 'Beginner-friendly, yet fresher than Trouble Brewing.' },
    roles: w('librarian clockmaker grandmother fortuneteller empath monk undertaker gambler artist slayer fool ravenkeeper mayor drunk recluse saint moonchild baron poisoner assassin devilsadvocate spy scarletwoman imp'), travellers: w('bureaucrat thief gunslinger scapegoat beggar') },
  { id: 'ngj', name: 'No Greater Joy', author: 'Steven Medway', level: 1, min: 5, max: 6,
    about: { de: 'Kompakte Runde für 5 bis 6 Spieler, etwa 20 Minuten.', en: 'A compact game for 5 to 6 players, about 20 minutes.' },
    roles: w('clockmaker investigator empath chambermaid artist sage drunk klutz scarletwoman baron imp'), travellers: w('bureaucrat thief gunslinger scapegoat beggar') },
]
export const S = Object.fromEntries(SCRIPTS.map(s => [s.id, s]))
export const ofTeam = (script, ...teams) => S[script].roles.filter(r => teams.includes(R[r].team))

// ---------- custom scripts ----------
/** Makes a custom script (and its homebrew characters) known. Games carry their script along as s.def. */
export function define(def) {
  for (const b of def.brew ?? []) if (/^x_[a-z0-9]+$/.test(b.id)) R[b.id] = { power: 2, complexity: 2, tags: '', icon: 'CircleHelp', ...b }
  return S[def.id] = def
}
export const ensure = s => { if (s.def) define(s.def); return s }
const slug = x => String(x).toLowerCase().replace(/[^a-z0-9]/g, '')
const hash = str => { let h = 5381; for (const c of str) h = (h * 33 ^ c.charCodeAt(0)) >>> 0; return h.toString(36) }
const SEATED = ['townsfolk', 'outsider', 'minion', 'demon'], PUBLIC = ['fabled', 'loric']
export function build({ id, name, author, roles, brew = [], rules = [] }) {
  const by = tm => roles.filter(r => (R[r]?.team ?? brew.find(b => b.id === r)?.team) === tm), seated = SEATED.flatMap(by), tr = by('traveller')
  return { id: id ?? 'c' + hash(name + seated.join()), custom: true, name: String(name || 'Skript').slice(0, 60), author: String(author ?? '').slice(0, 60), level: 2, min: 5, max: 15,
    about: { de: 'Eigenes Skript.', en: 'Custom script.' }, roles: seated, travellers: tr.length ? tr : w('bureaucrat thief gunslinger scapegoat beggar'), fabled: PUBLIC.flatMap(by), brew, rules: rules.map(x => String(x).slice(0, 400)) }
}
/** Reads the JSON of the official Script Tool. Unknown ids are reported; full homebrew entries become manual characters. */
export function parseScript(text) {
  let list = JSON.parse(text)
  if (!Array.isArray(list)) list = list?.roles ?? list?.characters
  if (!Array.isArray(list)) throw new Error('not a script')
  const meta = list.find(x => x?.id === '_meta') ?? {}, roles = [], brew = [], unknown = []
  for (const x of list.slice(0, 200)) {
    const raw = typeof x === 'string' ? x : x?.id
    if (!raw || raw === '_meta') continue
    const id = slug(raw), tm = slug(x.team ?? '')
    if (R[id] && !R[id].brew) { if (!roles.includes(id)) roles.push(id) }
    else if (x.name && x.ability && [...SEATED, 'traveller'].includes(tm)) {
      const bid = 'x_' + id, txt = v => ({ de: String(v).slice(0, 500), en: String(v).slice(0, 500) })
      brew.push({ id: bid, brew: true, name: String(x.name).slice(0, 40), team: tm, text: txt(x.ability), first: +x.firstNight > 0 ? txt(x.firstNightReminder || x.ability) : null, other: +x.otherNight > 0 ? txt(x.otherNightReminder || x.ability) : null })
      if (!roles.includes(bid)) roles.push(bid)
    } else unknown.push(String(x.name ?? raw).slice(0, 40))
  }
  if (!roles.length) throw new Error('no characters')
  return { def: build({ name: meta.name, author: meta.author, roles, brew, rules: Array.isArray(meta.bootlegger) ? meta.bootlegger : [] }), unknown }
}
export const toJSON = def => JSON.stringify([{ id: '_meta', name: def.name, author: def.author, ...(def.rules?.length ? { bootlegger: def.rules } : {}) },
  ...[...def.roles, ...(def.fabled ?? [])].map(r => { const b = def.brew?.find(x => x.id === r); return b ? { id: b.id.slice(2), name: b.name, team: b.team, ability: b.text.en, firstNight: b.first ? 50 : 0, firstNightReminder: b.first?.en ?? '', otherNight: b.other ? 50 : 0, otherNightReminder: b.other?.en ?? '' } : r })], null, 1)
