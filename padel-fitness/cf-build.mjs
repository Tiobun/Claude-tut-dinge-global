// Erzeugt .cf/assets.js: alle App-Dateien eingebettet + CSP-Hashes der Inline-Skripte.
// Der Worker (src/worker.js) importiert dieses Modul. Aufruf: node cf-build.mjs && npx wrangler deploy
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const FILES = {
  '/index.html':                 ['text/html; charset=utf-8', 'no-cache'],
  '/sw.js':                      ['text/javascript; charset=utf-8', 'no-cache'],
  '/manifest.webmanifest':       ['application/manifest+json', 'no-cache'],
  '/icons/icon-192.png':         ['image/png', 'public, max-age=604800'],
  '/icons/icon-512.png':         ['image/png', 'public, max-age=604800'],
  '/icons/maskable-512.png':     ['image/png', 'public, max-age=604800'],
  '/icons/apple-touch-icon.png': ['image/png', 'public, max-age=604800'],
};
const entries = Object.entries(FILES).map(([path, [type, cache]]) => {
  const buf = readFileSync('.' + path);
  const text = type.startsWith('text/') || type.includes('json');
  return { path, type, cache, text, data: text ? buf.toString('utf8') : buf.toString('base64') };
});
const html = readFileSync('index.html', 'utf8');
const hashes = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)]
  .map(m => 'sha256-' + createHash('sha256').update(m[1], 'utf8').digest('base64'));

const src = `// Automatisch erzeugt von cf-build.mjs – nicht von Hand bearbeiten
const RAW = ${JSON.stringify(entries)};
export const SCRIPT_HASHES = ${JSON.stringify(hashes)};
export const FILES = new Map(RAW.map(f => [f.path, { type: f.type, cache: f.cache, body: f.text ? f.data : Uint8Array.from(atob(f.data), c => c.charCodeAt(0)) }]));
`;
mkdirSync('.cf', { recursive: true });
writeFileSync('.cf/assets.js', src);
console.log('.cf/assets.js:', (src.length / 1024).toFixed(0), 'KB,', entries.length, 'Dateien,', hashes.length, 'Script-Hash(es)');
