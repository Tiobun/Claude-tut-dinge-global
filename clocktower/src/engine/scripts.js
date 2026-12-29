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
