import React, { useState } from 'react'
import { Check } from 'lucide-react'
import { P, nameOf } from '../engine/core.js'
import { R } from '../engine/roles.js'
import { S } from '../engine/scripts.js'
import { sheet } from '../engine/night.js'
import { baseCounts } from '../engine/setup.js'
import { Confirm, RoleChip, RoleIcon, RolePicker, Seg, Sheet, useT } from './kit.jsx'
import { canShow } from './channel.js'
import { pack } from '../engine/savefile.js'
import { Mood } from './Scene.jsx'
import { Log } from './Game.jsx'
import { FabledList, Jinxes } from './Script.jsx'
import { jinxesOf } from '../engine/jinx.js'

export function NightList({ s, run, onClose }) {
  const t = useT()
  return <Sheet tall title={t(`Nacht ${s.n}: Reihenfolge`, `Night ${s.n}: order`)} onClose={onClose}><p>{t('Tippe auf einen Eintrag, um diesen Spieler jetzt (noch einmal) aufzuwecken.', 'Tap an entry to wake that player now, even again.')}</p>
    <ol className="order">{sheet(s).map((x, i) => <li key={i}><button className={'row role' + (x.done ? ' faded' : '')} disabled={!x.pid} onClick={() => { run({ type: 'wake', pid: x.pid, key: x.key }); onClose() }}><span className={'disc team-' + (R[x.key]?.team ?? (x.key === 'demoninfo' ? 'demon' : 'minion'))}>{x.done ? <Check size={20} /> : <RoleIcon role={{ minioninfo: 'poisoner', demoninfo: 'imp' }[x.key] ?? x.key} />}</span><span><b>{R[x.key]?.name ?? (x.key === 'minioninfo' ? t('Schergen-Info', 'Minion info') : t('Dämonen-Info', 'Demon info'))}</b><small>{x.pid ? nameOf(s, x.pid) : ''}</small></span></button></li>)}</ol></Sheet>
}
async function saveFile(s) {
  const file = new File([pack(s)], `glockenturm-${s.n}.json`, { type: 'application/json' })
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); return } catch (e) { if (e.name === 'AbortError') return } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000)
}
export default function Menu({ s, run, onClose, home, lang, setLang }) {
  const t = useT(), [view, setView] = useState(null), [name, setName] = useState(''), [role, setRole] = useState(S[s.script].travellers[0]), [align, setAlign] = useState('good'), [pick, setPick] = useState(false)
  if (view === 'log') return <Sheet tall title={t('Spielverlauf', 'Game log')} onClose={() => setView(null)}><Log s={s} /></Sheet>
  if (view === 'fabled') return <Sheet tall title={t('Fabled und Loric', 'Fabled and Loric')} onClose={() => setView(null)}><FabledList value={s.fabled ?? []} onChange={(id, on) => run({ type: 'setFabled', id, on })} /></Sheet>
  if (view === 'jinx') { const now = [...new Set([...s.players.flatMap(p => [p.role, p.gained]), ...(s.off ?? []), s.st?.role].filter(Boolean))]; return <Sheet tall title={t('Sonderregeln (Jinxes)', 'Special rules (jinxes)')} onClose={() => setView(null)}><h3>{t('Gerade im Spiel', 'In play right now')}</h3>{jinxesOf(now).length ? <Jinxes roles={now} /> : <p>{t('Keine.', 'None.')}</p>}<h3>{t('Auf dem Skript', 'On the script')}</h3><Jinxes all roles={S[s.script].roles} /></Sheet> }
  if (view === 'mood') return <Mood onClose={() => setView(null)} />
  if (view === 'roles') return <RolePicker script={s.script} title={S[s.script].name} onClose={() => setView(null)} onPick={() => {}} dim={r => !s.players.some(p => p.role === r)} />
  if (pick) return <RolePicker script={s.script} travellers title={t('Reisender', 'Traveller')} onClose={() => setPick(false)} onPick={r => { setRole(r); setPick(false) }} />
  if (view === 'trav') return <Sheet title={t('Reisender kommt dazu', 'A Traveller arrives')} onClose={() => setView(null)}>
    <input className="field" value={name} onChange={e => setName(e.target.value)} placeholder={t('Name', 'Name')} /><button className="slot" onClick={() => setPick(true)}><small>{t('Charakter', 'Character')}</small><span><RoleIcon role={role} size={18} />{R[role].name}</span></button><p>{t(R[role].text)}</p>
    <Seg label="Team" value={align} onChange={setAlign} options={[{ v: 'good', text: t('Gut', 'Good') }, { v: 'evil', text: t('Böse', 'Evil') }]} />
    <p className="why">{t('Setzt sich ans Ende der Runde. Die Position änderst du im Menü unter „Sitzordnung“.', 'Sits at the end of the circle. Change the position in the menu under “Seating”.')}</p>
    <button className="primary" disabled={!name.trim()} onClick={() => { run({ type: 'addTraveller', name: name.trim(), role, align }); onClose() }}>{t('Dazusetzen', 'Add')}</button></Sheet>
  if (view === 'seats') return <Sheet tall title={t('Sitzordnung', 'Seating')} onClose={() => setView(null)}><ol className="plist">{s.players.map((p, i) => <li key={p.id}><span>{p.name}</span>{i > 0 && <button className="second slim" onClick={() => run({ type: 'move', pid: p.id, to: i - 1 })}>{t('Nach vorn', 'Move up')}</button>}</li>)}</ol></Sheet>
  const c = baseCounts(s.players.filter(p => !p.traveller).length)
  return <Sheet title={t('Menü', 'Menu')} onClose={onClose}>
    <p>{S[s.script].name}. {t(`Üblich: ${c[0]} Dorfbewohner, ${c[1]} Außenseiter, ${c[2]} Schergen, 1 Dämon.`, `Usual: ${c[0]} Townsfolk, ${c[1]} Outsiders, ${c[2]} Minions, 1 Demon.`)}</p>
    {s.bluffs?.length > 0 && <div className="chips">{s.bluffs.map(r => <RoleChip key={r} role={r} />)}<small>{t('Tarnungen des Dämons', 'Demon bluffs')}</small></div>}
    <button className="row" onClick={() => setView('mood')}>{t('Stimmung: Klang, Bilder, Vorlesetexte', 'Atmosphere: sound, pictures, read-aloud lines')}</button>
    {canShow && <button className="row" onClick={() => window.open('/?dorf', 'dorf', 'popup,width=1280,height=720')}><span><b>{t('Dorfansicht öffnen', 'Open the village screen')}</b><small>{t('Zweites Fenster für Fernseher oder Monitor, zeigt nur Öffentliches', 'Second window for a TV or monitor, shows only public facts')}</small></span></button>}
    <button className="row" onClick={() => saveFile(s)}><span><b>{t('Spielstand als Datei sichern', 'Save the game as a file')}</b><small>{t('Zum Weiterspielen auf einem anderen Gerät. Enthält alle Rollen.', 'To continue on another device. Contains every character.')}</small></span></button>
    <button className="row" onClick={() => setView('log')}>{t('Spielverlauf', 'Game log')}</button><button className="row" onClick={() => setView('roles')}>{t('Alle Charaktere nachschlagen', 'Look up characters')}</button>
    {jinxesOf(S[s.script].roles).length > 0 && <button className="row" onClick={() => setView('jinx')}><span><b>{t('Sonderregeln zwischen Charakteren', 'Special rules between characters')}</b><small>{t('Wenn sich zwei Fähigkeiten beißen', 'For abilities that clash')}</small></span></button>}
    <button className="row" onClick={() => setView('fabled')}><span><b>{t('Fabled und Loric', 'Fabled and Loric')}</b>{s.fabled?.length > 0 && <small>{s.fabled.map(r => R[r].name).join(', ')}</small>}</span></button>
    {s.fabled?.map(r => <p key={r} className="why"><b>{R[r].name}:</b> {t(R[r].text)}</p>)}{S[s.script].rules?.map((x, i) => <p key={i} className="why">{x}</p>)}
    <button className="row" onClick={() => setView('trav')}>{t('Reisenden dazusetzen', 'Add a Traveller')}</button><button className="row" onClick={() => setView('seats')}>{t('Sitzordnung ändern', 'Change seating')}</button>
    <Seg label={t('Sprache', 'Language')} options={[{ v: 'de', text: 'Deutsch' }, { v: 'en', text: 'English' }]} value={lang} onChange={setLang} />
    <h3>{t('Spiel beenden', 'End the game')}</h3>
    <div className="btns"><Confirm className="second" ask={t('Sicher?', 'Sure?')} onYes={() => { run({ type: 'finish', side: 'good' }); onClose() }}>{t('Gut gewinnt', 'Good wins')}</Confirm><Confirm className="second" ask={t('Sicher?', 'Sure?')} onYes={() => { run({ type: 'finish', side: 'evil' }); onClose() }}>{t('Böse gewinnt', 'Evil wins')}</Confirm></div>
    <button className="link" onClick={home}>{t('Zur Startseite, der Spielstand bleibt gespeichert', 'To the start page, the game stays saved')}</button>
  </Sheet>
}
void P
