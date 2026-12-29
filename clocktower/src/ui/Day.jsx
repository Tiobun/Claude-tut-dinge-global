import React, { useEffect, useState } from 'react'
import { send } from './channel.js'
import { Gavel, Hand, MoonStar, Timer } from 'lucide-react'
import { L, P, core, impaired, roleName, seemsAlive, vortex } from '../engine/core.js'
import { R } from '../engine/roles.js'
import { S } from '../engine/scripts.js'
import { advice } from '../engine/balance.js'
import { dayOptions, madness, statements } from '../engine/day.js'
import { Confirm, RoleIcon, Seg, useT } from './kit.jsx'
import Form from './Form.jsx'

const yn = [{ v: true, text: L('Ja', 'Yes') }, { v: false, text: L('Nein', 'No') }]
/** Day actions reuse the engine's question format, so the dial works the same as at night. */
export function dayStep(s, task) {
  const pl = (id, de, en, o) => ({ id, type: 'player', label: L(de, en), ...o }), base = { id: 'day:' + task.kind + (task.by ?? '') }
  switch (task.kind) {
    case 'nominate': return { ...base, inputs: () => [pl('by', 'Wer nominiert?', 'Who nominates?', { dim: p => !seemsAlive(p) || s.day.nominators.includes(p.id) || (p.role === 'golem' && p.used.golem) }), pl('who', 'Wen?', 'Whom?', { dim: p => s.day.nominated.includes(p.id) })] }
    case 'slayer': case 'gunslinger': case 'puzzlemaster': return { ...base, inputs: () => [pl('target', 'Ziel', 'Target', { dim: p => !p.alive })] }
    case 'bluffslayer': return { ...base, inputs: () => [pl('by', 'Wer schießt?', 'Who shoots?', { dim: p => !p.alive }), pl('target', 'Auf wen?', 'At whom?', { dim: p => !p.alive })] }
    case 'damsel': return { ...base, inputs: () => [pl('by', 'Wer rät?', 'Who guesses?'), pl('target', 'Wer soll die Damsel sein?', 'Who is the Damsel?')] }
    case 'madness': return { ...base, inputs: () => [pl('target', 'Wer wird hingerichtet?', 'Who is executed?', { dim: p => !p.alive, suggest: madness(s)[0]?.target ?? s.players.find(p => p.alive && p.role === 'mutant')?.id })] }
    case 'exile': return { ...base, inputs: () => [pl('target', 'Welcher Reisende?', 'Which Traveller?', { dim: p => !p.traveller || !p.alive })] }
    case 'juggler': return { ...base, inputs: a => { const out = []; for (let i = 1; i <= 5; i++) { out.push(pl('p' + i, 'Spieler ' + i, 'Player ' + i, { optional: true, twice: true }), { id: 'r' + i, type: 'role', label: L('Charakter ' + i, 'Character ' + i), optional: true }); if (!a['p' + i] || !a['r' + i]) break } return out } }
    default: return { ...base, inputs: () => [] }
  }
}
const TITLE = { nominate: L('Nominierung', 'Nomination'), bluffslayer: L('Jemand schießt als Slayer', 'Someone claims the Slayer shot'), damsel: L('Ein Scherge rät die Damsel', 'A Minion guesses the Damsel'), madness: L('Wahnsinn gebrochen', 'Madness broken'), exile: L('Reisenden verbannen', 'Exile a Traveller') }
const LABEL = { slayer: L('Schuss auf einen Spieler', 'Shoot a player'), juggler: L('Tipps eintragen', 'Enter guesses'), gossip: L('Behauptung eintragen', 'Enter statement'), savant: L('Zwei Aussagen geben', 'Give two statements'), artist: L('Frage beantworten', 'Answer a question'), fisherman: L('Rat geben', 'Give advice'), amnesiac: L('Rateversuch bewerten', 'Rate their guess'), puzzlemaster: L('Den Betrunkenen erraten', 'Guess the drunk player'), gunslinger: L('Auf einen Abstimmenden schießen', 'Shoot a voter') }

