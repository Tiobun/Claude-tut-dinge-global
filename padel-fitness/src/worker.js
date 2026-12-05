// Padel Fit – Cloudflare Worker: liefert die App aus und stellt die Konto-/Sync-API bereit.
// Bindings: DB (D1), RL (KV für Rate Limiting). Secret: AUTH_PEPPER (wrangler secret put AUTH_PEPPER).
import { Hono } from 'hono';
import { getCookie, setCookie, deleteCookie } from 'hono/cookie';
import { FILES, SCRIPT_HASHES } from '../.cf/assets.js';
import * as V from './schemas.js';
import {
  hashPassword, verifyPassword, dummyVerify, randomToken, sha256hex, hmacHex,
  timingSafeEqualStr, newRecoveryCode, normRecovery,
} from './crypto.js';

const COOKIE = '__Host-pf_session';
const SESSION_MS = 30 * 864e5;          // 30 Tage, verlängert sich bei Nutzung
const RENEW_MS = 864e5;                 // höchstens 1× pro Tag verlängern (spart D1-Writes)
const BODY_LIMIT = { default: 16 * 1024, sync: 1024 * 1024 };
const MSG = {
  invalid: 'Ungültige Eingabe.',
  auth: 'Bitte melde dich an.',
  login: 'E-Mail oder Passwort ungültig.',
  recover: 'Wiederherstellung nicht möglich – E-Mail oder Code ungültig.',
  register: 'Mit diesen Daten ist keine Registrierung möglich. Hast du schon ein Konto? Dann melde dich an.',
  rate: 'Zu viele Versuche. Bitte warte ein paar Minuten.',
  password: 'Passwort ungültig.',
  server: 'Interner Fehler. Bitte später erneut versuchen.',
  origin: 'Anfrage nicht erlaubt.',
};

const CSP = [
  "default-src 'none'",
  `script-src 'self' ${SCRIPT_HASHES.map(h => `'${h}'`).join(' ')}`,
  "style-src 'self' 'unsafe-inline'",     // nötig für style-Attribute der App
  "img-src 'self' data:",
  "connect-src 'self'",
  "manifest-src 'self'",
  "worker-src 'self'",
  "base-uri 'none'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "object-src 'none'",
].join('; ');

const app = new Hono();

/* ---------- Security Headers für alle Antworten ---------- */
app.use('*', async (c, next) => {
  await next();
  const h = c.res.headers;
  h.set('X-Content-Type-Options', 'nosniff');
  h.set('X-Frame-Options', 'DENY');
  h.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  h.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
  h.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  h.set('Cross-Origin-Opener-Policy', 'same-origin');
  h.set('Cross-Origin-Resource-Policy', 'same-origin');
  if (c.req.path.startsWith('/api/')) h.set('Cache-Control', 'no-store');
});

/* ---------- API-Schutz: nur eigene Origin, nur JSON ---------- */
app.use('/api/*', async (c, next) => {
  const m = c.req.method;
  if (m === 'OPTIONS') return c.body(null, 405);          // keine CORS-Freigaben für fremde Domains
  if (m !== 'GET' && m !== 'HEAD'){
    const self = new URL(c.req.url).origin;
    const origin = c.req.header('origin');
    const site = c.req.header('sec-fetch-site');
    if (origin !== self || (site && site !== 'same-origin')) return c.json({ error: MSG.origin }, 403);
    if (m !== 'DELETE' || +(c.req.header('content-length') || 0) > 0){
      if (!(c.req.header('content-type') || '').startsWith('application/json')) return c.json({ error: MSG.invalid }, 415);
    }
  }
  if (!c.env.AUTH_PEPPER) return c.json({ error: MSG.server }, 500);   // Fail closed ohne Secret
  await next();
});

async function readJson(c, schema, limit = BODY_LIMIT.default){
  const len = +(c.req.header('content-length') || 0);
  if (len > limit) return { res: c.json({ error: 'Anfrage zu groß.' }, 413) };
  const text = await c.req.text();
  if (text.length > limit) return { res: c.json({ error: 'Anfrage zu groß.' }, 413) };
  let raw; try { raw = text ? JSON.parse(text) : {}; } catch { return { res: c.json({ error: MSG.invalid }, 400) }; }
  const r = schema.safeParse(raw);
  if (!r.success){
    const issue = r.error.issues[0];
    const friendly = issue && /Passwort/.test(issue.message) ? issue.message : MSG.invalid;
    return { res: c.json({ error: friendly }, 400) };
  }
  return { data: r.data };
}

