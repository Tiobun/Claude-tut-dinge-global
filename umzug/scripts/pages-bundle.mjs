// Packt dist/ in ein einziges Worker-Paket für Cloudflare Pages.
// Nötig, wo der normale Datei-Upload von wrangler nicht möglich ist (z. B. hinter einem Proxy, der Zugangsdaten einsetzt).
// Aufruf: node scripts/pages-bundle.mjs <Zieldatei>, danach Upload als Feld "_worker.bundle".
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { extname, join, relative } from 'node:path'
import { createHash } from 'node:crypto'

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.woff2': 'font/woff2', '.woff': 'font/woff',
}
const dist = new URL('../dist', import.meta.url).pathname
const files = {}
for (const name of readdirSync(dist, { recursive: true })) {
  const path = join(dist, name)
  if (!statSync(path).isFile()) continue
  const body = readFileSync(path)
  const type = TYPES[extname(name)]
  if (!type) throw new Error(`Unbekannter Dateityp: ${name}`)
  const etag = `"${createHash('sha256').update(body).digest('hex').slice(0, 16)}"`
  files[`/${relative(dist, path)}`] = [type, etag, body.toString('base64')]
}

const worker = `const FILES = ${JSON.stringify(files)}
export default {
  fetch(request) {
    if (request.method !== 'GET' && request.method !== 'HEAD') return new Response(null, { status: 405 })
    const path = new URL(request.url).pathname
    const file = FILES[path === '/' ? '/index.html' : path]
    if (!file) return new Response('Nicht gefunden', { status: 404 })
    const [type, etag, data] = file
    const headers = {
      'content-type': type, etag, 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer',
      'cache-control': path.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache',
    }
    if (request.headers.get('if-none-match')?.includes(etag)) return new Response(null, { status: 304, headers })
    return new Response(request.method === 'HEAD' ? null : Uint8Array.from(atob(data), (c) => c.charCodeAt(0)), { headers })
  },
}
`
const form = new FormData()
form.set('metadata', JSON.stringify({ main_module: 'index.js', compatibility_date: '2026-12-01' }))
form.set('index.js', new File([worker], 'index.js', { type: 'application/javascript+module' }))
const response = new Response(form)
const out = process.argv[2]
writeFileSync(out, Buffer.from(await response.arrayBuffer()))
console.log(response.headers.get('content-type'))
