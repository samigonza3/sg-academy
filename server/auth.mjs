import crypto from 'node:crypto';

const LOCAL = !!process.env.ACADEMY_LOCAL;
const SECRET = process.env.AUTH_SECRET || (LOCAL ? 'local-dev-secret' : '');
const TOKEN_DAYS = 30;

export function adminCredentials() {
  const email = (process.env.ADMIN_EMAIL || (LOCAL ? 'admin@local.test' : '')).trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || (LOCAL ? 'admin123' : '');
  return { email, password };
}

export function secretConfigured() {
  return SECRET.length >= 16;
}

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password, stored) {
  if (!stored || !stored.includes(':')) return false;
  const [salt, hash] = stored.split(':');
  const a = crypto.scryptSync(password, salt, 64);
  const b = Buffer.from(hash, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export function safeEqual(a, b) {
  const ha = crypto.createHash('sha256').update(String(a)).digest();
  const hb = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(ha, hb);
}

function hmac(data) {
  return crypto.createHmac('sha256', SECRET).update(data).digest('base64url');
}

export function signToken(payload) {
  const body = Buffer.from(
    JSON.stringify({ ...payload, exp: Date.now() + TOKEN_DAYS * 864e5 })
  ).toString('base64url');
  return `${body}.${hmac(body)}`;
}

export function verifyToken(token) {
  if (!token || !SECRET) return null;
  const [body, sig] = token.split('.');
  if (!body || !sig) return null;
  const expected = hmac(body);
  if (sig.length !== expected.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (!payload.exp || payload.exp < Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}

export function id(prefix = '') {
  return prefix + crypto.randomBytes(6).toString('hex');
}
