// The "Storyteller brain": reads who is ahead and nudges every free choice towards a close finish.
import { R, isEvilRole } from './roles.js'
import { L, P, core, impaired, pick, rnd, team } from './core.js'

/** -1 = evil is running away with it, +1 = good is. Also returns the reasons in plain words. */
export function lean(s) {
  const all = core(s), start = all.length, living = all.filter(p => p.alive)
  if (!start || !['night', 'dawn', 'day'].includes(s.phase)) return { v: 0, why: [] }
  const why = []; let v = 0
  const add = (x, text) => { if (Math.abs(x) >= 0.02) { v += x; why.push({ x, text }) } }
  const truths = s.info.filter(i => i.ok).length, lies = s.info.filter(i => i.ok === false).length
  const rounds = Math.max(1, s.n), expected = rounds * start * 0.22
  add(Math.max(-0.3, Math.min(0.35, (truths - lies * 1.2 - expected * 0.6) * 0.05)), L(`${truths} wahre und ${lies} falsche Infos`, `${truths} true and ${lies} false pieces of info`))
  const deadEvil = all.filter(p => !p.alive && isEvilRole(p.role)).length
  add(deadEvil * 0.22, L(`${deadEvil} Böse tot`, `${deadEvil} evil dead`))
  const deadGood = all.filter(p => !p.alive && p.align === 'good').length, pace = (s.n - 1) * 1.55
  add(Math.max(-0.4, Math.min(0.3, (pace - deadGood) * 0.09)), L(`${deadGood} Gute tot in Runde ${s.n}`, `${deadGood} good dead in round ${s.n}`))
  if (living.length <= 4 && start > 5) add(-0.18, L(`Nur noch ${living.length} am Leben`, `Only ${living.length} alive`))
  const power = living.filter(p => team(p) === 'townsfolk' && /o/.test(R[p.role].tags) && !impaired(s, p.id)).length
  add((power - start * 0.2) * 0.05, L(`${power} nüchterne Infocharaktere aktiv`, `${power} sober info characters active`))
  return { v: Math.max(-1, Math.min(1, v)), why: why.sort((a, b) => Math.abs(b.x) - Math.abs(a.x)) }
}

/** Chooses between legal answers. Returns {v, why}. */
export function decide(s, key, { trues, falses, real, mustLie }) {
  const { v } = lean(s), r = rnd(s, key + ':mode')
  if (mustLie && falses.length) return { v: pick(s, key, falses), why: L('Vortox: Die Info muss falsch sein.', 'Vortox: this info must be false.') }
  if (mustLie && trues.length) return { v: pick(s, key, trues), why: L('Vortox: Eine falsche Antwort ist hier nicht möglich.', 'Vortox: no false answer is possible here.') }
  if (real || !falses.length) {
    const list = trues.length ? trues : falses
    return { v: pick(s, key, list), why: real && !trues.length ? L('Es gibt keine wahre Antwort. Entscheide selbst, was du zeigst.', 'There is no true answer. Decide yourself what to show.') : list.length > 1 ? L('Mehrere wahre Antworten möglich. Diese ist per Zufall gewählt.', 'Several true answers are possible. This one was picked at random.') : null }
  }
  const honest = trues.length && r < (v < -0.3 ? 0.8 : v > 0.15 ? 0.08 : 0.25)
  return honest
    ? { v: pick(s, key, trues), why: v < -0.3 ? L('Gestört, aber Böse liegt vorn: Die Wahrheit hält das Spiel offen.', 'Malfunctioning, but evil is ahead: the truth keeps the game open.') : L('Gestört, aber gelegentlich die Wahrheit sagen macht es schwerer zu durchschauen.', 'Malfunctioning, but an occasional truth is harder to see through.') }
    : { v: pick(s, key, falses), why: L('Die Fähigkeit ist gestört: Diese falsche Info wirkt glaubwürdig.', 'The ability is malfunctioning: this false info is believable.') }
}

/** Who should die or suffer when the choice is yours? */
export function victim(s, key, cands) {
  if (!cands.length) return { v: null, why: null }
  const { v } = lean(s)
  const worth = p => {
    const spent = p.believed || impaired(s, p.id) || (/f/.test(R[p.role].tags) && s.n > 1)
    return (p.align === 'good' ? 1 : -1) * (spent ? 0.5 : R[p.role].power || 1)
  }
  const aim = v > 0.15 ? 4 : v < -0.2 ? -1 : 0.5
  const pool = cands.filter(p => team(p) !== 'demon')
  const best = (pool.length ? pool : cands).map(p => [Math.abs(worth(p) - aim) + rnd(s, key + p.id) * 1.2, p]).sort((a, b) => a[0] - b[0])[0][1]
  return { v: best.id, why: v > 0.15 ? L('Gut liegt vorn: Das trifft einen starken Charakter.', 'Good is ahead: this hits a strong character.') : v < -0.2 ? L('Böse liegt vorn: Das kostet Gut am wenigsten.', 'Evil is ahead: this costs good the least.') : L('Ausgeglichen: Das verschiebt das Kräfteverhältnis kaum.', 'Even game: this barely shifts the balance.') }
}
/** Should the Storyteller's optional mercy (Pacifist, Mayor bounce, …) kick in for good? */
export const mercy = (s, key, base = 0.5) => rnd(s, key) < Math.max(0.05, Math.min(0.95, base - lean(s).v * 0.8))

