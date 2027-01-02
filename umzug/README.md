# Umzugskartons

Web-App fürs Handy: Was ist in welchem Karton, und wohin damit? Für eine Person, ohne Konto und ohne Server.

- **Kartons**: Nummer kommt automatisch, dazu Foto, ein oder mehrere Zielräume, Stichworte und Besonderheiten. Die Suche findet Stichworte, Räume und Nummern.
- **Umzugstag**: angekommene Kartons antippen, fehlende sehen.
- **Checkliste**: Fristen ergeben sich aus dem Umzugsdatum, eigene Aufgaben sind möglich.
- **Mehr**: Räume anpassen, Sicherung speichern und laden.

Alle Daten liegen in der IndexedDB des Browsers. Nach dem ersten Laden funktioniert die App offline.

```bash
npm install
npm run dev      # lokaler Server
npm test         # Tests der Logik
npm run build    # statischer Build in dist/
```

Offline-Modus und Installation brauchen HTTPS (oder localhost). Aufgaben, Räume und Farben stehen in `src/defaults.js`.

## Als Claude-Artefakt

`npm run build:artifact` baut dieselbe App als eine HTML-Datei in `dist-artifact/`. Statt IndexedDB nutzt sie die
Datenbank und die Assets des Artefakts (`src/store.artifact.js`), die Daten liegen also im Claude-Konto.
Das Artefakt braucht die Capabilities `db` (Lesen und Schreiben: `owner`), `assets` und `ui`.

## Online

Die eigenständige Version läuft auf Cloudflare Pages: https://umzugskartons.pages.dev (Projekt `umzugskartons`).
Aktualisieren: `npm run build`, dann `npx wrangler pages deploy dist --project-name umzugskartons --branch main`.
Wo der Datei-Upload von wrangler nicht geht, packt `scripts/pages-bundle.mjs` alles in ein Paket, das als
`_worker.bundle` an den Deployments-Endpunkt der Pages-API geht.
