import React, { useEffect, useState } from 'react'
import { send } from './channel.js'
import { Gavel, Hand, MoonStar, Timer } from 'lucide-react'
import { L, P, aliveNeighbours, core, impaired, roleName, seemsAlive, vortex } from '../engine/core.js'
import { R } from '../engine/roles.js'
import { S } from '../engine/scripts.js'
import { advice } from '../engine/balance.js'
import { canNominate, dayOptions, madness, rioting, statements } from '../engine/day.js'
import { Confirm, RoleIcon, Seg, useT } from './kit.jsx'
import Form from './Form.jsx'

const yn = [{ v: true, text: L('Ja', 'Yes') }, { v: false, text: L('Nein', 'No') }]
/** Day actions reuse the engine's question format, so the dial works the same as at night. */
export function dayStep(s, task) {
  const pl = (id, de, en, o) => ({ id, type: 'player', label: L(de, en), ...o }), base = { id: 'day:' + task.kind + (task.by ?? '') }
  switch (task.kind) {
    case 'nominate': return { ...base, inputs: () => [pl('by', 'Wer nominiert?', 'Who nominates?', { dim: p => !canNominate(s, p), suggest: s.day.riot ?? undefined }), pl('who', 'Wen?', 'Whom?', { dim: p => s.day.nominated.includes(p.id) })] }
    case 'mezepheles': return { ...base, inputs: () => [pl('target', 'Wer hat das Wort gesagt?', 'Who said the word?', { dim: p => p.align !== 'good' })] }
    case 'harpy': return { ...base, inputs: () => [pl('target', 'Wer stirbt?', 'Who dies?', { dim: p => !p.alive, suggest: madness(s).find(e => e.about)?.target })] }
    case 'cacklejack': return { ...base, inputs: () => [pl('target', 'Wen wählt der Cacklejack?', 'Whom does the Cacklejack choose?')] }
    case 'gangster': return { ...base, inputs: () => [pl('target', 'Welcher Nachbar stirbt? Der andere muss zustimmen.', 'Which neighbour dies? The other must agree.', { only: aliveNeighbours(s, task.by).map(p => p.id) })] }
    case 'alsaahir': return { ...base, inputs: a => { const out = [pl('d', 'Dämon', 'Demon')]; for (let i = 1; i <= 4; i++) { out.push(pl('m' + i, 'Scherge ' + i, 'Minion ' + i, { optional: true })); if (!a['m' + i]) break } return out } }
    case 'doomsayer': return { ...base, inputs: () => [pl('by', 'Wer ruft?', 'Who calls?', { dim: p => !p.alive || p.mem.doom }), pl('target', 'Wer stirbt? (gleiches Team)', 'Who dies? (same team)', { dim: p => !p.alive, twice: true })] }
    case 'duchess': return { ...base, inputs: () => ['a', 'b', 'c'].map((k, i) => pl(k, 'Besucher ' + (i + 1), 'Visitor ' + (i + 1))) }
    case 'cultleader': return { ...base, inputs: () => [{ id: 'ok', type: 'choice', label: L('Treten alle Guten bei?', 'Do all good players join?'), options: yn }] }
    case 'fiddler': return { ...base, inputs: () => [{ id: 'side', type: 'choice', label: L('Für wen hat die Mehrheit gestimmt?', 'Who did the majority choose?'), options: [{ v: 'good', text: L('Gut', 'Good') }, { v: 'evil', text: L('Böse', 'Evil') }] }] }
    case 'psychopath': case 'slayer': case 'gunslinger': case 'puzzlemaster': return { ...base, inputs: () => [pl('target', 'Ziel', 'Target', { dim: p => !p.alive })] }
    case 'bluffslayer': return { ...base, inputs: () => [pl('by', 'Wer schießt?', 'Who shoots?', { dim: p => !p.alive }), pl('target', 'Auf wen?', 'At whom?', { dim: p => !p.alive })] }
    case 'damsel': return { ...base, inputs: () => [pl('by', 'Wer rät?', 'Who guesses?'), pl('target', 'Wer soll die Damsel sein?', 'Who is the Damsel?')] }
    case 'madness': return { ...base, inputs: () => [pl('target', 'Wer wird hingerichtet?', 'Who is executed?', { dim: p => !p.alive, suggest: madness(s).find(e => e.as)?.target ?? s.players.find(p => p.alive && p.role === 'mutant')?.id })] }
    case 'exile': return { ...base, inputs: () => [pl('target', 'Welcher Reisende?', 'Which Traveller?', { dim: p => !p.traveller || !p.alive })] }
    case 'juggler': return { ...base, inputs: a => { const out = []; for (let i = 1; i <= 5; i++) { out.push(pl('p' + i, 'Spieler ' + i, 'Player ' + i, { optional: true, twice: true }), { id: 'r' + i, type: 'role', label: L('Charakter ' + i, 'Character ' + i), optional: true }); if (!a['p' + i] || !a['r' + i]) break } return out } }
    default: return { ...base, inputs: () => [] }
  }
}
const TITLE = { nominate: L('Nominierung', 'Nomination'), bluffslayer: L('Jemand schießt als Slayer', 'Someone claims the Slayer shot'), damsel: L('Ein Scherge rät die Damsel', 'A Minion guesses the Damsel'), madness: L('Wahnsinn gebrochen', 'Madness broken'), exile: L('Reisenden verbannen', 'Exile a Traveller'), harpy: L('Harpy: Wahnsinn gebrochen', 'Harpy: madness broken'), storyteller: L('Der Spielleiter wird hingerichtet', 'The Storyteller is executed') }
const LABEL = { slayer: L('Schuss auf einen Spieler', 'Shoot a player'), juggler: L('Tipps eintragen', 'Enter guesses'), gossip: L('Behauptung eintragen', 'Enter statement'), savant: L('Zwei Aussagen geben', 'Give two statements'), artist: L('Frage beantworten', 'Answer a question'), fisherman: L('Rat geben', 'Give advice'), amnesiac: L('Rateversuch bewerten', 'Rate their guess'), puzzlemaster: L('Den Betrunkenen erraten', 'Guess the drunk player'), gunslinger: L('Auf einen Abstimmenden schießen', 'Shoot a voter'),
  alsaahir: L('Alle Bösen raten', 'Guess all evil players'), cultleader: L('Zum Kult aufrufen', 'Call for a cult'), mezepheles: L('Jemand hat das geheime Wort gesagt', 'Someone said the secret word'), psychopath: L('Vor den Nominierungen öffentlich töten', 'Kill publicly before nominations'), goblin: L('Hat sich als Goblin ausgegeben', 'Claimed to be the Goblin'),
  vizier: L('Hinrichtung erzwingen', 'Force the execution'), gangster: L('Einen Nachbarn töten', 'Kill a neighbour'), cacklejack: L('Einen Spieler wählen', 'Choose a player'), gnome: L('Den Nominierenden töten', 'Kill the nominator'), doomsayer: L('Jemand verlangt einen Tod im eigenen Team', 'Someone calls a death on their own team'), duchess: L('3 Besucher eintragen', 'Enter 3 visitors'), fiddler: L('Der Dämon fordert jemanden heraus', 'The Demon challenges someone') }

