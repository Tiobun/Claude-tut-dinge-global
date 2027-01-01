import { Trash2 } from 'lucide-react'
import { ask } from './ask.js'
import { useKept } from './kept.js'
import { daysBetween, dueDate, isDate, today } from './logic.js'
import { PageTitle } from './MoveDay.jsx'

const format = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' })

const relative = (offset) => {
  if (offset === 0) return 'Am Umzugstag'
  const n = Math.abs(offset)
  const span = n === 1 ? '1 Tag' : n >= 14 && n % 7 === 0 ? `${n / 7} Wochen` : `${n} Tage`
  return `${span} ${offset < 0 ? 'vorher' : 'danach'}`
}

export default function Checklist({ store }) {
  const { settings: { moveDate, tasks } } = store
  const [text, setText] = useKept('aufgabe')
  const [date, setDate] = useKept('aufgabe-datum')
  const now = today()

  const dated = tasks.map((t) => ({
    ...t, due: Number.isInteger(t.offset) ? (moveDate ? dueDate(moveDate, t.offset) : null) : t.date,
  }))
  // Ohne Umzugsdatum bleibt die Reihenfolge der Vorgaben erhalten
  const sort = (list) => [...list].sort((a, b) => (a.due ?? '9999').localeCompare(b.due ?? '9999'))
  const open = sort(dated.filter((t) => !t.done))
  const done = sort(dated.filter((t) => t.done))

  const setTasks = (fn) => store.setSettings((s) => ({ tasks: fn(s.tasks) }))
  const add = (e) => {
    e.preventDefault()
    if (!text.trim()) return
    setTasks((list) => [...list, { id: `eigen-${Date.now()}`, text: text.trim(), note: '', date: date || null, done: false }])
    setText('')
    setDate('')
  }

  const row = (t) => {
    const late = !t.done && t.due && t.due < now
    return (
      <li key={t.id} className="flex items-start border-b border-halle-dark">
        <label className="flex min-w-0 flex-1 cursor-pointer gap-3 py-3">
          <input
            type="checkbox"
            checked={t.done}
            onChange={() => setTasks((list) => list.map((x) => (x.id === t.id ? { ...x, done: !x.done } : x)))}
            className="mt-0.5 h-6 w-6 shrink-0 accent-decke"
          />
          <span className="min-w-0 break-words">
            <span className={`text-lg font-semibold leading-snug ${t.done ? 'text-edding-soft line-through' : ''}`}>{t.text}</span>
            {(t.due || Number.isInteger(t.offset)) && (
              <span className={`block ${late ? 'font-bold text-warnung' : 'text-edding-soft'}`}>
                {t.due ? `${late ? 'Überfällig seit' : 'Bis'} ${format(t.due)}` : relative(t.offset)}
              </span>
            )}
            {t.note && !t.done && <span className="block leading-snug">{t.note}</span>}
          </span>
        </label>
        <button
          type="button"
          aria-label={`${t.text} löschen`}
          onClick={async () => (await ask(`„${t.text}“ löschen?`, 'Löschen')) && setTasks((list) => list.filter((x) => x.id !== t.id))}
          className="grid h-12 w-11 shrink-0 place-items-center text-edding-soft"
        >
          <Trash2 size={18} />
        </button>
      </li>
    )
  }

  const left = moveDate && daysBetween(now, moveDate)
  return (
    <>
      <PageTitle>Checkliste</PageTitle>
      <main className="px-4 pt-5">
        <label htmlFor="move-date" className="mb-2 block text-lg font-bold">Wann ziehst du um?</label>
        <input
          id="move-date"
          type="date"
          className="field"
          value={moveDate ?? ''}
          onChange={(e) => store.setSettings(() => ({ moveDate: isDate(e.target.value) ? e.target.value : null }))}
        />
        <p className="mt-2 text-edding-soft">
          {!moveDate && 'Mit dem Datum rechnet die Liste deine Fristen aus.'}
          {moveDate && left > 0 && `Noch ${left === 1 ? '1 Tag' : `${left} Tage`}.`}
          {moveDate && left === 0 && 'Heute ist Umzug.'}
          {moveDate && left < 0 && `Der Umzug war vor ${left === -1 ? '1 Tag' : `${-left} Tagen`}.`}
        </p>

        <h2 className="mt-7 text-xl font-bold">{open.length ? `Noch ${open.length} offen` : 'Alles erledigt'}</h2>
        <ul>{open.map(row)}</ul>

        <form onSubmit={add} className="mt-6 grid gap-3">
          <label htmlFor="task" className="text-lg font-bold">Eigene Aufgabe</label>
          <input id="task" className="field" value={text} onChange={(e) => setText(e.target.value)} placeholder="Schlüssel nachmachen lassen" autoComplete="off" />
          <label className="grid gap-1">Bis wann? (optional)
            <input type="date" className="field" value={date} onChange={(e) => setDate(e.target.value)} />
          </label>
          <button type="submit" className="btn-plain">Aufgabe hinzufügen</button>
        </form>

        {done.length > 0 && (
          <>
            <h2 className="mt-8 text-xl font-bold">Erledigt</h2>
            <ul>{done.map(row)}</ul>
          </>
        )}
      </main>
    </>
  )
}
