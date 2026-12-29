import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'

/** Writes a service worker that stores every built file, so the app opens without internet. */
const offline = () => ({
  name: 'offline', apply: 'build',
  closeBundle() {
    const walk = d => readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)])
    const files = walk('dist').filter(f => !/sw\.js$|\.woff$|_headers$/.test(f))
    const hash = createHash('sha256')
    files.forEach(f => hash.update(readFileSync(f)))
    const urls = files.map(f => '/' + relative('dist', f)).map(u => u === '/index.html' ? '/' : u)
    writeFileSync('dist/sw.js', readFileSync('scripts/sw.template.js', 'utf8').replace('__VERSION__', hash.digest('hex').slice(0, 12)).replace('__FILES__', JSON.stringify(urls)))
  },
})
export default defineConfig({ plugins: [react(), offline()], build: { target: 'es2020' } })
