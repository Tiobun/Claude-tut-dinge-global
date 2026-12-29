// The public screen for a TV or second monitor. It only ever receives publicState().
import React, { useEffect, useState } from 'react'
import { Maximize } from 'lucide-react'
import { Lang, useT } from './kit.jsx'
import Dial from './Dial.jsx'
import { Scene, Village } from './Scene.jsx'
import { listen } from './channel.js'

function Countdown({ timer }) {
  const [, tick] = useState(0)
  useEffect(() => { const k = setInterval(() => tick(x => x + 1), 250); return () => clearInterval(k) }, [])
  const left = timer.end ? Math.max(0, Math.round((timer.end - Date.now()) / 1000)) : timer.left
  return <div className={'count' + (left <= 30 ? ' soon' : '')}>{Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</div>
}
function Stage({ d, timer }) {
  const t = useT(), name = id => d.players.find(p => p.id === id)?.name
  if (d.scene) return <Scene key={d.scene.kind + d.n} scene={d.scene} silent />
  const players = d.players.map(p => ({ ...p, alive: !p.dead, align: '' })), c = d.current, living = d.players.filter(p => !p.dead).length
  const title = d.phase === 'intro' ? t('Willkommen im Dorf', 'Welcome to the village') : d.phase === 'over' ? (d.over === 'good' ? t('Gut gewinnt', 'Good wins') : t('Böse gewinnt', 'Evil wins')) : d.phase === 'night' ? t(`Nacht ${d.n}`, `Night ${d.n}`) : t(`Tag ${d.n}`, `Day ${d.n}`)
  return <div className={'stage ' + d.phase}><Village />
    <div className="ring"><Dial s={{ players, effects: [] }} hideRoles enabled={() => true} hand={c?.who ?? d.block} picked={c ? Object.fromEntries(c.hands.map(h => [h, true])) : {}}><b className="big">{c && !d.hush ? c.hands.length : living}</b><span>{c && !d.hush ? t('Hände', 'hands') : t('leben', 'alive')}</span></Dial></div>
    <div className="board"><h1>{title}</h1>
      {d.phase === 'night' && <p className="lead">{t('Das Dorf schläft.', 'The village is asleep.')}</p>}
      {d.phase === 'day' && <>
        {c ? <><p className="lead">{t(`${name(c.by)} nominiert`, `${name(c.by)} nominates`)}</p><h2>{name(c.who)}</h2><p>{d.hush ? t('Augen zu: Es wird geheim abgestimmt.', 'Eyes closed: this vote is secret.') : <>{t('Nötig', 'Needed')}: {Math.max(d.need, d.top)}{d.top ? '+' : ''}</>}</p></>
          : d.block ? <><p className="lead">{t('Auf dem Block', 'On the block')}</p><h2>{name(d.block)}</h2><p>{d.top} {t('Stimmen', 'votes')}</p></>
            : <p className="lead">{d.closed ? t('Der Tag ist vorbei.', 'The day is over.') : d.tie ? t('Gleichstand', 'Tie') : t('Das Dorf berät sich.', 'The town is talking.')}</p>}
        {timer && !c && !d.closed && <Countdown timer={timer} />}
        {d.votes.length > 0 && <ul className="votes">{d.votes.map((v, i) => <li key={i} className={v.who === d.block ? 'on' : ''}><span>{name(v.who)}</span><b>{v.n}</b></li>)}</ul>}</>}
    </div></div>
}
export default function PublicScreen() {
  const [d, setD] = useState(null), [timer, setTimer] = useState(null), lang = d?.lang ?? (navigator.language.startsWith('de') ? 'de' : 'en')
  useEffect(() => listen(m => m.kind === 'state' ? setD(m.data) : m.kind === 'timer' && setTimer(m.data)), [])
  useEffect(() => { document.documentElement.dataset.phase = 'night'; document.documentElement.lang = lang }, [lang])
  const full = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.().catch(() => {})
  return <Lang.Provider value={lang}>{d ? <Stage d={d} timer={timer} /> : <div className="stage night"><Village /><div className="board"><h1>Glockenturm</h1><p className="lead">{lang === 'de' ? 'Sobald auf diesem Gerät ein Spiel läuft, erscheint hier das Dorf.' : 'The village appears here once a game is running on this device.'}</p></div></div>}
    <button className="icon full" onClick={full} aria-label={lang === 'de' ? 'Vollbild' : 'Full screen'}><Maximize /></button></Lang.Provider>
}
