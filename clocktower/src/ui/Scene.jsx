// Full-screen moments for the whole table, the retelling, and the mood settings.
import React, { useEffect, useState, useSyncExternalStore } from 'react'
import { ArrowLeft, Volume2, X } from 'lucide-react'
import { recap } from '../engine/story.js'
import { nameOf } from '../engine/core.js'
import { R } from '../engine/roles.js'
import { RoleIcon, Seg, Sheet, useT } from './kit.jsx'
import { getTrack, setTrack } from './music.js'
import { SCENE_SOUND, TOLL, bells, getFx, setFx, subscribe } from './sound.js'

export const useFx = () => useSyncExternalStore(subscribe, getFx)

/** The village: one drawing, lit differently for every moment. */
export function Village() {
  return <svg className="village" viewBox="0 0 400 300" preserveAspectRatio="xMidYMax meet" aria-hidden>
    <g className="rays">{Array.from({ length: 12 }, (_, i) => <path key={i} d="M236 118 L206 -780 L266 -780 Z" transform={`rotate(${i * 30} 236 118)`} />)}</g>
    <circle className="orb" cx="236" cy="118" r="44" /><circle className="shade" cx="236" cy="118" r="44" />
    <g className="crows">{[[112, 96], [138, 74], [128, 128], [272, 58]].map(([x, y], i) => <path key={i} d={`M${x} ${y} q7 -9 13 0 q6 -9 13 0`} />)}</g>
    {/* the houses repeat to both sides so wide screens are filled too */}
    {[-798, -399, 399, 798].map(x => <g key={x} transform={`translate(${x} 0)`}><path className="far" d="M0 300 V232 L38 208 72 230 104 204 140 228 196 200 262 226 298 202 330 226 366 206 400 230 V300 Z" /><path className="near" d="M0 300 V262 L30 240 58 260 V252 L92 226 126 252 V266 L160 244 196 266 230 246 262 262 V250 L300 224 336 250 V262 L368 240 400 262 V300 Z" /></g>)}
    <path className="far" d="M0 300 V232 L38 208 72 230 104 204 140 228 V300 Z M262 300 V226 L298 202 330 226 366 206 400 230 V300 Z" />
    <path className="near" d="M168 300 V120 L200 62 232 120 V300 Z M0 300 V262 L30 240 58 260 V252 L92 226 126 252 V268 H168 V300 Z M232 300 V264 H262 V250 L300 224 336 250 V262 L368 240 400 262 V300 Z" />
    <circle className="dialface" cx="200" cy="146" r="20" /><path className="hands" d="M200 146 V132 M200 146 L209 151" />
    <g className="lights">{[[86, 252], [100, 252], [22, 264], [290, 250], [310, 250], [362, 264], [194, 196], [194, 232]].map(([x, y], i) => <rect key={i} x={x} y={y} width="9" height="12" style={{ '--i': i }} />)}</g>
  </svg>
}
export function Scene({ scene, onClose, label, silent }) {
  const t = useT(), fx = useFx(), step = scene.kind === 'dawn' && scene.tolls ? TOLL : 0.5
  useEffect(() => { if (!silent) SCENE_SOUND[scene.kind]?.(scene) }, [])
  return <div className={'scene ' + scene.kind + (scene.lines.length > 1 ? ' many' : '') + (silent ? ' tv' : '')} role="dialog" aria-modal="true" aria-label={t(scene.title)}>
    <Village />
    <div className="scene-in"><h1>{t(scene.title)}</h1>
      {scene.lines.map((l, i) => <div key={i} className="beat" style={{ animationDelay: 0.7 + i * step + 's' }}>{l.name && <b className={l.alive ? 'alive' : ''}>{l.name}</b>}{fx.lines && <p>{t(l.text)}</p>}</div>)}
      {scene.call && <p className="call">{t(scene.call)}</p>}</div>
    {onClose && <button className="primary" onClick={onClose}>{label}</button>}
  </div>
}
export function Recap({ s, onClose }) {
  const t = useT(), pages = recap(s), [i, setI] = useState(0), p = pages[i], last = i === pages.length - 1
  return <div className={'show recap' + (p.end ? ' ' + s.over.side : p.night ? ' bynight' : p.night === false ? ' byday' : '')} role="dialog" aria-modal="true" aria-label={t('Auflösung', 'The full story')}>
    <Village />
    <div className="steps" aria-label={`${i + 1} / ${pages.length}`}>{pages.map((_, k) => <i key={k} className={k <= i ? 'on' : ''} />)}</div>
    <div className="show-in" key={i}><h1>{t(p.title)}</h1>
      {p.people && <div className={'cast' + (p.people.length > 6 ? ' many' : '')}>{p.people.map(x => <div key={x.pid} className={'team-' + R[x.role].team}><span className={'disc team-' + R[x.role].team}><RoleIcon role={x.role} size={p.people.length > 6 ? 20 : 30} /></span><b>{nameOf(s, x.pid)}</b><small>{R[x.role].name}</small></div>)}</div>}
      <ul className="tale">{p.items.map((x, k) => <li key={k}>{t(x)}</li>)}</ul></div>
    <div className="foot">{i > 0 && <button className="icon" onClick={() => setI(i - 1)} aria-label={t('Zurück', 'Back')}><ArrowLeft /></button>}<button className="primary" onClick={() => last ? onClose() : setI(i + 1)}>{last ? t('Fertig', 'Done') : t('Weiter', 'Next')}</button></div>
  </div>
}
/** Files stay on the device. Streaming services cannot be controlled from a game, so a playlist is only a link. */
function Music() {
  const t = useT(), fx = useFx(), [names, setNames] = useState({}), [err, setErr] = useState(false), slots = [['night', t('Musik für die Nacht', 'Music for the night')], ['day', t('Musik für den Tag', 'Music for the day')]]
  const look = () => Promise.all(slots.map(([k]) => getTrack(k))).then(r => setNames({ night: r[0]?.name, day: r[1]?.name }))
  useEffect(() => { look() }, [])
  const put = (k, f) => { setErr(false); setTrack(k, f).then(look, () => setErr(true)) }, ok = /^https:\/\/\S+$/.test(fx.playlist)
  return <><h3>{t('Eigene Musik', 'Your own music')}</h3>
    {slots.map(([k, label]) => <div className="track-row" key={k}><span><b>{label}</b><small>{names[k] ?? t('Keine Datei gewählt', 'No file chosen')}</small></span>
      <label className="second slim">{names[k] ? t('Ändern', 'Change') : t('Wählen', 'Choose')}<input type="file" accept="audio/*" aria-label={label} onChange={e => { const f = e.target.files[0]; if (f) put(k, f); e.target.value = '' }} /></label>
      {names[k] && <button className="icon" onClick={() => put(k, null)} aria-label={t('Entfernen', 'Remove') + ': ' + label}><X size={20} /></button>}</div>)}
    {err && <p className="broken">{t('Die Datei ließ sich nicht speichern. Vielleicht ist der Speicher voll.', 'The file could not be saved. Storage may be full.')}</p>}
    <p className="why">{t('Die App wechselt die Musik mit Nacht und Tag. Die Dateien bleiben auf diesem Gerät.', 'The app switches the music with night and day. The files stay on this device.')}</p>
    <label className="lbl"><small>{t('Oder Link zu eurer Playlist, zum Beispiel bei Spotify', 'Or a link to your playlist, for example on Spotify')}</small><input className="field" type="url" inputMode="url" value={fx.playlist} onChange={e => setFx({ playlist: e.target.value.trim() })} placeholder="https://" /></label>
    {ok && <a className="second" href={fx.playlist} target="_blank" rel="noreferrer">{t('Playlist öffnen', 'Open playlist')}</a>}</>
}
export function Mood({ onClose }) {
  const t = useT(), fx = useFx(), sw = (k, de, en, subDe, subEn) => <button className="row switch" role="switch" aria-checked={fx[k]} onClick={() => setFx({ [k]: !fx[k] })}><span><b>{t(de, en)}</b><small>{t(subDe, subEn)}</small></span><i /></button>
  return <Sheet title={t('Stimmung', 'Atmosphere')} onClose={onClose}>
    <small>{t('Lautstärke', 'Volume')}</small><Seg label={t('Lautstärke', 'Volume')} value={fx.volume} onChange={volume => setFx({ volume })} options={[{ v: 'off', text: t('Aus', 'Off') }, { v: 'low', text: t('Leise', 'Low') }, { v: 'mid', text: t('Mittel', 'Medium') }, { v: 'high', text: t('Laut', 'Loud') }]} />
    {sw('bells', 'Glocken und Effekte', 'Bells and effects', 'Ein Schlag pro Toten, dazu Hinrichtung und Spielende', 'One toll per death, plus executions and the ending')}
    {sw('scenes', 'Große Momente', 'Big moments', 'Bilder für alle bei Nacht, Morgen, Hinrichtung und Ende', 'Pictures for everyone at night, dawn, execution and the end')}
    {sw('lines', 'Vorlesetexte', 'Read-aloud lines', 'Kurze Sätze zum Vorlesen, ohne Hinweise auf Rollen', 'Short lines to read out, with no hints about characters')}
    <button className="second" disabled={fx.volume === 'off' || !fx.bells} onClick={() => bells(1)}><Volume2 size={18} />{t('Glocke anhören', 'Hear the bell')}</button>
    <Music />
    <p className="why">{t('Am besten klingt es mit einer Bluetooth-Box in der Tischmitte.', 'It sounds best with a Bluetooth speaker in the middle of the table.')}</p>
  </Sheet>
}
