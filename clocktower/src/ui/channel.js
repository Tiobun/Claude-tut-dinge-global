// Talks to the village window on the same device. Messages stay inside this browser.
const bus = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('glockenturm-dorf')
const last = {}, subs = new Set()
export const canShow = !!bus
export function send(kind, data) { last[kind] = data; bus?.postMessage({ kind, data }) }
export function listen(f) { subs.add(f); bus?.postMessage({ kind: 'hello' }); return () => subs.delete(f) }
if (bus) bus.onmessage = ({ data: m }) => { if (m.kind === 'hello') { for (const k in last) bus.postMessage({ kind: k, data: last[k] }) } else subs.forEach(f => f(m)) }
