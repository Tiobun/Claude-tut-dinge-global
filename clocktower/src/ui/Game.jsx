import React, { useEffect, useRef, useState } from 'react'
import { EyeOff, List, Menu as MenuIcon, Pencil, Undo2 } from 'lucide-react'
import { step } from '../engine/index.js'
import { P, L, core, seemsAlive } from '../engine/core.js'
import { R } from '../engine/roles.js'
import { lean } from '../engine/balance.js'
import { canVote, curse, mustVote, needed, secretVote, tally, voteWeight } from '../engine/day.js'
import { Confirm, RoleChip, RoleIcon, useT } from './kit.jsx'
import Dial from './Dial.jsx'
import Form, { useForm } from './Form.jsx'
import { ShowCard, cardFor } from './cards.jsx'
import DayPanel, { dayStep } from './Day.jsx'
import PlayerSheet from './PlayerSheet.jsx'
import { dawnScene, endScene, executionScene, nightScene } from '../engine/story.js'
import { Recap, Scene, useFx } from './Scene.jsx'
import { SCENE_SOUND } from './sound.js'
import { play } from './music.js'
import { send } from './channel.js'
import { publicState } from '../engine/public.js'
import Menu, { NightList } from './Menu.jsx'
import { jinxesOf } from '../engine/jinx.js'

export const stepTitle = (st, t) => ({ minioninfo: t('Die Schergen', 'The Minions'), demoninfo: t('Der Dämon', 'The Demon'), tell: t('Nachricht', 'Message'), starpass: 'Imp', vigorpoison: 'Vigormortis', chaos: 'Pit-Hag', roshambo: 'Psychopath', announce: t('Für alle', 'For everyone'), countdown: 'Boomdandy', recluseshot: 'Slayer', spyvirgin: 'Virgin' })[st.key] ?? R[st.key]?.name

