// Wake order, following the official night sheet. LATE holds abilities that only appear on the
// first-night sheet but can be gained later (Pit-Hag, Philosopher, Cannibal, Pixie, Engineer, Hatter).
const w = s => s.trim().split(/\s+/)
export const FIRST = w(`stormcatcher wraith kazali apprentice barista bureaucrat thief boffin philosopher alchemist minioninfo snitch lunatic summoner demoninfo king sailor marionette engineer preacher
  lilmonsta lleech xaan poisoner widow courtier wizard snakecharmer godfather organgrinder devilsadvocate eviltwin witch cerenovus fearmonger harpy mezepheles pukka yaggababble pixie huntsman damsel amnesiac
  washerwoman librarian investigator chef empath fortuneteller butler grandmother clockmaker dreamer seamstress steward knight noble balloonist shugenja villageidiot bountyhunter nightwatchman cultleader spy ogre highpriestess general chambermaid mathematician`)
const LATE = w('apprentice alchemist boffin wraith marionette widow eviltwin pixie washerwoman librarian investigator chef clockmaker steward knight noble shugenja ogre')
const other = w(`wraith barista bureaucrat thief harlot bonecollector philosopher poppygrower sailor engineer preacher xaan poisoner courtier innkeeper wizard gambler acrobat snakecharmer monk organgrinder devilsadvocate witch cerenovus pithag cacklejack fearmonger harpy mezepheles
  scarletwoman summoner lunatic exorcist lycanthrope atheist legion imp zombuul pukka shabaloth po fanggu nodashii vortox lordoftyphon vigormortis ojo alhadikhia lleech lilmonsta yaggababble kazali assassin godfather gossip hatter barber sweetheart sage professor choirboy huntsman damsel amnesiac tinker moonchild grandmother
  ravenkeeper empath fortuneteller undertaker dreamer flowergirl towncrier oracle seamstress juggler balloonist villageidiot king bountyhunter nightwatchman cultleader butler spy highpriestess general chambermaid mathematician`)
const early = LATE.filter(r => !other.includes(r)), at = other.indexOf('empath')
export const OTHER = [...other.slice(0, at), ...early, ...other.slice(at)]
