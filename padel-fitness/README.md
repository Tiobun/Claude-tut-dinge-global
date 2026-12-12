# Padel Fit – Athletik-Trainer

Eine Web-App in einer einzigen Datei (`index.html`) für 30-Minuten-Einheiten im Padel-Athletiktraining, im Fitnessstudio oder zuhause.
Sie braucht keine Installation, keine Internetverbindung und kein Konto. Der Fortschritt wird im `localStorage` des Browsers gespeichert.

## Öffnen
- **Am Rechner:** `index.html` doppelklicken. Sie öffnet sich im Browser.
- **Auf dem Smartphone:** Die Datei aufs Handy bringen (AirDrop, Mail, Cloud-Speicher) und im Browser öffnen.
  Besser geht es, wenn du sie hostest, z. B. über GitHub Pages oder Netlify Drop (Datei hineinziehen). Dann im Browser „Zum Home-Bildschirm“ wählen, und sie startet wie eine App.

> Der Verlauf liegt nur in dem Browser, in dem du trainierst. Unter *Optionen → Verlauf exportieren/importieren* kannst du ihn sichern oder auf ein anderes Gerät übertragen.

## Funktionen
- Modus „Fitnessstudio“ oder „Zuhause“ und Padel-Kontext: normal, „Vor Padel“ (ein Satz weniger, Gewichte ca. 10 % leichter), „Spieltag“ (10-Minuten-Aktivierung vor dem Match), „Nach Padel“ (schwere Übungen werden durch Mobilisation ersetzt)
- Programm: „Komplett“ (30 Min.), „Express“ (15 Min., je Block die wichtigste Übung) oder „Prävention“ (15 Min. für Ellenbogen/Handgelenk, Wade/Achilles und Knie: exzentrische Handgelenk-Streckung, Unterarm-Rotation, exzentrisches Wadenheben, Tibialis-Heben, Wandsitz – alle mit 3D-Animation)
- Leise-Modus für zuhause (mieterfreundlich): Split-Step ohne Abheben, Skater-Steps statt Skater Jumps, Band-Woodchops statt Wandwürfen
- Optionaler Mobility-Abschnitt (ca. 5 Min.) vor jedem Training: Beinpendel, Sprunggelenk-Mobilisation, World’s Greatest Stretch, Thread the Needle, Schulter-Dislocates
- Workout-Player mit großem Timer in Phasenfarben (Belastung, Pause, Bereit), Signalton, Vibration; Bildschirm bleibt an (Wake Lock, sonst Ersatzmodus), Bedienleiste in Daumenreichweite, Android-Zurück-Taste bleibt in der App
- Sprachansagen („Los!“, „Noch 10 Sekunden“, „Seite wechseln“, nächste Übung), 3-2-1-Countdown; bei „pro Seite“-Übungen Links→Rechts-Führung mit Wechsel zur Hälfte oder per Knopf
- Übung tauschen, wenn ein Gerät besetzt ist; jede Übung zeigt, wobei sie auf dem Court hilft
- Gewicht und Wiederholungen pro Satz protokollieren, „Letztes Mal“-Anzeige und Vorschlag zur Steigerung
- Sätze abhaken, zwischen Übungen springen, ±15 s, Pause; Leertaste startet bzw. beendet einen Satz
- 3D-animierte Bewegungsabläufe zu jeder Übung (eigene Strichfiguren, offline, per Wischen drehbar), Tipp zum Vergrößern, plus Link zu Video-Beispielen auf YouTube
- Übungen mit Suche und Filtern (Bereich, Gym/Zuhause/Leise, Schlag); Schwachstellen aus dem Match-Tagebuch als Schnellfilter
- Padel-Tagebuch mit drei Arten – Match, Training (Trainer, Themen, Sicherheit, Trainer-Tipp) und Freies Spiel (Format, Fokus). Match: Ergebnis (Games pro Satz), Partner, Gegner, Seite, Ort, Art, Leistung, optionale Uhr-Daten (Ø/Max Puls, Kalorien, Zeit in Zone 4–5), Schlag-Bewertungen, Beschwerden, Notizen
- Smartes Eintragen: neue Einträge übernehmen Partner, Ort, Dauer, Seite, Art/Format und Trainer vom letzten Eintrag derselben Art; Vorschlags-Chips für häufige Partner, Gegner, Orte und Trainer; Bilanz gegen die eingetragenen Gegner direkt im Formular
- Wochenziele (Standard 3× Padel + 2× Athletik) mit Fortschritt und Serie („🔥 3 Wochen Ziel erreicht“) auf der Startseite; geplante Padel-Termine im Padel-Tab: am Vortag Vorschlag „Vor Padel“, am Tag selbst die „Spieltag“-Aktivierung, danach Erinnerung zum Eintragen. Ziele und Termine werden mit dem Konto synchronisiert
- Pausen (krank, verletzt, Urlaub): in Optionen oder über „Pause“ auf der Zielkarte eintragen, auch nachträglich. Pausentage zählen nicht für Wochenziele und Serie, Belastungs-Ampel und Wochen-Durchschnitte; in Diagramm und Kalender gestrichelt markiert. Nach einer Krankheit schlägt die App einen sanften Wiedereinstieg mit „Express“ vor. Wird mit dem Konto synchronisiert
- Padel-Tab als Tagebuch: nach Monaten gruppiert (ältere eingeklappt), Filter nach Art, letzter Trainer-Tipp
- Statistik → Padel → „Mit wem & wo“: Siegquote nach Partner, Seite und Gegner inkl. „Härtester Gegner“
- Statistik mit Zeitraum (30 Tage / 3 / 12 Monate / alle) und drei Bereichen:
  - Überblick: Belastungs-Ampel, 4 Kennzahlen mit Trend zum vorigen Zeitraum, ein Wochen-/Monatsdiagramm nach Art (Minuten oder Belastung), Aktivitäts-Kalender, automatische Erkenntnisse
  - Padel: aufklappbare Abschnitte Ergebnisse (Siegquote, Form, Sätze, Ergebnisse pro Woche, Athletik-Effekt), Schläge (Match-Bewertung + Trainings-Sicherheit in einer Tabelle), Mit wem & wo (Partner, Seite), Körper (Leistungs-/Pulsverlauf, Uhr-Daten, Beschwerden)
  - Athletik: Sessions, Serie, Bewertungen, Sessions pro Woche, Gewichtsentwicklung je Übung, Liste der Sessions
