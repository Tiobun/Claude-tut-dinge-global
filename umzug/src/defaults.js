export const ROOM_COLORS = [
  '#D9432F', '#1F6FB2', '#7B4BA8', '#12877F', '#E0A100',
  '#4E8A2B', '#C43F82', '#5B6570', '#0B3C7A', '#8A4B1E',
]

// Auffangraum, steht immer am Ende der Liste
export const MISC_ROOM = { id: 'sonstiges', name: 'Sonstiges', color: '#5B6570' }

export const DEFAULT_ROOMS = [...[
  'Küche', 'Wohnzimmer', 'Schlafzimmer', 'Bad', 'Flur', 'Arbeitszimmer', 'Keller',
].map((name, i) => ({ id: `raum-${i + 1}`, name, color: ROOM_COLORS[i] })), MISC_ROOM]

// offset: Tage relativ zum Umzugstag
export const DEFAULT_TASKS = [
  ['kuendigung', -100, 'Alte Wohnung kündigen', 'Meist 3 Monate Frist, Eingang bis zum 3. Werktag des Monats. Schriftlich mit Unterschrift.'],
  ['internet', -60, 'Internet-Umzug beim Anbieter melden', 'Techniktermine dauern oft Wochen.'],
  ['transporter', -56, 'Transporter oder Umzugsfirma buchen', 'Am Monatsende früh ausgebucht.'],
  ['helfer', -42, 'Helfer fragen und Urlaub nehmen', ''],
  ['kartons', -42, 'Kartons, Klebeband und Edding besorgen', ''],
  ['sperrmuell', -35, 'Ausmisten und Sperrmüll anmelden', ''],
  ['halteverbot', -28, 'Halteverbotszone beantragen', 'Für beide Adressen, falls nötig. Die Vorlaufzeit hängt von der Stadt ab.'],
  ['strom', -21, 'Strom und Gas ummelden', 'Vor dem Einzug erledigen, rückwirkend geht es bei Strom nicht mehr.'],
  ['nachsendung', -14, 'Nachsendeauftrag bei der Post stellen', ''],
  ['kuehlschrank', -2, 'Kühlschrank abtauen', ''],
  ['ersternacht', -1, 'Karton für die erste Nacht packen', 'Bettzeug, Ladekabel, Klopapier, Werkzeug, Kaffee.'],
  ['zaehler', 0, 'Zählerstände in beiden Wohnungen fotografieren', ''],
  ['uebergabe', 0, 'Wohnungen mit Protokoll übergeben', 'Vorhandene Schäden fotografieren.'],
  ['klingel', 0, 'Klingel und Briefkasten beschriften', ''],
  ['adressen', 7, 'Neue Adresse mitteilen', 'Arbeitgeber, Bank, Krankenkasse, Versicherungen, Rundfunkbeitrag.'],
  ['ummelden', 14, 'Wohnsitz ummelden', 'Innerhalb von 2 Wochen nach dem Einzug. Du brauchst die Wohnungsgeberbestätigung.'],
  ['auto', 14, 'Auto ummelden', 'Falls du eins hast.'],
].map(([id, offset, text, note]) => ({ id, offset, text, note, done: false }))

export const MARKS = [
  { id: 'fragile', label: 'Zerbrechlich' },
  { id: 'heavy', label: 'Schwer' },
  { id: 'first', label: 'Zuerst auspacken' },
]

export const STATUSES = [
  { id: 'packed', label: 'Gepackt' },
  { id: 'arrived', label: 'Angekommen' },
  { id: 'unpacked', label: 'Ausgepackt' },
]
