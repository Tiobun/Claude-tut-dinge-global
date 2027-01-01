import { useEffect, useState } from 'react'

// Ungespeicherte Eingaben überstehen es, wenn Claude eine neue Version der Seite lädt
const values = {}
let restored = {}

export function boot(start) {
  const hot = window.claude?.hot
  hot?.snapshot?.(() => values)
  const run = (data) => { restored = data ?? {}; start() }
  if (hot?.ready) hot.ready(run)
  else run(hot?.data)
}

export function useKept(key, initial = '') {
  const [value, setValue] = useState(() => restored[key] ?? initial)
  useEffect(() => {
    values[key] = value
    delete restored[key]
    return () => { delete values[key] }
  }, [key, value])
  return [value, setValue]
}
