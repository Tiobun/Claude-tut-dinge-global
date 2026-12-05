// Baut .cf/worker.js: ein Cloudflare Worker, der alle App-Dateien eingebettet ausliefert.
// Aufruf: node cf-build.mjs && npx wrangler deploy
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';

const FILES = {
  '/index.html':            ['text/html; charset=utf-8', 'no-cache'],
  '/sw.js':                 ['text/javascript; charset=utf-8', 'no-cache'],
  '/manifest.webmanifest':  ['application/manifest+json', 'no-cache'],
  '/icons/icon-192.png':    ['image/png', 'public, max-age=604800'],
  '/icons/icon-512.png':    ['image/png', 'public, max-age=604800'],
  '/icons/maskable-512.png':['image/png', 'public, max-age=604800'],
  '/icons/apple-touch-icon.png': ['image/png', 'public, max-age=604800'],
};
const entries = Object.entries(FILES).map(([path, [type, cache]]) => {
  const buf = readFileSync('.' + path);
  const text = type.startsWith('text/') || type.includes('json');
  return { path, type, cache, text, data: text ? buf.toString('utf8') : buf.toString('base64') };
});
const src = `// Automatisch erzeugt von cf-build.mjs – nicht von Hand bearbeiten
const RAW = ${JSON.stringify(entries)};
const FILES = new Map(RAW.map(f => [f.path, { ...f, body: f.text ? f.data : Uint8Array.from(atob(f.data), c => c.charCodeAt(0)) }]));
export default {
  async fetch(request){
    const url = new URL(request.url);
    let p = url.pathname === '/' ? '/index.html' : url.pathname;
    let f = FILES.get(p);
    if (!f && (request.headers.get('accept') || '').includes('text/html')) f = FILES.get('/index.html');
    if (!f) return new Response('Nicht gefunden', { status: 404 });
    return new Response(f.body, { headers: { 'content-type': f.type, 'cache-control': f.cache, 'x-content-type-options': 'nosniff' } });
  },
};
`;
mkdirSync('.cf', { recursive: true });
writeFileSync('.cf/worker.js', src);
console.log('.cf/worker.js erstellt:', (src.length / 1024).toFixed(0), 'KB,', entries.length, 'Dateien');
