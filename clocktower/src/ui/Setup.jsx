import React, { useState } from 'react'
import { ArrowDown, ArrowLeft, ArrowUp, Dices, Luggage, Play, Plus, RotateCcw, Shuffle, Undo2, X } from 'lucide-react'
import { SCRIPTS, S } from '../engine/scripts.js'
import { R, TEAMS } from '../engine/roles.js'
import { problems, rate } from '../engine/setup.js'
import { P, core, nameOf } from '../engine/core.js'
import { Confirm, RoleChip, RoleIcon, RolePicker, Seg, Sheet, load, useT } from './kit.jsx'
import Dial from './Dial.jsx'
import { Mood } from './Scene.jsx'
import { FabledList, Import, Jinxes, exportScript } from './Script.jsx'
import { jinxesOf } from '../engine/jinx.js'

export default function Home({ lang, setLang, game, onResume, onPick, onPractice, onImport, stats, clearStats, mine, refresh, onBuild, onDrop }) {
  const t = useT(), [info, setInfo] = useState(null), [mood, setMood] = useState(false), [guide, setGuide] = useState(false), [bad, setBad] = useState(false), [imp, setImp] = useState(false), [news, setNews] = useState(null)
  const cards = xs => <ul className="scripts">{xs.map(x => <li key={x.id}>
    <button className="script" onClick={() => setInfo(x)}>
      <span className="faces">{[...x.roles].filter(r => R[r].team === 'demon').slice(0, 4).map(r => <RoleIcon key={r} role={r} size={20} />)}</span>
      <b>{x.name}</b><span className="about">{t(x.about)}</span>
      <small>{x.min}–{x.max} {t('Spieler', 'players')}, {[t('leicht', 'easy'), t('mittel', 'medium'), t('anspruchsvoll', 'advanced')][x.level - 1]}</small>
    </button></li>)}</ul>
  const list = (title, base) => <section><h2>{title}</h2>{cards(SCRIPTS.filter(x => !!x.base === base))}</section>
  return <main className="page">
    <header className="hero"><div><h1>{t('Glockenturm', 'Glockenturm')}</h1><p>{t('Du leitest die Runde. Die App kennt die Regeln.', 'You run the game. The app knows the rules.')}</p></div>
      <Seg label={t('Sprache', 'Language')} options={[{ v: 'de', text: 'DE' }, { v: 'en', text: 'EN' }]} value={lang} onChange={setLang} /></header>
    {game && <button className="primary resume" onClick={onResume}><Play size={20} />{t('Weiterspielen', 'Resume')}: {S[game.script].name}, {game.phase === 'setup' ? t('Aufbau', 'setup') : (game.phase === 'day' ? t('Tag', 'day') : t('Nacht', 'night')) + ' ' + game.n}</button>}
    <button className="second wide" onClick={() => setGuide(true)}>{t('Neu hier? So leitest du deine erste Runde', 'New here? How to run your first game')}</button>
    {list(t('Grundspiel', 'Base game'), true)}{list(t('Beliebt in der Community', 'Community favourites'), false)}
    <section><h2>{t('Eigene Skripte', 'Your own scripts')}</h2>{mine.length ? cards(mine) : <p>{t('Stell dir aus allen offiziellen Charakteren ein eigenes Skript zusammen oder lade eines aus dem Script Tool.', 'Put together your own script from all official characters, or load one from the Script Tool.')}</p>}
      <div className="btns"><button className="second" onClick={() => onBuild(null)}><Plus size={18} />{t('Skript bauen', 'Build a script')}</button><button className="second" onClick={() => setImp(true)}>{t('Skript importieren', 'Import a script')}</button></div>
      {news && <p className="notice">{news}</p>}</section>
    {imp && <Import onClose={() => setImp(false)} onDone={(def, unknown) => { setImp(false); refresh(); setInfo(def); setNews(unknown.length ? t(`Unbekannt und weggelassen: ${unknown.join(', ')}.`, `Unknown and left out: ${unknown.join(', ')}.`) : null) }} />}
    {stats.length > 0 && <section><h2>{t('Eure Bilanz', 'Your record')}</h2><p className="score"><b>{stats.filter(x => x.side === 'good').length}</b> {t('Gut', 'Good')} <b>{stats.filter(x => x.side === 'evil').length}</b> {t('Böse', 'Evil')}</p>
      <details><summary>{t('Letzte Spiele', 'Recent games')}</summary><ul className="votes">{stats.slice(-8).reverse().map(x => <li key={x.id}><span>{S[x.script]?.name ?? x.name ?? t('Eigenes Skript', 'Own script')}</span><small>{x.n} {t('Spieler', 'players')}, {x.days} {t(x.days === 1 ? 'Tag' : 'Tage', x.days === 1 ? 'day' : 'days')}</small><b>{x.side === 'good' ? t('Gut', 'Good') : t('Böse', 'Evil')}</b></li>)}</ul><Confirm className="link" ask={t('Wirklich löschen?', 'Really delete?')} onYes={clearStats}>{t('Bilanz löschen', 'Delete record')}</Confirm></details></section>}
    <div className="links"><label className="link">{t('Spielstand aus Datei laden', 'Load a game from a file')}<input type="file" accept=".json,application/json" onChange={async e => { const f = e.target.files[0]; e.target.value = ''; if (f) { try { onImport(await f.text()); setBad(false) } catch { setBad(true) } } }} /></label></div>
    {bad && <p className="broken">{t('Diese Datei ist kein Spielstand vom Glockenturm. Dein laufendes Spiel ist unverändert.', 'This file is not a Glockenturm game. Your current game is unchanged.')}</p>}
    <button className="link" onClick={() => setMood(true)}>{t('Klang und Stimmung einstellen', 'Sound and atmosphere settings')}</button>{mood && <Mood onClose={() => setMood(false)} />}
    <footer className="legal">{t('Inoffizielles, kostenloses Fanprojekt. Blood on the Clocktower gehört Steven Medway und The Pandemonium Institute. Community-Skripte stammen von den genannten Autoren.', 'Unofficial, free fan project. Blood on the Clocktower belongs to Steven Medway and The Pandemonium Institute. Community scripts are by the authors named.')}</footer>
    {guide && <Sheet tall title={t('Deine erste Runde', 'Your first game')} onClose={() => setGuide(false)}>
      <ol className="guide">{[
        [t('Alle setzen sich in einen Kreis', 'Everyone sits in a circle'), t('Du stehst außerhalb und behältst das Gerät. Niemand sonst darf darauf schauen.', 'You stay outside and keep the device. Nobody else may look at it.')],
        [t('Namen eintragen, Rollen verteilen', 'Enter names, deal characters'), t('Die App stellt eine faire Mischung zusammen. Gib das Gerät einmal herum, jeder sieht nur seine Rolle.', 'The app builds a fair mix. Pass the device around once, everyone sees only their own character.')],
        [t('Nachts dem Zeiger folgen', 'Follow the hand at night'), t('Er zeigt, wen du weckst. Tippe an, worauf die Person zeigt. Muss sie etwas erfahren, drückst du „Spieler zeigen“.', 'It shows whom to wake. Tap whoever they point at. If they learn something, press “Show player”.')],
        [t('Tagsüber reden lassen', 'Let them talk by day'), t('Nach ein paar Minuten rufst du Nominierungen auf. Tippe alle an, die die Hand heben, die App zählt.', 'After a few minutes, call for nominations. Tap every raised hand, the app counts.')],
        [t('Vertippt? Kein Problem', 'Wrong tap? No problem'), t('Der Pfeil oben links nimmt jeden Schritt zurück. Mit dem Stift änderst du Rollen und Zustände.', 'The arrow at the top left takes back any step. The pencil changes characters and conditions.')],
      ].map(([a, b], i) => <li key={i}><b>{a}</b><p>{b}</p></li>)}</ol>
      <p>{t('Im Übungsspiel leitest du allein sieben erfundene Leute durch Trouble Brewing. Es zählt nicht für eure Bilanz.', 'In the practice game you guide seven made-up people through Trouble Brewing on your own. It does not count towards your record.')}</p>
      {game ? <Confirm className="primary" ask={t('Laufendes Spiel ersetzen?', 'Replace the current game?')} onYes={onPractice}>{t('Übungsspiel starten', 'Start a practice game')}</Confirm> : <button className="primary" onClick={onPractice}>{t('Übungsspiel starten', 'Start a practice game')}</button>}
    </Sheet>}
    {info && <Sheet tall title={info.name} onClose={() => setInfo(null)}>
      <p>{t(info.about)}{info.author && <> {t('Von', 'By')} {info.author}.</>}</p>
      {info.rules?.map((x, i) => <p key={i} className="notice">{x}</p>)}
      <button className="primary" disabled={info.max < info.min} onClick={() => onPick(info.id)}>{info.max < info.min ? t('Noch nicht spielbar, bitte ergänzen', 'Not playable yet, please add characters') : t('Dieses Skript spielen', 'Play this script')}</button>
      <div className="btns"><button className="second" onClick={() => onBuild(info.id)}>{info.custom ? t('Bearbeiten', 'Edit') : t('Als Vorlage nehmen', 'Use as a template')}</button><button className="second" onClick={() => exportScript(info)}>{t('Als Datei speichern', 'Save as a file')}</button>{info.custom && <Confirm className="second" ask={t('Wirklich löschen?', 'Really delete?')} onYes={() => { onDrop(info.id); setInfo(null) }}>{t('Löschen', 'Delete')}</Confirm>}</div>
      {['townsfolk', 'outsider', 'minion', 'demon'].map(g => <div className="group" key={g}><h3>{t(TEAMS[g])}</h3>{info.roles.filter(r => R[r].team === g).map(r => <div key={r} className={'row role team-' + g}><span className="disc"><RoleIcon role={r} /></span><span><b>{R[r].name}</b><small>{t(R[r].text)}</small></span></div>)}</div>)}
      {jinxesOf(info.roles).length > 0 && <><h3>{t('Sonderregeln zwischen Charakteren', 'Special rules between characters')}</h3><Jinxes roles={info.roles} /></>}
    </Sheet>}
  </main>
}

