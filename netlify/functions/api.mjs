// API única de la academia. Todas las rutas viven bajo /api/*
import { store, getJSON, putJSON, del, listJSON } from '../../server/store.mjs';
import {
  adminCredentials, secretConfigured, hashPassword, verifyPassword,
  safeEqual, signToken, verifyToken, id,
} from '../../server/auth.mjs';
import { sampleCourse } from '../../server/sample.mjs';
import { takeAttempt, clearAttempts } from '../../server/ratelimit.mjs';
import { mailEnabled, sendVerification, sendAccountExists, sendReset, sendCourseInvite } from '../../server/mail.mjs';
import { detectar, esPrueba } from '../../server/entorno.mjs';
import { mentoria } from '../../server/mentoria/rutas.mjs';
import { idPorCorreo, getAlumno, getAjustes, listaAlumnos, accesoDe, ultimoCiclo } from '../../server/mentoria/datos.mjs';
import crypto from 'node:crypto';

export const config = { path: '/api/*' };

const YEAR_MS = 365 * 864e5;
const MAX_UPLOAD = 4.5 * 1024 * 1024;
// Planes a la venta. 'premium' se retiró: quien lo tenga conserva su acceso hasta que venza.
const PLANS = ['course', 'basic'];
const MIN = 60 * 1000;
const VERIFY_TTL = 24 * 60 * MIN;
const pendingKey = (token) => crypto.createHash('sha256').update(String(token)).digest('hex');

// Cuando el correo no existe se verifica contra este hash, para que el login
// tarde lo mismo y no revele quién está registrado.
let dummyHash;
const burnPasswordCheck = (password) => {
  dummyHash ||= hashPassword(crypto.randomBytes(32).toString('hex'));
  verifyPassword(String(password || ''), dummyHash);
};

// Solo rutas internas de la app (evita redirecciones a otros sitios)
const safeNext = (v) => (/^\/(?!\/)[a-zA-Z0-9/_-]{0,200}$/.test(String(v || '')) ? String(v) : '/precios');

const newUser = ({ email, name, phone, passHash }) => ({
  id: id('u_'), email, name, phone, passHash, role: 'user', purchases: [], subscription: null,
  createdAt: new Date().toISOString(),
});

const DEFAULT_SETTINGS = {
  siteName: 'SG Academy',
  tagline: 'Aprende habilidades que se convierten en resultados.',
  brebKey: '',
  brebKeyType: 'Celular',
  brebHolder: '',
  brebBank: '',
  qr: '',
  copRate: 4000,
  prices: { course: 20, basic: 50 },
  whatsapp: '',
  supportEmail: '',
  approvalHours: 12,
};

class HttpError extends Error {
  constructor(status, message, headers = {}) { super(message); this.status = status; this.headers = headers; }
}

const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers },
  });

export default async (req, context) => {
  detectar(req, context);
  try {
    return await route(req, context);
  } catch (e) {
    if (e instanceof HttpError) return json({ error: e.message }, e.status, e.headers);
    console.error(e);
    return json({ error: 'Error interno del servidor' }, 500);
  }
};

// ---------- helpers de dominio ----------

