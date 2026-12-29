# Glockenturm

Spielleiter-App für Blood on the Clocktower. Ein Gerät, ein Spielleiter, funktioniert offline.
(Storyteller app for Blood on the Clocktower: one device, German and English, works offline.)

- **9 Skripte, 86 Charaktere plus 15 Reisende:** Trouble Brewing, Sects & Violets, Bad Moon Rising, Catfishing, Extension Cord, Boozling, Trouble With Violets, Everyone Can Play, No Greater Joy
- **Automatik:** Nachtreihenfolge, Vergiftung und Trunkenheit, Tode, Abstimmungen, Siegbedingungen
- **Balancing:** faire Aufstellung für 5 bis 15 Spieler (plus bis zu 5 Reisende); im Spiel richten sich alle Vorschläge danach, wer vorn liegt
- **Eingreifen:** jeder Vorschlag ist änderbar, jeder Zustand von Hand setzbar, jeder Schritt rückgängig zu machen

## Aufbau

| Ort | Inhalt |
| --- | --- |
| `src/engine/roles.js`, `scripts.js` | Charaktere, Texte, Stärkewerte, Skripte |
| `src/engine/night.js` | jede Nachtaktion und jede Folge-Entscheidung |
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

## Atmosphere

- `src/engine/story.js` holds the read-aloud lines and the retelling after a game. Scenes are shown to the whole table, so they may only use names. The random-game test checks that no character, team or cause of death slips in.
- `src/ui/sound.js` synthesises every sound with Web Audio, so there are no audio files and it works offline.
- `src/ui/Scene.jsx` draws the big moments, the retelling and the settings. Everything can be switched off under "Stimmung / Atmosphere".
