// Everything the Storyteller can override for one player, at any time.
import React, { useState } from 'react'
import { X } from 'lucide-react'
import { P, effectActive, impaired, townsfolkNeighbours } from '../engine/core.js'
import { R } from '../engine/roles.js'
import { NIGHT } from '../engine/night.js'
import { RoleChip, RolePicker, Seg, Sheet, useT } from './kit.jsx'
import { Hidden } from './Setup.jsx'

const NAMES = { muted: ['Keine Fähigkeit', 'No ability'], drunk: ['Betrunken', 'Drunk'], poison: ['Vergiftet', 'Poisoned'], monk: ['Sicher vor dem Dämon', 'Safe from the Demon'], safe: ['Kann nicht sterben', 'Cannot die'], spared: ['Überlebt Hinrichtung', 'Survives execution'], witch: ['Verflucht', 'Cursed'], mad: ['Wahnsinn', 'Mad'], keeps: ['Behält Fähigkeit', 'Keeps ability'], healthy: ['Nüchtern und gesund', 'Sober and healthy'], vote3: ['Stimme zählt dreifach', 'Vote counts triple'], voteneg: ['Stimme zählt negativ', 'Vote counts negatively'] }
export default function PlayerSheet({ s, pid, run, onClose }) {
  const t = useT(), p = P(s, pid), [pick, setPick] = useState(null), [msg, setMsg] = useState('')
  if (!p) return null
  const bad = impaired(s, pid), effects = s.effects.filter(e => e.target === pid), keys = [...new Set([p.role, p.believed, p.gained])].filter(r => r && NIGHT[r] && !NIGHT[r].special)
  const nd = bad?.role === 'nodashii' && s.players.find(x => x.role === 'nodashii' && townsfolkNeighbours(s, x.id).includes(pid))
  if (pick) return <RolePicker script={s.script} travellers={p.traveller && pick === 'role'} title={p.name} none={pick === 'gained' && t('Keine zusätzliche Fähigkeit', 'No extra ability')} onClose={() => setPick(null)} onPick={r => { run({ type: { role: 'setRole', believed: 'setBelieved', gained: 'setGained' }[pick], pid, role: r }); setPick(null) }} />
  return <Sheet title={p.name} onClose={onClose}>
    <RoleChip role={p.role} big />
    <p>{t(R[p.role].text)}</p>
    {p.believed && <p>{t('Hält sich für', 'Thinks they are the')} <b>{R[p.believed].name}</b>.</p>}
    {p.gained && <p>{t('Hat zusätzlich die Fähigkeit von', 'Also has the ability of the')} <b>{R[p.gained].name}</b>.</p>}
    {p.sitter && <p className="broken">{t('Passt auf Lil’ Monsta auf und ist damit der Dämon.', 'Babysits Lil’ Monsta and so is the Demon.')}</p>}
    {p.mem.all?.length > 0 && <p>{t('Hat als Hermit diese Fähigkeiten', 'As the Hermit has these abilities')}: {p.mem.all.map(r => R[r].name).join(', ')}.</p>}
    {p.mem.host && <p>{t('Wirt', 'Host')}: <b>{P(s, p.mem.host)?.name}</b></p>}{p.mem.word && <p>{t('Geheimes Wort', 'Secret word')}: <b>{p.mem.word}</b></p>}{p.mem.phrase && <p>{t('Geheimer Satz', 'Secret phrase')}: <b>{p.mem.phrase}</b></p>}{p.mem.paw && <p>{t('Wirkt auf den Lycanthrope böse', 'Seems evil to the Lycanthrope')}: <b>{P(s, p.mem.paw)?.name}</b></p>}{p.mem.fear && <p>{t('Gewählt vom Fearmonger', 'Chosen by the Fearmonger')}: <b>{P(s, p.mem.fear)?.name}</b></p>}
    <h3>{t('Zustand', 'State')}</h3>
    <div className="btns">
      {p.alive ? <><button className="second" onClick={() => run({ type: 'kill', pid })}>{t('Stirbt', 'Dies')}</button><button className="second" onClick={() => run({ type: 'killQuiet', pid })}>{t('Stirbt ohne Folgen', 'Dies, no triggers')}</button></>
        : <><button className="second" onClick={() => run({ type: 'revive', pid })}>{t('Wiederbeleben', 'Bring back')}</button><button className="second" onClick={() => run({ type: 'ghost', pid })}>{p.ghostVote ? t('Letzte Stimme verbraucht', 'Last vote used') : t('Letzte Stimme zurückgeben', 'Give last vote back')}</button></>}
    </div>
    <Seg label="Team" value={p.align} onChange={v => run({ type: 'setAlign', pid, align: v })} options={[{ v: 'good', text: t('Gut', 'Good') }, { v: 'evil', text: t('Böse', 'Evil') }]} />
    <h3>{t('Wirkungen', 'Effects')}</h3>
    {nd && <p className="broken">{t('Vergiftet durch den No Dashii daneben', 'Poisoned by the nearby No Dashii')} ({nd.name}).</p>}
    <ul className="effects">{effects.map(e => <li key={e.uid} className={effectActive(s, e) ? '' : 'off'}><span>{t(...(NAMES[e.type] ?? [e.type, e.type]))}{e.as ? `: ${R[e.as].name}` : e.about ? `: ${P(s, e.about)?.name}` : ''}<small>{e.role ? R[e.role].name : t('Spielleiter', 'Storyteller')}{e.dusk ? t(`, bis Ende Tag ${e.dusk}`, `, until end of day ${e.dusk}`) : ''}{effectActive(s, e) ? '' : t(', ruht gerade', ', currently inactive')}</small></span><button className="icon" onClick={() => run({ type: 'removeEffect', uid: e.uid })} aria-label={t('Wirkung entfernen', 'Remove effect')}><X size={18} /></button></li>)}</ul>
    <div className="chips">{['drunk', 'poison', 'monk', 'safe', 'spared'].map(e => <button key={e} className="pill" onClick={() => run({ type: 'addEffect', pid, effect: e })}>+ {t(...NAMES[e])}</button>)}</div>
    {(p.mem.herring && [p.role, p.believed, p.gained].includes('fortuneteller') || p.role === 'puzzlemaster') && <Hidden s={s} p={p} run={run} />}
    <h3>{t('Charakter', 'Character')}</h3>
    <div className="btns"><button className="second" onClick={() => setPick('role')}>{t('Charakter ändern', 'Change character')}</button>{p.believed && <button className="second" onClick={() => setPick('believed')}>{t('Glaube ändern', 'Change belief')}</button>}<button className="second" onClick={() => setPick('gained')}>{t('Fähigkeit geben', 'Give ability')}</button><button className="second" onClick={() => run({ type: 'resetUsed', pid })}>{t('Einmal-Fähigkeit auffrischen', 'Refresh once-per-game')}</button></div>
    {['night', 'dawn'].includes(s.phase) && keys.length > 0 && <><h3>{t('Jetzt aufwecken', 'Wake now')}</h3><div className="btns">{keys.map(k => <button key={k} className="second" onClick={() => { run({ type: 'wake', pid, key: k }); onClose() }}>{R[k].name}</button>)}</div></>}
    <h3>{t('Notiz und Nachricht', 'Note and message')}</h3>
    <input className="field" value={p.note} onChange={e => run({ type: 'note', pid, note: e.target.value })} placeholder={t('Notiz nur für dich', 'Note, only for you')} />
    <form className="adder" onSubmit={e => { e.preventDefault(); if (msg.trim()) { run({ type: 'tell', pid, text: msg.trim() }); setMsg(''); onClose() } }}><input className="field" value={msg} onChange={e => setMsg(e.target.value)} placeholder={t('Nachts mitteilen', 'Tell them at night')} /><button className="second" type="submit">{t('Vormerken', 'Queue')}</button></form>
    <div className="adder"><input className="field" value={p.name} aria-label={t('Name', 'Name')} onChange={e => run({ type: 'rename', pid, name: e.target.value })} />{p.traveller && <button className="second" onClick={() => { run({ type: 'dropPlayer', pid }); onClose() }}>{t('Reist ab', 'Leaves')}</button>}</div>
  </Sheet>
}