export default function DayPanel({ s, run, task, setTask, f, local }) {
  const t = useT(), d = s.day
  if (task) return <Task s={s} run={run} task={task} close={() => setTask(null)} f={f} local={local} />
  const opts = dayOptions(s), mad = madness(s), mutant = s.players.some(p => p.alive && p.role === 'mutant'), trav = s.players.some(p => p.traveller && p.alive), hasDamsel = s.players.some(p => p.role === 'damsel') && !s.flags.damselUsed
  const act = (kind, by) => setTask({ kind, by })
  const Item = ({ kind, by, role, title, sub }) => <button className="row role" onClick={() => act(kind, by)}><span className={'disc team-' + (R[role]?.team ?? 'none')}><RoleIcon role={role} /></span><span><b>{title}</b><small>{sub}</small></span></button>
  const riot = rioting(s) && !d.over, harpies = mad.filter(e => e.about), cere = mad.filter(e => e.as), has = r => S[s.script].roles.includes(r), fab = r => s.fabled?.includes(r)
  const three = core(s).filter(p => p.alive).length === 3 && s.players.some(p => p.alive && p.role === 'mayor')
  return <><div className="panel-body">
    {d.over ? <><h2>{d.executed ? `${P(s, d.executed).name} ${P(s, d.executed).alive && !P(s, d.executed).fakeDead ? t('hat die Hinrichtung überlebt', 'survived the execution') : t('wurde hingerichtet', 'was executed')}` : t('Der Tag ist vorbei', 'The day is over')}</h2><p>{t('Alle schließen die Augen.', 'Everyone closes their eyes.')} <button className="link inline" onClick={() => run({ type: 'reopen' })}>{t('Weitere Nominierung zulassen', 'Allow another nomination')}</button></p></>
      : d.block ? <><h2>{P(s, d.block).name} {t('ist auf dem Block', 'is on the block')}</h2><p>{t(`${d.top} Stimmen. Wer mehr bekommt, ersetzt ihn, bei Gleichstand stirbt niemand.`, `${d.top} votes. More votes replace them, a tie saves both.`)}</p></>
        : <><h2>{d.tie ? t('Gleichstand', 'Tie') : t('Das Dorf berät sich', 'The town is talking')}</h2>{!d.votes.length && <Clock s={s} />}</>}
    {mad.map(e => <p key={e.uid} className="broken">{P(s, e.target).name} {e.as ? <>{t('muss sich ausgeben als', 'must claim to be the')} {roleName(e.as)}.</> : <>{t('muss behaupten, dass', 'must claim that')} {P(s, e.about)?.name} {t('böse ist.', 'is evil.')}</>}</p>)}
    {riot && <p className="broken note">{d.riot ? t(`${P(s, d.riot).name} muss jetzt nominieren. Wer nominiert wird, stirbt sofort.`, `${P(s, d.riot).name} must nominate now. Whoever is nominated dies at once.`) : t('Aufstand: Wer nominiert wird, stirbt sofort und nominiert weiter.', 'Riot: whoever is nominated dies at once and nominates next.')}</p>}
    {three && !d.over && <p className="broken note">{t('Drei Lebende und ein Mayor: Ohne Hinrichtung kann der Mayor gewinnen.', 'Three alive and a Mayor: with no execution the Mayor can win.')}</p>}
    {d.votes.length > 0 && <ul className="votes">{d.votes.map((v, i) => <li key={i} className={v.who === d.block ? 'on' : ''}><span>{P(s, v.who).name}</span><small>{t('von', 'by')} {P(s, v.by).name}</small><b>{v.n}</b></li>)}</ul>}
    {(opts.length > 0 || fab('doomsayer') || fab('duchess') || fab('fiddler') || mad.length > 0 || mutant || hasDamsel || trav) && <h3>{t('Fähigkeiten am Tag', 'Day abilities')}</h3>}
    {opts.map(o => <Item key={o.kind + o.by} kind={o.kind} by={o.by} role={o.kind} title={(o.by === 'st' ? t('Du als Spielleiter', 'You as the Storyteller') : P(s, o.by).name) + ', ' + roleName(o.kind)} sub={t(LABEL[o.kind])} />)}
    {harpies.length > 0 && <Item kind="harpy" role="harpy" title={t('Harpy: Wahnsinn gebrochen', 'Harpy: madness broken')} sub={t('Einer oder beide können sterben', 'One or both might die')} />}
    {fab('doomsayer') && core(s).filter(p => p.alive).length >= 4 && <Item kind="doomsayer" role="doomsayer" title="Doomsayer" sub={t(LABEL.doomsayer)} />}
    {fab('duchess') && s.flags.duchess?.n !== s.n && <Item kind="duchess" role="duchess" title="Duchess" sub={t(LABEL.duchess)} />}
    {fab('fiddler') && !s.flags.fiddler && <Item kind="fiddler" role="fiddler" title="Fiddler" sub={t(LABEL.fiddler)} />}
    {(cere.length > 0 || mutant) && !d.over && <Item kind="madness" role={cere.length ? 'cerenovus' : 'mutant'} title={t('Wahnsinn gebrochen', 'Madness broken')} sub={t('Sofort hinrichten', 'Execute at once')} />}
    {hasDamsel && <Item kind="damsel" role="damsel" title={t('Damsel-Rateversuch', 'Damsel guess')} sub={t('Ein Scherge rät öffentlich', 'A Minion guesses publicly')} />}
    {trav && <Item kind="exile" role="scapegoat" title={t('Reisenden verbannen', 'Exile a Traveller')} sub={t('Braucht die Hälfte aller Spieler, auch Tote stimmen frei mit', 'Needs half of all players, the dead vote freely')} />}
    {S[s.script].roles.includes('slayer') && <button className="link" onClick={() => act('bluffslayer')}>{t('Jemand behauptet, Slayer zu sein, und schießt', 'Someone claims to be the Slayer and shoots')}</button>}
    {has('atheist') && !d.over && <Confirm className="link" ask={t('Spielleiter wirklich hinrichten? Das Spiel endet.', 'Really execute the Storyteller? The game ends.')} onYes={() => run({ type: 'dayact', kind: 'storyteller' })}>{t('Das Dorf richtet den Spielleiter hin (Atheist)', 'The village executes the Storyteller (Atheist)')}</Confirm>}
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
  const lie = p && vortex(s, p) && ['savant', 'artist', 'fisherman'].includes(kind), broken = p && (p.believed || impaired(s, p.id))
  const stm = kind === 'savant' ? statements(s) : [], bad = stm.filter(x => !x.ok), good = lie ? [...bad].reverse() : stm.filter(x => x.ok)
  const [i, setI] = useState(0), [j, setJ] = useState(0), [own, setOwn] = useState(['', '']), a = f.a
  const done = x => { run({ type: 'dayact', kind, by: task.by, ...x }); close() }
  let body = null, ok = f.ok, go = () => done(a)
  if (kind === 'nominate') go = () => { run({ type: 'nominate', by: a.by, who: a.who }); close() }
  if (kind === 'bluffslayer') go = () => { run({ type: 'dayact', kind: 'slayer', ...a }); close() }
  if (kind === 'alsaahir') go = () => done({ d: a.d, ms: [1, 2, 3, 4].map(k => a['m' + k]).filter(Boolean) })
  if (['goblin', 'vizier', 'gnome'].includes(kind)) { ok = true; go = () => done({}); body = <p>{t(R[kind].text)}</p> }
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
      : broken && <p className="broken">{!['savant', 'artist', 'fisherman', 'amnesiac', 'puzzlemaster', 'juggler', 'gossip'].includes(kind) ? t('Betrunken oder vergiftet: Es passiert nichts.', 'Drunk or poisoned: nothing happens.') : t('Betrunken oder vergiftet: Du darfst lügen.', 'Drunk or poisoned: you may lie.')}</p>}
    {body ?? (local && <Form s={s} f={f} />)}</div>
    <div className="foot"><button className="second" onClick={close}>{t('Abbrechen', 'Cancel')}</button><button className="primary" disabled={!ok} onClick={go}>{kind === 'nominate' ? rioting(s) ? t('Nominieren', 'Nominate') : t('Zur Abstimmung', 'Go to the vote') : ['savant', 'artist', 'fisherman', 'amnesiac', 'puzzlemaster'].includes(kind) ? t('Spieler zeigen', 'Show player') : t('Bestätigen', 'Confirm')}</button></div></>
}