export function Players({ script, onBack, onStart }) {
  const t = useT(), sc = S[script], [fab, setFab] = useState(sc.fabled ?? []), [open, setOpen] = useState(false)
  const [list, setList] = useState(() => load('names', []).map(name => ({ name }))), [name, setName] = useState(''), [style, setStyle] = useState('balanced')
  const main = list.filter(p => !p.trav), over = main.length - sc.max
  const add = () => {
    const names = name.split(/[,;\n]/).map(x => x.trim()).filter(Boolean)
    if (names.length) { setList(l => [...l, ...names.map(n => { let k = n, i = 2; while (l.some(p => p.name === k)) k = `${n} ${i++}`; return { name: k } })]); setName('') }
  }
  const move = (i, d) => setList(l => { const n = [...l], j = (i + d + n.length) % n.length; [n[i], n[j]] = [n[j], n[i]]; return n })
  const go = () => { let k = 0; onStart(list.map(p => p.trav ? { name: p.name, traveller: sc.travellers[k % sc.travellers.length], align: k++ % 2 ? 'evil' : 'good' } : { name: p.name }), style, fab) }
  const travellers = list.length - main.length, ok = main.length >= sc.min && over <= 0
  return <main className="page">
    <header className="bar"><button className="icon" onClick={onBack} aria-label={t('Zurück', 'Back')}><ArrowLeft /></button><h1>{t('Wer spielt mit?', 'Who is playing?')}</h1></header>
    <p>{t('Trage alle in Sitzreihenfolge ein, im Uhrzeigersinn. Mehrere Namen trennst du mit Komma.', 'Enter everyone in seating order, clockwise. Separate several names with commas.')}</p>
    <form className="adder" onSubmit={e => { e.preventDefault(); add() }}><input className="field" value={name} onChange={e => setName(e.target.value)} placeholder={t('Name', 'Name')} aria-label={t('Name', 'Name')} autoComplete="off" maxLength={200} enterKeyHint="done" /><button className="second" type="submit"><Plus size={18} />{t('Hinzufügen', 'Add')}</button></form>
    <ol className="plist">{list.map((p, i) => <li key={p.name} className={p.trav ? 'trav' : ''}><span>{p.name}{p.trav && <small>{t('Reisender', 'Traveller')}</small>}</span>
      <button className="icon" aria-pressed={!!p.trav} title={t('Als Reisender spielen', 'Play as a Traveller')} aria-label={`${p.name}: ${t('Reisender', 'Traveller')}`} onClick={() => setList(l => l.map((x, j) => j === i ? { ...x, trav: !x.trav } : x))}><Luggage size={18} /></button>
      <button className="icon" aria-label={`${p.name} ${t('nach oben', 'up')}`} onClick={() => move(i, -1)}><ArrowUp size={18} /></button><button className="icon" aria-label={`${p.name} ${t('nach unten', 'down')}`} onClick={() => move(i, 1)}><ArrowDown size={18} /></button>
      <button className="icon" aria-label={`${p.name} ${t('entfernen', 'remove')}`} onClick={() => setList(l => l.filter((_, j) => j !== i))}><X size={18} /></button></li>)}</ol>
    {list.length === 0 && <p className="empty">{t(`${sc.name} braucht ${sc.min} bis ${sc.max} Spieler. Du als Spielleiter zählst nicht mit.`, `${sc.name} needs ${sc.min} to ${sc.max} players. You as the Storyteller do not count.`)}</p>}
    {over > 0 && <div className="notice"><p>{t(`Das Skript fasst ${sc.max} Spieler. ${over} weitere können als Reisende mitspielen: Ihre Rolle ist öffentlich, ihr Team geheim.`, `This script seats ${sc.max} players. ${over} more can join as Travellers: their role is public, their team secret.`)}</p>
      {travellers + over <= 5 ? <button className="second" onClick={() => setList(l => { let k = over; return [...l].reverse().map(p => !p.trav && k > 0 ? (k--, { ...p, trav: true }) : p).reverse() })}>{t(`Die letzten ${over} zu Reisenden machen`, `Make the last ${over} Travellers`)}</button> : <p>{t('Mehr als 5 Reisende werden unübersichtlich. Teilt euch besser in zwei Runden auf.', 'More than 5 Travellers gets messy. Better split into two games.')}</p>}</div>}
    <section><h2>{t('Wie soll die Runde werden?', 'What kind of game?')}</h2>
      <Seg stacked label={t('Stil', 'Style')} value={style} onChange={setStyle} options={[{ v: 'easy', text: t('Entspannt: einfache Charaktere', 'Relaxed: simple characters') }, { v: 'balanced', text: t('Ausgewogen: fair und abwechslungsreich', 'Balanced: fair and varied') }, { v: 'wild', text: t('Wild: viel Verwirrung', 'Wild: lots of confusion') }]} />
      <button className="row" onClick={() => setOpen(true)}><span><b>{t('Fabled und Loric', 'Fabled and Loric')}</b><small>{fab.length ? fab.map(r => R[r].name).join(', ') : t('Hilfsfiguren für den Spielleiter, meist nicht nötig', 'Helpers for the Storyteller, usually not needed')}</small></span></button></section>
    {open && <Sheet tall title={t('Fabled und Loric', 'Fabled and Loric')} onClose={() => setOpen(false)}><p>{t('Sie gelten für alle und sind öffentlich. Was die App nicht selbst ausführt, erinnert sie dich im Menü.', 'They apply to everyone and are public. Whatever the app cannot run itself is listed in the menu as a reminder.')}</p><FabledList value={fab} onChange={(r, on) => setFab(l => on ? [...l, r] : l.filter(x => x !== r))} /></Sheet>}
    <div className="foot"><button className="primary" disabled={!ok} onClick={go}>{ok ? t(`Charaktere für ${main.length} Spieler verteilen`, `Deal characters to ${main.length} players`) : main.length < sc.min ? t(`Noch ${sc.min - main.length} Spieler`, `${sc.min - main.length} more players`) : t(`${over} Spieler zu viel`, `${over} players too many`)}</button></div>
  </main>
}