const isHttpUrl = (v) => {
  try { return /^https?:$/.test(new URL(v).protocol) && /^https?:\/\//i.test(v); } catch { return false; }
};

function checkUrl(url, what) {
  if (url && !isHttpUrl(url)) throw new HttpError(400, `${what}: el enlace debe empezar por http:// o https://`);
  return url;
}

// IP real del visitante: la entrega Netlify (context.ip / x-nf-client-connection-ip)
const clientIp = (req, context) => context?.ip || req.headers.get('x-nf-client-connection-ip') || 'desconocida';

async function limitAttempts(rules) {
  const r = await takeAttempt(rules);
  if (!r.ok) {
    const mins = Math.ceil(r.retryAfter / 60);
    throw new HttpError(429, `Demasiados intentos. Vuelve a probar en ${mins} min.`, { 'Retry-After': String(r.retryAfter) });
  }
  return r;
}

async function getSettings() {
  const s = (await getJSON('settings', 'site')) || {};
  return { ...DEFAULT_SETTINGS, ...s, prices: { ...DEFAULT_SETTINGS.prices, ...(s.prices || {}) } };
}

const userKey = (email) => `u/${email.toLowerCase()}`;
// Tras cambiar la contraseña por enlace, las sesiones abiertas antes dejan de servir
const vigente = (auth, u) => !u?.passAt || auth.exp - 30 * 864e5 >= u.passAt;
const getUser = (email) => getJSON('users', userKey(email));
const saveUser = (u) => putJSON('users', userKey(u.email), u);

function cleanUser(u) {
  if (!u) return null;
  const { passHash, passAt, ...rest } = u;
  return { ...rest, subscription: activeSub(u) };
}

function activeSub(u) {
  if (!u?.subscription) return null;
  return new Date(u.subscription.expiresAt).getTime() > Date.now() ? u.subscription : null;
}

function canAccess(auth, user, course) {
  if (auth?.role === 'admin') return true;
  if (!user) return false;
  if (activeSub(user)) return true;
  return (user.purchases || []).includes(course.id);
}

function courseStats(c) {
  const lessons = (c.modules || []).flatMap((m) => m.lessons || []);
  return {
    modules: (c.modules || []).length,
    lessons: lessons.length,
    minutes: lessons.reduce((a, l) => a + (Number(l.duration) || 0), 0),
  };
}

function courseSummary(c, settings) {
  return {
    id: c.id, slug: c.slug, title: c.title, subtitle: c.subtitle, cover: c.cover,
    level: c.level, category: c.category, published: !!c.published,
    price: Number(c.price) || settings.prices.course,
    order: c.order || 0, stats: courseStats(c), updatedAt: c.updatedAt,
  };
}

function coursePublic(c, settings, access) {
  return {
    ...courseSummary(c, settings),
    description: c.description,
    outcomes: c.outcomes || [],
    access,
    modules: (c.modules || []).map((m) => ({
      id: m.id,
      title: m.title,
      lessons: (m.lessons || []).map((l) => {
        const open = access || !!l.preview;
        const base = { id: l.id, title: l.title, duration: Number(l.duration) || 0, preview: !!l.preview, locked: !open };
        return open ? {
          ...base,
          videoUrl: isHttpUrl(l.videoUrl) ? l.videoUrl : '',
          content: l.content || '',
          resources: (l.resources || []).filter((r) => isHttpUrl(r.url)),
        } : base;
      }),
    })),
  };
}

function slugify(s) {
  return String(s || 'curso')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
    .slice(0, 60) || 'curso';
}

async function uniqueSlug(title, ignoreId) {
  const all = await listJSON('courses');
  const base = slugify(title);
  let slug = base;
  let n = 2;
  while (all.some((c) => c.slug === slug && c.id !== ignoreId)) slug = `${base}-${n++}`;
  return slug;
}

function normalizeCourse(input, existing = {}) {
  const str = (v, max = 5000) => String(v ?? '').slice(0, max);
  return {
    ...existing,
    title: str(input.title, 140).trim() || 'Curso sin título',
    subtitle: str(input.subtitle, 240),
    description: str(input.description, 20000),
    outcomes: Array.isArray(input.outcomes) ? input.outcomes.map((o) => str(o, 200)).filter(Boolean).slice(0, 20) : [],
    cover: str(input.cover, 1000),
    level: str(input.level, 40),
    category: str(input.category, 60),
    price: Math.max(0, Number(input.price) || 0),
    order: Number(input.order) || 0,
    published: !!input.published,
    modules: (Array.isArray(input.modules) ? input.modules : []).slice(0, 100).map((m) => ({
      id: m.id || id('m_'),
      title: str(m.title, 140) || 'Módulo',
      lessons: (Array.isArray(m.lessons) ? m.lessons : []).slice(0, 200).map((l) => ({
        id: l.id || id('l_'),
        title: str(l.title, 160) || 'Lección',
        videoUrl: checkUrl(str(l.videoUrl, 1000).trim(), `Video de "${str(l.title, 160)}"`),
        duration: Math.max(0, Number(l.duration) || 0),
        preview: !!l.preview,
        content: str(l.content, 50000),
        resources: (Array.isArray(l.resources) ? l.resources : [])
          .map((r) => ({ label: str(r?.label, 120), url: str(r?.url, 1000).trim() }))
          .filter((r) => r.url)
          .map((r) => ({ ...r, url: checkUrl(r.url, `Recurso de "${str(l.title, 160)}"`) }))
          .slice(0, 30),
      })),
    })),
    updatedAt: new Date().toISOString(),
  };
}

function parseDataUrl(dataUrl, allowed) {
  const m = /^data:([\w/+.-]+);base64,(.+)$/s.exec(dataUrl || '');
  if (!m) throw new HttpError(400, 'Archivo inválido');
  const type = m[1].toLowerCase();
  if (!allowed.includes(type)) throw new HttpError(400, 'Tipo de archivo no permitido');
  const buf = Buffer.from(m[2], 'base64');
  if (buf.length > MAX_UPLOAD) throw new HttpError(413, 'El archivo supera 4.5 MB');
  return { type, buf };
}

const EXT = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif', 'application/pdf': 'pdf' };
const IMAGES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];

