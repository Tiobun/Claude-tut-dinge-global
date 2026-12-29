// Renders engine questions (players, characters, choices) and the editable answer.
import React, { useEffect, useMemo, useState } from 'react'
import { Check, TriangleAlert } from 'lucide-react'
import { P } from '../engine/core.js'
import { R, TEAMS } from '../engine/roles.js'
import { infoValid, presets, ready } from '../engine/index.js'
import { RoleIcon, RolePicker, Seg, useT } from './kit.jsx'

/** Holds the answers for one step and decides which slot the next tap on the dial fills. */
export function useForm(s, st) {
  const [a, setA] = useState({}), [slot, setSlot] = useState(null), [edit, setEdit] = useState(undefined)
  useEffect(() => { const p = st ? presets(st) : {}; setA(p); setEdit(undefined); setSlot(null) }, [st?.id])
  const inputs = st ? st.inputs(a) : [], inf = st?.info?.(a) ?? null
  const value = edit !== undefined ? edit : inf?.suggest
  const auto = inputs.find(i => i.type === 'player' && !i.only && !i.optional && a[i.id] == null)?.id ?? null
  const active = slot ?? auto
  const put = (id, v) => {
    // Re-run suggestions for dependent questions, but never overwrite what was set by hand.
    let n = { ...a, [id]: v }
    for (const i of st.inputs(n)) if (n[i.id] === undefined && i.suggest != null) n[i.id] = i.suggest
    for (const i of st.inputs(n)) if (i.only && n[i.id] && !i.only.includes(n[i.id])) n[i.id] = i.suggest
    setA(n); setEdit(undefined); setSlot(null)
  }
  const tap = pid => {
    if (!active) return false
    if (active.startsWith('info')) {
      const k = +active.slice(4), cur = inf.kind === 'players' ? value : value.players, next = [...cur]; next[k] = pid
      setEdit(inf.kind === 'players' ? next : { ...value, players: next })
      setSlot(k + 1 < inf.n && !next[k + 1] ? 'info' + (k + 1) : null)
    } else put(active, pid)
    return true
  }
  const picked = {}
  let num = 0
  const count = inputs.filter(i => i.type === 'player').length
  for (const i of inputs) if (i.type === 'player' && a[i.id]) picked[a[i.id]] = count > 1 ? ++num : true
  if (inf && ['players', 'playerrole'].includes(inf.kind)) for (const id of (inf.kind === 'players' ? value : value?.players) ?? []) picked[id] = true
  const field = inputs.find(i => i.id === active)
  return { a, put, tap, picked, active, setSlot, inputs, inf, value, setEdit, enabled: field ? p => !field.dim?.(p) : null, ok: st && ready(st, a) && infoValid(inf, value) && (!st.info || inf) }
}

const Slot = ({ label, text, on, onClick, icon, empty }) => <button className={'slot' + (on ? ' on' : '') + (text ? '' : ' empty')} onClick={onClick}><small>{label}</small><span>{icon}{text || empty}</span></button>

