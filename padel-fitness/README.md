# Padel Fit – Athletik-Trainer

Eine Web-App in einer einzigen Datei (`index.html`) für 30-Minuten-Einheiten im Padel-Athletiktraining, im Fitnessstudio oder zuhause.
Sie braucht keine Installation, keine Internetverbindung und kein Konto. Der Fortschritt wird im `localStorage` des Browsers gespeichert.

## Öffnen
- **Am Rechner:** `index.html` doppelklicken. Sie öffnet sich im Browser.
- **Auf dem Smartphone:** Die Datei aufs Handy bringen (AirDrop, Mail, Cloud-Speicher) und im Browser öffnen.
  Besser geht es, wenn du sie hostest, z. B. über GitHub Pages oder Netlify Drop (Datei hineinziehen). Dann im Browser „Zum Home-Bildschirm“ wählen, und sie startet wie eine App.

> Der Verlauf liegt nur in dem Browser, in dem du trainierst. Unter *Optionen → Verlauf exportieren/importieren* kannst du ihn sichern oder auf ein anderes Gerät übertragen.

## Funktionen
- Modus „Fitnessstudio“ oder „Zuhause“ und Padel-Kontext (normal, Tag vor dem Padel, Tag nach dem Padel; am Tag danach werden schwere Übungen automatisch durch Mobilisation ersetzt)
- Leise-Modus für zuhause (mieterfreundlich): Split-Step ohne Abheben, Skater-Steps statt Skater Jumps, Band-Woodchops statt Wandwürfen
- Optionaler Mobility-Abschnitt (ca. 5 Min.) vor jedem Training: Beinpendel, Sprunggelenk-Mobilisation, World’s Greatest Stretch, Thread the Needle, Schulter-Dislocates
- Workout-Player mit Belastungs- und Pausen-Timer, Fortschrittsring, Signalton, Vibration, Displaysperre wird verhindert
- Sprachansagen („Los!“, „Noch 10 Sekunden“, „Seite wechseln“, nächste Übung), 3-2-1-Countdown, automatischer Seitenwechsel bei „pro Seite“-Übungen
- Gewicht und Wiederholungen pro Satz protokollieren, „Letztes Mal“-Anzeige und Vorschlag zur Steigerung
- Sätze abhaken, zwischen Übungen springen, ±15 s, Pause; Leertaste startet bzw. beendet einen Satz
- 3D-animierte Bewegungsabläufe zu jeder Übung (eigene Strichfiguren, offline, per Wischen drehbar), Tipp zum Vergrößern, plus Link zu Video-Beispielen auf YouTube
- Technik-Guide mit Suche und Filtern (Beine, Core/Rotation, Schulter, Fußarbeit, Gym/Zuhause)
- Padel-Tagebuch mit drei Arten – Match, Training (Trainer, Themen, Sicherheit, Trainer-Tipp) und Freies Spiel (Format, Fokus). Match: Ergebnis (Games pro Satz), Partner, Gegner, Seite, Ort, Art, Leistung, optionale Uhr-Daten (Ø/Max Puls, Kalorien, Zeit in Zone 4–5), Schlag-Bewertungen, Beschwerden, Notizen
- Padel-Dashboard: Platzzeit pro Woche/Monat nach Art, Themen-Fortschritt im Vergleich zu Match-Bewertungen, Siegquote, Form, Ergebnisse pro Woche/Monat, Leistungsverlauf, Stärken & Schwächen, Partner, Seite, Effekt des Athletik-Trainings
- Belastung: Wochenbelastung aller Aktivitäten (Minuten × Intensität) mit Vergleich zum 4-Wochen-Schnitt und Ampel, Aktivitäts-Kalender (Heatmap, 18 Wochen); bei hoher Belastung schlägt die Startseite „Nach Padel“ vor
- Verlauf mit Wochenstatistik, Serie, Bewertung pro Session

## Als App installieren (PWA)
Die App im Browser öffnen (Netlify- oder Cloudflare-Adresse) und dann:
- **iPhone (Safari):** Teilen-Symbol → „Zum Home-Bildschirm“
- **Android (Chrome):** Menü → „App installieren“

Nach dem ersten Öffnen funktioniert sie auch offline.

## Cloudflare
Live: https://padel-fit.padlethics.workers.dev

`cf-build.mjs` bettet alle App-Dateien in einen Worker (`.cf/worker.js`) ein, `wrangler.jsonc` beschreibt den Worker.
Automatisch: Die GitHub Action `.github/workflows/deploy-cloudflare.yml` deployt bei jedem Push mit Änderungen in `padel-fitness/` (Secrets `CLOUDFLARE_API_TOKEN` und `CLOUDFLARE_ACCOUNT_ID` nötig).
Manuell im Ordner `padel-fitness`: `node cf-build.mjs && npx wrangler deploy`
