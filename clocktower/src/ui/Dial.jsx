// The Grimoire as a clock face: players sit on the rim, the hand points at whoever is up.
import React, { useRef } from 'react'
import { Baby, Beer, Drama, FlaskConical, MicOff, Shield, ShieldHalf, Vote, WandSparkles } from 'lucide-react'
import { RoleIcon, useT } from './kit.jsx'
import { R } from '../engine/roles.js'
import { effectActive, impaired, seemsAlive } from '../engine/core.js'

const MARK = { monk: Shield, safe: Shield, spared: ShieldHalf, mad: Drama, muted: MicOff, witch: WandSparkles }
export function statuses(s, p) {
  const out = [], bad = impaired(s, p.id)
  if (bad) out.push({ k: bad.type, I: bad.type === 'poison' ? FlaskConical : bad.type === 'muted' ? MicOff : Beer })
  if (p.sitter) out.push({ k: 'sitter', I: Baby })
  for (const e of s.effects) if (e.target === p.id && MARK[e.type] && effectActive(s, e) && !out.some(x => x.k === e.type)) out.push({ k: e.type, I: MARK[e.type] })
  return out
}
export default function Dial({ s, onTap, picked = {}, enabled, hand, children, hideRoles, voting }) {
  const t = useT(), n = s.players.length, i = s.players.findIndex(p => p.id === hand)
  // Turn the hand the short way round instead of spinning back across the dial.
  const angle = useRef(0)
  if (i >= 0) angle.current += ((i / n * 360 - angle.current) % 360 + 540) % 360 - 180
  const size = n <= 7 ? 19 : n <= 9 ? 17 : n <= 12 ? 14.5 : n <= 15 ? 12.4 : 10.2
  return <div className="dial" style={{ '--tok': size + 'cqw' }}>
    <div className="face" aria-hidden>
      {Array.from({ length: 60 }, (_, k) => <i key={k} className={k % 5 ? '' : 'hour'} style={{ transform: `rotate(${k * 6}deg)` }} />)}
    </div>
    {i >= 0 && <div className="hand" style={{ transform: `rotate(${angle.current}deg)` }} aria-hidden />}
    <div className="hub">{children}</div>
    {s.players.map((p, k) => {
      const a = k / n * 2 * Math.PI, r = 50 - size / 2 - 2.6, dead = !seemsAlive(p), can = !enabled || enabled(p), mark = picked[p.id]
      const st = hideRoles ? [] : statuses(s, p)
      return <button key={p.id} className={`token team-${hideRoles ? 'none' : p.traveller ? 'traveller' : R[p.role]?.team} ${p.align} ${dead ? 'dead' : ''} ${mark ? 'picked' : ''} ${can ? '' : 'dim'} ${hand === p.id ? 'up' : ''}`}
        style={{ left: 50 + r * Math.sin(a) + '%', top: 49 - r * Math.cos(a) + '%' }} onClick={() => onTap?.(p.id)}
        aria-pressed={!!mark} aria-label={`${p.name}${hideRoles ? '' : ', ' + R[p.role]?.name}${dead ? ', ' + t('tot', 'dead') : ''}`}>
        <span className="disc">{hideRoles || !p.role ? <b>{p.name.slice(0, 1).toUpperCase()}</b> : <RoleIcon role={p.role} size="52%" />}
          {!hideRoles && (p.believed || p.gained) && <em className="alt"><RoleIcon role={p.believed ?? p.gained} size="66%" /></em>}</span>
        <span className="name">{p.name}</span>
        {!hideRoles && n <= 12 && <span className="rname">{R[p.role]?.name}</span>}
        {st.length > 0 && <span className="marks">{st.slice(0, 3).map(({ k, I }) => <span key={k} className={'m-' + k}><I size="68%" /></span>)}</span>}
        {dead && p.ghostVote && <span className="ghost" title={t('Hat noch eine Stimme', 'Still has a vote')}><Vote size="70%" /></span>}
        {mark && mark !== true && <span className="tag">{mark}</span>}
      </button>
    })}
  </div>
}
