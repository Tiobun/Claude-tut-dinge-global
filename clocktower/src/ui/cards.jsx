// Full-screen cards the Storyteller holds up to a single player.
import React from 'react'
import { L, P, core, team } from '../engine/core.js'
import { R } from '../engine/roles.js'
import { RoleIcon, useT } from './kit.jsx'
import Dial from './Dial.jsx'

const TITLES = {
  empath: L('So viele deiner lebenden Nachbarn sind böse', 'This many of your living neighbours are evil'), chef: L('So viele böse Paare gibt es', 'There are this many evil pairs'),
  clockmaker: L('So weit sitzt der Dämon vom nächsten Schergen', 'The Demon is this far from the nearest Minion'), oracle: L('So viele Tote sind böse', 'This many dead players are evil'),
  chambermaid: L('So viele der beiden sind aufgewacht', 'This many of the two woke up'), mathematician: L('So viele Fähigkeiten waren gestört', 'This many abilities malfunctioned'), juggler: L('So viele Tipps waren richtig', 'This many guesses were right'),
  fortuneteller: L('Ist einer der beiden der Dämon?', 'Is one of the two the Demon?'), seamstress: L('Sind beide im selben Team?', 'Are both on the same team?'), flowergirl: L('Hat heute ein Dämon abgestimmt?', 'Did a Demon vote today?'), towncrier: L('Hat heute ein Scherge nominiert?', 'Did a Minion nominate today?'),
  undertaker: L('Dieser Charakter wurde hingerichtet', 'This character was executed'), ravenkeeper: L('Dieser Spieler ist', 'This player is'), dreamer: L('Einer dieser Charaktere stimmt', 'One of these characters is right'), pixie: L('Dieser Dorfbewohner ist im Spiel', 'This Townsfolk is in play'), godfather: L('Diese Außenseiter sind im Spiel', 'These Outsiders are in play'),
  steward: L('Dieser Spieler ist gut', 'This player is good'), knight: L('Keiner der beiden ist der Dämon', 'Neither of these is the Demon'), shugenja: L('Der nächste Böse sitzt', 'The closest evil player sits'), bountyhunter: L('Dieser Spieler ist böse', 'This player is evil'), general: L('Gerade liegt vorn', 'Currently ahead'), villageidiot: L('Dieser Spieler ist', 'This player is'), king: L('Dieser Charakter lebt noch', 'This character is still alive'), choirboy: L('Das ist der Dämon', 'This is the Demon'), mezepheles: L('Dein geheimes Wort', 'Your secret word'), yaggababble: L('Dein geheimer Satz', 'Your secret phrase'),
  noble: L('Genau einer davon ist böse', 'Exactly one of them is evil'), sage: L('Einer davon ist der Dämon', 'One of them is the Demon'), balloonist: L('Dein Spieler heute Nacht', 'Your player tonight'), highpriestess: L('Sprich mit diesem Spieler', 'Talk to this player'), grandmother: L('Das ist dein Enkelkind', 'This is your grandchild'),
}
export function cardFor(s, st, inf, v, inputs) {
  if (!inf) return st.card?.(inputs) ?? null
  const title = TITLES[st.key] ?? (R[st.key] && st.key !== 'amnesiac' ? { de: R[st.key].name, en: R[st.key].name } : L('Deine Information', 'Your information'))
  const asked = Object.entries(inputs).filter(([k, x]) => ['a', 'b', 't'].includes(k) && P(s, x)).map(([, x]) => x)
  switch (inf.kind) {
    case 'number': return { title, number: v, sections: asked.length ? [{ players: asked }] : [] }
    case 'yesno': return { title, yes: v, sections: asked.length ? [{ players: asked }] : [] }
    case 'playerrole': return v.role ? { title: inf.n === 2 ? L('Einer der beiden ist', 'One of the two is') : title, sections: [{ players: v.players }, { roles: [v.role] }] } : { title: L('Es sind keine Außenseiter im Spiel', 'There are no Outsiders in play'), sections: [] }
    case 'roles': return { title: v.length ? title : L('Keine', 'None'), sections: [...(asked.length ? [{ players: asked }] : []), { roles: v }] }
    case 'players': return { title, sections: [{ players: v }] }
    case 'bluffs': return { title: st.key === 'demoninfo' || st.key === 'lunatic' ? L('Dein Team und deine Tarnungen', 'Your team and your bluffs') : L('Diese Charaktere sind nicht im Spiel', 'These characters are not in play'), sections: [...(inf.players.length ? [{ label: L('Deine Schergen', 'Your Minions'), players: inf.players }] : []), ...(inf.extra ?? []), ...(v.length ? [{ label: L('Nicht im Spiel', 'Not in play'), roles: v }] : [])] }
    case 'option': { const o = inf.options.find(o => o.v === v)?.text; return { title, sections: [...(asked.length ? [{ players: asked }] : []), ...(o ? [{ label: o }] : [])] } }
    case 'text': if (TITLES[st.key]) return { title, sections: [{ label: { de: v || '…', en: v || '…' } }] }; return { title: { de: v || '…', en: v || '…' }, sections: [] }
    default: return null
  }
}
export function ShowCard({ s, card, onClose, name }) {
  const t = useT()
  return <div className="show" role="dialog" aria-modal="true">
    <div className="show-in">
      {name && <p className="for">{t('Für', 'For')} {name}</p>}
      <h1>{t(card.title)}</h1>
      {card.grimoire && <Dial s={s}><b>{t('Grimoire', 'Grimoire')}</b></Dial>}
      {card.number !== undefined && <div className="huge">{card.number}</div>}
      {card.yes !== undefined && <div className={'huge word ' + (card.yes ? 'y' : 'n')}>{card.yes ? t('Ja', 'Yes') : t('Nein', 'No')}</div>}
      {card.sections.map((x, i) => <div key={i} className="show-sec">
        {x.label && <h2>{t(x.label)}</h2>}
        {x.players?.length > 0 && <div className="show-row">{x.players.map(id => <span key={id} className="who">{P(s, id)?.name}</span>)}</div>}
        {x.roles?.length > 0 && <div className="show-row">{x.roles.map(r => <span key={r} className={'rolecard team-' + R[r].team}><RoleIcon role={r} size={54} /><b>{R[r].name}</b><small>{t(R[r].text)}</small></span>)}</div>}
      </div>)}
    </div>
    <button className="primary" onClick={onClose}>{t('Zurück zum Spielleiter', 'Back to the Storyteller')}</button>
  </div>
}
export const evilCount = s => core(s).filter(p => p.alive && ['minion', 'demon'].includes(team(p))).length