const Meter = ({ label, v, text }) => <div className="meter"><span>{label}</span><i><b style={{ width: Math.round(Math.max(0.05, Math.min(1, v)) * 100) + '%' }} /></i><small>{text}</small></div>
export function Review({ s, run, onBack, undo }) {
  const t = useT(), [pid, setPid] = useState(null), [pick, setPick] = useState(null)
  const roles = core(s).map(p => p.role), bad = problems(s.script, roles, s), r = rate(roles), p = P(s, pid)
  const recent = load('recent', []), word = (v, a, b) => v < a ? t('wenig', 'low') : v > b ? t('viel', 'high') : t('mittel', 'medium')
  const herring = s.players.find(x => x.mem.herring), puzzle = s.players.find(x => x.mem.puzzle)
  return <main className="game">
    <header className="bar"><button className="icon" onClick={onBack} aria-label={t('Zurück', 'Back')}><ArrowLeft /></button><h1>{S[s.script].name}</h1>{undo && <button className="icon" onClick={undo} aria-label={t('Rückgängig', 'Undo')}><Undo2 /></button>}</header>
    <Dial s={s} onTap={setPid}><b className="big">{core(s).length}</b><span>{t('Spieler', 'players')}</span></Dial>
    <div className="panel"><div className="panel-body">
      <h2>{t('So startet die Runde', 'This is the line-up')}</h2>
      <p>{t('Tippe einen Spieler an, um seinen Charakter zu ändern.', 'Tap a player to change their character.')}</p>
      {bad.length > 0 && <div className="notice"><p>{t('Weicht von den Regeln ab', 'Differs from the rules')}: {bad.map(b => t(b)).join(', ')}. {t('Du kannst trotzdem starten.', 'You can start anyway.')}</p></div>}
      <div className="meters">
        <Meter label={t('Information', 'Information')} v={r.first * 0.5 + r.ongoing} text={word(r.first * 0.5 + r.ongoing, 0.4, 0.7)} />
        <Meter label={t('Verwirrung', 'Confusion')} v={r.fog / 5} text={word(r.fog, 1, 3)} />
        <Meter label={t('Schwierigkeit', 'Difficulty')} v={(r.complexity - 0.8) / 1.8} text={word(r.complexity, 1.4, 1.9)} />
      </div>
      <ul className="facts">
        {s.players.filter(x => x.believed).map(x => <li key={x.id}>{x.name} {t('ist', 'is the')} {R[x.role].name} {t('und hält sich für', 'and thinks they are the')} <b>{R[x.believed].name}</b></li>)}
        {herring && <li>{t('Falsche Fährte der Fortune Teller', 'Fortune Teller red herring')}: <b>{nameOf(s, herring.mem.herring)}</b></li>}
        {s.off?.includes('lilmonsta') && <li>{t('Der Dämon ist Lil’ Monsta. Niemand hat ihn als Charakter, die Schergen passen nachts abwechselnd auf.', 'The Demon is Lil’ Monsta. Nobody holds it, the Minions take turns babysitting at night.')}</li>}
        {s.flags.bounty && <li><b>{nameOf(s, s.flags.bounty)}</b> {t('ist durch den Bounty Hunter böse', 'is evil because of the Bounty Hunter')}</li>}
        {s.players.filter(x => x.role === 'alchemist' && x.gained).map(x => <li key={'a' + x.id}>{x.name} {t('hat als Alchemist die Fähigkeit', 'has as the Alchemist the ability')}: <b>{R[x.gained].name}</b></li>)}
        {s.players.filter(x => x.role === 'villageidiot').length > 1 && s.effects.filter(e => e.role === 'villageidiot').map(e => <li key={e.uid}>{t('Betrunkener Village Idiot', 'Drunk Village Idiot')}: <b>{nameOf(s, e.target)}</b></li>)}
        {puzzle && <li>{t('Betrunken durch den Puzzlemaster', 'Drunk from the Puzzlemaster')}: <b>{nameOf(s, puzzle.mem.puzzle)}</b></li>}
      </ul>
      {s.fabled?.length > 0 && <p>{s.fabled.map(r => R[r].name).join(', ')} {t(s.fabled.length > 1 ? 'spielen mit.' : 'spielt mit.', s.fabled.length > 1 ? 'are in play.' : 'is in play.')}</p>}
      <Jinxes roles={[...roles, ...(s.off ?? [])]} />
      <div className="btns"><button className="second" onClick={() => run({ type: 'reroll', recent: [roles, ...recent] })}><Dices size={18} />{t('Neu auslosen', 'Reroll')}</button><button className="second" onClick={() => run({ type: 'reseat' })}><Shuffle size={18} />{t('Anders verteilen', 'Deal again')}</button></div>
      <button className="link" onClick={() => run({ type: 'begin' })}>{t('Ohne Verteilen direkt in Nacht 1 (z. B. mit echten Spielsteinen)', 'Skip dealing, go straight to night 1 (e.g. with real tokens)')}</button>
    </div><div className="foot">{s.fabled?.includes('tor') ? <button className="primary" onClick={() => run({ type: 'begin' })}>{t('Tor: niemand erfährt seinen Charakter, weiter zu Nacht 1', 'Tor: nobody learns their character, on to night 1')}</button> : <button className="primary" onClick={() => run({ type: 'reveal' })}>{t('Charaktere zeigen', 'Show characters')}</button>}</div></div>
    {p && !pick && <Sheet title={p.name} onClose={() => setPid(null)}>
      <RoleChip role={p.role} big /><p>{t(R[p.role].text)}</p>
      <div className="btns"><button className="second" onClick={() => setPick('role')}>{t('Charakter ändern', 'Change character')}</button>
        {p.believed && <button className="second" onClick={() => setPick('believed')}>{t('Hält sich für', 'Thinks they are')}: {R[p.believed].name}</button>}</div>
      {p.traveller && <Seg label="Team" value={p.align} onChange={v => run({ type: 'setAlign', pid, align: v })} options={[{ v: 'good', text: t('Gut', 'Good') }, { v: 'evil', text: t('Böse', 'Evil') }]} />}
      {(p.role === 'fortuneteller' || p.believed === 'fortuneteller' || p.role === 'puzzlemaster') && <Hidden s={s} p={p} run={run} />}
    </Sheet>}
    {pick && <RolePicker script={s.script} travellers={p.traveller} title={p.name} teams={pick === 'believed' ? [p.role === 'lunatic' ? 'demon' : 'townsfolk'] : null} dim={r => roles.includes(r)} onClose={() => setPick(null)} onPick={r => { run({ type: pick === 'role' ? 'setupRole' : 'setupBelieve', pid, role: r }); setPick(null) }} />}
  </main>
}
/** Hidden Storyteller choices tied to one character. */
export function Hidden({ s, p, run }) {
  const t = useT(), key = p.role === 'puzzlemaster' ? 'puzzle' : 'herring'
  return <label className="q"><small>{key === 'puzzle' ? t('Heimlich betrunken', 'Secretly drunk') : t('Falsche Fährte', 'Red herring')}</small>
    <select className="field" value={p.mem[key] ?? ''} onChange={e => run({ type: 'setHidden', pid: p.id, key, value: e.target.value })}>{s.players.filter(x => key === 'herring' ? x.align === 'good' : x.id !== p.id).map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
}

export function Reveal({ s, run }) {
  const t = useT(), [i, setI] = useState(0), [open, setOpen] = useState(false), p = s.players[i], shown = p && (p.believed ?? p.role)
  const evil = p?.role === 'lunatic' || (p?.align === 'evil' && !p.believed)
  if (!p) return <main className="show"><div className="show-in"><h1>{t('Alle kennen ihren Charakter', 'Everyone knows their character')}</h1><p>{t('Nimm das Gerät zurück. Jetzt schließen alle die Augen.', 'Take the device back. Now everyone closes their eyes.')}</p></div><button className="primary" onClick={() => run({ type: 'begin' })}>{t('Nacht 1 beginnen', 'Begin night 1')}</button><button className="link" onClick={() => setI(0)}><RotateCcw size={16} />{t('Noch einmal zeigen', 'Show again')}</button></main>
  return <main className="show">
    <div className="show-in">{open ? <>
      <p className="for">{p.name}, {t('du bist', 'you are the')}</p>
      <div className={'reveal team-' + R[shown].team}><RoleIcon role={shown} size={110} /></div>
      <h1>{R[shown].name}</h1><p className="side">{t(TEAMS[R[shown].team])}, {evil ? t('böse', 'evil') : t('gut', 'good')}</p><p className="rtext">{t(R[shown].text)}</p></>
      : <><p className="for">{i + 1} / {s.players.length}</p><h1>{t(`Gib das Gerät an ${p.name}`, `Hand the device to ${p.name}`)}</h1><p>{t('Niemand sonst darf hinsehen.', 'Nobody else may look.')}</p></>}</div>
    <button className="primary" onClick={() => { if (open) { setOpen(false); setI(i + 1) } else setOpen(true) }}>{open ? t('Verstanden, verdecken', 'Got it, hide') : t(`Ich bin ${p.name}`, `I am ${p.name}`)}</button>
    {!open && <Confirm className="link" ask={t('Wirklich überspringen?', 'Really skip?')} onYes={() => setI(s.players.length)}>{t('Überspringen', 'Skip')}</Confirm>}
  </main>
}
