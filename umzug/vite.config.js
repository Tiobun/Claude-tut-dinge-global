import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { fileURLToPath } from 'node:url'

const SEARCH_TEXT = 'Umzugs-App fürs Handy: Kartons mit Nummer, Foto, Zielraum und Stichworten erfassen, per Suche wiederfinden, am Umzugstag abhaken und Fristen in einer Checkliste verfolgen. Kacheln sehen aus wie Pappkartons mit Edding-Nummer. Auch: Packliste, Kartonverzeichnis, moving box inventory.'

// Claude-Artefakt: alles in einer HTML-Datei, ohne Manifest und Service Worker
const singleFile = {
  name: 'single-file',
  enforce: 'post',
  generateBundle(_, bundle) {
    const files = Object.values(bundle)
    const js = files.find((f) => f.type === 'chunk').code.replace(/<\/script/gi, '<\\/script')
    const css = files.find((f) => f.fileName.endsWith('.css')).source
    const html = files.find((f) => f.fileName === 'index.html')
    html.source = html.source
      .replace(/\s*<(script|link)\b[^>]*>(<\/script>)?/g, '')
      .replace('</title>', () => `</title>\n    <meta name="claude:search" content="${SEARCH_TEXT}" />`)
      .replace('</head>', () => `<style>${css}</style></head>`)
      .replace('</body>', () => `<script type="module">${js}</script></body>`)
    for (const f of files) if (f !== html) delete bundle[f.fileName]
  },
}

const pwa = () => VitePWA({
  registerType: 'autoUpdate',
  workbox: { globPatterns: ['**/*.{js,css,html,png,svg,woff2}'] },
  manifest: {
    name: 'Umzugskartons',
    short_name: 'Umzug',
    description: 'Was ist in welchem Karton, und wohin damit?',
    lang: 'de',
    display: 'standalone',
    start_url: './',
    background_color: '#DCE4EA',
    theme_color: '#1D3B63',
    icons: [
      { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  },
})

export default defineConfig(({ mode }) => {
  const artifact = mode === 'artifact'
  return {
    base: './',
    resolve: {
      alias: { '@store': fileURLToPath(new URL(artifact ? './src/store.artifact.js' : './src/store.js', import.meta.url)) },
    },
    build: artifact
      ? { outDir: 'dist-artifact', assetsInlineLimit: 1e6, copyPublicDir: false, modulePreload: false }
      : {},
    plugins: [react(), artifact ? singleFile : pwa()],
  }
})