async function saveFile(storeName, key, dataUrl, allowed) {
  const { type, buf } = parseDataUrl(dataUrl, allowed);
  const s = await store(storeName);
  const full = `${key}.${EXT[type]}`;
  await s.set(full, buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), { metadata: { contentType: type } });
  return full;
}

async function serveFile(storeName, key) {
  const s = await store(storeName);
  const res = await s.getWithMetadata(key, { type: 'arrayBuffer' });
  if (!res) throw new HttpError(404, 'Archivo no encontrado');
  return new Response(res.data, {
    headers: {
      'Content-Type': res.metadata?.contentType || 'application/octet-stream',
      'Cache-Control': storeName === 'files' ? 'public, max-age=31536000, immutable' : 'private, no-store',
    },
  });
}

function applyGrant(user, plan, courseId) {
  if (plan === 'course') {
    user.purchases = Array.from(new Set([...(user.purchases || []), courseId]));
  } else {
    const current = activeSub(user);
    const start = current ? new Date(current.expiresAt).getTime() : Date.now();
    // Quien ya tenía premium lo conserva al sumar meses
    const plans = { basic: 1, premium: 2 };
    const finalPlan = current && plans[current.plan] > plans[plan] ? current.plan : plan;
    user.subscription = {
      plan: finalPlan,
      startedAt: current?.startedAt || new Date().toISOString(),
      expiresAt: new Date(start + YEAR_MS).toISOString(),
    };
  }
  return user;
}

// Correo de invitación a los cursos. Quien no tiene contraseña recibe un enlace para crearla.
async function invitarACursos(user) {
  const settings = await getSettings();
  let token = null;
  if (!user.passHash) {
    token = crypto.randomBytes(32).toString('base64url');
    await putJSON('pending', pendingKey(token), { tipo: 'reset', email: user.email, expiresAt: Date.now() + 7 * 24 * 60 * MIN });
  }
  const titulos = (await Promise.all((user.purchases || []).map((x) => getJSON('courses', x)))).filter(Boolean).map((x) => `«${x.title}»`);
  const access = activeSub(user) ? `todos los cursos de ${settings.siteName}` : titulos.length > 1 ? `${titulos.slice(0, -1).join(', ')} y ${titulos.at(-1)}` : titulos[0] || `tu cuenta de ${settings.siteName}`;
  try { await sendCourseInvite({ to: user.email, token, name: user.name, access, siteName: settings.siteName, replyTo: settings.supportEmail }); return true; } catch (e) { console.error(e); return false; }
}

// ---------- router ----------