export default function Game({ s, run, undo, home, lang, setLang, again }) {
  const t = useT(), st = step(s), [task, setTask] = useState(null), [votes, setVotes] = useState([]), [card, setCard] = useState(null)
  const [edit, setEdit] = useState(false), [pid, setPid] = useState(null), [menu, setMenu] = useState(null), [hidden, setHidden] = useState(false)
  const local = !st && s.phase === 'day' && task ? dayStep(s, task) : null, form = useForm(s, st ?? local), voting = !st && s.phase === 'day' ? s.day.current : null
  useEffect(() => { setVotes([]) }, [voting?.who, voting?.by])
  useEffect(() => { if (s.toast) { const k = setTimeout(() => run({ type: 'clearToast' }), 4500); return () => clearTimeout(k) } }, [s.toast])
  useEffect(() => { if (s.phase !== 'day' || s.day?.current) setTask(null) }, [s.phase, s.day?.current])

  // Big moments: each is shown once. The key returns to null on undo, so a repeated moment plays again.
  const fx = useFx(), [scene, setScene] = useState(null), open = scn => { if (fx.scenes) setScene(scn); else SCENE_SOUND[scn.kind]?.(scn) }
  const pending = ['pacifist', 'scapegoat'].includes(s.queue[0]?.type)
  const moment = s.phase === 'over' ? 'over' : s.phase === 'night' ? 'night' + s.n : s.phase === 'day' && s.day.executed && !pending ? `exec${s.n}${s.day.executed}` : null
  const undone = useRef(false), shown = useRef(s.phase === 'night' && !Object.keys(s.night.done).length && !s.night.woke.length ? null : moment)
  useEffect(() => {
    if (moment === shown.current) return
    const back = undone.current; undone.current = false; shown.current = moment
    if (!moment || back) return
    open(moment === 'over' ? endScene(s) : s.phase === 'night' ? nightScene(s) : executionScene(s))
  }, [moment])
  const goBack = undo && (() => { undone.current = true; setScene(null); undo(); setTimeout(() => { undone.current = false }) })
  const slot = ['night', 'dawn'].includes(s.phase) ? 'night' : s.phase === 'day' ? 'day' : null
  useEffect(() => { play(slot, !!scene) }, [slot, scene])
  useEffect(() => () => { play(null); send('state', null) }, [])
  useEffect(() => { send('state', publicState(s, { scene, votes, lang })) }, [s, scene, votes, lang])
  const closeScene = () => { const k = scene.kind; setScene(null); if (k === 'dawn') run({ type: 'startDay' }) }
  const overlay = scene && <Scene key={scene.kind + s.n} scene={scene} onClose={closeScene} label={scene.kind === 'dawn' ? t(`Tag ${s.n} beginnen`, `Begin day ${s.n}`) : scene.kind === 'night' ? t('Alle schlafen', 'Everyone is asleep') : t('Weiter', 'Next')} />

  const onTap = id => {
    if (edit) { setPid(id); return }
    if (voting) { if (canVote(s, P(s, id))) setVotes(v => v.includes(id) ? v.filter(x => x !== id) : [...v, id]); return }
    if ((st || local) && form.tap(id)) return
    setPid(id)
  }
  if (s.phase === 'over') return <><Over s={s} again={again} home={home} undo={goBack} />{overlay}</>
  const hand = voting?.who ?? (st ? st.pid : null) ?? (task ? null : s.day?.block)
  const night = s.phase === 'night', picked = voting ? Object.fromEntries(votes.map(v => [v, true])) : form.picked
  return <div className="game">
    <header className="bar">
      <button className="icon" onClick={goBack ?? undefined} disabled={!undo} aria-label={t('Rückgängig', 'Undo')}><Undo2 /></button>
      <Lean s={s} />
      <button className={'icon' + (edit ? ' on' : '')} aria-pressed={edit} onClick={() => setEdit(!edit)} aria-label={t('Spieler bearbeiten', 'Edit players')} title={t('Spieler bearbeiten', 'Edit players')}><Pencil size={20} /></button>
      {night && <button className="icon" onClick={() => setMenu('night')} aria-label={t('Nachtablauf', 'Night order')}><List /></button>}
      <button className="icon" onClick={() => setHidden(true)} aria-label={t('Grimoire verdecken', 'Hide Grimoire')}><EyeOff size={21} /></button>
      <button className="icon" onClick={() => setMenu('main')} aria-label={t('Menü', 'Menu')}><MenuIcon /></button>
    </header>
    <Dial s={s} onTap={onTap} picked={picked} enabled={edit ? null : voting ? p => canVote(s, p) : form.enabled} hand={hand}>
      <Hub s={s} edit={edit} voting={voting} votes={votes} />
    </Dial>
    <div className="panel">
      {st ? <StepPanel key={st.id} s={s} st={st} f={form} run={run} setCard={setCard} />
        : s.phase === 'dawn' ? <Dawn s={s} run={run} announce={() => open(dawnScene(s))} fx={fx} />
          : voting ? <VotePanel s={s} votes={votes} setVotes={setVotes} run={run} />
            : <DayPanel s={s} run={run} task={task} setTask={setTask} f={form} local={local} />}
    </div>
    {s.toast && <div className="toast" role="status">{t(s.toast)}</div>}
    {pid && <PlayerSheet s={s} pid={pid} run={run} onClose={() => setPid(null)} />}
    {menu === 'main' && <Menu s={s} run={run} onClose={() => setMenu(null)} home={home} lang={lang} setLang={setLang} />}
    {menu === 'night' && <NightList s={s} run={run} onClose={() => setMenu(null)} />}
    {card && <ShowCard s={s} card={card.card} name={card.name} onClose={() => setCard(null)} />}
    {s.show && <ShowCard s={s} card={s.show} name={P(s, s.show.pid)?.name} onClose={() => run({ type: 'clearShow' })} />}
    {overlay}
    {s.win && !card && !s.show && !scene && <Win s={s} run={run} undo={goBack} />}
    {hidden && <button className="cover" onClick={() => setHidden(false)}><span>{t('Grimoire verdeckt', 'Grimoire hidden')}</span><small>{t('Antippen, wenn niemand hinsieht', 'Tap when nobody is looking')}</small></button>}
  </div>
}
function Hub({ s, edit, voting, votes }) {
  const t = useT(), a = s.players.filter(seemsAlive).length
  if (edit) return <><b>{t('Bearbeiten', 'Edit')}</b><span>{t('Spieler antippen', 'tap a player')}</span></>
  if (voting) return <><b className="big">{tally(s, votes)}</b><span>{t('nötig', 'needed')}: {Math.max(needed(s), s.day.top)}{s.day.top ? '+' : ''}</span></>
  return <><b>{s.phase === 'night' ? t('Nacht', 'Night') : s.phase === 'dawn' ? t('Morgen', 'Dawn') : t('Tag', 'Day')} {s.n}</b><span>{a} {t('leben', 'alive')}</span>{s.phase === 'day' && <span>{needed(s)} {t('Stimmen nötig', 'votes needed')}</span>}</>
}
/** Shows who is ahead; opens the reasons. */
function Lean({ s }) {
  const t = useT(), [open, setOpen] = useState(false), { v, why } = lean(s), word = v > 0.3 ? t('Gut liegt vorn', 'Good is ahead') : v < -0.3 ? t('Böse liegt vorn', 'Evil is ahead') : t('Ausgeglichen', 'Even game')
  return <div className="lean"><button onClick={() => setOpen(!open)} aria-expanded={open} aria-label={`${t('Spielstand', 'Balance')}: ${word}`}><span className="track"><i style={{ left: 50 - v * 44 + '%' }} /></span><small>{word}</small></button>
    {open && <div className="pop" onClick={() => setOpen(false)}><p>{t('Die App schätzt den Spielstand und richtet ihre Vorschläge danach aus, damit es knapp bleibt.', 'The app estimates who is ahead and shapes its suggestions to keep the game close.')}</p><ul>{why.map((w, i) => <li key={i} className={w.x > 0 ? 'g' : 'e'}>{t(w.text)}</li>)}</ul></div>}</div>
}

