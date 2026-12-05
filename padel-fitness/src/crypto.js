// Kryptografie mit der Web Crypto API (läuft nativ in Cloudflare Workers)
const enc = new TextEncoder();

export const PBKDF2_ITER = 100000;   // Maximum, das Cloudflare Workers für PBKDF2 erlaubt

export const randomBytes = n => crypto.getRandomValues(new Uint8Array(n));
export function b64u(bytes){
  let s = ''; const b = new Uint8Array(bytes);
  for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function fromB64u(str){
  const s = atob(str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4));
  return Uint8Array.from(s, c => c.charCodeAt(0));
}
export const randomToken = (n = 32) => b64u(randomBytes(n));
const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');

export async function sha256hex(s){ return hex(await crypto.subtle.digest('SHA-256', enc.encode(s))); }

async function hmac(secret, msg){
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name:'HMAC', hash:'SHA-256' }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(msg)));
}
export async function hmacHex(secret, msg){ return hex(await hmac(secret, msg)); }

export function timingSafeEqual(a, b){
  if (a.length !== b.length) return false;
  let d = 0; for (let i = 0; i < a.length; i++) d |= a[i] ^ b[i];
  return d === 0;
}
export const timingSafeEqualStr = (a, b) => timingSafeEqual(enc.encode(a), enc.encode(b));

// Passwort → HMAC mit Pepper (Worker-Secret) → PBKDF2-SHA256 mit individuellem Salt
async function pbkdf2(password, salt, pepper, iterations){
  const pre = await hmac(pepper, password);
  const key = await crypto.subtle.importKey('raw', pre, 'PBKDF2', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name:'PBKDF2', hash:'SHA-256', salt, iterations }, key, 256));
}
export async function hashPassword(password, pepper){
  const salt = randomBytes(16);
  const hash = await pbkdf2(password, salt, pepper, PBKDF2_ITER);
  return { hash: b64u(hash), salt: b64u(salt), iter: PBKDF2_ITER };
}
export async function verifyPassword(password, rec, pepper){
  const hash = await pbkdf2(password, fromB64u(rec.salt), pepper, rec.iter);
  return timingSafeEqual(hash, fromB64u(rec.hash));
}
// Gleicher Aufwand wie eine echte Prüfung, wenn es die E-Mail nicht gibt (gegen Timing-Angriffe)
const DUMMY = { salt:'AAAAAAAAAAAAAAAAAAAAAA', hash:'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA', iter: PBKDF2_ITER };
export async function dummyVerify(password, pepper){ await verifyPassword(password, DUMMY, pepper); return false; }

// Wiederherstellungs-Code: 20 Zeichen (~99 Bit), gut lesbar
const ALPHA = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export function newRecoveryCode(){
  const b = randomBytes(20); let s = '';
  for (let i = 0; i < 20; i++) s += ALPHA[b[i] % ALPHA.length];   // Bias vernachlässigbar (256 % 31 klein)
  return s.match(/.{5}/g).join('-');
}
export const normRecovery = c => String(c).toUpperCase().replace(/[^A-Z0-9]/g, '');
