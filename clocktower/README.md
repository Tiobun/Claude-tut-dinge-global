# Glockenturm

Spielleiter-App für Blood on the Clocktower. Ein Gerät, ein Spielleiter, funktioniert offline.
(Storyteller app for Blood on the Clocktower: one device, German and English, works offline.)

- **Alle 181 offiziellen Charaktere** inklusive Reisende, Fabled und Loric, dazu 131 Sonderregeln (Jinxes)
- **Eigene Skripte:** selbst bauen oder als JSON aus dem offiziellen Script Tool laden, als Datei weitergeben
- **9 fertige Skripte:** Trouble Brewing, Sects & Violets, Bad Moon Rising, Catfishing, Extension Cord, Boozling, Trouble With Violets, Everyone Can Play, No Greater Joy
- **Automatik:** Nachtreihenfolge, Vergiftung und Trunkenheit, Tode, Abstimmungen, Siegbedingungen
- **Balancing:** faire Aufstellung für 5 bis 15 Spieler (plus bis zu 5 Reisende); im Spiel richten sich alle Vorschläge danach, wer vorn liegt
- **Eingreifen:** jeder Vorschlag ist änderbar, jeder Zustand von Hand setzbar, jeder Schritt rückgängig zu machen

## Aufbau

| Ort | Inhalt |
| --- | --- |
| `src/engine/roles.js`, `roles-more.js`, `scripts.js`, `jinx.js` | Charaktere, Texte, Stärkewerte, Skripte |
| `src/engine/night.js`, `night-more.js`, `order.js` | jede Nachtaktion und jede Folge-Entscheidung |
| `src/engine/day.js` | Nominierung, Abstimmung, Hinrichtung, Tagesfähigkeiten |
| `src/engine/core.js` | Wirkungen, Schutz, Tod, Sieg |
| `src/engine/setup.js`, `balance.js` | Aufstellung und Balancing |
| `src/ui/` | Oberfläche (React) |

Der aktuelle Schritt wird immer aus dem Spielstand berechnet. Deshalb kann der Spielleiter jederzeit etwas ändern, ohne den Ablauf zu stören.

```bash
npm install
npm run dev          # lokal starten
npm test             # Regeltests und Zufallspartien
sh scripts/fuzz.sh   # Zufallspartien parallel, z. B. mit GAMES=100
npm run deploy       # bauen und auf Cloudflare veröffentlichen (braucht wrangler)
```

Inoffizielles, nicht kommerzielles Fanprojekt. Blood on the Clocktower gehört Steven Medway und The Pandemonium Institute. Fähigkeitstexte sind eigene Kurzfassungen, Symbole stammen aus Lucide.

## Tests

- `characters`, `classics`, `rules`: one hand-written case per character and rule
- `matrix`: every pair of characters in a full game, every Fabled, random custom scripts. Slow; split it with `PARTS=8 PART=0..7 node --test test/matrix.test.js`
- `fuzz`: random games on the built-in scripts (`GAMES=12`). With very few games the last check may report rare characters as not seen.

Custom scripts are stored in the browser and travel inside the save file.

## Atmosphere

- `src/engine/story.js` holds the read-aloud lines and the retelling after a game. Scenes are shown to the whole table, so they may only use names. The random-game test checks that no character, team or cause of death slips in.
- `src/ui/sound.js` synthesises every sound with Web Audio, so there are no audio files and it works offline.
- `src/ui/Scene.jsx` draws the big moments, the retelling and the settings. Everything can be switched off under "Stimmung / Atmosphere".

## Village screen, music, save files

- `/?dorf` is a second window for a TV or monitor on the same device. It receives only `publicState()` from `src/engine/public.js`; the random-game test checks that no secret passes and that nothing changes overnight.
- `src/ui/music.js` plays the group's own audio files, kept in IndexedDB. Spotify's developer policy forbids games, so a playlist is only stored as a link.
- `src/engine/savefile.js` packs a game into a file to continue on another device.
- The practice game and the win record live in `App.jsx`; practice games are not counted.
