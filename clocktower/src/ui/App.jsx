import React, { useEffect, useRef, useState } from 'react'
import { unpack } from '../engine/savefile.js'
import { act, newGame } from '../engine/index.js'
import { Lang, load, save } from './kit.jsx'
import Home, { Players, Review, Reveal } from './Setup.jsx'
import Game from './Game.jsx'
import { Builder, dropScript, loadScripts } from './Script.jsx'
import { S, ensure } from '../engine/scripts.js'

const guess = () => (navigator.language || 'de').toLowerCase().startsWith('de') ? 'de' : 'en'
/** A crash mid-game must never cost the group their evening: offer the last working state. */
class Rescue extends React.Component {
  state = { err: null }
  static getDerivedStateFromError(err) { return { err } }
  render() {
    if (!this.state.err) return this.props.children
    const de = this.props.lang === 'de', go = fn => () => { fn(); this.setState({ err: null }) }
    return <main className="page"><h1>{de ? 'Hier ist etwas schiefgegangen' : 'Something went wrong here'}</h1><p>{de ? 'Dein Spiel ist gespeichert. Geh einen Schritt zurück und spiel weiter.' : 'Your game is saved. Go back one step and keep playing.'}</p>
      <div className="btns"><button className="primary" onClick={go(this.props.undo)}>{de ? 'Einen Schritt zurück' : 'Go back one step'}</button><button className="second" onClick={go(this.props.home)}>{de ? 'Zur Startseite' : 'To the start page'}</button></div></main>
  }
}
export default function App() {
  const [lang, setLang] = useState(() => load('lang', guess()))
  const [game, setGame] = useState(() => { const g = load('game', null); return g && ensure(g) }), [past, setPast] = useState(() => load('past', []))
  const [screen, setScreen] = useState('home'), [script, setScript] = useState('tb')
  const [mine, setMine] = useState(loadScripts), refresh = () => setMine(loadScripts())
  const latest = useRef(game); latest.current = game
  useEffect(() => { save('lang', lang); document.documentElement.lang = lang }, [lang])
  useEffect(() => { save('game', game); save('past', past.slice(-12)) }, [game, past])
  // Keep the screen awake while a game is running.
  useEffect(() => {
    if (screen !== 'game') return
    let lock; const get = () => document.visibilityState === 'visible' && navigator.wakeLock?.request('screen').then(l => { lock = l }).catch(() => {})
    get(); document.addEventListener('visibilitychange', get)
    return () => { document.removeEventListener('visibilitychange', get); lock?.release?.() }
  }, [screen])
  const phase = ['home', 'players', 'builder'].includes(screen) ? 'home' : game && ['day', 'dawn', 'over'].includes(game.phase) ? game.phase : 'night'
  useEffect(() => { document.documentElement.dataset.phase = phase; document.querySelector('meta[name=theme-color]')?.setAttribute('content', phase === 'day' ? '#bcd3de' : phase === 'dawn' ? '#e3c3c4' : '#191c3a') }, [phase])

  // The record follows the game: taking back the ending also takes back the entry.
  const [stats, setStats] = useState(() => load('stats', []))
  useEffect(() => { save('stats', stats) }, [stats])
  useEffect(() => {
    if (!game || game.practice) return
    const row = game.phase === 'over' ? { id: game.id, script: game.script, name: S[game.script]?.name, n: game.players.filter(p => !p.traveller).length, side: game.over.side, days: game.n, style: game.style } : null
    setStats(l => row ? [...l.filter(x => x.id !== game.id), row].slice(-200) : l.some(x => x.id === game.id) ? l.filter(x => x.id !== game.id) : l)
  }, [game?.id, game?.phase])

  const run = action => {
    const cur = latest.current, next = act(cur, action)
    if (!['clearToast', 'clearShow'].includes(action.type)) setPast(p => [...p.slice(-59), cur])
    latest.current = next; setGame(next)
    if (action.type === 'finish' && !next.practice) save('recent', [next.players.filter(p => !p.traveller).map(p => p.role), ...load('recent', [])].slice(0, 5))
  }
  const undo = () => { if (past.length) { setGame({ ...past[past.length - 1], show: null, toast: null }); setPast(past.slice(0, -1)) } }
  const start = (entries, style, fabled) => {
    save('names', entries.map(e => e.name)); setPast([])
    const g = newGame({ script, entries, style, fabled, recent: load('recent', []) }); latest.current = g; setGame(g); setScreen('game')
  }
  const practice = () => {
    setPast([]); setScript('tb')
    const g = { ...newGame({ script: 'tb', entries: ['Anna', 'Ben', 'Clara', 'David', 'Emre', 'Fiona', 'Greta'].map(name => ({ name })), style: 'easy', recent: [] }), practice: true }
    latest.current = g; setGame(g); setScreen('game')
  }
  const bring = text => { const g = unpack(text); setPast([]); latest.current = g; setGame(g); setScreen('game') }
  const home = () => setScreen('home')
  return <Lang.Provider value={lang}><Rescue lang={lang} undo={undo} home={home}>
    {screen === 'home' && <Home lang={lang} setLang={setLang} game={game && game.phase !== 'over' ? game : null} onResume={() => setScreen('game')} onPractice={practice} onImport={bring} stats={stats} clearStats={() => setStats([])} onPick={id => { setScript(id); setScreen('players') }} mine={mine} refresh={refresh} onBuild={id => { setScript(id); setScreen('builder') }} onDrop={id => { dropScript(id); refresh() }} />}
    {screen === 'builder' && <Builder from={script} onBack={home} onSave={() => { refresh(); setScreen('home') }} />}
    {screen === 'players' && <Players script={script} onBack={home} onStart={start} />}
    {screen === 'game' && game && (game.phase === 'setup' ? <Review s={game} run={run} onBack={() => setScreen('players')} undo={past.length ? undo : null} />
      : game.phase === 'reveal' ? <Reveal s={game} run={run} />
        : <Game s={game} run={run} undo={past.length ? undo : null} home={home} lang={lang} setLang={setLang} again={() => { ensure(game); setScript(game.script); setScreen('players') }} />)}
  </Rescue></Lang.Provider>
}
