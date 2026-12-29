// Build, import and export your own scripts.
import React, { useMemo, useState } from 'react'
import { ArrowLeft, Check, Dices } from 'lucide-react'
import { R, TEAMS } from '../engine/roles.js'
import { S, build, define, parseScript, toJSON } from '../engine/scripts.js'
import { limits } from '../engine/setup.js'
import { jinxesOf } from '../engine/jinx.js'
import { Confirm, RoleIcon, Sheet, load, save, useT } from './kit.jsx'

const GROUPS = ['townsfolk', 'outsider', 'minion', 'demon', 'traveller', 'fabled', 'loric'], AIM = { townsfolk: 13, outsider: 4, minion: 4, demon: 4 }
export const loadScripts = () => load('scripts', []).filter(d => d?.custom && Array.isArray(d.roles)).map(define)
export function storeScript(def) {
  const lim = (define(def), limits(def.id)), done = define({ ...def, min: lim?.min ?? 5, max: lim?.max ?? 0 })
  save('scripts', [...load('scripts', []).filter(x => x.id !== def.id), done]); return done
}
export const dropScript = id => save('scripts', load('scripts', []).filter(x => x.id !== id))
export function download(name, text) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new File([text], name, { type: 'application/json' })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000)
}
export const exportScript = def => download(def.name.replace(/[^\p{L}\p{N}]+/gu, '-').toLowerCase() + '.json', toJSON(def))

export function Jinxes({ roles, all }) {
  const t = useT(), list = jinxesOf(roles)
  if (!list.length) return all ? <p>{t('Auf diesem Skript beißen sich keine Charaktere.', 'No characters clash on this script.')}</p> : null
  return <div className="jinxes">{list.map(j => <div key={j.a + j.b} className="row"><span className="pair"><RoleIcon role={j.a} size={20} /><RoleIcon role={j.b} size={20} /></span><span><b>{R[j.a].name} + {R[j.b].name}</b><small>{t(j.text)}{j.auto ? '' : ' ' + t('(Darauf achtest du selbst.)', '(You watch for this yourself.)')}</small></span></div>)}</div>
}

export function Import({ onClose, onDone }) {
  const t = useT(), [text, setText] = useState(''), [err, setErr] = useState(null)
  const read = raw => {
    try { const { def, unknown } = parseScript(raw); onDone(storeScript(def), unknown) }
    catch { setErr(t('Das ist kein Skript. Erwartet wird die JSON-Datei aus dem offiziellen Script Tool.', 'This is not a script. The JSON file from the official Script Tool is expected.')) }
  }
  return <Sheet title={t('Skript importieren', 'Import a script')} onClose={onClose}>
    <p>{t('Nimm die JSON-Datei aus dem offiziellen Script Tool oder von einer Skript-Sammlung.', 'Use the JSON file from the official Script Tool or a script collection.')}</p>
    <label className="second filepick">{t('Datei wählen', 'Choose a file')}<input type="file" accept=".json,application/json,text/plain" onChange={async e => { const f = e.target.files[0]; e.target.value = ''; if (f) read(await f.text()) }} /></label>
    <label className="q"><small>{t('Oder den Text einfügen', 'Or paste the text')}</small><textarea className="field" rows={5} value={text} onChange={e => { setText(e.target.value); setErr(null) }} placeholder='["chef", "imp", …]' /></label>
    {err && <p className="broken">{err}</p>}
    <button className="primary" disabled={!text.trim()} onClick={() => read(text)}>{t('Importieren', 'Import')}</button>
  </Sheet>
}