/* ---------- Rate Limiting (KV mit TTL) ---------- */
const ip = c => c.req.header('cf-connecting-ip') || 'unknown';
async function limited(c, key, max){ const v = await c.env.RL.get('rl:' + key); return (v ? +v : 0) >= max; }
async function hit(c, key, ttlSec){
  const k = 'rl:' + key, v = await c.env.RL.get(k);
  await c.env.RL.put(k, String((v ? +v : 0) + 1), { expirationTtl: Math.max(60, ttlSec) });
}
const tooMany = (c, sec) => { c.header('Retry-After', String(sec)); return c.json({ error: MSG.rate }, 429); };
const emailKey = email => sha256hex('email:' + email).then(h => h.slice(0, 32));

/* ---------- Sessions ---------- */
async function createSession(c, userId){
  const token = randomToken(32), id = await sha256hex(token), now = Date.now();
  await c.env.DB.prepare('INSERT INTO sessions (id, user_id, created_at, expires_at, last_seen) VALUES (?, ?, ?, ?, ?)')
    .bind(id, userId, now, now + SESSION_MS, now).run();
  setSessionCookie(c, token);
  return id;
}
function setSessionCookie(c, token){
  setCookie(c, COOKIE, token, { httpOnly: true, secure: true, sameSite: 'Strict', path: '/', maxAge: SESSION_MS / 1000 });
}
const clearCookie = c => deleteCookie(c, COOKIE, { path: '/', secure: true });

async function requireAuth(c, next){
  const token = getCookie(c, COOKIE);
  if (!token || token.length > 100) return c.json({ error: MSG.auth }, 401);
  const sid = await sha256hex(token), now = Date.now();
  const row = await c.env.DB.prepare(
    'SELECT s.user_id, s.expires_at, s.last_seen, u.email, u.created_at FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.id = ?'
  ).bind(sid).first();
  if (!row || row.expires_at < now){
    if (row) await c.env.DB.prepare('DELETE FROM sessions WHERE id = ?').bind(sid).run();
    clearCookie(c);
    return c.json({ error: MSG.auth }, 401);
  }
  if (now - row.last_seen > RENEW_MS){
    await c.env.DB.prepare('UPDATE sessions SET last_seen = ?, expires_at = ? WHERE id = ?').bind(now, now + SESSION_MS, sid).run();
    setSessionCookie(c, token);
  }
  c.set('user', { id: row.user_id, email: row.email, createdAt: row.created_at });
  c.set('sid', sid);
  await next();
}
const publicUser = u => ({ id: u.id, email: u.email, createdAt: u.createdAt ?? u.created_at });

