// npm test. Usa una carpeta temporal y personas ficticias; no toca datos reales ni envía correos.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'mentoria-'));
process.env.ACADEMY_LOCAL = '1';
process.env.ACADEMY_DATA_DIR = dir;
delete process.env.BREVO_API_KEY;
const { default: api } = await import('../netlify/functions/api.mjs');
const D = await import('../server/mentoria/datos.mjs');
const { store, listJSON } = await import('../server/store.mjs');
const { detectar } = await import('../server/entorno.mjs');
const { tic } = await import('../server/mentoria/reloj.mjs');

// Jueves 18 de marzo de 2027, 10:00 a. m. en Colombia
const J = Date.parse('2027-03-18T10:00:00-05:00');
globalThis.__ahora = J;
after(() => fs.rm(dir, { recursive: true, force: true }));

const call = async (ruta, { body, token, method } = {}) => {
  const r = await api(new Request(`http://localhost/api${ruta}`, { method: method || (body ? 'POST' : 'GET'), headers: { ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined }), { ip: String(Math.random()) });
  const tipo = r.headers.get('content-type') || '';
  return { s: r.status, d: tipo.includes('json') ? await r.json() : Buffer.from(await r.arrayBuffer()), tipo };
};
const bien = async (...a) => { const r = await call(...a); assert.ok(r.s < 300, `${a[0]}: ${r.s} ${JSON.stringify(r.d).slice(0, 200)}`); return r.d; };
const mal = async (st, ...a) => { const r = await call(...a); assert.equal(r.s, st, `${a[0]} dio ${r.s}: ${JSON.stringify(r.d).slice(0, 200)}`); return r.d; };
const correos = async () => (await listJSON('correos')).sort((a, b) => b.at.localeCompare(a.at));
const enlace = async (asunto) => /token=([\w-]+)/.exec((await correos()).find((c) => c.subject.includes(asunto)).text)[1];
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';

let admin, nat, bra, nid, bid;
const panel = (r, body) => bien(`/mentoria/panel${r}`, { token: admin, body });
const yo = (r = '', body, t = nat) => bien(`/mentoria/yo${r}`, { token: t, body });

before(async () => { admin = (await bien('/auth/login', { body: { email: 'admin@local.test', password: 'admin123' } })).token; });

test('invitación, activación y permisos', async () => {
  await panel('/ajustes', { disponibilidad: [{ dia: 6, desde: '08:00', hasta: '12:00' }, { dia: 2, desde: '18:00', hasta: '21:00' }], videollamada: 'ejemplo.com/sala' });
  nid = (await panel('/invitar', { nombre: 'Natalia Andrea', email: 'Natalia@ejemplo.com', desde: '2027-03-18', pago: 'cop' })).nuevo;
  bid = (await panel('/invitar', { nombre: 'Brayan Stiven', email: 'brayan@ejemplo.com', desde: '2027-03-18', pago: 'cortesia' })).nuevo;
  await mal(409, '/mentoria/panel/invitar', { token: admin, body: { nombre: 'N', email: 'natalia@ejemplo.com' } });
  const tb = await enlace('cupo');
  const lista = await correos();
  const tn = /token=([\w-]+)/.exec(lista.find((c) => c.to === 'natalia@ejemplo.com').text)[1];
  assert.notEqual(tb, undefined);
  assert.equal((await bien('/mentoria/invitacion', { body: { token: tn } })).nombre, 'Natalia Andrea');
  await mal(400, '/mentoria/activar', { body: { token: tn, password: 'corta', datos: true } });
  await mal(400, '/mentoria/activar', { body: { token: tn, password: 'clave-larga-1' } });
  nat = (await bien('/mentoria/activar', { body: { token: tn, password: 'clave-larga-1', datos: true } })).token;
  await mal(400, '/mentoria/activar', { body: { token: tn, password: 'clave-larga-1', datos: true } });
  const t2 = /token=([\w-]+)/.exec(lista.find((c) => c.to === 'brayan@ejemplo.com').text)[1];
  bra = (await bien('/mentoria/activar', { body: { token: t2, password: 'clave-larga-2', datos: true, trabas: true } })).token;
  await mal(401, '/mentoria/yo');
  await mal(403, '/mentoria/panel', { token: nat });
  await mal(403, '/mentoria/panel/ajustes', { token: nat, body: { precio: 1 } });
  await mal(403, '/mentoria/yo/checkin', { token: admin, body: { energia: 3 } });
  assert.equal((await bien('/me', { token: nat })).mentoria, true);
  const v = await yo();
  assert.equal('notas' in v || 'invitacion' in v || 'enviados' in v, false);
  assert.equal((await bien(`/mentoria/yo?como=${nid}`, { token: admin })).nombre, 'Natalia Andrea');
});

test('arranque, partida y agenda sin choques', async () => {
  await yo('/partida', { experiencia: 'nunca', tiempo: '5_10', herramientas: ['meta', 'ia'], capital: '300_1000', habilidades: { creativos: 2, copy: 2, campanas: 1, metricas: 1, landing: 1 } });
  const v = await yo('/arranque', { camino: 'servicio', horas: '6 a 8', hecho: true });
  assert.equal(v.partida.dims[0].id, 'experiencia');
  assert.equal(v.camino, 'Servicio');
  const e = await yo('/espacios?min=120');
  assert.deepEqual(e.espacios['2027-03-20'], ['08:00', '08:30', '09:00', '09:30', '10:00']);
  assert.equal('2027-04-20' in e.espacios, false, 'no se agenda fuera del mes pagado');
  const r = await yo('/sesion', { ini: '2027-03-20T09:00', min: 120 });
  assert.equal(r.horas.quedan, 2);
  await mal(409, '/mentoria/yo/sesion', { token: bra, body: { ini: '2027-03-20T10:00', min: 60 } });
  assert.deepEqual((await yo('/espacios?min=30', null, bra)).espacios['2027-03-20'], ['08:00', '11:30']);
  // Dos personas a la vez por el mismo espacio: solo una lo logra
  const [x, y] = await Promise.all([nat, bra].map((t) => call('/mentoria/yo/sesion', { token: t, body: { ini: '2027-03-27T08:00', min: 60 } })));
  assert.deepEqual([x.s, y.s].sort(), [200, 409]);
  if (x.s === 200) await yo(`/sesion/${x.d.sesion}/cancelar`, {}); else await yo(`/sesion/${y.d.sesion}/cancelar`, {}, bra);
  const m = await yo(`/sesion/${r.sesion}`, { ini: '2027-03-20T08:00', min: 120 });
  assert.equal(m.sesiones.find((s) => s.id === r.sesion).ini, '2027-03-20T08:00');
  assert.equal(m.horas.quedan, 2, 'mover no gasta horas');
  assert.equal(m.sesiones[0].enlace, '', 'el enlace no aparece antes de tiempo');
  globalThis.__ahora = Date.parse('2027-03-20T07:50:00-05:00');
  assert.equal((await yo()).sesiones[0].enlace, 'https://ejemplo.com/sala');
  globalThis.__ahora = J;
});

test('tareas, plan ajustado, trabas y respuesta', async () => {
  await panel(`/alumno/${nid}/tarea`, { plantilla: 'base-cinco', fecha: '2027-03-18' });
  await panel(`/alumno/${nid}/tarea`, { plantilla: 'base-videos', fecha: '2027-03-19' });
  let v = await yo();
  const t = v.tareas.find((x) => x.id === v.tareaHoy);
  assert.match(t.titulo, /5 personas/);
  await yo(`/tarea/${t.id}/paso`, { i: 0, v: true });
  const p = await yo(`/tarea/${t.id}/plan`, {});
  assert.equal(p.pasan.length, 1);
  v = await yo(`/tarea/${t.id}/plan`, { aplicar: true });
  assert.equal(v.tareas.find((x) => x.id === t.id).min, 15);
  assert.equal(v.tareas.find((x) => x.titulo.includes('3 videos')).fecha, '2027-03-26');
  assert.equal(v.tareas.length, 3);
  const r = await yo('/traba', { tareaId: t.id, motivo: 'entiendo', texto: 'Me pidieron precio por hora y no supe qué decir.', archivo: PNG, nombre: 'captura.png' });
  assert.equal((await panel('')).alumnos.find((a) => a.id === nid).semaforo.color, 'rojo');
  const arch = r.archivos[0];
  assert.equal((await call(`/mentoria/archivo/${nid}/${arch.key}`, { token: nat })).tipo, 'image/png');
  await mal(403, `/mentoria/archivo/${nid}/${arch.key}`, { token: bra });
  await panel(`/alumno/${nid}/responder`, { trabaId: r.traba, texto: 'Cobra el paquete, no la hora.', plan: { tipo: 'paso', paso: 'Di el precio del paquete' }, tema: 'Precio' });
  v = await yo();
  assert.equal(v.trabas.find((x) => x.id === r.traba).estado, 'respondida');
  assert.equal(v.tareas.find((x) => x.id === t.id).pasos.at(-1).t, 'Di el precio del paquete');
  assert.equal(v.avisos[0].t, 'Samuel respondió tu traba');
  await mal(400, `/mentoria/yo/tarea/${t.id}/entregar`, { token: nat, body: {} });
  v = await yo(`/tarea/${t.id}/entregar`, { archivo: PNG, nombre: 'x.png', aprendizaje: 'Dos me preguntaron el precio.' });
  assert.equal(v.tareas.find((x) => x.id === t.id).estado, 'entregada');
  await panel(`/alumno/${nid}/revisar`, { tareaId: t.id, ok: true, comentario: 'Bien.' });
  await mal(404, `/mentoria/yo/tarea/${t.id}/paso`, { token: bra, body: { i: 0, v: true } });
});

test('los 3 números', async () => {
  await yo('/negocio', { precio: '180.000', costo: '20.000', vende: 'un paquete mensual' });
  let v = await yo('/semana', { ini: '2027-03-10', ventas: 2, cobrado: '360.000', entregar: '40.000', pauta: '90.000' });
  assert.equal(v.techo, 160000);
  assert.deepEqual([v.semanas[0].ini, v.semanas[0].techo, v.semanas[0].costo, v.semanas[0].queda, v.semanas[0].veredicto], ['2027-03-08', 160000, 45000, 230000, 'mantener']);
  v = await yo('/semana', { ini: '2027-03-01', ventas: 0, cobrado: 0, entregar: 0, pauta: 200000 });
  assert.equal(v.semanas[0].veredicto, 'apagar');
  await mal(400, '/mentoria/yo/semana', { token: nat, body: { ini: '2027-03-29', ventas: 1 } });
});

test('registrar sesión crea resumen, tareas y meta', async () => {
  const s = (await panel('')).sesiones.find((x) => x.alumno === nid && x.estado === 'agendada');
  await panel(`/sesion/${s.id}/registrar`, { decision: 'Borrador', horas: '2' });
  assert.equal(JSON.stringify(await yo()).includes('Borrador'), false, 'el borrador no se le muestra');
  await mal(400, `/mentoria/panel/sesion/${s.id}/registrar`, { token: admin, body: { publicar: true, decision: 'x', horas: 2, grabacion: 'https://ejemplo.com/v' } });
  await panel(`/sesion/${s.id}/registrar`, { publicar: true, decision: 'Sube a $220.000', horas: '1,5', acuerdos: [{ t: 'Enviar renovación', quien: 'alumno', fecha: '2027-03-25' }, { t: 'Revisar guion', quien: 'samuel' }], meta: 'Que 5 de 6 renueven', metaTotal: 5 });
  const v = await yo();
  assert.equal(v.meta.total, 5);
  assert.equal(v.horas.usadas, 1.5);
  assert.equal(v.tareas.filter((t) => t.titulo === 'Enviar renovación').length, 1);
  await panel(`/sesion/${s.id}/registrar`, { publicar: true, decision: 'Corregido', horas: '1,5', acuerdos: [{ t: 'Enviar renovación', quien: 'alumno' }] });
  assert.equal((await yo()).tareas.filter((t) => t.titulo === 'Enviar renovación').length, 1, 'corregir no duplica tareas');
});

test('renovación, vencimiento, cierre y reporte', async () => {
  await yo('/pago', { archivo: PNG, nombre: 'c.png', meta: 'Renovar 5' });
  await mal(400, '/mentoria/yo/pago', { token: nat, body: { archivo: PNG } });
  const p = (await panel('')).alumnos.find((a) => a.id === nid).pagos.find((x) => x.estado === 'revision');
  await panel(`/alumno/${nid}/pago`, { pagoId: p.id, ok: true });
  await mal(400, `/mentoria/panel/alumno/${nid}/pago`, { token: admin, body: { pagoId: p.id, ok: true } });
  assert.equal((await yo()).hasta, '2027-05-18');
  // Brayan no renueva: tiene 3 días de gracia y después solo ve su reporte
  globalThis.__ahora = Date.parse('2027-04-20T10:00:00-05:00');
  assert.equal((await yo('', null, bra)).acceso, 'gracia');
  globalThis.__ahora = Date.parse('2027-04-22T10:00:00-05:00');
  assert.equal((await yo('', null, bra)).acceso, 'vencido');
  await mal(403, '/mentoria/yo/checkin', { token: bra, body: { energia: 3 } });
  assert.equal((await yo('/reporte', null, bra)).subarray(0, 5).toString(), '%PDF-');
  await panel(`/alumno/${nid}/cerrar`, { logro: 'Tiene 6 clientes 🎉', sigue: '1. Renovar\n2. Subir precio', ahora: true });
  assert.equal((await yo()).acceso, 'cerrado');
  await mal(403, '/mentoria/yo/semana', { token: nat, body: { ventas: 1 } });
  assert.equal((await yo('/reporte')).subarray(0, 5).toString(), '%PDF-');
  await panel(`/alumno/${nid}/reabrir`, {});
  globalThis.__ahora = J;
});

test('el reloj avisa una sola vez y guarda copia', async () => {
  globalThis.__ahora = Date.parse('2027-04-13T19:05:00-05:00');
  const s = async () => ({});
  const a = await tic(s);
  assert.ok(a.hecho.includes('copia diaria'));
  assert.ok(a.hecho.some((x) => x.startsWith('Brayan') && x.includes('renovar')));
  assert.ok(a.hecho.some((x) => x.includes('rojo')));
  const b = await tic(s);
  assert.deepEqual(b.hecho, []);
  assert.equal((await (await store('mentoria-copias')).list()).blobs.length, 1);
  globalThis.__ahora = J;
});

test('recuperar contraseña', async () => {
  await bien('/auth/recover', { body: { email: 'nadie@ejemplo.com' } });
  await bien('/auth/recover', { body: { email: 'natalia@ejemplo.com' } });
  const t = await enlace('contraseña nueva');
  await mal(400, '/auth/verify', { body: { token: t, password: 'x' } });
  await new Promise((r) => setTimeout(r, 5));
  const n = await bien('/auth/reset', { body: { token: t, password: 'otra-clave-1' } });
  await mal(400, '/auth/reset', { body: { token: t, password: 'otra-clave-2' } });
  await mal(401, '/me', { token: nat });
  await mal(401, '/mentoria/yo', { token: nat });
  await bien('/me', { token: n.token });
  await mal(401, '/auth/login', { body: { email: 'natalia@ejemplo.com', password: 'clave-larga-1' } });
});

test('alumnos ficticios y borrado', async () => {
  const p = await panel('/prueba', {});
  assert.equal(p.alumnos.filter((a) => /@ejemplo\.com$/.test(a.email)).length, 3);
  const n = p.alumnos.find((a) => a.nombre === 'Natalia Andrea');
  const { token } = await panel('/entrar', { alumno: n.id });
  assert.equal((await bien('/mentoria/yo', { token })).semanas.length, 4);
  await fs.writeFile(process.env.PDF_SALIDA || path.join(dir, 'r.pdf'), (await call('/mentoria/yo/reporte', { token })).d);
  await mal(400, `/mentoria/panel/alumno/${n.id}/borrar`, { token: admin, body: { confirmar: 'no' } });
  const q = await panel(`/alumno/${n.id}/borrar`, { confirmar: 'Natalia Andrea' });
  assert.equal(q.alumnos.some((a) => a.id === n.id) || q.sesiones.some((s) => s.alumno === n.id), false);
});

test('cambiar de plan desde Usuarios', async () => {
  const email = 'lucia@ejemplo.com';
  const plan = (body) => panel('/plan', { email, ...body });
  const ver = async () => (await bien('/admin/users', { token: admin })).find((u) => u.email === email);
  const reg = (await bien('/auth/register', { body: { name: 'Lucía', email, password: 'clave-paola-1' } })).token;
  await mal(403, '/mentoria/panel/plan', { token: reg, body: { email, plan: 'mentoria', pago: 'cortesia' } });
  await mal(404, '/mentoria/panel/plan', { token: admin, body: { email: 'nadie@ejemplo.com', plan: 'basic' } });
  // Basic: repetirlo no suma otro año
  await plan({ plan: 'basic' });
  const vence = (await ver()).subscription.expiresAt;
  await plan({ plan: 'basic' });
  assert.equal((await ver()).subscription.expiresAt, vence);
  // Basic a mentoría: invitación, y conserva su Basic
  assert.equal((await plan({ plan: 'mentoria', pago: 'cop' })).hecho, 'invitada');
  assert.equal((await ver()).mentoria.acceso, 'invitado');
  await mal(409, '/mentoria/panel/plan', { token: admin, body: { email, plan: 'mentoria', pago: 'cop' } });
  const vieja = await enlace('cupo');
  // Cancelar la invitación deja el enlace sin efecto y no abre la mentoría
  await plan({ plan: 'basic' });
  assert.equal((await ver()).mentoria, null);
  await mal(400, '/mentoria/activar', { body: { token: vieja, password: 'clave-larga-3', datos: true } });
  assert.equal((await bien('/me', { token: reg })).mentoria, false);
  globalThis.__ahora += 1000;
  await plan({ plan: 'mentoria', pago: 'usd' });
  const t = (await bien('/mentoria/activar', { body: { token: await enlace('cupo'), password: 'clave-larga-3', datos: true } })).token;
  let u = await ver();
  assert.equal(u.mentoria.acceso, 'activo');
  assert.equal(u.subscription.expiresAt, vence);
  // Sale al terminar el mes y se arrepiente: no paga otra vez
  await plan({ plan: 'basic', cuando: 'fin' });
  u = await ver();
  assert.deepEqual([u.mentoria.acceso, u.mentoria.termina], ['activo', true]);
  const pagos = async () => (await D.getAlumno(u.mentoria.id)).pagos.length;
  assert.equal((await plan({ plan: 'mentoria', pago: 'cop' })).hecho, 'reabierta');
  assert.equal(await pagos(), 1);
  // Sale ya a solo cursos: pierde ambos accesos y al volver conserva su historial
  await plan({ plan: 'cursos', cuando: 'ahora' });
  u = await ver();
  assert.deepEqual([u.mentoria.acceso, u.subscription], ['cerrado', null]);
  const me = await bien('/me', { token: t });
  assert.deepEqual([me.mentoria, me.mentoriaVigente], [true, false]);
  assert.equal((await plan({ plan: 'mentoria', pago: 'cortesia' })).hecho, 'activada');
  assert.equal((await ver()).mentoria.acceso, 'activo');
  assert.equal(await pagos(), 2);
});

test('invitar a los cursos', async () => {
  const email = 'sofia@ejemplo.com';
  const inv = (x) => ({ token: admin, body: { name: 'Sofía', email, ...x } });
  const curso = await bien('/admin/courses', { token: admin, body: { sample: true } });
  await mal(400, '/admin/users/invitar', inv({ courses: [] }));
  await mal(403, '/admin/users/invitar', { token: nat, body: { name: 'S', email, acceso: 'basic' } });
  assert.deepEqual(await bien('/admin/users/invitar', inv({ courses: [curso.id], pago: 'pagado' })), { correo: true, nueva: true });
  await mal(409, '/admin/users/invitar', inv({ courses: [curso.id] }));
  await mal(401, '/auth/login', { body: { email, password: '' } });
  const ver = async () => (await bien('/admin/users', { token: admin })).find((u) => u.email === email);
  assert.deepEqual([(await ver()).invitado, (await ver()).purchases], [true, [curso.id]]);
  const ventas = (await bien('/admin/orders', { token: admin })).filter((o) => o.userEmail === email);
  assert.deepEqual([ventas.length, ventas[0].status], [1, 'approved']);
  const t = (await bien('/auth/reset', { body: { token: await enlace('Ya tienes acceso'), password: 'clave-sofia-1' } })).token;
  assert.equal((await ver()).invitado, undefined);
  assert.deepEqual((await bien('/me', { token: t })).purchases, [curso.id]);
  // Con cuenta: suma Basic por cortesía sin pedir contraseña ni contar venta
  assert.deepEqual(await bien('/admin/users/invitar', inv({ acceso: 'basic', pago: 'cortesia' })), { correo: true, nueva: false });
  assert.equal((await ver()).subscription.plan, 'basic');
  assert.equal((await bien('/admin/orders', { token: admin })).filter((o) => o.userEmail === email).length, 1);
});

test('una versión de prueba nunca toca los datos en vivo', async () => {
  const u = (h) => new Request(`https://${h}/api/health`);
  detectar(u('mi-mentoria--academy-sg.netlify.app'), {});
  assert.equal((await listJSON('users')).length, 0);
  detectar(u('academy.samuelgonzalez.org'), { deploy: { context: 'branch-deploy' } });
  assert.equal((await D.listaAlumnos()).length, 0);
  detectar(u('academy.samuelgonzalez.org'), {});
  assert.ok((await listJSON('users')).length > 0);
  detectar(u('academy-sg.netlify.app'), { deploy: { context: 'production' } });
  assert.ok((await D.listaAlumnos()).length > 0);
});