async function route(req, context) {
  const url = new URL(req.url);
  const path = url.pathname.replace(/^\/api/, '').replace(/\/+$/, '') || '/';
  const seg = path.split('/').filter(Boolean).map(decodeURIComponent);
  const method = req.method;

  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  const auth = verifyToken(token);
  const body = async () => {
    try { return await req.json(); } catch { throw new HttpError(400, 'Solicitud inválida'); }
  };
  const requireUser = () => { if (!auth) throw new HttpError(401, 'Inicia sesión para continuar'); return auth; };
  const requireAdmin = () => { if (auth?.role !== 'admin') throw new HttpError(403, 'Solo para administradores'); return auth; };

  const [a, b, c, d] = seg;

  if (a === 'mentoria') {
    if (auth && auth.role !== 'admin' && !vigente(auth, await getUser(auth.sub))) throw new HttpError(401, 'Tu sesión venció. Ingresa de nuevo.');
    return mentoria({
      req, seg, method, auth, body,
      dep: { HttpError, json, limitar: limitAttempts, ip: clientIp(req, context), getSettings, getUser, saveUser, newUser, cleanUser, signToken, saveFile, serveFile, darBasic: (u) => (activeSub(u) ? u : applyGrant(u, 'basic')) },
    });
  }

  // ----- público -----
  if (a === 'health') return json({ ok: true, secret: secretConfigured(), emailVerification: mailEnabled(), prueba: esPrueba() });

  if (a === 'config' && method === 'GET') {
    const [s, m] = await Promise.all([getSettings(), getAjustes()]);
    return json({
      siteName: s.siteName, tagline: s.tagline, prices: { course: s.prices.course, basic: s.prices.basic }, copRate: s.copRate,
      brebKey: s.brebKey, brebKeyType: s.brebKeyType, brebHolder: s.brebHolder, brebBank: s.brebBank,
      qr: s.qr, whatsapp: s.whatsapp, supportEmail: s.supportEmail, approvalHours: s.approvalHours,
      mentoria: { precio: m.precio, usd: m.usd, horas: m.horas, plazoDias: m.plazoDias },
    });
  }

  if (a === 'files' && b && method === 'GET') return serveFile('files', b);

  if (a === 'courses' && method === 'GET') {
    const settings = await getSettings();
    const all = await listJSON('courses');
    const isAdmin = auth?.role === 'admin';
    if (!b) {
      const list = all.filter((x) => x.published || isAdmin)
        .sort((x, y) => (x.order || 0) - (y.order || 0) || String(y.createdAt).localeCompare(String(x.createdAt)))
        .map((x) => courseSummary(x, settings));
      return json(list);
    }
    const course = all.find((x) => x.slug === b || x.id === b);
    if (!course || (!course.published && !isAdmin)) throw new HttpError(404, 'Curso no encontrado');
    const user = auth && auth.role !== 'admin' ? await getUser(auth.sub) : null;
    const access = canAccess(auth, user, course);
    const out = coursePublic(course, settings, access);
    if (auth) {
      const prog = (await getJSON('progress', auth.sub.toLowerCase())) || {};
      out.progress = prog[course.id] || [];
    }
    return json(out);
  }

  // ----- auth -----
  if (a === 'auth' && b === 'register' && method === 'POST') {
    if (!secretConfigured()) throw new HttpError(500, 'Falta configurar AUTH_SECRET en Netlify');
    const { name, email, password, phone, next } = await body();
    const em = String(email || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) throw new HttpError(400, 'Correo inválido');
    if (String(password || '').length < 8) throw new HttpError(400, 'La contraseña debe tener al menos 8 caracteres');
    if (!String(name || '').trim()) throw new HttpError(400, 'Escribe tu nombre');
    await limitAttempts([
      { scope: 'register-ip', value: clientIp(req, context), limit: 10, windowMs: 60 * MIN },
      { scope: 'register-email', value: em, limit: 5, windowMs: 60 * MIN },
    ]);
    const data = { email: em, name: String(name).trim().slice(0, 80), phone: String(phone || '').slice(0, 30) };
    const isAdminEmail = em === adminCredentials().email;

    if (mailEnabled()) {
      // Misma respuesta y mismos pasos exista o no la cuenta: solo cambia el correo que llega
      const passHash = hashPassword(String(password));
      const taken = !!(await getUser(em)) || isAdminEmail;
      const emailToken = crypto.randomBytes(32).toString('base64url');
      const key = pendingKey(emailToken);
      await putJSON('pending', key, { ...data, passHash, next: safeNext(next), expiresAt: Date.now() + VERIFY_TTL });
      const settings = await getSettings();
      const mail = { to: em, siteName: settings.siteName, replyTo: settings.supportEmail };
      try {
        await (taken ? sendAccountExists(mail) : sendVerification({ ...mail, token: emailToken }));
      } catch (e) {
        console.error(e);
        await del('pending', key);
        throw new HttpError(502, 'No pudimos enviar el correo. Intenta de nuevo en unos minutos.');
      }
      return json({ pending: true, message: 'Revisa tu correo para continuar. Si no lo ves, mira en spam o promociones.' }, 202);
    }

    if (isAdminEmail) throw new HttpError(400, 'Ese correo está reservado');
    if (await getUser(em)) throw new HttpError(409, 'Ya existe una cuenta con ese correo. Inicia sesión.');
    const user = newUser({ ...data, passHash: hashPassword(String(password)) });
    await saveUser(user);
    return json({ token: signToken({ sub: em, role: 'user' }), user: cleanUser(user) });
  }

  if (a === 'auth' && b === 'verify' && method === 'POST') {
    if (!secretConfigured()) throw new HttpError(500, 'Falta configurar AUTH_SECRET en Netlify');
    const { token: verification, password } = await body();
    const attempt = await limitAttempts([{ scope: 'verify-ip', value: clientIp(req, context), limit: 20, windowMs: 15 * MIN }]);
    const key = pendingKey(verification);
    const pending = await getJSON('pending', key);
    if (!pending || pending.tipo === 'reset' || pending.expiresAt < Date.now()) {
      if (pending && pending.tipo !== 'reset') await del('pending', key);
      throw new HttpError(400, 'El enlace venció o ya se usó. Crea la cuenta de nuevo o ingresa.');
    }
    // Pedir la contraseña evita que alguien registre un correo ajeno y use la cuenta
    // cuando el dueño del correo abra el enlace.
    if (!verifyPassword(String(password || ''), pending.passHash)) {
      throw new HttpError(400, 'La contraseña no coincide con la del registro');
    }
    await del('pending', key);
    if (await getUser(pending.email)) throw new HttpError(409, 'Esta cuenta ya está activa. Inicia sesión.');
    const user = newUser(pending);
    await saveUser(user);
    await attempt.release();
    return json({ token: signToken({ sub: user.email, role: 'user' }), user: cleanUser(user), next: safeNext(pending.next) });
  }

  if (a === 'auth' && b === 'login' && method === 'POST') {
    if (!secretConfigured()) throw new HttpError(500, 'Falta configurar AUTH_SECRET en Netlify');
    const { email, password } = await body();
    const em = String(email || '').trim().toLowerCase();
    // Se cuenta cada intento antes de verificar la contraseña; si entra bien, se devuelve.
    // El límite por IP + correo es el más bajo para que una sola IP no bloquee la cuenta de otro.
    const ip = clientIp(req, context);
    const pair = { scope: 'login-pair', value: `${ip}|${em}`, limit: 5, windowMs: 15 * MIN };
    const attempt = await limitAttempts([
      pair,
      { scope: 'login-ip', value: ip, limit: 30, windowMs: 15 * MIN },
      { scope: 'login-email', value: em, limit: 20, windowMs: 15 * MIN },
    ]);
    const success = async () => { await attempt.release(); await clearAttempts(pair); };
    const admin = adminCredentials();
    if (admin.email && admin.password && em === admin.email) {
      burnPasswordCheck(password);
      if (!safeEqual(password || '', admin.password)) throw new HttpError(401, 'Correo o contraseña incorrectos');
      await success();
      return json({ token: signToken({ sub: em, role: 'admin' }), user: { email: em, name: 'Administrador', role: 'admin' } });
    }
    const user = await getUser(em);
    if (!user) burnPasswordCheck(password);
    if (!user || !verifyPassword(String(password || ''), user.passHash)) throw new HttpError(401, 'Correo o contraseña incorrectos');
    await success();
    return json({ token: signToken({ sub: em, role: 'user' }), user: cleanUser(user) });
  }

  // Recuperar la contraseña: misma respuesta exista o no la cuenta
  if (a === 'auth' && b === 'recover' && method === 'POST') {
    const { email } = await body();
    const em = String(email || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) throw new HttpError(400, 'Correo inválido');
    await limitAttempts([
      { scope: 'recover-ip', value: clientIp(req, context), limit: 10, windowMs: 60 * MIN },
      { scope: 'recover-email', value: em, limit: 3, windowMs: 60 * MIN },
    ]);
    const user = await getUser(em);
    if (user) {
      const t = crypto.randomBytes(32).toString('base64url');
      await putJSON('pending', pendingKey(t), { tipo: 'reset', email: em, expiresAt: Date.now() + 30 * MIN });
      const settings = await getSettings();
      const envio = sendReset({ to: em, token: t, siteName: settings.siteName, replyTo: settings.supportEmail }).catch((e) => console.error(e));
      // Responde sin esperar el correo, para que el tiempo no delate si la cuenta existe
      if (context?.waitUntil) context.waitUntil(envio); else await envio;
    }
    return json({ ok: true });
  }

  if (a === 'auth' && b === 'reset' && method === 'POST') {
    const { token: t, password } = await body();
    await limitAttempts([{ scope: 'verify-ip', value: clientIp(req, context), limit: 20, windowMs: 15 * MIN }]);
    const p = await getJSON('pending', pendingKey(t));
    if (p?.tipo !== 'reset' || p.expiresAt < Date.now()) throw new HttpError(400, 'El enlace venció o ya se usó. Pide uno nuevo.');
    if (String(password || '').length < 8) throw new HttpError(400, 'La contraseña debe tener al menos 8 caracteres');
    const user = await getUser(p.email);
    if (!user) throw new HttpError(400, 'El enlace venció o ya se usó. Pide uno nuevo.');
    await del('pending', pendingKey(t));
    user.passHash = hashPassword(String(password));
    user.passAt = Date.now();
    delete user.invitado;
    await saveUser(user);
    return json({ token: signToken({ sub: user.email, role: 'user' }), user: cleanUser(user) });
  }

  if (a === 'me' && method === 'GET') {
    requireUser();
    if (auth.role === 'admin') return json({ email: auth.sub, name: 'Administrador', role: 'admin', purchases: [], subscription: { plan: 'basic', expiresAt: null } });
    const user = await getUser(auth.sub);
    if (!user || !vigente(auth, user)) throw new HttpError(401, 'Sesión inválida');
    const ment = await idPorCorreo(auth.sub);
    const al = ment ? await getAlumno(ment) : null;
    const mentoria = !!al?.activado && al.estado !== 'invitado';
    // vigente: decide si al ingresar llega a la mentoría o a sus cursos
    return json({ ...cleanUser(user), mentoria, mentoriaVigente: mentoria && accesoDe(al, await getAjustes()) !== 'cerrado' });
  }

  if (a === 'me' && method === 'PUT') {
    requireUser();
    if (auth.role === 'admin') throw new HttpError(400, 'El admin se configura con variables de entorno');
    const user = await getUser(auth.sub);
    const { name, phone, password, currentPassword } = await body();
    if (name) user.name = String(name).trim().slice(0, 80);
    if (phone !== undefined) user.phone = String(phone).slice(0, 30);
    if (password) {
      if (!verifyPassword(String(currentPassword || ''), user.passHash)) throw new HttpError(400, 'La contraseña actual no coincide');
      if (String(password).length < 8) throw new HttpError(400, 'La nueva contraseña debe tener al menos 8 caracteres');
      user.passHash = hashPassword(String(password));
    }
    await saveUser(user);
    return json(cleanUser(user));
  }

  // ----- órdenes del usuario -----
  if (a === 'orders' && method === 'POST') {
    requireUser();
    if (auth.role === 'admin') throw new HttpError(400, 'El admin ya tiene acceso total');
    const user = await getUser(auth.sub);
    if (!user) throw new HttpError(401, 'Sesión inválida');
    const settings = await getSettings();
    const { plan, courseId, reference, payerName, proof } = await body();
    if (!PLANS.includes(plan)) throw new HttpError(400, 'Plan inválido');
    let course = null;
    if (plan === 'course') {
      course = await getJSON('courses', courseId || '');
      if (!course || !course.published) throw new HttpError(400, 'Curso no disponible');
      if (canAccess(auth, user, course)) throw new HttpError(400, 'Ya tienes acceso a este curso');
    }
    if (String(reference || '').trim().length < 4) throw new HttpError(400, 'Escribe el número de comprobante de la transferencia');
    if (!String(payerName || '').trim()) throw new HttpError(400, 'Escribe el nombre del titular que hizo el pago');
    const amountUsd = plan === 'course' ? (Number(course.price) || settings.prices.course) : settings.prices[plan];
    const order = {
      id: id('o_'),
      code: 'SGA-' + Date.now().toString(36).toUpperCase().slice(-6),
      userEmail: user.email, userName: user.name, plan,
      courseId: course?.id || null, courseTitle: course?.title || null,
      amountUsd, amountCop: Math.round(amountUsd * (Number(settings.copRate) || 0)),
      reference: String(reference).trim().slice(0, 80),
      payerName: String(payerName).trim().slice(0, 120),
      proofKey: null, status: 'pending', note: '',
      method: 'breb', createdAt: new Date().toISOString(),
    };
    if (proof) order.proofKey = await saveFile('proofs', order.id, proof, [...IMAGES, 'application/pdf']);
    await putJSON('orders', order.id, order);
    return json(order, 201);
  }

  if (a === 'orders' && method === 'GET') {
    requireUser();
    const all = await listJSON('orders');
    return json(all.filter((o) => o.userEmail === auth.sub).sort((x, y) => y.createdAt.localeCompare(x.createdAt)));
  }

  // ----- progreso -----
  if (a === 'progress' && method === 'POST') {
    requireUser();
    const { courseId, lessonId, done } = await body();
    const course = await getJSON('courses', courseId || '');
    if (!course) throw new HttpError(404, 'Curso no encontrado');
    const user = auth.role === 'admin' ? null : await getUser(auth.sub);
    if (!canAccess(auth, user, course)) throw new HttpError(403, 'No tienes acceso a este curso');
    const key = auth.sub.toLowerCase();
    const prog = (await getJSON('progress', key)) || {};
    const set = new Set(prog[courseId] || []);
    done ? set.add(lessonId) : set.delete(lessonId);
    prog[courseId] = [...set];
    await putJSON('progress', key, prog);
    return json({ progress: prog[courseId] });
  }

  if (a === 'progress' && method === 'GET') {
    requireUser();
    return json((await getJSON('progress', auth.sub.toLowerCase())) || {});
  }

  // ----- admin -----
  if (a === 'admin') {
    requireAdmin();

    if (b === 'stats' && method === 'GET') {
      const [users, orders, courses, als] = await Promise.all([listJSON('users'), listJSON('orders'), listJSON('courses'), listaAlumnos()]);
      const approved = orders.filter((o) => o.status === 'approved');
      return json({
        users: users.length,
        activeSubs: users.filter((u) => activeSub(u)).length,
        premium: users.filter((u) => activeSub(u)?.plan === 'premium').length,
        pending: orders.filter((o) => o.status === 'pending').length,
        mentoria: als.reduce((n, x) => n + x.trabas.filter((t) => t.estado === 'abierta').length + x.pagos.filter((p) => p.estado === 'revision').length, 0),
        revenueUsd: approved.reduce((s, o) => s + (o.amountUsd || 0), 0),
        revenueCop: approved.reduce((s, o) => s + (o.amountCop || 0), 0),
        courses: courses.length,
        published: courses.filter((x) => x.published).length,
      });
    }

    if (b === 'upload' && method === 'POST') {
      const { dataUrl } = await body();
      const key = await saveFile('files', id('f_'), dataUrl, IMAGES);
      return json({ key, url: `/api/files/${encodeURIComponent(key)}` });
    }

    if (b === 'proofs' && c && method === 'GET') return serveFile('proofs', c);

    if (b === 'courses') {
      if (!c && method === 'GET') {
        const settings = await getSettings();
        const all = await listJSON('courses');
        return json(all.sort((x, y) => (x.order || 0) - (y.order || 0)).map((x) => courseSummary(x, settings)));
      }
      if (!c && method === 'POST') {
        const input = await body();
        const data = input.sample ? sampleCourse() : input;
        const course = normalizeCourse(data, { id: id('c_'), createdAt: new Date().toISOString() });
        course.slug = await uniqueSlug(course.title);
        await putJSON('courses', course.id, course);
        return json(course, 201);
      }
      const existing = c ? await getJSON('courses', c) : null;
      if (!existing) throw new HttpError(404, 'Curso no encontrado');
      if (method === 'GET') return json(existing);
      if (method === 'PUT') {
        const course = normalizeCourse(await body(), existing);
        course.slug = await uniqueSlug(course.title, course.id);
        await putJSON('courses', course.id, course);
        return json(course);
      }
      if (method === 'DELETE') {
        await del('courses', c);
        return json({ ok: true });
      }
    }

    if (b === 'orders') {
      if (!c && method === 'GET') {
        const all = await listJSON('orders');
        return json(all.sort((x, y) => y.createdAt.localeCompare(x.createdAt)));
      }
      const order = await getJSON('orders', c || '');
      if (!order) throw new HttpError(404, 'Orden no encontrada');
      if (method === 'POST' && (d === 'approve' || d === 'reject')) {
        if (order.status !== 'pending') throw new HttpError(400, 'Esta orden ya fue revisada');
        const { note } = await body().catch(() => ({}));
        if (d === 'approve') {
          const user = await getUser(order.userEmail);
          if (!user) throw new HttpError(404, 'El usuario ya no existe');
          applyGrant(user, order.plan, order.courseId);
          await saveUser(user);
        }
        order.status = d === 'approve' ? 'approved' : 'rejected';
        order.note = String(note || '').slice(0, 300);
        order.reviewedAt = new Date().toISOString();
        await putJSON('orders', order.id, order);
        return json(order);
      }
    }

    if (b === 'users') {
      if (!c && method === 'GET') {
        const [all, als, aj] = await Promise.all([listJSON('users'), listaAlumnos(), getAjustes()]);
        const fichas = new Map(als.filter((x) => x.activado || x.estado === 'invitado').map((x) => [x.email, {
          id: x.id, acceso: accesoDe(x, aj), hasta: x.cierre?.hasta || ultimoCiclo(x).hasta, termina: x.estado === 'cerrado' || !!x.salida,
        }]));
        const lista = all.map((u) => ({ ...cleanUser(u), mentoria: fichas.get(u.email) || null }));
        // Invitados a la mentoría que todavía no crean su cuenta
        const conCuenta = new Set(all.map((u) => u.email));
        for (const x of als) if (!conCuenta.has(x.email) && fichas.has(x.email)) lista.push({ email: x.email, name: x.nombre, phone: x.whatsapp, createdAt: x.creado, purchases: [], subscription: null, sinCuenta: true, mentoria: fichas.get(x.email) });
        return json(lista.sort((x, y) => y.createdAt.localeCompare(x.createdAt)));
      }
      // Invitar a los cursos: crea la cuenta si hace falta, da el acceso y avisa por correo
      if (c === 'invitar' && method === 'POST') {
        const d1 = await body();
        const em = String(d1.email || '').trim().toLowerCase();
        const nombre = String(d1.name || '').trim().slice(0, 80);
        if (!nombre) throw new HttpError(400, 'Escribe el nombre');
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) throw new HttpError(400, 'El correo no parece válido');
        if (em === adminCredentials().email) throw new HttpError(400, 'Ese es tu correo de administrador. Usa otro.');
        const nuevo = (await getUser(em)) || newUser({ email: em, name: nombre, phone: String(d1.phone || '').slice(0, 30), passHash: '' });
        const basic = d1.acceso === 'basic';
        const elegidos = basic ? [] : (await Promise.all([...new Set(Array.isArray(d1.courses) ? d1.courses.map(String) : [])].slice(0, 50).map((x) => getJSON('courses', x)))).filter(Boolean);
        if (!basic && !elegidos.length) throw new HttpError(400, 'Elige al menos un curso');
        const faltan = elegidos.filter((x) => !(nuevo.purchases || []).includes(x.id));
        if (basic ? activeSub(nuevo) : !faltan.length) throw new HttpError(409, basic ? 'Esta persona ya tiene Basic' : 'Esta persona ya tiene esos cursos');
        if (basic) applyGrant(nuevo, 'basic'); else faltan.forEach((x) => applyGrant(nuevo, 'course', x.id));
        if (!nuevo.passHash) nuevo.invitado = true;
        await saveUser(nuevo);
        // Si ya pagó, queda como venta aprobada para que sume en los ingresos
        if (d1.pago === 'pagado') {
          const st = await getSettings();
          const at = new Date().toISOString();
          for (const x of basic ? [null] : faltan) {
            const amountUsd = x ? Number(x.price) || st.prices.course : st.prices.basic;
            const o = {
              id: id('o_'), code: `SGA-${crypto.randomBytes(4).toString('hex').slice(0, 6).toUpperCase()}`, userEmail: em, userName: nuevo.name, plan: x ? 'course' : 'basic',
              courseId: x?.id || null, courseTitle: x?.title || null, amountUsd, amountCop: Math.round(amountUsd * (Number(st.copRate) || 0)),
              reference: 'Registrado por ti', payerName: nuevo.name, proofKey: null, status: 'approved', note: '', method: 'manual', createdAt: at, reviewedAt: at,
            };
            await putJSON('orders', o.id, o);
          }
        }
        return json({ correo: await invitarACursos(nuevo), nueva: !nuevo.passHash });
      }
      const user = await getUser(c || '');
      if (!user) throw new HttpError(404, 'Usuario no encontrado');
      if (d === 'reenviar' && method === 'POST') return json({ correo: await invitarACursos(user) });
      if (d === 'access' && method === 'POST') {
        const { action, courseId } = await body();
        if (action === 'course') {
          if (!(await getJSON('courses', courseId || ''))) throw new HttpError(400, 'Curso inválido');
          applyGrant(user, 'course', courseId);
        } else if (action === 'basic') {
          applyGrant(user, 'basic');
        } else if (action === 'revoke-sub') {
          user.subscription = null;
        } else if (action === 'revoke-course') {
          user.purchases = (user.purchases || []).filter((x) => x !== courseId);
        } else throw new HttpError(400, 'Acción inválida');
        await saveUser(user);
        return json(cleanUser(user));
      }
      if (method === 'DELETE') {
        await del('users', userKey(user.email));
        await del('progress', user.email);
        return json({ ok: true });
      }
    }

    if (b === 'settings') {
      if (method === 'GET') return json(await getSettings());
      if (method === 'PUT') {
        const input = await body();
        const cur = await getSettings();
        const str = (v, max = 300) => String(v ?? '').slice(0, max);
        const next = {
          ...cur,
          siteName: str(input.siteName, 60) || cur.siteName,
          tagline: str(input.tagline, 200),
          brebKey: str(input.brebKey, 80).trim(),
          brebKeyType: str(input.brebKeyType, 40),
          brebHolder: str(input.brebHolder, 120),
          brebBank: str(input.brebBank, 80),
          qr: str(input.qr, 500),
          copRate: Math.max(0, Number(input.copRate) || 0),
          prices: {
            course: Math.max(0, Number(input.prices?.course) || 0),
            basic: Math.max(0, Number(input.prices?.basic) || 0),
          },
          whatsapp: str(input.whatsapp, 30),
          supportEmail: str(input.supportEmail, 120),
          approvalHours: Math.max(1, Number(input.approvalHours) || 12),
        };
        await putJSON('settings', 'site', next);
        return json(next);
      }
    }
  }

  throw new HttpError(404, 'Ruta no encontrada');
}
