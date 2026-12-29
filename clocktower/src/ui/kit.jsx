// Small shared building blocks.
import React, { createContext, useContext, useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { ICONS } from './icons.js'
import { R, TEAMS } from '../engine/roles.js'
import { S } from '../engine/scripts.js'

export const Lang = createContext('de')
/** t('Deutsch','English') for fixed text, t({de,en}) for engine text. */
export function useT() {
  const lang = useContext(Lang)
  return (a, b) => (a && typeof a === 'object' ? a[lang] : lang === 'de' ? a : b) ?? ''
}
export const load = (k, d) => { try { return JSON.parse(localStorage.getItem('gt.' + k)) ?? d } catch { return d } }
export const save = (k, v) => { try { localStorage.setItem('gt.' + k, JSON.stringify(v)) } catch { /* storage full or blocked: keep playing without saving */ } }

export function RoleIcon({ role, size = 22 }) { const I = ICONS[R[role]?.icon]; return I ? <I size={size} strokeWidth={1.7} aria-hidden /> : null }
export const RoleChip = ({ role, big }) => <span className={`chip team-${R[role].team} ${big ? 'big' : ''}`}><RoleIcon role={role} size={big ? 26 : 16} />{R[role].name}</span>

export function Sheet({ title, onClose, children, tall }) {
  const t = useT(), ref = useRef()
  useEffect(() => { const k = e => e.key === 'Escape' && onClose(); addEventListener('keydown', k); ref.current?.focus(); return () => removeEventListener('keydown', k) }, [])
  return <div className="scrim" onClick={e => e.target === e.currentTarget && onClose()}>
    <section className={'sheet' + (tall ? ' tall' : '')} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={ref}>
      <header><h2>{title}</h2><button className="icon" onClick={onClose} aria-label={t('Schließen', 'Close')}><X /></button></header>
      <div className="sheet-body">{children}</div>
    </section>
  </div>
}
export function Seg({ options, value, onChange, stacked, label }) {
  return <div className={'seg' + (stacked ? ' stacked' : '')} role="radiogroup" aria-label={label}>
    {options.map(o => <button key={String(o.v)} role="radio" aria-checked={value === o.v} className={value === o.v ? 'on' : ''} onClick={() => onChange(o.v)}>{o.text}</button>)}
  </div>
}
export function RolePicker({ script, title, onPick, onClose, teams, dim, none, travellers }) {
  const t = useT(), [q, setQ] = useState('')
  const list = travellers ? [...S[script].travellers, ...Object.keys(R).filter(r => R[r].team === 'traveller' && !R[r].brew && !S[script].travellers.includes(r))] : S[script].roles
  const order = travellers ? ['traveller'] : ['townsfolk', 'outsider', 'minion', 'demon']
  const main = list.filter(r => R[r].name.toLowerCase().includes(q.toLowerCase()))
  const groups = [...order].sort((a, b) => (teams?.includes(b) ?? 0) - (teams?.includes(a) ?? 0))
  return <Sheet title={title} onClose={onClose} tall>
    <input className="field" type="search" value={q} onChange={e => setQ(e.target.value)} placeholder={t('Charakter suchen', 'Search characters')} aria-label={t('Charakter suchen', 'Search characters')} />
    {none && <button className="row" onClick={() => onPick(null)}>{none}</button>}
    {groups.map(g => { const rs = main.filter(r => R[r].team === g); return rs.length > 0 && <div key={g} className={'group' + (teams && !teams.includes(g) ? ' faded' : '')}>
      <h3>{t(TEAMS[g])}</h3>
      {rs.map(r => <button key={r} className={'row role team-' + g + (dim?.(r) ? ' faded' : '')} onClick={() => onPick(r)}>
        <span className="disc"><RoleIcon role={r} /></span><span><b>{R[r].name}</b><small>{t(R[r].text)}</small></span></button>)}
    </div> })}
  </Sheet>
}
/** Two taps for anything that is hard to take back in front of the group. */
export function Confirm({ children, ask, onYes, className = '' }) {
  const [on, set] = useState(false)
  useEffect(() => { if (on) { const k = setTimeout(() => set(false), 3500); return () => clearTimeout(k) } }, [on])
  return <button className={className + (on ? ' sure' : '')} onClick={() => on ? (set(false), onYes()) : set(true)}>{on ? ask : children}</button>
}