/* ---------- Auth-Routen ---------- */
app.post('/api/auth/register', async c => {
  if (await limited(c, 'reg:ip:' + ip(c), 5)) return tooMany(c, 3600);
  await hit(c, 'reg:ip:' + ip(c), 3600);
  const { data, res } = await readJson(c, V.Register); if (res) return res;
  const exists = await c.env.DB.prepare('SELECT 1 FROM users WHERE email = ?').bind(data.email).first();
  if (exists) return c.json({ error: MSG.register }, 409);
  const pw = await hashPassword(data.password, c.env.AUTH_PEPPER);
  const recoveryCode = newRecoveryCode();
  const recoveryHash = await hmacHex(c.env.AUTH_PEPPER, 'recovery:' + normRecovery(recoveryCode));
  const id = randomToken(16), now = Date.now();
  try {
    await c.env.DB.prepare('INSERT INTO users (id, email, pw_hash, pw_salt, pw_iter, recovery_hash, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(id, data.email, pw.hash, pw.salt, pw.iter, recoveryHash, now, now).run();
  } catch { return c.json({ error: MSG.register }, 409); }       // gleichzeitige Registrierung derselben E-Mail
  await createSession(c, id);
  return c.json({ user: publicUser({ id, email: data.email, created_at: now }), recoveryCode }, 201);
});

app.post('/api/auth/login', async c => {
  const { data, res } = await readJson(c, V.Login); if (res) return res;
  const ek = 'login:em:' + await emailKey(data.email), ik = 'login:ip:' + ip(c);
  if (await limited(c, ik, 20) || await limited(c, ek, 5)) return tooMany(c, 900);
  const u = await c.env.DB.prepare('SELECT id, email, pw_hash, pw_salt, pw_iter, created_at FROM users WHERE email = ?').bind(data.email).first();
  const ok = u ? await verifyPassword(data.password, { hash: u.pw_hash, salt: u.pw_salt, iter: u.pw_iter }, c.env.AUTH_PEPPER)
               : await dummyVerify(data.password, c.env.AUTH_PEPPER);
  if (!ok){ await hit(c, ik, 900); await hit(c, ek, 900); return c.json({ error: MSG.login }, 401); }
  await c.env.DB.prepare('DELETE FROM sessions WHERE user_id = ? AND expires_at < ?').bind(u.id, Date.now()).run();
  await createSession(c, u.id);
  return c.json({ user: publicUser(u) });
});

app.post('/api/auth/logout', async c => {
  const token = getCookie(c, COOKIE);
  if (token && token.length <= 100) await c.env.DB.prepare('DELETE FROM sessions WHERE id = ?').bind(await sha256hex(token)).run();
  clearCookie(c);
  return c.json({ ok: true });
});

app.post('/api/auth/logout-all', requireAuth, async c => {
  await c.env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(c.get('user').id).run();
  clearCookie(c);
  return c.json({ ok: true });
});

async function checkPassword(c, userId, password){
  const key = 'pw:user:' + userId;
  if (await limited(c, key, 10)) return { res: tooMany(c, 3600) };
  const u = await c.env.DB.prepare('SELECT pw_hash, pw_salt, pw_iter FROM users WHERE id = ?').bind(userId).first();
  const ok = u && await verifyPassword(password, { hash: u.pw_hash, salt: u.pw_salt, iter: u.pw_iter }, c.env.AUTH_PEPPER);
  if (!ok){ await hit(c, key, 3600); return { res: c.json({ error: MSG.password }, 401) }; }
  return {};
}

app.post('/api/auth/password', requireAuth, async c => {
  const { data, res } = await readJson(c, V.ChangePassword); if (res) return res;
  const user = c.get('user');
  const chk = await checkPassword(c, user.id, data.currentPassword); if (chk.res) return chk.res;
  const pw = await hashPassword(data.newPassword, c.env.AUTH_PEPPER);
  await c.env.DB.batch([
    c.env.DB.prepare('UPDATE users SET pw_hash = ?, pw_salt = ?, pw_iter = ?, updated_at = ? WHERE id = ?').bind(pw.hash, pw.salt, pw.iter, Date.now(), user.id),
    c.env.DB.prepare('DELETE FROM sessions WHERE user_id = ? AND id <> ?').bind(user.id, c.get('sid')),   // andere Geräte abmelden
  ]);
  return c.json({ ok: true });
});

app.post('/api/auth/recovery-code', requireAuth, async c => {
  const { data, res } = await readJson(c, V.PasswordOnly); if (res) return res;
  const user = c.get('user');
  const chk = await checkPassword(c, user.id, data.password); if (chk.res) return chk.res;
  const recoveryCode = newRecoveryCode();
  await c.env.DB.prepare('UPDATE users SET recovery_hash = ?, updated_at = ? WHERE id = ?')
    .bind(await hmacHex(c.env.AUTH_PEPPER, 'recovery:' + normRecovery(recoveryCode)), Date.now(), user.id).run();
  return c.json({ recoveryCode });
});

app.post('/api/auth/recover', async c => {
  const { data, res } = await readJson(c, V.Recover); if (res) return res;
  const ek = 'rec:em:' + await emailKey(data.email), ik = 'rec:ip:' + ip(c);
  if (await limited(c, ik, 10) || await limited(c, ek, 5)) return tooMany(c, 3600);
  const u = await c.env.DB.prepare('SELECT id, email, recovery_hash, created_at FROM users WHERE email = ?').bind(data.email).first();
  const given = await hmacHex(c.env.AUTH_PEPPER, 'recovery:' + normRecovery(data.recoveryCode));
  const ok = u && timingSafeEqualStr(given, u.recovery_hash);
  if (!ok){ await hit(c, ik, 3600); await hit(c, ek, 3600); return c.json({ error: MSG.recover }, 400); }
  const pw = await hashPassword(data.newPassword, c.env.AUTH_PEPPER);
  const recoveryCode = newRecoveryCode();
  const recoveryHash = await hmacHex(c.env.AUTH_PEPPER, 'recovery:' + normRecovery(recoveryCode));
  await c.env.DB.batch([
    c.env.DB.prepare('UPDATE users SET pw_hash = ?, pw_salt = ?, pw_iter = ?, recovery_hash = ?, updated_at = ? WHERE id = ?')
      .bind(pw.hash, pw.salt, pw.iter, recoveryHash, Date.now(), u.id),
    c.env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(u.id),
  ]);
  await createSession(c, u.id);
  return c.json({ user: publicUser(u), recoveryCode });
});

app.get('/api/me', requireAuth, c => c.json({ user: publicUser(c.get('user')) }));

app.delete('/api/account', requireAuth, async c => {
  const { data, res } = await readJson(c, V.PasswordOnly); if (res) return res;
  const user = c.get('user');
  const chk = await checkPassword(c, user.id, data.password); if (chk.res) return chk.res;
  const DB = c.env.DB;
  await DB.batch(['matches', 'workouts', 'user_state', 'sessions'].map(t => DB.prepare(`DELETE FROM ${t} WHERE user_id = ?`).bind(user.id))
    .concat(DB.prepare('DELETE FROM users WHERE id = ?').bind(user.id)));
  clearCookie(c);
  return c.json({ ok: true });
});

/* ---------- Daten: CRUD pro Sammlung (user_id kommt immer aus der Session) ---------- */
const COLL = {
  matches:  { table: 'matches',  schema: V.Match,   cols: (uid, x, now) => ['INSERT INTO matches (user_id, id, kind, date, data, updated_at, deleted) VALUES (?, ?, ?, ?, ?, ?, 0) ON CONFLICT(user_id, id) DO UPDATE SET kind = excluded.kind, date = excluded.date, data = excluded.data, updated_at = excluded.updated_at, deleted = 0', [uid, x.id, x.kind || 'match', x.date, JSON.stringify(x), now]] },
  workouts: { table: 'workouts', schema: V.Workout, cols: (uid, x, now) => ['INSERT INTO workouts (user_id, id, date, data, updated_at, deleted) VALUES (?, ?, ?, ?, ?, 0) ON CONFLICT(user_id, id) DO UPDATE SET date = excluded.date, data = excluded.data, updated_at = excluded.updated_at, deleted = 0', [uid, x.id, x.date, JSON.stringify(x), now]] },
};
const upsertStmt = (DB, coll, uid, x, now) => { const [sql, args] = COLL[coll].cols(uid, x, now); return DB.prepare(sql).bind(...args); };
const deleteStmt = (DB, coll, uid, id, now) =>
  DB.prepare(`UPDATE ${COLL[coll].table} SET deleted = 1, data = '{}', updated_at = ? WHERE user_id = ? AND id = ? AND deleted = 0`).bind(now, uid, id);

for (const coll of Object.keys(COLL)){
  const T = COLL[coll].table;
  app.get(`/api/${coll}`, requireAuth, async c => {
    const { results } = await c.env.DB.prepare(`SELECT data FROM ${T} WHERE user_id = ? AND deleted = 0 ORDER BY date DESC`).bind(c.get('user').id).all();
    return c.json({ items: results.map(r => JSON.parse(r.data)) });
  });
  app.get(`/api/${coll}/:id`, requireAuth, async c => {
    const id = V.Id.safeParse(c.req.param('id')); if (!id.success) return c.json({ error: MSG.invalid }, 400);
    const row = await c.env.DB.prepare(`SELECT data FROM ${T} WHERE user_id = ? AND id = ? AND deleted = 0`).bind(c.get('user').id, id.data).first();
    return row ? c.json({ item: JSON.parse(row.data) }) : c.json({ error: 'Nicht gefunden.' }, 404);
  });
  app.put(`/api/${coll}/:id`, requireAuth, async c => {
    const { data, res } = await readJson(c, COLL[coll].schema); if (res) return res;
    if (data.id !== c.req.param('id')) return c.json({ error: MSG.invalid }, 400);
    await upsertStmt(c.env.DB, coll, c.get('user').id, data, Date.now()).run();
    return c.json({ item: data });
  });
  app.delete(`/api/${coll}/:id`, requireAuth, async c => {
    const id = V.Id.safeParse(c.req.param('id')); if (!id.success) return c.json({ error: MSG.invalid }, 400);
    const r = await deleteStmt(c.env.DB, coll, c.get('user').id, id.data, Date.now()).run();
    return r.meta.changes ? c.json({ ok: true }) : c.json({ error: 'Nicht gefunden.' }, 404);
  });
}

app.get('/api/state', requireAuth, async c => {
  const row = await c.env.DB.prepare('SELECT data FROM user_state WHERE user_id = ?').bind(c.get('user').id).first();
  return c.json({ state: row ? JSON.parse(row.data) : { last: {}, customTopics: [] } });
});
app.put('/api/state', requireAuth, async c => {
  const { data, res } = await readJson(c, V.State, 128 * 1024); if (res) return res;
  await c.env.DB.prepare('INSERT INTO user_state (user_id, data, updated_at) VALUES (?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at')
    .bind(c.get('user').id, JSON.stringify(data), Date.now()).run();
  return c.json({ state: data });
});

/* ---------- Sync: Änderungen hochladen + alles seit `since` abholen (ein Request) ---------- */
app.post('/api/sync', requireAuth, async c => {
  const { data, res } = await readJson(c, V.SyncReq, BODY_LIMIT.sync); if (res) return res;
  const uid = c.get('user').id, DB = c.env.DB, now = Date.now();
  const writes = [], rejected = { matches: [], workouts: [] };
  for (const coll of Object.keys(COLL)){
    for (const raw of data[coll].put){
      const r = COLL[coll].schema.safeParse(raw);
      if (r.success) writes.push(upsertStmt(DB, coll, uid, r.data, now));
      else if (raw && typeof raw.id === 'string') rejected[coll].push(raw.id.slice(0, 40));
    }
    for (const id of data[coll].del) writes.push(deleteStmt(DB, coll, uid, id, now));
  }
  let stateRejected = false;
  if (data.state != null){
    const s = V.State.safeParse(data.state);
    if (s.success && JSON.stringify(s.data).length <= 128 * 1024)
      writes.push(DB.prepare('INSERT INTO user_state (user_id, data, updated_at) VALUES (?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at').bind(uid, JSON.stringify(s.data), now));
    else stateRejected = true;
  }
  if (writes.length) await DB.batch(writes);        // eine Transaktion
  const [m, w, s] = await DB.batch([
    DB.prepare('SELECT id, data, deleted FROM matches WHERE user_id = ? AND updated_at >= ?').bind(uid, data.since),
    DB.prepare('SELECT id, data, deleted FROM workouts WHERE user_id = ? AND updated_at >= ?').bind(uid, data.since),
    DB.prepare('SELECT data FROM user_state WHERE user_id = ? AND updated_at >= ?').bind(uid, data.since),
  ]);
  const rows = r => r.results.map(x => x.deleted ? { id: x.id, deleted: true } : { id: x.id, data: JSON.parse(x.data) });
  return c.json({
    serverTime: now,
    matches: rows(m), workouts: rows(w),
    state: s.results[0] ? JSON.parse(s.results[0].data) : null,
    rejected, stateRejected,
  });
});

app.all('/api/*', c => c.json({ error: 'Nicht gefunden.' }, 404));

/* ---------- App-Dateien ---------- */
app.get('*', c => {
  const p = c.req.path === '/' ? '/index.html' : c.req.path;
  let f = FILES.get(p);
  if (!f && (c.req.header('accept') || '').includes('text/html')) f = FILES.get('/index.html');
  if (!f) return c.text('Nicht gefunden', 404);
  const headers = { 'content-type': f.type, 'cache-control': f.cache };
  if (f.type.startsWith('text/html')) headers['content-security-policy'] = CSP;
  return c.body(f.body, 200, headers);
});

app.onError((err, c) => { console.error(err); return c.json({ error: MSG.server }, 500); });

export default {
  fetch: app.fetch,
  // Täglich abgelaufene Sessions entfernen (Cron-Trigger)
  async scheduled(_event, env){ await env.DB.prepare('DELETE FROM sessions WHERE expires_at < ?').bind(Date.now()).run(); },
};