export function Builder({ from, onBack, onSave }) {
  const t = useT(), old = from && S[from], own = old?.custom
  const [name, setName] = useState(old ? own ? old.name : `${old.name} 2` : ''), [on, setOn] = useState(() => new Set(old ? [...old.roles, ...(own ? old.travellers : []), ...(old.fabled ?? [])] : [])), [team, setTeam] = useState('townsfolk'), [q, setQ] = useState('')
  const brew = old?.brew ?? [], roles = useMemo(() => [...on], [on]), count = g => roles.filter(r => R[r].team === g).length
  const lim = useMemo(() => { const d = define({ ...build({ name: 'x', roles, brew }), id: 'draft' }); try { return limits(d.id) } catch { return null } }, [roles])
  const toggle = r => setOn(x => { const n = new Set(x); n.has(r) ? n.delete(r) : n.add(r); return n })
  const list = Object.keys(R).filter(r => (!R[r].brew || brew.some(b => b.id === r)) && (q ? (R[r].name + ' ' + t(R[r].text)).toLowerCase().includes(q.toLowerCase()) : R[r].team === team))
  const fill = () => setOn(x => {
    const n = new Set(x)
    for (const g of Object.keys(AIM)) { const pool = Object.keys(R).filter(r => R[r].team === g && !R[r].brew && !n.has(r) && r !== 'atheist').sort(() => Math.random() - 0.5); for (let k = [...n].filter(r => R[r].team === g).length; k < AIM[g] && pool.length; k++) n.add(pool.pop()) }
    if (n.has('choirboy')) n.add('king'); if (n.has('huntsman')) n.add('damsel')
    return n
  })
  return <main className="page builder">
    <header className="bar"><button className="icon" onClick={onBack} aria-label={t('Zurück', 'Back')}><ArrowLeft /></button><h1>{own ? t('Skript bearbeiten', 'Edit script') : t('Eigenes Skript', 'Your own script')}</h1></header>
    <input className="field" value={name} maxLength={60} onChange={e => setName(e.target.value)} placeholder={t('Name des Skripts', 'Script name')} aria-label={t('Name des Skripts', 'Script name')} />
    <div className="counts">{Object.keys(AIM).map(g => <span key={g} className={'team-' + g}><b>{count(g)}</b><small>{t('von', 'of')} {AIM[g]} {t(TEAMS[g])}</small></span>)}</div>
    <p>{lim ? t(`Spielbar mit ${lim.min} bis ${lim.max} Personen.`, `Playable with ${lim.min} to ${lim.max} people.`) : t('Noch nicht spielbar. Ein Skript braucht mindestens 3 Dorfbewohner, 1 Schergen und 1 Dämon, für größere Runden mehr.', 'Not playable yet. A script needs at least 3 Townsfolk, 1 Minion and 1 Demon, more for bigger groups.')}</p>
    <div className="btns"><button className="second" onClick={fill}><Dices size={18} />{t('Mit Zufall auffüllen', 'Fill up at random')}</button>{on.size > 0 && <Confirm className="second" ask={t('Alle entfernen?', 'Remove all?')} onYes={() => setOn(new Set())}>{t('Leeren', 'Clear')}</Confirm>}</div>
    <input className="field" type="search" value={q} onChange={e => setQ(e.target.value)} placeholder={t('Alle 181 Charaktere durchsuchen', 'Search all 181 characters')} aria-label={t('Charakter suchen', 'Search characters')} />
    {!q && <div className="chips tabs" role="tablist">{GROUPS.map(g => <button key={g} role="tab" aria-selected={team === g} className={'pill' + (team === g ? ' on' : '')} onClick={() => setTeam(g)}>{t(TEAMS[g])}{count(g) > 0 && ` ${count(g)}`}</button>)}</div>}
    <div className="group">{list.map(r => <button key={r} className={'row role team-' + R[r].team + (on.has(r) ? ' chosen' : '')} aria-pressed={on.has(r)} onClick={() => toggle(r)}><span className="disc">{on.has(r) ? <Check size={22} /> : <RoleIcon role={r} />}</span><span><b>{R[r].name}</b><small>{t(R[r].text)}</small></span></button>)}{!list.length && <p className="empty">{t('Kein Charakter gefunden.', 'No character found.')}</p>}</div>
    {jinxesOf(roles).length > 0 && <details><summary>{t(`Sonderregeln zwischen Charakteren: ${jinxesOf(roles).length}`, `Special rules between characters: ${jinxesOf(roles).length}`)}</summary><Jinxes roles={roles} /></details>}
    <div className="foot"><button className="primary" disabled={!lim || !name.trim()} onClick={() => onSave(storeScript(build({ id: own ? old.id : undefined, name: name.trim(), author: old?.author, roles, brew, rules: old?.rules })))}>{!name.trim() ? t('Gib dem Skript einen Namen', 'Give the script a name') : t('Speichern', 'Save')}</button></div>
  </main>
}
/** Switches for Fabled and Loric characters. The app plays what it can, the rest is a reminder. */
export function FabledList({ value, onChange }) {
  const t = useT()
  return <>{['fabled', 'loric'].map(g => <div className="group" key={g}><h3>{t(TEAMS[g])}</h3>{Object.keys(R).filter(r => R[r].team === g).map(r => <button key={r} aria-pressed={value.includes(r)} className={'row role team-' + g + (value.includes(r) ? ' chosen' : '')} onClick={() => onChange(r, !value.includes(r))}><span className="disc">{value.includes(r) ? <Check size={22} /> : <RoleIcon role={r} />}</span><span><b>{R[r].name}</b><small>{t(R[r].text)}</small></span></button>)}</div>)}</>
}
