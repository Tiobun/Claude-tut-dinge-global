// Packs dist/ into one Worker file. Used instead of Cloudflare's asset upload, which needs its own
// short-lived token and fails behind credential-injecting proxies.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { extname, join, relative } from 'node:path'
import { createHash } from 'node:crypto'

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' }
const walk = d => readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)])
const files = {}
for (const f of walk('dist')) {
  const type = TYPES[extname(f)]
  if (!type) continue // legacy .woff fallbacks and _headers are not needed
  const body = readFileSync(f)
  files['/' + relative('dist', f)] = [type, createHash('sha256').update(body).digest('hex').slice(0, 16), body.toString('base64')]
}
mkdirSync('.worker', { recursive: true })
writeFileSync('.worker/index.js', `const FILES = ${JSON.stringify(files)}
export default {
  fetch(request) {
    if (!['GET', 'HEAD'].includes(request.method)) return new Response(null, { status: 405 })
    const path = new URL(request.url).pathname
    const key = FILES[path] ? path : path.includes('.') ? null : '/index.html'
    if (!key) return new Response('Not found', { status: 404 })
    const [type, tag, data] = FILES[key], etag = '"' + tag + '"'
    const headers = {
      'content-type': type, etag, 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer',
      'cache-control': key.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache',
    }
    if (request.headers.get('if-none-match')?.includes(etag)) return new Response(null, { status: 304, headers })
    return new Response(request.method === 'HEAD' ? null : Uint8Array.from(atob(data), c => c.charCodeAt(0)), { headers })
  },
}
`)
console.log(Object.keys(files).length + ' files packed')