export default function DayPanel({ s, run, task, setTask, f, local }) {
  const t = useT(), d = s.day
  if (task) return <Task s={s} run={run} task={task} close={() => setTask(null)} f={f} local={local} />
  const opts = dayOptions(s), mad = madness(s), mutant = s.players.some(p => p.alive && p.role === 'mutant'), trav = s.players.some(p => p.traveller && p.alive), hasDamsel = s.players.some(p => p.role === 'damsel') && !s.flags.damselUsed
  const act = (kind, by) => setTask({ kind, by })
  const Item = ({ kind, by, role, title, sub }) => <button className="row role" onClick={() => act(kind, by)}><span className={'disc team-' + (R[role]?.team ?? 'none')}><RoleIcon role={role} /></span><span><b>{title}</b><small>{sub}</small></span></button>
  const three = core(s).filter(p => p.alive).length === 3 && s.players.some(p => p.alive && p.role === 'mayor')
  return <><div className="panel-body">
    {d.over ? <><h2>{d.executed ? `${P(s, d.executed).name} ${P(s, d.executed).alive && !P(s, d.executed).fakeDead ? t('hat die Hinrichtung überlebt', 'survived the execution') : t('wurde hingerichtet', 'was executed')}` : t('Der Tag ist vorbei', 'The day is over')}</h2><p>{t('Alle schließen die Augen.', 'Everyone closes their eyes.')} <button className="link inline" onClick={() => run({ type: 'reopen' })}>{t('Weitere Nominierung zulassen', 'Allow another nomination')}</button></p></>
      : d.block ? <><h2>{P(s, d.block).name} {t('ist auf dem Block', 'is on the block')}</h2><p>{t(`${d.top} Stimmen. Wer mehr bekommt, ersetzt ihn, bei Gleichstand stirbt niemand.`, `${d.top} votes. More votes replace them, a tie saves both.`)}</p></>
        : <><h2>{d.tie ? t('Gleichstand', 'Tie') : t('Das Dorf berät sich', 'The town is talking')}</h2>{!d.votes.length && <Clock s={s} />}</>}
    {mad.map(e => <p key={e.uid} className="broken">{P(s, e.target).name} {t('muss sich ausgeben als', 'must claim to be the')} {roleName(e.as)}.</p>)}
    {three && !d.over && <p className="broken note">{t('Drei Lebende und ein Mayor: Ohne Hinrichtung kann der Mayor gewinnen.', 'Three alive and a Mayor: with no execution the Mayor can win.')}</p>}
    {d.votes.length > 0 && <ul className="votes">{d.votes.map((v, i) => <li key={i} className={v.who === d.block ? 'on' : ''}><span>{P(s, v.who).name}</span><small>{t('von', 'by')} {P(s, v.by).name}</small><b>{v.n}</b></li>)}</ul>}
    {(opts.length > 0 || mad.length > 0 || mutant || hasDamsel || trav) && <h3>{t('Fähigkeiten am Tag', 'Day abilities')}</h3>}
    {opts.map(o => <Item key={o.kind + o.by} kind={o.kind} by={o.by} role={o.kind} title={P(s, o.by).name + ', ' + roleName(o.kind)} sub={t(LABEL[o.kind])} />)}
    {(mad.length > 0 || mutant) && !d.over && <Item kind="madness" role={mad.length ? 'cerenovus' : 'mutant'} title={t('Wahnsinn gebrochen', 'Madness broken')} sub={t('Sofort hinrichten', 'Execute at once')} />}
    {hasDamsel && <Item kind="damsel" role="damsel" title={t('Damsel-Rateversuch', 'Damsel guess')} sub={t('Ein Scherge rät öffentlich', 'A Minion guesses publicly')} />}
    {trav && <Item kind="exile" role="scapegoat" title={t('Reisenden verbannen', 'Exile a Traveller')} sub={t('Braucht die Hälfte aller Spieler, auch Tote stimmen frei mit', 'Needs half of all players, the dead vote freely')} />}
    {S[s.script].roles.includes('slayer') && <button className="link" onClick={() => act('bluffslayer')}>{t('Jemand behauptet, Slayer zu sein, und schießt', 'Someone claims to be the Slayer and shoots')}</button>}
  </div><div className="foot">
    {!d.over && <button className={d.block ? 'second' : 'primary'} onClick={() => act('nominate')}><Hand size={18} />{t('Nominieren', 'Nominate')}</button>}
    {!d.over && d.block && <Confirm className="primary danger" ask={t('Wirklich hinrichten?', 'Really execute?')} onYes={() => run({ type: 'execute', pid: d.block })}><Gavel size={18} />{t('Hinrichten', 'Execute')}</Confirm>}
    {d.over ? <button className="primary" onClick={() => run({ type: 'dusk' })}><MoonStar size={18} />{t('Nacht beginnen', 'Begin the night')}</button>
      : !d.block && <Confirm className="second" ask={t('Ohne Hinrichtung?', 'No execution?')} onYes={() => run({ type: 'dusk' })}><MoonStar size={18} />{t('Zur Nacht', 'To night')}</Confirm>}
  </div></>
}
function Clock({ s }) {
  const t = useT(), alive = s.players.filter(p => p.alive).length, base = Math.max(3, Math.min(8, Math.round(alive * 0.6))) * 60, [left, setLeft] = useState(base), [on, setOn] = useState(false)
  useEffect(() => { if (!on) return; const end = Date.now() + left * 1000, k = setInterval(() => { const x = Math.max(0, Math.round((end - Date.now()) / 1000)); setLeft(x); if (!x) { setOn(false); navigator.vibrate?.([200, 100, 200]) } }, 250); return () => clearInterval(k) }, [on])
  useEffect(() => { send('timer', on ? { end: Date.now() + left * 1000 } : { left }) }, [on, on ? 0 : left])
  useEffect(() => () => send('timer', null), [])
  return <div className="clock"><Timer size={20} /><b>{Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</b><button className="second" onClick={() => left ? setOn(!on) : setLeft(base)}>{!left ? t('Neu stellen', 'Reset') : on ? t('Pause', 'Pause') : t('Start', 'Start')}</button><button className="second" onClick={() => { setOn(false); setLeft(left + 60); if (on) setTimeout(() => setOn(true)) }}>{t('+1 Min.', '+1 min')}</button></div>
}
function Task({ s, run, task, close, f, local }) {
  const t = useT(), p = task.by && P(s, task.by), { kind } = task, [text, setText] = useState(''), [flag, setFlag] = useState(null), [pick, setPick] = useState(null)
  const lie = p && vortex(s, p), broken = p && (p.believed || impaired(s, p.id))
  const stm = kind === 'savant' ? statements(s) : [], bad = stm.filter(x => !x.ok), good = lie ? [...bad].reverse() : stm.filter(x => x.ok)
  const [i, setI] = useState(0), [j, setJ] = useState(0), [own, setOwn] = useState(['', '']), a = f.a
  const done = x => { run({ type: 'dayact', kind, by: task.by, ...x }); close() }
  let body = null, ok = f.ok, go = () => done(a)
  if (kind === 'nominate') go = () => { run({ type: 'nominate', by: a.by, who: a.who }); close() }
  if (kind === 'bluffslayer') go = () => { run({ type: 'dayact', kind: 'slayer', ...a }); close() }
  if (kind === 'juggler') { const g = [1, 2, 3, 4, 5].filter(k => a['p' + k] && a['r' + k]).map(k => ({ pid: a['p' + k], role: a['r' + k] })); ok = g.length > 0; go = () => done({ guesses: g }) }
  if (kind === 'gossip') { ok = flag !== null; go = () => done({ text, truth: flag }); body = <><textarea className="field" rows={2} value={text} onChange={e => setText(e.target.value)} placeholder={t('Was wurde behauptet?', 'What was claimed?')} /><small>{t('Ist das wahr?', 'Is it true?')}</small><Seg label={t('Wahr?', 'True?')} options={yn.map(o => ({ v: o.v, text: t(o.text) }))} value={flag} onChange={setFlag} /></> }
  if (kind === 'artist') { ok = !!flag; go = () => done({ question: text, answer: flag }); body = <><textarea className="field" rows={2} value={text} onChange={e => setText(e.target.value)} placeholder={t('Frage (optional)', 'Question (optional)')} /><Seg label={t('Antwort', 'Answer')} value={flag} onChange={setFlag} options={[{ v: 'yes', text: t('Ja', 'Yes') }, { v: 'no', text: t('Nein', 'No') }, { v: 'unsure', text: t('Weiß nicht', 'Don’t know') }]} /></> }
  if (kind === 'amnesiac') { ok = !!flag; go = () => done({ heat: flag }); body = <Seg label={t('Wie nah?', 'How close?')} value={flag} onChange={setFlag} options={[{ v: 'cold', text: t('Kalt', 'Cold') }, { v: 'warm', text: t('Warm', 'Warm') }, { v: 'hot', text: t('Heiß', 'Hot') }, { v: 'bingo', text: 'Bingo' }]} /> }
  if (kind === 'fisherman') { const adv = advice(s); ok = pick !== null || !!text; go = () => done({ text: text ? L(text, text) : adv[pick] }); body = <><Seg stacked label={t('Rat', 'Advice')} value={text ? null : pick} onChange={v => { setPick(v); setText('') }} options={adv.map((x, k) => ({ v: k, text: t(x) }))} /><textarea className="field" rows={2} value={text} onChange={e => setText(e.target.value)} placeholder={t('Oder eigener Rat', 'Or your own advice')} /></> }
  if (kind === 'savant') {
    // Two statements about the same fact would cancel out, so the false one covers something else.
    const g = good[i % good.length].g, rest = bad.filter(q => q.g !== g), others = rest.length ? rest : bad
    const x = own[0] ? L(own[0], own[0]) : good[i % good.length].text, y = own[1] ? L(own[1], own[1]) : others[j % others.length].text
    ok = true; go = () => done({ lines: (s.n + s.uid) % 2 ? [x, y] : [y, x] })
    const Line = ({ k, label, v, nextOne }) => <div className="q"><small>{label}</small><p className="say">{t(v)}</p><button className="link" onClick={() => { setOwn(o => o.map((q, m) => m === k ? '' : q)); nextOne() }}>{t('Andere vorschlagen', 'Suggest another')}</button></div>
    body = <>{Line({ k: 0, label: lie ? t('Falsch', 'False') : t('Wahr', 'True'), v: x, nextOne: () => setI(i + 1) })}<input className="field" value={own[0]} onChange={e => setOwn([e.target.value, own[1]])} placeholder={t('Eigene wahre Aussage', 'Your own true statement')} />{Line({ k: 1, label: t('Falsch', 'False'), v: y, nextOne: () => setJ(j + 1) })}<input className="field" value={own[1]} onChange={e => setOwn([own[0], e.target.value])} placeholder={t('Eigene falsche Aussage', 'Your own false statement')} /><p className="why">{t('Die Reihenfolge mischt die App.', 'The app shuffles the order.')}</p></>
  }
  return <><div className="panel-body"><div className="who-line">{R[kind] && <span className={'disc team-' + R[kind].team}><RoleIcon role={kind} size={26} /></span>}<div><h2>{TITLE[kind] ? t(TITLE[kind]) : roleName(kind)}</h2>{p && <p>{p.name}</p>}</div></div>
    {kind === 'exile' && <p>{t('Mindestens die Hälfte aller Spieler muss zustimmen, lebend oder tot.', 'At least half of all players must agree, alive or dead.')}</p>}
    {lie ? <p className="broken">{t('Vortox: Alles, was dieser Spieler erfährt, muss falsch sein.', 'Vortox: everything this player learns must be false.')}</p>
      : broken && <p className="broken">{kind === 'slayer' || kind === 'gunslinger' ? t('Betrunken oder vergiftet: Der Schuss wirkt nicht.', 'Drunk or poisoned: the shot has no effect.') : t('Betrunken oder vergiftet: Du darfst lügen.', 'Drunk or poisoned: you may lie.')}</p>}
    {body ?? (local && <Form s={s} f={f} />)}</div>
    <div className="foot"><button className="second" onClick={close}>{t('Abbrechen', 'Cancel')}</button><button className="primary" disabled={!ok} onClick={go}>{kind === 'nominate' ? t('Zur Abstimmung', 'Go to the vote') : ['savant', 'artist', 'fisherman', 'amnesiac', 'puzzlemaster'].includes(kind) ? t('Spieler zeigen', 'Show player') : t('Bestätigen', 'Confirm')}</button></div></>
}