- Belastung = Minuten × Intensität; bei hoher Belastung schlägt die Startseite „Nach Padel“ vor
- Dauer einer Session = aktive Zeit im Player
- Daten: Export/Import (inkl. Einstellungen), Alles zurücksetzen, Backup-Erinnerung ohne Konto; beschädigte Speicherdaten werden als `…defekt` gesichert statt überschrieben

## Als App installieren (PWA)
Die App im Browser öffnen (Netlify- oder Cloudflare-Adresse) und dann:
- **iPhone (Safari):** Teilen-Symbol → „Zum Home-Bildschirm“
- **Android (Chrome):** Menü → „App installieren“

Nach dem ersten Öffnen funktioniert sie auch offline.

## Cloudflare
Live: https://padel-fit.padlethics.workers.dev

### Aufbau
- `src/worker.js` – Worker (Hono): liefert die App aus und stellt die API unter `/api` bereit
- `src/schemas.js` – serverseitige Validierung (zod) · `src/crypto.js` – PBKDF2, Tokens, Wiederherstellungs-Codes
- `schema.sql` / `migrations/` – D1-Schema (users, sessions, matches, workouts, user_state)
- `cf-build.mjs` – bettet die App-Dateien in `.cf/assets.js` ein und berechnet die CSP-Hashes
- Bindings: `DB` (D1 `padel-fit-db`), `RL` (KV für Rate Limiting) · Secret: `AUTH_PEPPER`

### Konto & Sicherheit
- E-Mail + Passwort (PBKDF2-SHA256, 100.000 Iterationen, Salt pro User, Pepper als Worker-Secret)
- Session-Token nur im Cookie `__Host-pf_session` (HttpOnly, Secure, SameSite=Strict), in D1 nur als SHA-256-Hash
- Passwort vergessen: Wiederherstellungs-Code (wird bei der Registrierung einmalig angezeigt)
- Jede Datenabfrage filtert nach der `user_id` aus der Session; nur Prepared Statements
- Rate Limiting (KV): Login 5 Fehlversuche/15 Min. pro E-Mail, 20 pro IP; Registrierung 5/Std. pro IP
- CSP mit Script-Hash, X-Frame-Options DENY, nosniff, keine CORS-Freigaben, Origin-Prüfung bei allen schreibenden Anfragen
- Offline-First: Daten liegen weiter im Browser und werden synchronisiert, sobald eine Verbindung besteht

### Einrichtung (einmalig)
```bash
cd padel-fitness
npm install
npx wrangler login                                   # oder CLOUDFLARE_API_TOKEN setzen (Workers + D1 bearbeiten)
npx wrangler d1 create padel-fit-db                  # database_id in wrangler.jsonc eintragen
npx wrangler kv namespace create padel-fit-ratelimit # id in wrangler.jsonc eintragen
npx wrangler d1 migrations apply padel-fit-db --remote
openssl rand -base64 32 | npx wrangler secret put AUTH_PEPPER
npm run deploy
```
Lokal testen: `.dev.vars` mit `AUTH_PEPPER=...` anlegen, dann `npx wrangler d1 migrations apply padel-fit-db --local && npm run dev`.

### Automatische Updates
Die GitHub Action `.github/workflows/deploy-cloudflare.yml` wendet bei jedem Push mit Änderungen in `padel-fitness/` die Migrationen an und deployt.
Nötige Repository-Secrets: `CLOUDFLARE_API_TOKEN` (Rechte: Workers bearbeiten **und** D1 bearbeiten) und `CLOUDFLARE_ACCOUNT_ID`.