export default function Form({ s, f }) {
  const t = useT(), [pick, setPick] = useState(null)
  const hint = t('im Kreis antippen', 'tap on the clock')
  return <div className="form">
    {f.inputs.map(i => i.type === 'player' && i.only
      ? <div key={i.id} className="q"><small>{t(i.label)}</small><Seg label={t(i.label)} options={[...(i.optional ? [{ v: null, text: t('Niemand', 'Nobody') }] : []), ...i.only.map(id => ({ v: id, text: P(s, id).name }))]} value={f.a[i.id] ?? null} onChange={v => f.put(i.id, v)} /></div>
      : i.type === 'player' ? <Slot key={i.id} label={t(i.label)} text={P(s, f.a[i.id])?.name} on={f.active === i.id} empty={f.active === i.id ? hint : t('wählen', 'choose')} onClick={() => f.setSlot(i.id)} />
        : i.type === 'role' ? <Slot key={i.id} label={t(i.label)} text={R[f.a[i.id]]?.name} icon={f.a[i.id] && <RoleIcon role={f.a[i.id]} size={18} />} empty={t('Charakter wählen', 'Choose character')} onClick={() => setPick({ input: i })} />
          : <div key={i.id} className="q"><small>{t(i.label)}</small><Seg label={t(i.label)} stacked={i.long} options={i.options.map(o => ({ v: o.v, text: t(o.text) }))} value={f.a[i.id]} onChange={v => f.put(i.id, v)} /></div>)}
    {f.inf && <Info s={s} f={f} setPick={setPick} />}
    {pick && <RolePicker script={s.script} title={pick.input ? t(pick.input.label) : t('Charakter wählen', 'Choose character')} teams={pick.input?.teams ?? pick.teams} dim={pick.input?.dim} travellers={pick.input?.travellers} onClose={() => setPick(null)}
      none={pick.none} onPick={r => { pick.input ? f.put(pick.input.id, r) : pick.done(r); setPick(null) }} />}
  </div>
}
function Info({ s, f, setPick }) {
  const t = useT(), { inf, value: v, setEdit } = f, ok = useMemo(() => { try { return inf.isTrue(v) } catch { return null } }, [inf, v])
  const roles = inf.kind === 'roles' || inf.kind === 'bluffs' ? v ?? [] : []
  return <div className={'info' + (ok === false ? ' lie' : '')}>
    <div className="info-head"><small>{t('Das zeigst du', 'What you show')}</small>
      {ok !== null && <span className={'verdict ' + (ok ? 'yes' : 'no')}>{ok ? <Check size={14} /> : <TriangleAlert size={14} />}{ok ? t('stimmt', 'true') : inf.kind === 'bluffs' ? t('ist im Spiel', 'is in play') : t('gelogen', 'false')}</span>}</div>
    {inf.kind === 'number' && <Seg label={t('Zahl', 'Number')} options={Array.from({ length: inf.max + 1 }, (_, i) => ({ v: i, text: i }))} value={v} onChange={setEdit} />}
    {inf.kind === 'yesno' && <Seg label={t('Antwort', 'Answer')} options={[{ v: true, text: t('Ja', 'Yes') }, { v: false, text: t('Nein', 'No') }]} value={v} onChange={setEdit} />}
    {inf.kind === 'option' && <Seg stacked={inf.options.length > 2} label={t('Antwort', 'Answer')} options={inf.options.map(o => ({ v: o.v, text: t(o.text) }))} value={v} onChange={setEdit} />}
    {inf.kind === 'text' && inf.options && <div className="chips">{inf.options.map((o, i) => <button key={i} className={'pill' + (v === t(o) ? ' on' : '')} onClick={() => setEdit(t(o))}>{t(o)}</button>)}</div>}
    {inf.kind === 'text' && <textarea className="field" rows={2} value={v} onChange={e => setEdit(e.target.value)} placeholder={t('Was erfährt der Spieler?', 'What does the player learn?')} />}
    {(inf.kind === 'players' || inf.kind === 'playerrole') && <div className="slots">
      {(inf.kind === 'players' || v.role) && Array.from({ length: inf.n }, (_, k) => { const id = (inf.kind === 'players' ? v : v.players)[k]; return <Slot key={k} label={t('Spieler', 'Player')} text={P(s, id)?.name} on={f.active === 'info' + k} empty={t('wählen', 'choose')} onClick={() => f.setSlot('info' + k)} /> })}
      {inf.kind === 'playerrole' && <Slot label={t(TEAMS[inf.teams[0]])} text={v.role ? R[v.role].name : t('keine im Spiel', 'none in play')} icon={v.role && <RoleIcon role={v.role} size={18} />} onClick={() => setPick({ teams: inf.teams, none: inf.canNone && t('Keine im Spiel', 'None in play'), done: r => setEdit(r ? { players: v.players.length ? v.players : [], role: r } : { players: [], role: null }) })} />}
    </div>}
    {(inf.kind === 'roles' || inf.kind === 'bluffs') && (roles.length || inf.n > 0) && <div className="slots">{Array.from({ length: Math.max(inf.n, roles.length) }, (_, k) => <Slot key={k} label={t('Charakter', 'Character')} text={R[roles[k]]?.name} icon={roles[k] && <RoleIcon role={roles[k]} size={18} />} empty={t('wählen', 'choose')} onClick={() => setPick({ teams: inf.teams ?? (inf.kind === 'bluffs' ? ['townsfolk', 'outsider'] : undefined), done: r => { const n = [...roles]; n[k] = r; setEdit(n) } })} />)}</div>}
    {inf.kind === 'bluffs' && inf.players.length > 0 && <p className="truth">{t('Schergen', 'Minions')}: {inf.players.map(id => P(s, id).name).join(', ')}</p>}
    {inf.truth && <p className="truth">{t('Wahrheit', 'Truth')}: {t(inf.truth)}</p>}
    {inf.why && <p className="why">{t(inf.why)}</p>}
  </div>
}