const others = (s, ...ids) => core(s).filter(p => !ids.includes(p.id))
/** True and false one-liners for Savant visits. */
export function statements(s) {
  const key = 'savant' + s.n, all = core(s), out = []
  const add = (de, en, ok, g = out.length + 10) => out.push({ text: L(de, en), ok: !!ok, g })
  const [a, b, c, d] = [...all].sort((x, y) => rnd(s, key + x.id) - rnd(s, key + y.id))
  add(`${a.name} und ${b.name} sind im selben Team.`, `${a.name} and ${b.name} are on the same team.`, a.align === b.align, 1)
  add(`${a.name} und ${b.name} sind in verschiedenen Teams.`, `${a.name} and ${b.name} are on different teams.`, a.align !== b.align, 1)
  if (d) add(`Unter ${b.name}, ${c.name} und ${d.name} ist mindestens ein Böser.`, `At least one of ${b.name}, ${c.name} and ${d.name} is evil.`, [b, c, d].some(p => p.align === 'evil'))
  const demon = all.find(p => team(p) === 'demon' && p.alive)
  if (demon) {
    const i = s.players.indexOf(demon), n = s.players.length
    const nb = [s.players[(i + 1) % n], s.players[(i - 1 + n) % n]]
    add('Der Dämon sitzt neben einem Schergen.', 'The Demon sits next to a Minion.', nb.some(p => team(p) === 'minion'))
    const trio = [demon, ...others(s, demon.id).filter(p => p.alive).sort((x, y) => rnd(s, key + 't' + x.id) - rnd(s, key + 't' + y.id)).slice(0, 3)].sort((x, y) => x.id < y.id ? -1 : 1)
    add(`Der Dämon ist einer von: ${trio.map(p => p.name).join(', ')}.`, `The Demon is one of: ${trio.map(p => p.name).join(', ')}.`, true)
    const safe = others(s, demon.id).filter(p => p.alive && !trio.includes(p)).slice(0, 3)
    if (safe.length === 3) add(`Der Dämon ist einer von: ${safe.map(p => p.name).join(', ')}.`, `The Demon is one of: ${safe.map(p => p.name).join(', ')}.`, false)
  }
  const outs = all.filter(p => team(p) === 'outsider').length, fake = rnd(s, key + 'o') < 0.5 ? outs : outs === 0 ? 1 : outs - 1
  add(`Es sind genau ${fake} Außenseiter im Spiel.`, `There are exactly ${fake} Outsiders in play.`, fake === outs)
  const drunk = all.filter(p => p.alive && (p.believed || impaired(s, p.id))).length
  add('Gerade ist mindestens ein lebender Spieler betrunken oder vergiftet.', 'At least one living player is currently drunk or poisoned.', drunk > 0)
  return out
}
/** Advice for the Fisherman, stronger the further good is behind. */
export function advice(s) {
  const { v } = lean(s), all = core(s), demon = all.find(p => team(p) === 'demon' && p.alive)
  const good = all.filter(p => p.alive && p.align === 'good' && team(p) === 'townsfolk' && !p.believed && !impaired(s, p.id))
  const min = all.find(p => p.alive && team(p) === 'minion'), out = []
  if (demon && v < -0.2) { const o = others(s, demon.id).filter(p => p.alive); const x = pick(s, 'adv' + s.n, o); out.push(L(`Richtet heute ${demon.name} oder ${x.name} hin.`, `Execute ${demon.name} or ${x.name} today.`)) }
  if (good.length) { const g = pick(s, 'advg' + s.n, good); out.push(L(`Vertraut dem, was ${g.name} sagt.`, `Trust what ${g.name} says.`)) }
  if (min) out.push(L(`Hört ${min.name} nicht zu.`, `Do not listen to ${min.name}.`))
  const lost = all.find(p => p.alive && p.align === 'good' && (p.believed || impaired(s, p.id)))
  if (lost) out.push(L(`${lost.name} irrt sich, ohne es zu wissen.`, `${lost.name} is wrong without knowing it.`))
  return out
}
export const demonOf = s => core(s).find(p => p.alive && team(p) === 'demon') ?? core(s).find(p => team(p) === 'demon')
export const nm = (s, id) => P(s, id)?.name ?? '?'
