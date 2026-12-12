// Serverseitige Validierung aller Eingaben (zod)
import { z } from 'zod';

const MAX_TS = 4102444800000;     // Jahr 2100
const int = (min, max) => z.number().int().min(min).max(max);
const nInt = (min, max) => int(min, max).nullable().optional();
const str = max => z.string().max(max);
const optStr = max => z.string().max(max).optional();
const record = (val, maxKeys) => z.record(z.string().max(40), val).refine(o => Object.keys(o).length <= maxKeys, { message:'zu viele Einträge' });

export const Id = z.string().min(1).max(40).regex(/^[A-Za-z0-9_-]+$/);
export const Email = z.string().trim().toLowerCase().max(254).email();
export const Password = z.string().min(10, 'Passwort: mindestens 10 Zeichen').max(128, 'Passwort: höchstens 128 Zeichen');

export const Register = z.object({ email: Email, password: Password });
export const Login = z.object({ email: Email, password: z.string().min(1).max(128) });
export const ChangePassword = z.object({ currentPassword: z.string().min(1).max(128), newPassword: Password });
export const Recover = z.object({ email: Email, recoveryCode: z.string().min(10).max(40), newPassword: Password });
export const PasswordOnly = z.object({ password: z.string().min(1).max(128) });

const score = nInt(0, 99);
export const Match = z.object({
  id: Id,
  kind: z.enum(['match', 'training', 'free']).optional(),
  date: int(0, MAX_TS),
  type: optStr(20), partner: optStr(80), opp1: optStr(80), opp2: optStr(80), side: optStr(10), venue: optStr(80),
  duration: int(0, 600).optional(),
  sets: z.array(z.tuple([score, score])).max(5).optional(),
  perf: int(0, 5).optional(), energy: int(0, 5).optional(), intensity: int(0, 5).optional(),
  skills: record(int(0, 5), 20).optional(),
  pains: z.array(str(30)).max(12).optional(),
  good: optStr(1000), improve: optStr(1000),
  coach: optStr(80), topics: z.array(str(40)).max(30).optional(), trate: record(int(0, 5), 30).optional(),
  tip: optStr(1000), format: optStr(20), focus: optStr(200),
  avgHr: nInt(0, 260), maxHr: nInt(0, 260), kcal: nInt(0, 20000), hiz: nInt(0, 1000),
});

const LogSet = z.object({ kg: z.number().min(0).max(1000).nullable().optional(), reps: nInt(0, 1000) });
export const Workout = z.object({
  id: Id,
  date: int(0, MAX_TS), end: int(0, MAX_TS).optional(),
  duration: int(0, 86400),
  mode: z.enum(['gym', 'home']),
  context: optStr(20), program: optStr(20),
  setsDone: int(0, 1000).optional(), setsTotal: int(0, 1000).optional(), exercises: int(0, 200).optional(),
  rating: z.enum(['easy', 'ok', 'hard']).nullable().optional(),
  logs: record(z.array(LogSet).max(20), 60).optional(),
});

export const State = z.object({
  last: record(z.object({ date: int(0, MAX_TS), sets: z.array(LogSet).max(20) }), 100).default({}),
  customTopics: z.array(str(24)).max(50).default([]),
  // Wochenziele und geplante Padel-Termine (optional: ältere App-Versionen senden sie nicht)
  goals: z.object({ padel: int(0, 14), ath: int(0, 14), at: int(0, MAX_TS) }).optional(),
  plans: z.object({ at: int(0, MAX_TS), items: z.array(z.object({ id: Id, date: int(0, MAX_TS), kind: z.enum(['match', 'training', 'free']) })).max(60) }).optional(),
  // Pausen (krank, verletzt, Urlaub): to = null heißt „läuft noch“
  pauses: z.object({ at: int(0, MAX_TS), items: z.array(z.object({ id: Id, from: int(0, MAX_TS), to: int(0, MAX_TS).nullable(), reason: z.enum(['ill', 'injury', 'vacation', 'other']) })
    .refine(x => x.to === null || x.to >= x.from, { message:'Ende vor Beginn' })).max(100) }).optional(),
});

// Sync: Datensätze werden einzeln geprüft (ungültige werden gemeldet, nicht der ganze Request abgelehnt)
const Changes = z.object({ put: z.array(z.unknown()).max(300).default([]), del: z.array(Id).max(300).default([]) }).default({});
export const SyncReq = z.object({
  since: int(0, MAX_TS).default(0),
  matches: Changes,
  workouts: Changes,
  state: z.unknown().optional(),
});
