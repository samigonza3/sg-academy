// Límite de intentos para login y registro, guardado en Netlify Blobs.
// Cada intento es una entrada independiente: se escribe primero y se cuenta después,
// así varias solicitudes en paralelo no se pisan el contador.
import crypto from 'node:crypto';
import { store } from './store.mjs';

const STORE = 'ratelimit';
const digest = (v) => crypto.createHash('sha256').update(String(v)).digest('hex').slice(0, 32);
const prefixOf = ({ scope, value }) => `${scope}/${digest(value)}/`;

// Devuelve los intentos vigentes de una regla y borra los vencidos
async function active(s, rule) {
  const prefix = prefixOf(rule);
  const since = Date.now() - rule.windowMs;
  const { blobs } = await s.list({ prefix });
  const live = [];
  const expired = [];
  for (const { key } of blobs) {
    const at = Number(key.slice(prefix.length).split('-')[0]);
    (at > since ? live : expired).push({ key, at });
  }
  await Promise.all(expired.map((e) => s.delete(e.key)));
  return live;
}

// Reserva un intento en cada regla. Si alguna está llena, no consume nada y
// devuelve { ok: false, retryAfter } en segundos.
export async function takeAttempt(rules) {
  const s = await store(STORE);
  const taken = [];
  const release = () => Promise.all(taken.map((k) => s.delete(k)));
  const blocked = async (rule, entries) => {
    await release();
    const oldest = Math.min(Date.now(), ...entries.map((e) => e.at));
    return { ok: false, retryAfter: Math.max(1, Math.ceil((oldest + rule.windowMs - Date.now()) / 1000)) };
  };
  for (const rule of rules) {
    const before = await active(s, rule);
    if (before.length >= rule.limit) return blocked(rule, before);
    const key = `${prefixOf(rule)}${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
    await s.setJSON(key, 1);
    taken.push(key);
    const after = await active(s, rule);
    if (after.length > rule.limit) return blocked(rule, after);
  }
  return { ok: true, release };
}

// Borra el historial de una regla (por ejemplo, tras un login correcto)
export async function clearAttempts(rule) {
  const s = await store(STORE);
  const { blobs } = await s.list({ prefix: prefixOf(rule) });
  await Promise.all(blobs.map((b) => s.delete(b.key)));
}