function StepPanel({ s, st, f, run, setCard }) {
  const t = useT(), p = st.pid ? P(s, st.pid) : null, [seen, setSeen] = useState(false)
  const card = f.ok ? cardFor(s, st, f.inf, f.value, f.a) : null, go = () => run({ type: 'confirm', inputs: f.a, info: f.inf ? f.value : undefined })
  const broken = st.broken, why = broken && ({ believed: L(`${R[broken.role]?.name}: Die Fähigkeit wirkt nicht wirklich.`, `${R[broken.role]?.name}: this ability does not really work.`), fake: L('Die Philosopher-Wahl hat nicht gewirkt.', 'The Philosopher’s choice did not work.') })[broken.type]
  const now = [...s.players.map(x => x.role), ...(s.off ?? [])], jinxes = R[st.key] ? jinxesOf(now).filter(j => !j.auto && [j.a, j.b].includes(st.key)) : []
  const names = st.wakes?.map(id => P(s, id).name).join(', ')
  return <>
    <div className="panel-body">
      <div className="who-line">{R[st.key] && <span className={'disc team-' + R[st.key].team}><RoleIcon role={st.key} size={26} /></span>}<div><h2>{stepTitle(st, t)}</h2><p>{names ?? p?.name}{p && !p.alive ? ` (${t('tot', 'dead')})` : ''}</p></div></div>
      <p className="do">{t(st.do)}</p>
      {broken && <p className="broken">{why ? t(why) : <>{broken.type === 'poison' ? t('Vergiftet', 'Poisoned') : broken.type === 'muted' ? t('Hat keine Fähigkeit', 'Has no ability') : t('Betrunken', 'Drunk')}{broken.role ? ` (${R[broken.role].name})` : ''}: {f.inf || st.info ? t('Du darfst lügen.', 'You may lie.') : t('Lass ihn wählen, es wirkt aber nicht.', 'Let them choose, but it has no effect.')}</>}</p>}
      {st.lie && f.inf && <p className="broken">{t('Vortox: Diese Info muss falsch sein.', 'Vortox: this info must be false.')}</p>}
      {st.note && <p className="broken note">{t(st.note)}</p>}
      {st.also && <p className="broken note">{t(st.also)}</p>}
      {jinxes.map(j => <p key={j.a + j.b} className="broken note">{R[j.a].name} + {R[j.b].name}: {t(j.text)}</p>)}
      {st.grimoire && <button className="second" onClick={() => setCard({ card: { title: L('Das Grimoire', 'The Grimoire'), grimoire: true, sections: [] }, name: p?.name })}>{t('Grimoire zeigen', 'Show the Grimoire')}</button>}
      <Form s={s} f={f} />
      {st.why && <p className="why">{t(st.why)}</p>}
    </div>
    <div className="foot">
      {st.optional && <button className="second" onClick={() => run({ type: 'confirm', skip: true })}>{st.skipLabel ? t(st.skipLabel) : t('Nutzt es nicht', 'Does not use it')}</button>}
      {card && !seen ? <><button className="primary" onClick={() => { setCard({ card, name: st.wakes ? names : p?.name }); setSeen(true) }}>{t('Spieler zeigen', 'Show player')}</button><button className="second slim" onClick={go}>{t('Weiter', 'Next')}</button></>
        : <button className="primary" disabled={!f.ok} onClick={go}>{f.ok ? t('Weiter', 'Next') : t('Bitte auswählen', 'Make a choice')}</button>}
    </div>
  </>
}
function Dawn({ s, run, announce, fx }) {
  const t = useT(), lines = dawnScene(s).lines, news = lines.filter(l => l.name), dead = news.filter(l => !l.alive), back = news.filter(l => l.alive)
  return <><div className="panel-body"><h2>{dead.length ? t('In der Nacht starb', 'Last night claimed') : t('Niemand ist gestorben', 'Nobody died')}</h2>
    {dead.length > 0 && <p className="announce">{dead.map(l => l.name).join(', ')}</p>}
    {back.length > 0 && <p className="announce alive">{t('Wieder am Leben', 'Alive again')}: {back.map(l => l.name).join(', ')}</p>}
    {fx.lines && !fx.scenes && lines.map((l, i) => <p key={i} className="say">{t(l.text)}</p>)}
    <p>{fx.scenes ? t('Lass alle die Augen öffnen. Dann zeigst du das Bild in die Runde.', 'Let everyone open their eyes. Then hold the picture up to the group.') : t('Lies es vor, sobald alle die Augen geöffnet haben.', 'Read this out once everyone has opened their eyes.')}</p>
    <details><summary>{t('Tode dieser Nacht ändern', 'Change tonight’s deaths')}</summary><div className="chips">{s.players.filter(p => p.alive || s.deaths.includes(p.id)).map(p => <button key={p.id} className={'pill' + (s.deaths.includes(p.id) ? ' on' : '')} aria-pressed={s.deaths.includes(p.id)} onClick={() => run({ type: 'toggleDeath', pid: p.id })}>{p.name}</button>)}</div></details></div>
    <div className="foot">{fx.scenes ? <button className="primary" onClick={announce}>{t('Den Morgen verkünden', 'Announce the dawn')}</button> : <><button className="second" disabled={fx.volume === 'off' || !fx.bells} onClick={announce}>{t('Läuten', 'Ring')}</button><button className="primary" onClick={() => run({ type: 'startDay' })}>{t(`Tag ${s.n} beginnen`, `Begin day ${s.n}`)}</button></>}</div></>
}
function VotePanel({ s, votes, setVotes, run }) {
  const t = useT(), { by, who } = s.day.current, n = tally(s, votes), need = needed(s), top = s.day.top
  const res = n < need ? t('Reicht nicht', 'Not enough') : n > top ? t('Kommt auf den Block', 'Goes on the block') : n === top ? t('Gleichstand: niemand ist auf dem Block', 'Tie: nobody is on the block') : t('Weniger als zuvor', 'Fewer than before')
  const warn = votes.map(v => P(s, v)).filter(p => (p.role === 'butler' || p.gained === 'butler') && p.mem.master && !votes.includes(p.mem.master)), heavy = votes.filter(v => voteWeight(s, v) !== 1)
  return <><div className="panel-body"><h2>{P(s, who).name} {t('steht zur Abstimmung', 'is up for the vote')}</h2><p>{t('Nominiert von', 'Nominated by')} {P(s, by).name}. {t('Geh im Uhrzeigersinn und tippe alle an, die die Hand heben.', 'Go clockwise and tap everyone with a raised hand.')}</p>
    <p className="announce">{res}</p>
    {warn.map(p => <p key={p.id} className="broken">{p.name} {t('ist Butler und darf nur mit', 'is the Butler and may only vote with')} {P(s, p.mem.master).name}{t(' stimmen.', '.')}</p>)}
    {secretVote(s) && <p className="broken note">{t('Organ Grinder: Alle schließen beim Abstimmen die Augen. Nenn das Ergebnis nicht.', 'Organ Grinder: everyone votes with eyes closed. Do not announce the result.')}</p>}
    {mustVote(s, votes).map(p => <p key={p.id} className="broken">{p.name} {t('ist Zealot und muss mitstimmen.', 'is the Zealot and must vote.')}</p>)}
    {heavy.map(v => <p key={v} className="truth">{P(s, v).name}: {t('Stimme zählt', 'vote counts')} {voteWeight(s, v)}</p>)}</div>
    <div className="foot"><button className="second" onClick={() => run({ type: 'cancelNomination' })}>{t('Zurückziehen', 'Withdraw')}</button><button className="primary" onClick={() => { run({ type: 'vote', votes }); setVotes([]) }}>{t(`${n} Stimmen zählen`, `Count ${n} votes`)}</button></div></>
}
const sideName = (side, t) => side === 'good' ? t('Gut gewinnt', 'Good wins') : t('Böse gewinnt', 'Evil wins')
function Win({ s, run, undo }) {
  const t = useT()
  return <div className="scrim center"><section className={'win ' + s.win.side} role="alertdialog" aria-label={sideName(s.win.side, t)}><h2>{sideName(s.win.side, t)}</h2><p>{t(s.win.text)}</p>
    {s.players.some(p => p.role === 'politician' && p.align !== s.win.side) && <p className="broken note">{t('Politician im Spiel: War diese Person am stärksten schuld an der Niederlage, wechselt sie die Seite und gewinnt mit.', 'Politician in play: if they were most responsible for the loss, they change sides and win too.')}</p>}
    <button className="primary" onClick={() => run({ type: 'finish', side: s.win.side, text: s.win.text })}>{t('Spiel beenden', 'End the game')}</button>
    <button className="second" onClick={() => run({ type: 'dismissWin' })}>{t('Trotzdem weiterspielen', 'Keep playing anyway')}</button>
    {undo && <button className="link" onClick={undo}>{t('Letzten Schritt zurücknehmen', 'Undo the last step')}</button>}</section></div>
}
function Over({ s, again, home, undo }) {
  const t = useT(), [tale, setTale] = useState(false)
  return <main className={'page over ' + s.over.side}><header className="hero"><div><h1>{sideName(s.over.side, t)}</h1>{s.over.text && <p>{t(s.over.text)}</p>}</div></header>
    <button className="primary resume" onClick={() => setTale(true)}>{t('Auflösung: Was wirklich geschah', 'The full story: what really happened')}</button>
    {tale && <Recap s={s} onClose={() => setTale(false)} />}
    <ul className="roster">{s.players.map(p => <li key={p.id} className={p.alive ? '' : 'dead'}><b>{p.name}</b><RoleChip role={p.role} />{p.believed && <small>{t('hielt sich für', 'thought they were the')} {R[p.believed].name}</small>}{!p.alive && <small>{t('tot', 'dead')}</small>}</li>)}</ul>
    <details><summary>{t('Spielverlauf', 'Game log')}</summary><Log s={s} /></details>
    <div className="btns"><button className="second" onClick={again}>{t('Noch eine Runde', 'Play again')}</button><button className="second" onClick={home}>{t('Anderes Skript', 'Other script')}</button>{undo && <Confirm className="link" ask={t('Wirklich zurück ins Spiel?', 'Really go back to the game?')} onYes={undo}>{t('Doch noch nicht vorbei', 'Not over yet')}</Confirm>}</div></main>
}
export function Log({ s }) {
  const t = useT(), g = []
  for (const l of s.log) { const k = (l.phase === 'day' ? 'd' : 'n') + l.n; if (g[g.length - 1]?.k !== k) g.push({ k, l, items: [] }); g[g.length - 1].items.push(l.text) }
  return <div className="log">{g.map((x, i) => <div key={i}><h3>{x.l.phase === 'day' ? t('Tag', 'Day') : t('Nacht', 'Night')} {x.l.n}</h3><ul>{x.items.map((y, j) => <li key={j}>{t(y)}</li>)}</ul></div>)}</div>
}
void core; void curse
