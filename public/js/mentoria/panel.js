// Panel de mentoría: lo que ve y hace Samuel.
import { api, session, protectedFile } from '../api.js';
import { go, logout } from '../app.js';
import * as K from './kit.js';
import { pintar, HAZ, lateral, inferior, temaBtn } from './base.js';

const { esc, k, h1, h2, p, sm, lab, num, st, fx, fw, gr, card, hero, chip, bar, btn, row, rows, plano, field, opt, tick, sw, err, plata, may, ic, corta, larga, hora, cuando, trabajar, formulario } = K;
const B = '/panel';
let D = null;
let raiz = null;
let repintar = () => {};

const SEM = { rojo: 'bad', amarillo: 'warn', verde: 'ok', gris: 'mu' };
const alumno = (i) => D.alumnos.find((a) => a.id === i);
const sesion = (i) => D.sesiones.find((s) => s.id === i);
const etapa = (n) => D.etapas.find((e) => e.n === n) || D.etapas[0];
const uno = (a) => esc(a.nombre.split(' ')[0]);
const vigentes = () => D.alumnos.filter((a) => a.cupo);
const proximas = () => D.sesiones.filter((s) => s.estado === 'agendada' && s.ini >= `${D.hoy}T${D.hora}`);
const porCerrar = () => D.sesiones.filter((s) => s.estado === 'agendada' && s.ini < `${D.hoy}T${D.hora}`);
const abiertas = () => D.alumnos.flatMap((a) => a.trabas.filter((t) => t.estado === 'abierta').map((t) => ({ a, t }))).sort((x, y) => (x.t.vence || '9').localeCompare(y.t.vence || '9'));
const pagosRev = () => D.alumnos.flatMap((a) => a.pagos.filter((x) => x.estado === 'revision').map((x) => ({ a, x })));
const tareasAb = (a) => a.tareas.filter((t) => ['pendiente', 'ajuste'].includes(t.estado)).sort((x, y) => x.fecha.localeCompare(y.fecha));
const vence = (t) => { if (!t.vence) return 'La ves en la sesión'; const f = K.local(t.vence); return f < `${D.hoy}T${D.hora}` ? 'Tu plazo ya venció' : `Tu plazo vence ${K.relativa(f.slice(0, 10), D.hoy).toLowerCase()}, ${hora(f.slice(11))}`; };
const motivo = (t) => t.tema || D.motivos[t.motivo] || t.motivo;

async function mandar(ruta, body = {}) { const r = await api(`/mentoria/panel${ruta}`, { method: 'POST', body }); if (r.alumnos) D = r; return r; }
const hacer = (b, ruta, body, fin) => trabajar(b, async () => {
  const r = await mandar(ruta, typeof body === 'function' ? await body() : body);
  if (typeof fin === 'function') fin(r); else { K.toast(typeof fin === 'object' ? fin.t : 'Guardado', 'ok'); if (fin?.a) go(fin.a); else repintar(); }
  return r;
}, b?.closest('dialog') || raiz);
// Un diálogo con formulario que guarda y se cierra
const editar = (html, ruta, armar, aviso) => K.dialogo(`${html}${err()}${btn('Guardar', null, { submit: true })}${btn('Cancelar', 'cerrar', { c: 'txt' })}`, (d, cerrar) => {
  d.querySelector('form').addEventListener('submit', (e) => { e.preventDefault(); const f = e.target; hacer(f.querySelector('[type=submit]'), ruta, () => (armar ? armar(formulario(f)) : formulario(f)), () => { cerrar(); K.toast(aviso || 'Guardado', 'ok'); repintar(); }); });
});
const form = (x, n = 'enviar') => `<form class="m-form m-st" style="gap:18px" data-enviar="${n}" novalidate>${x}</form>`;
const stat = (l, v, s, c) => card(p(l, 'm-md m-fu'), num(v, 34, c), p(s, 'm-md'));
const lk = (t, h) => `<a class="m-ir" href="#${h}">${t}${ic('right', 16)}</a>`;
const acc = (t, a, d) => `<button type="button" class="m-ir" data-a="${a}"${Object.entries(d || {}).map(([x, y]) => ` data-${x}="${esc(y)}"`).join('')}>${t}</button>`;
const two = (a, b) => `<div class="m-two"><div>${a}</div><div>${b}</div></div>`;
const tabla = (cols, f) => `<div class="m-tabla"><table><thead><tr>${cols.map((c) => `<th scope="col">${c}</th>`).join('')}</tr></thead><tbody>${f.map((r) => `<tr>${r.map((c, i) => (i ? `<td>${c}</td>` : `<th scope="row">${c}</th>`)).join('')}</tr>`).join('')}</tbody></table></div>`;
const cab = (t, s = '', der = '', atras) => `<header class="m-cab"><div>${atras ? `<a class="m-volver" href="#${atras[0]}">${ic('back', 18)}${atras[1]}</a>` : ''}${h1(t)}${s ? p(s) : ''}</div><div class="m-fx m-wrap">${der}<span class="m-solo-pc">${temaBtn(true)}</span></div></header>`;
const auto = (t, a, o = {}) => btn(t, a, { auto: true, ...o });

function pantalla(el, activo, cuerpo, acciones = {}, listo) {
  const nt = abiertas().length; const np = pagosRev().length;
  const items = [['Alumnos', B, 'users'], ['Agenda', `${B}/agenda`, 'cal', porCerrar().length || ''], ['Plantillas', `${B}/plantillas`, 'list'], ['Trabas', `${B}/trabas`, 'quote', nt || ''], ['Pagos y cupos', `${B}/pagos`, 'card', np || ''], ['Ajustes', `${B}/ajustes`, 'gear']];
  const pie = `${D.prueba ? `<a href="#${B}/correos">${ic('mail', 18)}Correos de prueba</a>` : `<a href="#${B}/correos">${ic('mail', 18)}Correos enviados</a>`}<a href="#/admin">${ic('back', 18)}Volver a SG Administrador</a><button type="button" data-a="fuera">${ic('out', 18)}Cerrar sesión</button>`;
  pintar(el, `<div class="mm m-desk">${lateral('Panel de mentoría', items, activo, pie)}<div class="m-cuerpo">${HAZ}${D.prueba ? '<div class="m-aviso">Versión de prueba. Los datos son aparte y los correos no salen.</div>' : ''}<header class="m-head vuelve m-solo-cel" style="max-width:none"><a class="m-ico" href="#/admin" aria-label="Volver a SG Administrador" title="Volver a SG Administrador">${ic('back', 21)}</a><strong>Panel de mentoría</strong>${temaBtn()}</header><div class="m-panel">${cuerpo}</div>${inferior([['Alumnos', B, 'users'], ['Agenda', `${B}/agenda`, 'cal'], ['Trabas', `${B}/trabas`, 'quote'], ['Tareas', `${B}/plantillas`, 'list'], ['Pagos', `${B}/pagos`, 'card'], ['Ajustes', `${B}/ajustes`, 'gear']], { Plantillas: 'Tareas', 'Pagos y cupos': 'Pagos' }[activo] || activo, 'panel')}</div></div>`, { fuera: logout, ...acciones }, (r) => { raiz = r; listo?.(r); });
}
const V = {};

// ---------- Alumnos ----------
// Lo que Samuel ve primero, aquí y en el Inicio de SG Administrador
function resumen() {
  const vig = vigentes();
  const ab = abiertas(); const px = proximas(); const lun = K.lunes(D.hoy);
  const sem = px.filter((s) => s.ini.slice(0, 10) <= K.sumar(lun, 6)); const pg = pagosRev(); const pc = porCerrar();
  const orden = { rojo: 0, amarillo: 1, verde: 2, gris: 3 };
  const orden2 = [...D.alumnos].sort((a, b) => orden[a.semaforo.color] - orden[b.semaforo.color]);
  const nec = new Set([...ab.map((x) => x.a.id), ...vig.filter((a) => a.semaforo.color === 'rojo').map((a) => a.id)]).size;
  const dadas = vig.reduce((t, a) => t + a.horas.usadas, 0); const tot = vig.reduce((t, a) => t + a.horas.total, 0);
  return {
    titulo: nec ? `${nec === 1 ? 'Una persona te necesita' : `${nec} personas te necesitan`} hoy` : 'Hoy nadie está esperando por ti',
    urgente: ab.slice(0, 3).map(({ a, t }) => hero(fw(chip('Pidió ayuda', 'bad'), p(`${vence(t)}.`, 'm-md')), fw(`<div class="crece m-st" style="flex-basis:300px;gap:6px">${h2(`${esc(a.nombre)}: «${esc(t.mensajes.findLast((m) => m.de === 'alumno')?.t.slice(0, 140) || '')}»`, 21)}${p(`Etapa ${t.etapa}, ${etapa(t.etapa).nombre}.${t.tarea ? ` Tarea: ${esc(t.tarea)}.` : ''}`)}</div>`, auto('Responder', `${B}/traba/${a.id}/${t.id}`)))).join('')
    + (pc.length ? rows(...pc.map((s) => row('video', `Falta cerrar la sesión con ${esc(s.nombre)}`, may(cuando(s.ini)), { a: `${B}/sesion/${s.id}/registrar` }))) : ''),
    cifras: `<div class="m-auto">${stat('Cupos ocupados', `${vig.length} de ${D.ajustes.cupos}`, `${Math.max(0, D.ajustes.cupos - vig.length)} disponibles`)}${stat('Sesiones esta semana', sem.length, sem.length ? sem.slice(0, 3).map((s) => may(K.DIAS[K.diaDe(s.ini.slice(0, 10))])).join(', ') : 'Ninguna por dar')}${stat('Horas del mes', `${K.dec(dadas)} de ${K.dec(tot)}`, `Quedan ${K.dec(tot - dadas)} por agendar`)}${stat('Pagos por revisar', pg.length, pg.length ? esc(pg.map((x) => x.a.nombre.split(' ')[0]).join(', ')) : 'Al día', pg.length ? 'warn' : '')}</div>`,
    tabla: orden2.length ? `<div class="m-solo-pc">${tabla(['Alumno', 'Estado', 'Etapa', 'Última actividad', 'Próxima sesión', 'Horas del mes', ''], orden2.map((a) => {
      const s = px.find((x) => x.alumno === a.id);
      return [esc(a.nombre), chip(a.semaforo.texto, SEM[a.semaforo.color]), `${a.etapaActual}, ${etapa(a.etapaActual).nombre}`, a.actividad ? K.relativa(K.local(a.actividad).slice(0, 10), D.hoy) : 'Sin entrar', s ? may(cuando(s.ini)) : 'Sin agendar', `${K.dec(a.horas.usadas)} de ${K.dec(a.horas.total)}`, lk('Abrir', `${B}/alumno/${a.id}`)];
    }))}</div><div class="m-solo-cel">${rows(...orden2.map((a) => row(null, esc(a.nombre), `Etapa ${a.etapaActual}. ${px.find((x) => x.alumno === a.id) ? may(cuando(px.find((x) => x.alumno === a.id).ini)) : 'Sin sesión agendada'}`, { a: `${B}/alumno/${a.id}`, der: chip(a.semaforo.texto, SEM[a.semaforo.color]) })))}</div>` : '',
  };
}
export function resumenMentoria(datos) { D = datos; return resumen(); }

V.inicio = (el) => {
  const vig = vigentes();
  const invitar = auto('Invitar alumno', `${B}/invitar`, { i: 'plus' });
  if (!D.alumnos.length) {
    return pantalla(el, 'Alumnos', cab('Todo listo para tu primer alumno', `Tienes ${D.ajustes.cupos} cupos abiertos. Esto es lo que conviene dejar preparado.`, invitar)
      + two(card(h2('Antes de abrir'), plano(row('cal', 'Abre tus horarios', D.ajustes.disponibilidad.length ? 'Listo' : 'Define cuándo das sesiones', { a: `${B}/agenda` }), row('list', 'Revisa las plantillas', 'Hay 24 para empezar, dos o más por etapa', { a: `${B}/plantillas` }), row('gear', 'Confirma tus reglas', 'Precio, plazo de respuesta y datos', { a: `${B}/ajustes` }), D.prueba && row('eye', 'Recorre la app con alumnos ficticios', 'Crea a Natalia, Brayan y Paola', { a: 'prueba' }))), hero(h2('¿Cómo llega un alumno aquí?'), ...['Hace el diagnóstico gratuito', 'Hablan y confirmas que le sirve', 'Paga el mes por Bre-B', 'Lo invitas y activa su cuenta'].map((t, i) => fx(num(i + 1, 20, 'key'), p(t))))), { prueba });
  }
  const r = resumen();
  return pantalla(el, 'Alumnos', cab(r.titulo, `${may(larga(D.hoy))}.`, invitar) + r.urgente + r.cifras + r.tabla
    + sm(`Amarillo: ${D.ajustes.amarillo} días sin actividad. Rojo: pidió ayuda o lleva ${D.ajustes.rojo} días quieto. Los plazos se cambian en Ajustes.`)
    + (D.prueba ? fw(auto('Volver a crear los alumnos ficticios', 'prueba', { c: 'sec', peq: true }), auto('Correr los avisos de la hora', 'reloj', { c: 'sec', peq: true })) : ''), { prueba, reloj: (b) => hacer(b, '/reloj', { forzar: true }, (r) => { K.toast(r.reloj.hecho.length ? `Listo: ${r.reloj.hecho.length} avisos` : 'No había nada por avisar', 'ok'); repintar(); }) });
};
const prueba = (b) => hacer(b, '/prueba', {}, { t: 'Alumnos ficticios listos' });

const conAlumno = (fn) => (el, [i, ...r]) => { const a = alumno(i); if (!a) { K.toast('No encontré a ese alumno', 'err'); return go(B); } return fn(el, a, ...r); };
const rutaA = (a, x = '') => `${B}/alumno/${a.id}${x}`;
async function abrir(x) { const w = window.open('', '_blank'); try { const f = await protectedFile(`/mentoria/archivo/${x.dataset.al}/${encodeURIComponent(x.dataset.key)}`); if (w) w.location = f.url; else K.descargar(f.url, 'archivo'); } catch (e) { w?.close(); throw e; } }
const frase = (a) => (a.negocio.vende ? `Vende ${esc(a.negocio.vende.charAt(0).toLowerCase() + a.negocio.vende.slice(1))}${a.negocio.quien ? ` a ${esc(a.negocio.quien)}` : ''}.` : 'Aún no escribe su negocio.');

V.ficha = conAlumno((el, a) => {
  const w = a.semanas.at(-1); const px = proximas().find((s) => s.alumno === a.id); const tk = tareasAb(a); const ent = a.tareas.filter((t) => t.estado === 'entregada'); const e = etapa(a.etapaActual); const te = a.tareas.filter((t) => t.etapa === a.etapaActual);
  const acciones = {
    abrir,
    invitacion: (b) => hacer(b, `/alumno/${a.id}/invitacion`, {}, (r) => { K.toast(r.correo ? 'Invitación enviada' : 'No se pudo enviar el correo', r.correo ? 'ok' : 'err'); repintar(); }),
    notas: (b) => hacer(b, `/alumno/${a.id}/notas`, () => formulario(raiz.querySelector('[data-enviar=notas]'))),
    lectura: () => editar(h2('Lectura de sus números', 21) + field('Qué ves y qué decides', 't', { area: 4, ph: 'El anuncio del antes y después trae las ventas. El otro se apaga.' }), `/alumno/${a.id}/lectura`, null, 'Ya la puede leer'),
    recurso: () => editar(h2('Dejarle un recurso', 21) + field('Título', 'titulo') + field('Enlace', 'url', { ph: 'https://' }) + field('O un texto para copiar', 'texto', { area: 4 }) + field('Nota corta (opcional)', 'sub'), `/alumno/${a.id}/recurso`),
    'quitar-recurso': (b) => hacer(b, `/alumno/${a.id}/recurso`, { quitar: b.dataset.id }),
    partida: () => { const d = Object.fromEntries((a.partida?.dims || []).map((x) => [x.id, x.v])); editar(h2('Punto de partida', 21) + p('Copia los puntajes de su Diagnóstico para Vender en Internet. De 0 a 100.') + [['experiencia', 'Experiencia comercial'], ['tiempo', 'Tiempo disponible'], ['herramientas', 'Herramientas'], ['capital', 'Capital'], ['capacidades', 'Capacidades digitales']].map(([x, t]) => field(t, x, { t: 'number', v: d[x] ?? '' })).join(''), `/alumno/${a.id}/partida`, (f) => ({ puntajes: f })); },
    entrar: (b) => trabajar(b, async () => { const r = await api('/mentoria/panel/entrar', { method: 'POST', body: { alumno: a.id } }); session.token = r.token; location.hash = '/mentoria'; location.reload(); }, raiz),
    sesion: () => editar(h2('Agendar por tu cuenta', 21) + p('No revisa horarios abiertos ni horas disponibles.') + field('Día', 'f', { t: 'date', v: D.hoy }) + field('Hora', 'h', { t: 'time', v: '09:00' }) + field('Duración', 'min', { t: [[30, '30 minutos'], [60, '1 hora'], [90, '1,5 horas'], [120, '2 horas']], v: 60 }), '/sesion', (f) => ({ alumno: a.id, ini: `${f.f}T${f.h}`, min: Number(f.min) }), 'Sesión agendada'),
    reabrir: async (b) => { if (await K.confirmar('¿Reabrir la mentoría?', 'Vuelve a tener acceso hasta el fin de su mes pagado.', 'Reabrir')) hacer(b, `/alumno/${a.id}/reabrir`); },
    borrar: () => editar(h2('Borrar todos sus datos', 21) + p(`Se borran su ficha, archivos y sesiones. No se puede recuperar, salvo por las copias diarias de los últimos 30 días. Su cuenta y cursos de SG Academy quedan igual.`) + field(`Escribe ${esc(a.nombre)} para confirmar`, 'confirmar'), `/alumno/${a.id}/borrar`, null, 'Datos borrados'),
    pdf: (b) => trabajar(b, async () => { const f = await protectedFile(`/mentoria/panel/reporte/${a.id}`); K.descargar(f.url, 'reporte-mentoria.pdf'); }, raiz),
  };
  if (a.estado === 'invitado') return pantalla(el, 'Alumnos', cab(esc(a.nombre), `${esc(a.email)}. Todavía no activa su cuenta.`, auto('Enviar otra invitación', 'invitacion', { i: 'mail' }), [B, 'Alumnos']) + two(card(h2('Mientras tanto'), p('Puedes dejar listas su meta y sus primeras tareas. Las verá al entrar.'), auto('Editar plan', rutaA(a, '/plan'), { c: 'sec' })), card(h2('Cupo'), p(`Su mes va del ${corta(a.ciclos[0].desde)} al ${corta(a.ciclos[0].hasta)}.`), btn('Quitar invitación y liberar cupo', 'borrar', { c: 'bad', peq: true }))) + err(), acciones);
  const ce = a.checkins.slice(-6);
  return pantalla(el, 'Alumnos', cab(esc(a.nombre), `${frase(a)}${a.caminoTexto ? ` Camino: ${a.caminoTexto.toLowerCase()}.` : ''}`, (px ? auto('Preparar sesión', `${B}/sesion/${px.id}`) : auto('Agendar sesión', 'sesion')) + auto('Editar plan', rutaA(a, '/plan'), { c: 'sec' }), [B, 'Alumnos'])
    + fw(chip(a.semaforo.texto, SEM[a.semaforo.color]), a.salida ? chip(`Termina el ${corta(a.hasta)}`, 'mu') : '', a.pideBorrar ? chip('Pidió borrar sus datos', 'bad') : '', `<a class="m-ir" href="#/mentoria?como=${a.id}">Ver su app${ic('eye', 16)}</a>`, D.prueba && /@ejemplo\.com$/.test(a.email) ? acc('Entrar como alumno', 'entrar') : '') + err()
    + `<div class="m-auto">${stat('Etapa', a.etapaActual, `${e.nombre}${te.length ? `, ${te.filter((t) => t.entrega && t.estado !== 'ajuste').length} de ${te.length} tareas` : ''}`)}${a.meta ? stat('Meta', a.meta.total ? `${K.miles(a.meta.actual)} de ${K.miles(a.meta.total)}` : 'En curso', esc(a.meta.texto)) : stat('Meta', 'Sin definir', 'Se define en el plan')}${w ? stat('Lo que queda', plata(w.queda), `Semana del ${K.semanaDe(w.ini)}`, w.queda < 0 ? 'warn' : '') : stat('Lo que queda', 'Sin datos', 'No ha cargado semanas')}${stat('Horas del mes', `${K.dec(a.horas.usadas)} de ${K.dec(a.horas.total)}`, px ? `Próxima: ${cuando(px.ini)}` : 'Sin próxima sesión')}</div>`
    + two(
      (a.trabas.some((t) => t.estado === 'abierta') ? hero(h2('Está esperando tu respuesta'), ...a.trabas.filter((t) => t.estado === 'abierta').map((t) => fw(`<p style="flex:1 1 240px">«${esc(t.mensajes.findLast((m) => m.de === 'alumno').t.slice(0, 160))}»</p>`, auto('Responder', `${B}/traba/${a.id}/${t.id}`, { peq: true })))) : '')
      + card(h2('Tareas'), plano(...ent.map((t) => row('check', esc(t.titulo), `Entregada el ${corta(K.local(t.entrega.at))}`, { der: `<span class="m-ir">Revisar</span>`, a: rutaA(a, `/entrega/${t.id}`) })), ...tk.slice(0, 5).map((t, i) => row(null, esc(t.titulo), `${may(K.relativa(t.fecha, D.hoy).toLowerCase())}${t.pasos.length ? `. Lleva ${t.pasos.filter((x) => x.done).length} de ${t.pasos.length} pasos` : ''}`, { der: chip(t.estado === 'ajuste' ? 'Con ajuste' : t.fecha < D.hoy ? 'Atrasada' : i ? 'Sigue' : 'En curso', t.fecha < D.hoy ? 'warn' : i ? 'mu' : '') })), !ent.length && !tk.length ? p('No tiene tareas. Asígnale una desde su plan.', 'm-md') : ''))
      + (a.semanas.length ? card(fx(`<h2 class="crece">Lo que quedó, por semana</h2>`, acc('Escribir lectura', 'lectura')), K.barras(a.semanas), w.costo !== null && w.techo > 0 ? K.techo(w.costo, w.techo) : '', a.lecturas[0] ? p(`Tu última lectura: ${esc(a.lecturas[0].t)}`, 'm-md') : '') : '')
      + card(h2('Trabas'), a.trabas.length ? plano(...a.trabas.slice(0, 6).map((t) => row('msg', t.mensajes[0].de === 'app' ? esc(t.mensajes[0].t) : `«${esc(t.mensajes[0].t.slice(0, 110))}»`, `${esc(motivo(t))}, ${corta(K.local(t.at))}`, { der: chip({ abierta: 'Abierta', respondida: 'Respondida', resuelta: 'Resuelta' }[t.estado], { abierta: 'bad', respondida: 'ok', resuelta: 'mu' }[t.estado]), a: `${B}/traba/${a.id}/${t.id}` }))) : p('Todavía no se ha trabado.', 'm-md')),
      card(fx('<h2 class="crece">Punto de partida</h2>', acc(a.partida ? 'Cambiar' : 'Escribir', 'partida')), a.partida ? fx(num(a.partida.total, 40), p(`de 100. Lo que más frenaba: ${a.partida.dims[0].n.toLowerCase()}, ${a.partida.dims[0].v}.`, 'm-md')) : p('Lo responde al entrar, o puedes copiar aquí el puntaje de su diagnóstico.', 'm-md'))
      + card(h2('Check-ins'), ce.length ? fx(...ce.map((c) => `<div class="m-st" style="align-items:center;gap:2px;flex:1">${num(c.energia, 20, 'ac')}${sm(`${Number(c.fecha.slice(8))} ${K.mes(c.fecha).slice(0, 3)}`)}</div>`)) + sm('Energía del 1 al 5.') + (ce.at(-1).nota ? p(`«${esc(ce.at(-1).nota)}»`, 'm-md') : '') : p('Aún no ha hecho ninguno.', 'm-md'))
      + card(h2('Notas privadas'), form(field('Solo las ves tú', 'notas', { area: 4, v: a.notas }) + btn('Guardar notas', null, { submit: true, c: 'sec', peq: true }), 'notas'))
      + card(fx('<h2 class="crece">Recursos</h2>', acc('Agregar', 'recurso')), a.recursos.length ? plano(...a.recursos.map((r) => row(r.url ? 'link' : 'file', esc(r.titulo), esc(r.sub || ''), { der: `<button type="button" class="m-ico" data-a="quitar-recurso" data-id="${r.id}" aria-label="Quitar">${ic('x', 18)}</button>` }))) : p('Enlaces o textos que quieras dejarle.', 'm-md'), a.archivos.length ? plano(...a.archivos.slice(0, 6).map((f) => row('file', esc(f.nombre), esc(f.origen || ''), { a: 'abrir', d: { al: a.id, key: f.key } }))) : '')
      + card(h2('Cuenta'), plano(row(null, `Mes ${a.horas.mes} de mentoría`, `${a.salida ? 'Termina' : 'Se renueva'} el ${corta(a.hasta)}`), row(null, 'Permisos', `Grabar ${a.permisos.grabar ? 'sí' : 'no'}, usar trabas ${a.permisos.trabas ? 'sí' : 'no'}`), row('mail', esc(a.email), esc(a.whatsapp || '')), a.salida && row(null, 'Por qué se va', esc([a.salida.motivo, a.salida.nota].filter(Boolean).join('. ') || 'No lo dijo'))), btn('Descargar su reporte', 'pdf', { c: 'sec', peq: true, i: 'down' }), px ? btn('Agendar otra sesión', 'sesion', { c: 'sec', peq: true }) : '', a.estado === 'cerrado' ? btn('Reabrir mentoría', 'reabrir', { c: 'sec', peq: true }) : btn('Cerrar mentoría', rutaA(a, '/cerrar'), { c: 'bad', peq: true }), a.estado === 'cerrado' || a.pideBorrar || a.acceso === 'vencido' ? btn('Borrar sus datos', 'borrar', { c: 'bad', peq: true }) : ''),
    ), acciones);
});

V.entrega = conAlumno((el, a, i) => {
  const t = a.tareas.find((x) => x.id === i); if (!t?.entrega) return go(rutaA(a));
  const sig = tareasAb(a)[0]; const e = t.entrega;
  const env = (b, ok) => hacer(b, `/alumno/${a.id}/revisar`, () => { const f = formulario(raiz.querySelector('form')); if (!ok && !f.comentario.trim()) throw new Error('Cuéntale qué ajustar'); return { tareaId: t.id, ok, ...f }; }, { t: ok ? 'Entrega revisada' : 'Le pediste un ajuste', a: rutaA(a) });
  return pantalla(el, 'Alumnos', cab(esc(t.titulo), `${uno(a)} la entregó el ${corta(K.local(e.at))}.`, '', [rutaA(a), esc(a.nombre)])
    + two(card(h2('Lo que entregó'), e.archivo ? plano(row('file', esc(e.archivo.nombre), `${Math.max(1, Math.round(e.archivo.peso / 1024))} KB`, { a: 'abrir', d: { al: a.id, key: e.archivo.key } })) : '', e.enlace ? plano(row('link', 'Abrir el enlace', esc(e.enlace), { a: e.enlace })) : '', e.aprendizaje ? lab('Lo que aprendió') + `<p class="m-fu m-lineas" style="font-size:18px">${esc(e.aprendizaje)}</p>` : '')
      + card(h2('Tu comentario'), form(field('Mensaje', 'comentario', { area: 3, v: t.comentario, ph: 'Opcional si la das por buena' }) + err() + fw(auto('Marcar como revisada', null, { submit: true }), auto('Pedir un ajuste', 'ajuste', { c: 'sec' })))),
    card(h2('Se cerraba cuando'), p(esc(t.cierre || 'Sin criterio escrito.'))) + card(h2('Lo que sigue'), p(sig ? `${esc(sig.titulo)}. ${K.relativa(sig.fecha, D.hoy)}.` : 'No tiene más tareas en el plan.'), auto('Editar plan', rutaA(a, '/plan'), { c: 'sec', peq: true }))), { abrir, enviar: (b) => env(b, true), ajuste: (b) => env(b, false) });
});

// ---------- Plan ----------
const camposTarea = (t = {}, conFecha = true) => field('Título', 'titulo', { v: t.titulo || '' }) + field('Por qué va ahora', 'porque', { v: t.porque || '', area: 2 }) + field('Pasos, uno por renglón', 'pasos', { v: (t.pasos || []).map((x) => x.t ?? x).join('\n'), area: 5 }) + field('Está terminada cuando', 'cierre', { v: t.cierre || '', area: 2 })
  + gr(2, field('Etapa', 'etapa', { t: D.etapas.map((e) => [e.n, `${e.n}, ${e.nombre}`]), v: t.etapa || '00' }), conFecha ? field('Fecha', 'fecha', { t: 'date', v: t.fecha || D.hoy }) : field('Minutos', 'min', { t: 'number', v: t.min || 30 })) + gr(2, conFecha ? field('Minutos', 'min', { t: 'number', v: t.min || 30 }) : '', field('Minutos de la versión corta', 'minCorta', { t: 'number', v: t.minCorta || 15 }))
  + field('Versión corta, si no tuvo tiempo', 'corta', { v: t.corta || '', ph: 'Una acción de 15 minutos' }) + field('Ejemplo para mostrar (opcional)', 'ejemplo', { v: t.ejemplo?.texto || '', area: 3 }) + field('Qué tiene ese ejemplo, uno por renglón', 'puntos', { v: (t.ejemplo?.puntos || []).join('\n'), area: 2 });
const armarTarea = (f, viejos = []) => ({ ...f, min: Number(f.min) || 30, minCorta: Number(f.minCorta) || 15, pasos: f.pasos.split('\n').map((x) => x.trim()).filter(Boolean).map((t) => ({ t, done: !!viejos.find((v) => v.t === t)?.done })), ejemplo: f.ejemplo.trim() ? { texto: f.ejemplo, puntos: f.puntos.split('\n').map((x) => x.trim()).filter(Boolean) } : null });

V.plan = conAlumno((el, a) => {
  const l = K.lunes(D.hoy); const sem = [-7, 0, 7, 14].map((n) => K.sumar(l, n)); const e = etapa(a.etapaActual); const d = a.etapas[a.etapaActual] || {};
  const m2 = (x) => `${K.dec(x / 60)} h`;
  const col = (ini) => { const fin = K.sumar(ini, 6); const ts = a.tareas.filter((t) => (ini === l && !t.entrega ? t.fecha <= fin : t.fecha >= ini && t.fecha <= fin) && !(ini < l && !t.entrega)).sort((x, y) => x.fecha.localeCompare(y.fecha)); const ss = D.sesiones.filter((s) => s.alumno === a.id && s.estado !== 'cancelada' && s.ini.slice(0, 10) >= ini && s.ini.slice(0, 10) <= fin); return { ini, ts, ss, min: ts.reduce((x, t) => x + t.min, 0) + ss.reduce((x, s) => x + s.min, 0) }; };
  const cs = sem.map(col); const luego = a.tareas.filter((t) => !t.entrega && t.fecha > K.sumar(sem[3], 6));
  const bl = (t) => `<button type="button" class="m-bloque" data-a="tarea" data-id="${t.id}">${esc(t.titulo)}<span class="m-fx m-wrap" style="gap:6px">${chip(`${t.min} min`, 'mu')}${t.estado === 'revisada' ? chip('Lista', 'ok') : t.estado === 'entregada' ? chip('Por revisar', 'warn') : chip(t.fecha < D.hoy ? `Era para el ${corta(t.fecha)}` : K.relativa(t.fecha, D.hoy), t.fecha < D.hoy ? 'warn' : 'mu')}</span></button>`;
  const disp = { '3 a 5': 5, '6 a 8': 8, '9 a 12': 12, Más: 15 }[a.arranque.horas]; const hoyMin = cs[1].min;
  pantalla(el, 'Alumnos', cab(`Plan de ${uno(a)}`, `${a.meta ? `Meta: ${esc(a.meta.texto)}. ` : ''}${a.arranque.horas ? `Tiene de ${a.arranque.horas.toLowerCase()} horas por semana.`.replace('de más horas', 'más de 12 horas') : 'Aún no dice cuántas horas tiene.'}`, auto('Asignar tarea', 'asignar', { i: 'plus' }), [rutaA(a), esc(a.nombre)]) + err()
    + `<div class="m-auto" style="grid-template-columns:repeat(auto-fit,minmax(200px,1fr));align-items:start">${cs.map((c, i) => card(fx(`<h2 class="crece">${i === 1 ? 'Esta semana' : i === 0 ? 'La pasada' : K.semanaDe(c.ini)}</h2>`, num(m2(c.min), 14, 'mu')), ...c.ts.map(bl), ...c.ss.map((s) => `<a class="m-bloque" href="#${B}/sesion/${s.id}">Sesión contigo<span class="m-fx m-wrap" style="gap:6px">${chip(K.horas(s.min), 'mu')}${chip(may(K.DIAS[K.diaDe(s.ini.slice(0, 10))]))}</span></a>`), i ? btn('Agregar', 'asignar', { c: 'txt', peq: true, i: 'plus', d: { f: i === 1 ? D.hoy : c.ini } }) : c.ts.length + c.ss.length ? '' : sm('Sin actividad'))).join('')}</div>`
    + (luego.length ? card(h2('Más adelante'), ...luego.map(bl)) : '')
    + two(card(h2(`Etapa en curso: ${a.etapaActual}, ${e.nombre}`), form(field('Se cierra cuando', 'cierre', { v: d.cierre || e.cierre, area: 2 }) + gr(2, field('Lleva', 'actual', { t: 'number', v: d.actual || '' }), field('De un total de', 'total', { t: 'number', v: d.total || '', help: 'Opcional, para la barra' })) + fw(auto('Guardar', null, { submit: true, c: 'sec', peq: true }), auto('Cerrar esta etapa', 'cerrar-etapa', { peq: true, i: 'check' })), 'etapa'), plano(...D.etapas.map((x) => row(null, `${x.n}, ${x.nombre}`, a.etapas[x.n]?.cerrada ? `Cerrada el ${corta(a.etapas[x.n].cerrada)}` : '', { der: x.n === a.etapaActual ? chip('En curso') : a.etapas[x.n]?.cerrada ? acc('Reabrir', 'abrir-etapa', { n: x.n }) : acc('Pasar aquí', 'ir-etapa', { n: x.n }) })))),
      card(h2('Meta'), form(field('Una sola', 'texto', { v: a.meta?.texto || '', area: 2, ph: 'Llegar a 6 clientes con tu paquete mensual' }) + gr(2, field('Lleva', 'actual', { t: 'number', v: a.meta?.actual ?? '' }), field('Total', 'total', { t: 'number', v: a.meta?.total || '' })) + btn('Guardar meta', null, { submit: true, c: 'sec', peq: true }), 'meta')) + card(h2('Carga de la semana'), fx(num(m2(hoyMin), 30), p(disp ? `de ${a.arranque.horas.toLowerCase()} horas` : '', 'm-md')), disp ? bar((hoyMin / 60 / disp) * 100) : '', a.checkins.length ? sm(`Su última energía fue ${a.checkins.at(-1).energia} de 5.`) : '')), {
    etapa: (b) => hacer(b, `/alumno/${a.id}/etapa`, () => ({ n: a.etapaActual, ...formulario(raiz.querySelector('[data-enviar=etapa]')) })),
    meta: (b) => hacer(b, `/alumno/${a.id}/meta`, () => formulario(raiz.querySelector('[data-enviar=meta]'))),
    'cerrar-etapa': async (b) => { if (await K.confirmar(`¿Cerrar ${e.nombre}?`, `${uno(a)} recibe el aviso y pasa a la siguiente etapa.`, 'Cerrar etapa')) hacer(b, `/alumno/${a.id}/etapa`, { n: a.etapaActual, accion: 'cerrar' }, { t: 'Etapa cerrada' }); },
    'abrir-etapa': (b) => hacer(b, `/alumno/${a.id}/etapa`, { n: b.dataset.n, accion: 'abrir' }), 'ir-etapa': (b) => hacer(b, `/alumno/${a.id}/etapa`, { n: b.dataset.n, accion: 'actual' }),
    asignar: (b) => asignar(a, { fecha: b.dataset.f }),
    tarea: (b) => { const t = a.tareas.find((x) => x.id === b.dataset.id); if (t.estado === 'entregada') return go(rutaA(a, `/entrega/${t.id}`)); const dl = editar(h2('Editar tarea', 21) + camposTarea(t), `/alumno/${a.id}/editar-tarea`, (f) => ({ tareaId: t.id, tarea: armarTarea(f, t.pasos) })); dl.querySelector('form').insertAdjacentHTML('beforeend', btn('Quitar del plan', 'quitar', { c: 'bad', peq: true })); dl.querySelector('[data-a=quitar]').addEventListener('click', (e2) => hacer(e2.currentTarget, `/alumno/${a.id}/quitar-tarea`, { tareaId: t.id }, () => { dl.close(); K.toast('Tarea quitada', 'ok'); repintar(); })); return dl; },
  });
});
function asignar(a, { fecha, plantilla } = {}) {
  const cam = a.arranque.camino; const ls = D.plantillas.filter((t) => !t.caminos.length || !cam || cam === 'nose' || t.caminos.includes(cam)).sort((x, y) => (x.etapa === a.etapaActual ? -1 : 0) - (y.etapa === a.etapaActual ? -1 : 0) || x.etapa.localeCompare(y.etapa));
  const d = K.dialogo(`${h2(`Asignar tarea a ${uno(a)}`, 21)}${field('Empezar desde', 'pl', { t: [['', 'Una tarea nueva'], ...ls.map((t) => [t.id, `${t.etapa}. ${t.titulo}`])], v: plantilla || '' })}<div data-campos class="m-st" style="gap:16px"></div>${err()}${btn('Asignar', null, { submit: true })}${btn('Cancelar', 'cerrar', { c: 'txt' })}`);
  const f = d.querySelector('form'); const llenar = () => { d.querySelector('[data-campos]').innerHTML = camposTarea({ etapa: a.etapaActual, ...(D.plantillas.find((t) => t.id === f.elements.pl.value) || {}), fecha: fecha || D.hoy }); }; llenar();
  f.elements.pl.addEventListener('change', llenar);
  f.addEventListener('submit', (e) => { e.preventDefault(); hacer(f.querySelector('[type=submit]'), `/alumno/${a.id}/tarea`, () => { const x = armarTarea(formulario(f)); const o = D.plantillas.find((t) => t.id === f.elements.pl.value); return { tarea: { ...x, recursos: o?.recursos || [] }, fecha: x.fecha }; }, () => { d.close(); K.toast('Tarea asignada', 'ok'); repintar(); }); });
}

V.cerrar = conAlumno((el, a) => pantalla(el, 'Alumnos', cab(`Cerrar la mentoría de ${uno(a)}`, `Su acceso termina el ${corta(a.hasta)}. Su reporte queda disponible para ${uno(a)}.`, '', [rutaA(a), esc(a.nombre)]) + form(two(card(h2('Tu cierre'), field('Lo que logró', 'logro', { area: 3 }), field('Qué sigue, un paso por renglón', 'sigue', { area: 4, v: tareasAb(a).slice(0, 3).map((t) => t.titulo).join('\n') }), h2('¿Qué entra en el reporte?', 16), `<div>${tick('partida', 'Punto de partida y avance por etapa', { on: true })}${tick('numeros', 'Los 3 números, semana a semana', { on: true })}${tick('acuerdos', 'Acuerdos de las sesiones', { on: true })}${tick('notas', 'Tus notas privadas', { s: 'Nunca se incluyen por defecto' })}</div>`),
  card(lab('Al cerrar'), plano(row('lock', 'Se cierra su acceso', a.hasta > D.hoy ? `El ${corta(a.hasta)}, fin de su mes pagado` : 'Hoy'), row('file', 'Recibe el PDF', 'Por correo y en su cuenta'), row('users', 'Se libera el cupo', 'Cuando termine su acceso'), row('msg', 'Le pides una opinión', 'Publicarla requiere su permiso')), tick('ahora', 'Cerrar el acceso hoy mismo', { s: 'Pierde los días que le quedan' }), tick('correo', 'Enviarle el PDF por correo', { on: true }), err(), btn('Generar reporte y cerrar', null, { submit: true, c: 'bad' })))), {
  enviar: async (b) => { const f = formulario(raiz.querySelector('form')); if (!(await K.confirmar(`¿Cerrar la mentoría de ${uno(a)}?`, f.ahora ? 'Su acceso termina ahora.' : `Conserva el acceso hasta el ${corta(a.hasta)}. Puedes reabrirla después.`, 'Sí, cerrar', 'bad'))) return; hacer(b, `/alumno/${a.id}/cerrar`, { logro: f.logro, sigue: f.sigue, ahora: f.ahora, correo: f.correo, incluye: { partida: f.partida, numeros: f.numeros, acuerdos: f.acuerdos, notas: f.notas } }, (r) => { K.toast(r.correo === false ? 'Mentoría cerrada. El correo no salió, descarga el PDF y envíaselo.' : 'Mentoría cerrada', r.correo === false ? 'err' : 'ok'); go(rutaA(a)); }); },
}));

// ---------- Sesiones ----------
const conSes = (fn) => (el, [i]) => { const s = sesion(i); const a = s && alumno(s.alumno); if (!a) { K.toast('No encontré esa sesión', 'err'); return go(`${B}/agenda`); } return fn(el, s, a); };
V.sesion = conSes((el, s, a) => {
  const ant = D.sesiones.filter((x) => x.alumno === a.id && x.resumen && x.ini < s.ini).at(-1); const desde = ant?.ini.slice(0, 10) || a.ciclos[0].desde; const w = a.semanas.at(-1);
  const en = (f) => f >= desde; const hechas = a.tareas.filter((t) => t.entrega && en(K.local(t.entrega.at).slice(0, 10))); const atr = tareasAb(a).filter((t) => t.fecha < D.hoy); const tr = a.trabas.filter((t) => en(K.local(t.at).slice(0, 10)));
  const linea = (i, c, t) => `<div class="m-fx" style="align-items:flex-start"><span style="color:var(--m-${c});padding-top:3px">${ic(i, 18)}</span>${p(t, 'm-fu')}</div>`;
  const ag = [w && ['Lectura de números', 0.15], [s.prep?.tema ? 'Lo que quiere resolver' : 'Definir el tema principal', 0.45], tr.some((t) => t.enSesion) && ['Trabas que pasó a la sesión', 0.15], ['Acuerdos, meta y tareas', 0.25]].filter(Boolean); const tot = ag.reduce((x, y) => x + y[1], 0);
  const link = s.enlace || D.ajustes.videollamada;
  pantalla(el, 'Agenda', cab(`${s.estado === 'hecha' ? 'Sesión' : may(K.DIAS[K.diaDe(s.ini.slice(0, 10))])} con ${uno(a)}`, `${may(cuando(s.ini))}. ${may(K.horas(s.min))}.`, (link && s.estado === 'agendada' ? auto('Entrar a la llamada', link, { i: 'video', c: 'sec' }) : '') + auto(s.estado === 'hecha' ? 'Corregir el resumen' : 'Registrar la sesión', `${B}/sesion/${s.id}/registrar`), [rutaA(a), esc(a.nombre)]) + err()
    + hero(lab(`Lo que ${uno(a)} quiere resolver`), `<p class="m-fu m-lineas" style="font-size:20px;line-height:1.35">${esc(s.prep?.tema || 'Todavía no lo dice.')}</p>`, s.prep?.enlace ? auto('Abrir lo que dejó', s.prep.enlace, { c: 'sec', peq: true }) : '', s.prep?.archivo ? auto('Abrir su archivo', 'abrir', { c: 'sec', peq: true, d: { al: a.id, key: s.prep.archivo.key } }) : '')
    + two(card(h2(ant ? 'Desde la última sesión' : 'Desde que empezó'), ...hechas.slice(0, 5).map((t) => linea('check', 'ac', `Terminó: ${esc(t.titulo)}.`)), ...atr.slice(0, 4).map((t) => linea('clock', 'warn', `Sin terminar: ${esc(t.titulo)}.`)), ...tr.slice(0, 4).map((t) => linea('msg', t.estado === 'abierta' ? 'bad' : 'ac', `Se trabó: ${esc(motivo(t).toLowerCase())}.${t.enSesion ? ' Lo pasó a la sesión.' : t.estado === 'abierta' ? ' Sin responder.' : ''}`)), !hechas.length && !atr.length && !tr.length ? p('No hay actividad registrada.', 'm-md') : '')
      + (w ? card(h2('Sus 3 números'), w.costo !== null && w.techo > 0 ? K.techo(w.costo, w.techo) : '', gr(3, ...[['Techo', w.techo > 0 ? plata(w.techo) : 'Sin dato'], ['Costo', w.costo === null ? 'Sin ventas' : plata(w.costo)], ['Queda', plata(w.queda)]].map(([x, y]) => st(sm(x), num(y, 20))))) : '') + (ant ? card(h2('Lo que decidieron la última vez'), p(esc(ant.resumen.decision)), ...ant.resumen.acuerdos.map((x) => sm(`${x.quien === 'samuel' ? 'Tú' : uno(a)}: ${esc(x.t)}`))) : ''),
    card(h2('Agenda sugerida'), ...ag.map(([t, x]) => fx(num(`${Math.max(5, Math.round((x / tot) * s.min / 5) * 5)} min`, 16, 'ac'), p(t, 'm-fu')))) + card(h2('Tus notas'), form(field('Para no olvidar', 'notas', { area: 5, v: s.notas || '' }) + btn('Guardar notas', null, { submit: true, c: 'sec', peq: true }))) + (s.estado === 'agendada' ? card(h2('Cambiar la sesión'), btn('Mover', 'mover', { c: 'sec', peq: true }), btn('Cancelar', 'cancelar', { c: 'bad', peq: true })) : ''))
    + sm('Se arma con lo que registró en la app. No usa inteligencia artificial.'), {
    abrir, enviar: (b) => hacer(b, `/sesion/${s.id}/notas`, () => formulario(raiz.querySelector('form'))),
    mover: () => editar(h2('Mover la sesión', 21) + field('Día', 'f', { t: 'date', v: s.ini.slice(0, 10) }) + field('Hora', 'h', { t: 'time', v: s.ini.slice(11) }) + field('Duración', 'min', { t: [[30, '30 minutos'], [60, '1 hora'], [90, '1,5 horas'], [120, '2 horas']], v: s.min }), `/sesion/${s.id}/mover`, (f) => ({ ini: `${f.f}T${f.h}`, min: Number(f.min) }), 'Sesión movida'),
    cancelar: async (b) => { if (await K.confirmar('¿Cancelar la sesión?', `${uno(a)} recibe un correo y sus horas vuelven al saldo.`, 'Sí, cancelar', 'bad')) hacer(b, `/sesion/${s.id}/cancelar`, {}, { t: 'Sesión cancelada', a: `${B}/agenda` }); },
  });
});
V.registrar = conSes((el, s, a) => {
  const r = s.borrador || s.resumen || {}; const acu = (r.acuerdos?.length ? r.acuerdos : [{}]); const libres = a.horas.quedan + s.min / 60;
  const fila = (x = {}) => `<div class="m-gr m-fila-a" data-acuerdo>${field('Tarea', 'a_t', { v: x.t || '' })}${field('Quién', 'a_q', { t: [['alumno', a.nombre.split(' ')[0]], ['samuel', 'Samuel']], v: x.quien || 'alumno' })}${field('Fecha', 'a_f', { t: 'date', v: x.fecha || '' })}</div>`;
  const leer = () => { const f = raiz.querySelector('form'); const o = formulario(f); o.acuerdos = [...f.querySelectorAll('[data-acuerdo]')].map((q) => ({ t: q.querySelector('[name=a_t]').value, quien: q.querySelector('[name=a_q]').value, fecha: q.querySelector('[name=a_f]').value })); return o; };
  pantalla(el, 'Agenda', cab(`${s.resumen ? 'Corregir' : 'Cerrar'} la sesión con ${uno(a)}`, 'Lo que escribas aquí se vuelve su resumen y sus tareas.', '', [`${B}/sesion/${s.id}`, 'Preparar la sesión']) + form(two(card(h2('Lo que decidimos'), field('Decisión principal', 'decision', { area: 3, v: r.decision || '' }))
    + card(h2('Apagar, mantener, escalar'), field('Apagar', 'apagar', { v: r.apagar || '' }), field('Mantener', 'mantener', { v: r.mantener || '' }), field('Escalar', 'escalar', { v: r.escalar || '', ph: 'Nada todavía' })) + card(h2('Acuerdos'), `<div class="m-st" data-lista>${acu.map(fila).join('')}</div>`, btn('Agregar acuerdo', 'mas', { c: 'sec', peq: true, i: 'plus' })) + card(h2('Notas para compartir'), field(`${uno(a)} las ve en su resumen`, 'nota', { area: 4, v: r.nota || '' })),
  card(h2('Tiempo usado'), field('Horas', 'horas', { v: K.dec((r.min || s.min) / 60), mode: 'decimal', help: `Tiene ${K.dec(libres)} disponibles contando esta sesión.` })) + card(h2('Meta nueva'), field('Una sola (opcional)', 'meta', { area: 2, v: r.meta || '', ph: a.meta?.texto || '' }), field('Total, si se cuenta', 'metaTotal', { t: 'number', v: r.metaTotal || '' })) + (a.permisos.grabar ? card(h2('Grabación'), p(`${uno(a)} autorizó grabar.`, 'm-md'), field('Enlace de la grabación', 'grabacion', { v: r.grabacion || '', ph: 'https://' })) : card(h2('Grabación'), p(`${uno(a)} no autorizó grabar. Lo puede activar en sus permisos.`, 'm-md')))
    + card(h2('Al publicar'), `<div>${s.resumen ? '' : tick('crear', 'Crear las tareas en su plan', { on: true })}${tick('correo', 'Enviarle el resumen por correo', { on: !s.resumen })}${tick('descontar', 'Descontar el tiempo usado', { on: true })}</div>`, err(), btn('Publicar resumen', null, { submit: true }), s.resumen ? '' : btn('Guardar borrador', 'borrador', { c: 'sec' })))), {
    mas: () => raiz.querySelector('[data-lista]').insertAdjacentHTML('beforeend', fila()),
    borrador: (b) => hacer(b, `/sesion/${s.id}/registrar`, leer, { t: 'Borrador guardado' }), enviar: (b) => hacer(b, `/sesion/${s.id}/registrar`, () => ({ ...leer(), publicar: true }), { t: 'Resumen publicado', a: rutaA(a) }),
  });
});

let mesVer = null;
V.agenda = (el) => {
  mesVer ||= D.hoy.slice(0, 7);
  const px = proximas(); const pc = porCerrar(); const sin = D.alumnos.filter((a) => ['activo', 'gracia'].includes(a.acceso) && a.estado === 'activo' && !px.some((s) => s.alumno === a.id) && a.horas.quedan >= 0.5); const A = D.ajustes;
  const H = Array.from({ length: 35 }, (_, i) => { const m = 360 + i * 30; const h = `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; return [h, hora(h)]; });
  const fila = (x = { dia: 2, desde: '18:00', hasta: '21:00' }) => `<div class="m-gr m-fila-d" data-dia>${field('Día', 'dia', { t: [1, 2, 3, 4, 5, 6, 0].map((d) => [d, may(K.DIAS[d])]), v: x.dia })}${field('Desde', 'desde', { t: H, v: x.desde })}${field('Hasta', 'hasta', { t: H, v: x.hasta })}<button type="button" class="m-ico" data-a="menos" aria-label="Quitar este horario">${ic('x', 18)}</button></div>`;
  pantalla(el, 'Agenda', cab('Agenda', 'Los alumnos solo ven los espacios que abras aquí.') + two(
    (pc.length ? card(h2('Falta registrar'), plano(...pc.map((s) => row('clock', `${esc(s.nombre)}, ${cuando(s.ini)}`, K.horas(s.min), { a: `${B}/sesion/${s.id}/registrar` })))) : '')
    + card(h2('Próximas sesiones'), px.length || sin.length ? plano(...px.map((s) => row('video', `${may(cuando(s.ini))}. ${esc(s.nombre)}`, `${may(K.horas(s.min))}. ${s.prep?.tema ? `Quiere: ${esc(s.prep.tema.slice(0, 90))}` : 'Aún no dice qué quiere tratar'}`, { a: `${B}/sesion/${s.id}` })), ...sin.map((a) => row('clock', `${esc(a.nombre)}, sin agendar`, `Le quedan ${K.dec(a.horas.quedan)} h de este mes`, { der: btn('Recordarle', 'recordar', { c: 'sec', peq: true, auto: true, d: { id: a.id } }) }))) : p('No hay sesiones agendadas.', 'm-md'))
    + card(h2('Espacios abiertos cada semana'), form(`<div class="m-st" data-lista>${A.disponibilidad.map(fila).join('') || p('Todavía no abres horarios. Agrega el primero.', 'm-md')}</div>${btn('Agregar horario', 'mas', { c: 'txt', peq: true, i: 'plus' })}${err()}${btn('Guardar horarios', null, { submit: true, peq: true })}`, 'horarios')),
    st(K.calendario(mesVer, { libres: {}, hoy: D.hoy, bloqueados: A.bloqueos }), sm('Toca un día para bloquearlo o abrirlo. Las sesiones que ya están agendadas no se mueven.')) + card(h2('Reglas'), form(field('Descanso entre sesiones, en minutos', 'descanso', { t: 'number', v: A.descanso }) + field('Se agenda con mínimo, en horas', 'minimo', { t: 'number', v: A.minimo }) + field('Enlace de videollamada', 'videollamada', { ph: 'https://', v: A.videollamada, help: 'El alumno lo ve 15 minutos antes.' }) + btn('Guardar reglas', null, { submit: true, c: 'sec', peq: true }), 'reglas'))), {
    recordar: (b) => hacer(b, `/alumno/${b.dataset.id}/recordar`, {}, (r) => K.toast(r.correo ? 'Recordatorio enviado' : 'El correo no salió', r.correo ? 'ok' : 'err')),
    mas: () => { const l = raiz.querySelector('[data-lista]'); if (!l.querySelector('[data-dia]')) l.innerHTML = ''; l.insertAdjacentHTML('beforeend', fila()); }, menos: (x) => x.closest('[data-dia]').remove(),
    horarios: (b) => hacer(b, '/ajustes', () => ({ disponibilidad: [...raiz.querySelectorAll('[data-dia]')].map((q) => ({ dia: Number(q.querySelector('[name=dia]').value), desde: q.querySelector('[name=desde]').value, hasta: q.querySelector('[name=hasta]').value })) }), { t: 'Horarios guardados' }),
    reglas: (b) => hacer(b, '/ajustes', () => formulario(raiz.querySelector('[data-enviar=reglas]'))),
    mes: (x) => { mesVer = K.otroMes(mesVer, Number(x.dataset.n)); repintar(); }, dia: (x) => { const f = x.dataset.f; hacer(x, '/ajustes', { bloqueos: A.bloqueos.includes(f) ? A.bloqueos.filter((y) => y !== f) : [...A.bloqueos, f] }, { t: A.bloqueos.includes(f) ? 'Día abierto' : 'Día bloqueado' }); },
  });
};

// ---------- Plantillas ----------
let fil = '';
V.plantillas = (el) => {
  const l = D.plantillas.filter((t) => !fil || !t.caminos.length || t.caminos.includes(fil)).sort((x, y) => x.etapa.localeCompare(y.etapa));
  const act = D.alumnos.filter((a) => a.cupo);
  pantalla(el, 'Plantillas', cab('Plantillas de tareas', 'Escríbelas una vez y ajústalas a cada alumno.', auto('Nueva plantilla', `${B}/plantilla/nueva`, { i: 'plus' }))
    + `<div class="m-seg libre">${[['', 'Todas'], ['servicio', 'Servicio'], ['fisico', 'Producto físico'], ['artesania', 'Artesanía'], ['digital', 'Digital']].map(([v, t]) => `<label><input type="radio" name="fil" value="${v}" data-a="fil"${v === fil ? ' checked' : ''}>${t}</label>`).join('')}</div>`
    + tabla(['Tarea', 'Etapa', 'Camino', 'Tiempo', 'Se cierra cuando', ''], l.map((t) => [`<a href="#${B}/plantilla/${t.id}">${esc(t.titulo)}</a>`, `${t.etapa}, ${etapa(t.etapa).nombre}`, t.caminos.length ? t.caminos.map((c) => D.caminos[c]).join(', ') : 'Todos', `${t.min} min`, esc(t.cierre), `<span class="m-fx">${lk('Editar', `${B}/plantilla/${t.id}`)}${act.length ? acc('Asignar', 'asignar', { id: t.id }) : ''}</span>`]))
    + (D.respuestas.length ? card(h2('Respuestas guardadas'), plano(...D.respuestas.slice(0, 20).map((r) => row('quote', esc(r.t.slice(0, 160)), esc(r.tema || D.motivos[r.motivo] || ''))))) : ''), {
    fil: (x) => { fil = x.value; repintar(); },
    asignar: (b) => { if (act.length === 1) return asignar(act[0], { plantilla: b.dataset.id }); return K.dialogo(`${h2('¿A quién?', 21)}${rows(...act.map((a) => row(null, esc(a.nombre), `Etapa ${a.etapaActual}`, { a: 'este', d: { al: a.id } })))}${btn('Cancelar', 'cerrar', { c: 'txt' })}`, (d, cerrar) => d.addEventListener('click', (e) => { const x = e.target.closest('[data-a=este]'); if (x) { cerrar(); asignar(alumno(x.dataset.al), { plantilla: b.dataset.id }); } })); },
  });
};
V.plantilla = (el, [i]) => {
  const t = D.plantillas.find((x) => x.id === i) || (i === 'nueva' ? { caminos: [], recursos: [] } : null); if (!t) return go(`${B}/plantillas`);
  return pantalla(el, 'Plantillas', cab(t.titulo ? esc(t.titulo) : 'Nueva plantilla', 'Así la verá el alumno. Puedes cambiarla al asignarla.', '', [`${B}/plantillas`, 'Plantillas']) + form(two(card(camposTarea(t, false)), card(h2('¿Para qué caminos?'), `<div>${Object.entries(D.caminos).filter(([c]) => c !== 'nose').map(([c, n]) => tick(`c_${c}`, n, { on: t.caminos.includes(c) })).join('')}</div>`, sm('Sin marcar ninguno, sirve para todos.')) + card(h2('Recursos'), field('Un enlace por renglón: título | https://', 'recursos', { area: 3, v: (t.recursos || []).map((r) => `${r.titulo} | ${r.url}`).join('\n') })) + card(err(), btn('Guardar plantilla', null, { submit: true }), t.id ? btn('Eliminar', 'quitar', { c: 'bad', peq: true }) : ''))), {
    enviar: (b) => hacer(b, '/plantilla', () => { const f = formulario(raiz.querySelector('form')); return { id: t.id, ...armarTarea(f), caminos: Object.keys(D.caminos).filter((c) => f[`c_${c}`]), recursos: f.recursos.split('\n').map((l) => l.split('|').map((x) => x.trim())).filter((x) => x[1]).map(([titulo, url]) => ({ titulo, url })) }; }, { t: 'Plantilla guardada', a: `${B}/plantillas` }),
    quitar: async (b) => { if (await K.confirmar('¿Eliminar la plantilla?', 'Las tareas que ya asignaste no cambian.', 'Eliminar', 'bad')) hacer(b, '/plantilla', { quitar: t.id }, { t: 'Plantilla eliminada', a: `${B}/plantillas` }); },
  });
};

// ---------- Trabas ----------
V.trabas = (el) => {
  const todas = D.alumnos.flatMap((a) => a.trabas.map((t) => ({ a, t }))).sort((x, y) => y.t.at.localeCompare(x.t.at)); const g = Object.entries(todas.reduce((o, { t }) => { const m = motivo(t); o[m] = (o[m] || 0) + 1; return o; }, {})).sort((x, y) => y[1] - x[1]); const mx = g[0]?.[1] || 1; const ab = abiertas(); const fr = todas.filter(({ t }) => t.mensajes[0].de === 'alumno').slice(0, 40);
  pantalla(el, 'Trabas', cab(todas.length ? 'Lo que más frena a tus alumnos' : 'Todavía nadie se ha trabado', todas.length ? `${todas.length} ${todas.length === 1 ? 'traba' : 'trabas'} hasta hoy. Aquí nacen piezas y mejoras de tus plantillas.` : 'Cuando alguien toque «Me trabé», aparece aquí.') + err() + two((g.length ? card(h2('Por motivo'), ...g.map(([m, n]) => fx(`<p class="m-fu" style="flex:0 1 190px">${esc(m)}</p>`, `<div class="crece">${bar((n / mx) * 100)}</div>`, num(n, 18)))) : '') + (fr.length ? card(h2('Con sus palabras'), plano(...fr.map(({ a, t }) => row(null, `<a href="#${B}/traba/${a.id}/${t.id}">«${esc(t.mensajes[0].t.slice(0, 140))}»</a>`, `${esc(motivo(t))}. Etapa ${t.etapa}.`, { der: t.idea ? chip('En tus ideas', 'ok') : a.permisos.trabas ? btn('Pasar a ideas', 'idea', { c: 'sec', peq: true, auto: true, d: { al: a.id, t: t.id } }) : chip('Sin permiso', 'mu') })))) : ''),
    card(h2('Por responder'), ab.length ? plano(...ab.map(({ a, t }) => row('msg', esc(a.nombre), vence(t), { a: `${B}/traba/${a.id}/${t.id}` }))) : p('Nada pendiente.', 'm-md')) + card(h2('Ideas de contenido'), D.ideas.length ? plano(...D.ideas.map((i) => row(null, `«${esc(i.t)}»`, esc(i.motivo), { der: `<button type="button" class="m-ico" data-a="copiar" data-t="${esc(i.t)}" aria-label="Copiar">${ic('file', 18)}</button><button type="button" class="m-ico" data-a="fuera-idea" data-id="${i.id}" aria-label="Quitar">${ic('x', 18)}</button>` }))) : p('Pasa aquí las frases que quieras convertir en una pieza.', 'm-md'), sm('Solo se usan frases con permiso y siempre sin nombre.'))), {
    idea: (b) => { const t = alumno(b.dataset.al).trabas.find((x) => x.id === b.dataset.t); hacer(b, '/idea', { t: t.mensajes[0].t, motivo: motivo(t), alumno: b.dataset.al, trabaId: t.id }, { t: 'Guardada en tus ideas' }); }, copiar: (b) => K.copiar(b.dataset.t), 'fuera-idea': (b) => hacer(b, '/idea', { quitar: b.dataset.id }),
  });
};
V.traba = conAlumno((el, a, i) => {
  const t = a.trabas.find((x) => x.id === i); if (!t) return go(`${B}/trabas`);
  const ta = a.tareas.find((x) => x.id === t.tareaId && !x.entrega); const w = a.checkins.at(-1); const te = a.tareas.filter((x) => x.etapa === t.etapa); const px = proximas().find((s) => s.alumno === a.id); const parecidas = D.respuestas.filter((r) => r.motivo === t.motivo).slice(0, 3); const temas = [...new Set(D.alumnos.flatMap((x) => x.trabas.map((y) => y.tema)).filter(Boolean))];
  return pantalla(el, 'Trabas', cab(`${uno(a)} necesita una mano`, `${K.hace(t.at, D.hoy)}. ${t.estado === 'abierta' ? `${vence(t)}.` : 'Ya la respondiste.'}`, '', [`${B}/trabas`, 'Trabas']) + two(card(lab(t.tarea ? `Sobre: ${esc(t.tarea)}` : 'Pregunta general'), ...t.mensajes.map((m) => `<div class="m-bub ${m.de === 'samuel' ? 'yo' : ''}"><p>${esc(m.t)}</p>${m.archivo ? btn('Ver archivo', 'abrir', { c: 'txt', peq: true, auto: true, d: { al: a.id, key: m.archivo.key } }) : ''}${sm(`${{ alumno: uno(a), samuel: 'Tú', app: 'La app' }[m.de]}, ${K.hace(m.at, D.hoy).toLowerCase()}`)}</div>`), t.motivo in D.motivos ? sm(`Eligió: ${D.motivos[t.motivo]}.`) : '')
    + card(h2('Tu respuesta'), form(field('Mensaje', 'texto', { area: 5 }) + h2('Y en su plan', 16) + st(opt('tipo', 'nada', 'Solo responder', '', true), ...(ta ? [opt('tipo', 'paso', 'Agregar un paso a la tarea', 'Queda al final de sus pasos'), opt('tipo', 'mover', 'Mover la tarea a otra fecha', `Hoy está para el ${corta(ta.fecha)}`)] : []), opt('tipo', 'cambiar', ta ? 'Cambiar la tarea por otra' : 'Darle una tarea nueva'), opt('tipo', 'sesion', 'Llevarlo a la sesión', px ? may(cuando(px.ini)) : 'No tiene sesión agendada'))
      + `<div data-extra class="m-st"></div>` + field('Tema, para tus estadísticas (opcional)', 'tema', { v: t.tema, list: temas, ph: 'Precio y miedo a cobrar' }) + tick('guardar', 'Guardar esta respuesta para reutilizarla') + err() + btn('Enviar', null, { submit: true }))),
  card(h2('Contexto'), plano(row(null, `Etapa ${t.etapa}, ${etapa(t.etapa).nombre}`, te.length ? `${te.filter((x) => x.entrega).length} de ${te.length} tareas` : ''), row(null, frase(a), ''), row(null, 'Horas por semana', a.arranque.horas || 'Sin dato'), row(null, 'Último check-in', w ? `Energía ${w.energia} de 5` : 'Ninguno')), auto('Abrir su ficha', rutaA(a), { c: 'sec', peq: true })) + card(h2('Respuestas parecidas'), parecidas.length ? st(...parecidas.map((r) => `<button type="button" class="m-bloque" data-a="usar" data-t="${esc(r.t)}">${esc(r.t.slice(0, 160))}<small class="m-sm">Tocar para usarla</small></button>`)) : p('Aún no guardas ninguna de este tipo.', 'm-md'))), {
    abrir, usar: (b) => { raiz.querySelector('[name=texto]').value = b.dataset.t; },
    enviar: (b) => hacer(b, `/alumno/${a.id}/responder`, () => { const f = formulario(raiz.querySelector('form')); if (!f.texto.trim()) throw new Error('Escribe tu respuesta'); if (f.tipo === 'cambiar' && !f.titulo?.trim()) throw new Error('Escribe la tarea nueva'); return { trabaId: t.id, texto: f.texto, tema: f.tema, guardar: f.guardar, plan: { tipo: f.tipo, titulo: f.titulo, min: Number(f.min) || 45, fecha: f.fecha, paso: f.paso } }; }, { t: 'Respuesta enviada', a: B }),
  }, (r) => r.querySelector('form').addEventListener('change', (e) => { if (e.target.name !== 'tipo') return; const v = e.target.value; r.querySelector('[data-extra]').innerHTML = v === 'cambiar' ? field('Tarea nueva', 'titulo', { ph: 'Escríbeles a 10 compradores' }) + gr(2, field('Minutos', 'min', { t: 'number', v: 45 }), field('Fecha', 'fecha', { t: 'date', v: D.hoy })) : v === 'mover' ? field('Nueva fecha', 'fecha', { t: 'date', v: K.sumar(D.hoy, 3) }) : v === 'paso' ? field('Paso', 'paso') : ''; }));
});

// ---------- Pagos ----------
const valor = (x) => (x.tipo === 'cortesia' ? 'Cortesía' : x.moneda === 'USD' ? `USD ${x.monto}` : plata(x.monto));
V.pagos = (el) => {
  const rv = pagosRev(); const vig = vigentes(); const n = D.ajustes.cupos; const EST = { revision: ['Por revisar', 'warn'], confirmado: ['Confirmado', 'ok'], rechazado: ['No coincidió', 'bad'], reemplazado: ['Reemplazado', 'mu'] };
  const l = D.alumnos.flatMap((a) => a.pagos.map((x) => ({ a, x }))).sort((p1, p2) => p2.x.at.localeCompare(p1.x.at));
  pantalla(el, 'Pagos y cupos', cab(rv.length ? `${rv.length === 1 ? 'Un pago' : `${rv.length} pagos`} por revisar` : 'Pagos al día', `${vig.length} de ${n} cupos ocupados.`, auto('Invitar alumno', `${B}/invitar`, { i: 'plus' })) + err() + rv.map(({ a, x }) => hero(fw(`<div class="m-st" style="gap:6px;flex:1 1 300px">${fw(h2(`${esc(a.nombre)}, mes ${x.ciclo}`, 20), chip('Por revisar', 'warn'))}${p(`${valor(x)} por llave Bre-B. Subió el comprobante: ${K.hace(x.at, D.hoy).toLowerCase()}`)}</div>`, auto('Revisar', `${B}/pago/${a.id}/${x.id}`, { i: 'eye' })))).join('')
    + (l.length ? tabla(['Alumno', 'Mes', 'Valor', 'Fecha', 'Se renueva', 'Estado', ''], l.map(({ a, x }) => [esc(a.nombre), x.ciclo, valor(x), corta(K.local(x.at)), a.estado === 'cerrado' ? 'Cerrada' : corta(a.hasta), chip(...EST[x.estado]), x.archivo || x.estado === 'revision' ? lk('Ver', `${B}/pago/${a.id}/${x.id}`) : ''])) : '')
    + two(card(h2('Cupos'), `<div class="m-cupos">${Array.from({ length: n }, (_, i) => (vig[i] ? `<span class="on" title="${esc(vig[i].nombre)}">${esc(K.iniciales(vig[i].nombre))}</span>` : `<span>${i + 1}</span>`)).join('')}</div>`, p(`${n} cupos son hasta ${n * D.ajustes.horas} horas al mes de tu agenda.`, 'm-md')), card(h2('Registrar un pago sin comprobante'), form(field('Alumno', 'al', { t: D.alumnos.filter((a) => a.estado !== 'invitado').map((a) => [a.id, a.nombre]) }) + field('Tipo', 'manual', { t: [['cop', `Bre-B, ${plata(D.ajustes.precio)}`], ['usd', `Desde otro país, USD ${D.ajustes.usd}`], ['cortesia', 'Cortesía, no cuenta como venta']] }) + btn('Sumar un mes', null, { submit: true, c: 'sec', peq: true })))), {
    enviar: async (b) => { const f = formulario(raiz.querySelector('form')); const a = alumno(f.al); if (a && await K.confirmar(`¿Sumarle un mes a ${uno(a)}?`, `Queda hasta después del ${corta(a.hasta)}, con horas nuevas.`, 'Sumar el mes')) hacer(b, `/alumno/${a.id}/pago`, { manual: f.manual, ok: true }, { t: 'Mes sumado' }); },
  });
};
V.pago = conAlumno((el, a, i) => {
  const x = a.pagos.find((y) => y.id === i); if (!x) return go(`${B}/pagos`);
  const rev = x.estado === 'revision';
  return pantalla(el, 'Pagos y cupos', cab(`Comprobante de ${esc(a.nombre)}`, `Mes ${x.ciclo} de mentoría. ${K.hace(x.at, D.hoy)}.`, '', [`${B}/pagos`, 'Pagos y cupos']) + two(card(`<div data-prev style="display:grid;place-items:center;min-height:320px;border-radius:14px;border:2px dashed var(--m-bs);background:var(--m-soft);padding:12px">${p(x.archivo ? 'Cargando…' : 'No subió archivo')}</div>`, x.archivo ? btn('Abrir en tamaño completo', 'abrir', { c: 'sec', peq: true, d: { al: a.id, key: x.archivo.key } }) : ''),
    (rev ? card(h2('Compara antes de confirmar'), `<div>${tick('v', `El valor es ${valor(x)}`)}${tick('f', 'La fecha es reciente')}${tick('d', 'El dinero ya entró a tu cuenta')}</div>`, p('Una imagen se puede editar. Lo que cuenta es el movimiento en tu banco.', 'm-md'), err(), btn('Confirmar pago', 'si'), btn('No coincide', 'no', { c: 'bad' })) : card(h2(x.estado === 'confirmado' ? 'Pago confirmado' : 'No se confirmó'), x.nota ? p(esc(x.nota)) : '')) + card(h2('Al confirmar'), p(`${uno(a)} recibe el aviso, se abren sus ${D.ajustes.horas} horas del nuevo mes y su fecha de renovación se corre un mes.`, 'm-md'), x.meta ? sm(`Su meta para el nuevo mes: ${esc(x.meta)}`) : '')), {
    abrir, si: (b) => { if (!raiz.querySelector('[name=d]').checked) { raiz.querySelector('.m-err').textContent = 'Marca que el dinero ya entró a tu cuenta'; return; } hacer(b, `/alumno/${a.id}/pago`, { pagoId: x.id, ok: true }, { t: 'Pago confirmado', a: `${B}/pagos` }); },
    no: () => editar(h2('No coincide', 21) + field(`¿Qué le digo a ${uno(a)}?`, 'nota', { area: 3, ph: 'No veo el movimiento en mi cuenta. ¿Me confirmas la hora?' }), `/alumno/${a.id}/pago`, (f) => ({ pagoId: x.id, ok: false, ...f }), 'Le avisé'),
  }, async (r) => { if (!x.archivo) return; const c = r.querySelector('[data-prev]'); try { const f = await protectedFile(`/mentoria/archivo/${a.id}/${encodeURIComponent(x.archivo.key)}`); c.innerHTML = f.type.startsWith('image/') ? `<img class="m-img" src="${f.url}" alt="Comprobante de pago">` : p('Es un PDF. Ábrelo en tamaño completo.'); } catch { c.innerHTML = p('No pude abrir el archivo'); } });
});
V.invitar = (el) => pantalla(el, 'Pagos y cupos', cab('Abrir un cupo', 'La persona recibe un correo para activar su cuenta. Haz esto después de confirmar el pago.', '', [`${B}/pagos`, 'Pagos y cupos']) + two(card(form(gr(2, field('Nombre', 'nombre', { ph: 'Nombre y apellido' }), field('Correo', 'email', { ph: 'correo@ejemplo.com', t: 'email' })) + gr(2, field('WhatsApp', 'whatsapp', { ph: '300 000 0000', t: 'tel' }), field('Empieza el', 'desde', { t: 'date', v: D.hoy })) + st(h2('Pago', 16), opt('pago', 'cop', 'Ya pagó este mes', `${plata(D.ajustes.precio)} por Bre-B`, true), opt('pago', 'usd', 'Paga desde otro país', `USD ${D.ajustes.usd}`), opt('pago', 'cortesia', 'Cortesía o prueba', 'No cuenta como venta')) + err() + btn('Enviar invitación', null, { submit: true }))),
  card(lab('Así le llega'), h2('Tu cupo está confirmado'), p('Crea tu contraseña, revisa tu punto de partida y agenda la primera sesión. Toma unos minutos.', 'm-md'), sm('El enlace vence en 7 días.')) + card(h2('Diagnóstico'), p('Responde las mismas preguntas del diagnóstico al entrar. Si ya lo hizo en tu sitio, puedes copiar su puntaje en la ficha.', 'm-md'))), {
  enviar: (b) => hacer(b, '/invitar', () => formulario(raiz.querySelector('form')), (r) => { K.toast(r.correo ? 'Invitación enviada' : 'Cupo creado, pero el correo no salió. Reenvíalo desde su ficha.', r.correo ? 'ok' : 'err'); go(`${B}/alumno/${r.nuevo}`); }),
});

// ---------- Ajustes y correos ----------
V.ajustes = (el) => {
  const A = D.ajustes;
  pantalla(el, 'Ajustes', cab('Ajustes', 'Reglas de la mentoría. Se aplican a todos los alumnos.') + form(two(card(h2('Mentoría'), gr(2, field('Precio mensual', 'precio', { t: 'plata', v: A.precio }), field('Desde otro país, en USD', 'usd', { t: 'number', v: A.usd })), gr(2, field('Horas al mes', 'horas', { t: 'number', v: A.horas }), field('Cupos', 'cupos', { t: 'number', v: A.cupos })), rows(sw('acumulan', 'Horas no usadas pasan al mes siguiente', 'Solo un mes. Apagado, se pierden', A.acumulan)), field('Días de espera si no renueva', 'gracia', { t: 'number', v: A.gracia, help: 'Conserva el acceso esos días después de vencer.' }), row('card', D.breb.llave ? `Llave Bre-B: ${esc(D.breb.llave)}` : 'Falta tu llave Bre-B', 'Se cambia en los ajustes de SG Academy', { a: '/admin/ajustes' }))
    + card(h2('Semáforo'), gr(2, field('Amarillo, días sin actividad', 'amarillo', { t: 'number', v: A.amarillo }), field('Rojo, días sin actividad', 'rojo', { t: 'number', v: A.rojo })), field('Días hábiles para responder trabas', 'plazoDias', { t: 'number', v: A.plazoDias, help: 'El alumno lo ve antes de escribirte.' })),
  card(h2('Avisarme por correo cuando'), plano(sw('av_ayuda', 'Alguien pida ayuda', '', A.avisar.ayuda), sw('av_pago', 'Suban un comprobante', '', A.avisar.pago), sw('av_rojo', 'Alguien pase a rojo', '', A.avisar.rojo), sw('av_preparar', 'Haya sesión al día siguiente', 'Con lo que quiere resolver', A.avisar.preparar))) + card(h2('Datos y permisos'), field('Texto legal de datos y condiciones', 'textoLegal', { area: 6, v: A.textoLegal, ph: 'Pega aquí el texto que apruebes' }), field('Guardar datos después de salir, en meses', 'meses', { t: 'number', v: A.meses || '', help: 'Es tu referencia. La app no borra a nadie sola.' }), btn('Descargar copia de todo', 'copia', { c: 'sec', peq: true, i: 'down' }), sm('También se guarda una copia sola cada día, por 30 días.')) + card(err(), btn('Guardar cambios', null, { submit: true })))), {
    enviar: (b) => hacer(b, '/ajustes', () => { const f = formulario(raiz.querySelector('form')); return { ...f, avisar: { ayuda: f.av_ayuda, pago: f.av_pago, rojo: f.av_rojo, preparar: f.av_preparar } }; }, { t: 'Ajustes guardados' }),
    copia: (b) => trabajar(b, async () => { const c = await api('/mentoria/panel/copia'); K.descargar(URL.createObjectURL(new Blob([JSON.stringify(c, null, 2)], { type: 'application/json' })), `mentoria-${D.hoy}.json`); }, raiz),
  });
};
V.correos = async (el) => {
  const l = await api('/mentoria/panel/correos'); const E = { prueba: ['Guardado', 'mu'], enviado: ['Enviado', 'ok'], 'falló': ['Falló', 'bad'], 'sin configurar': ['Sin configurar', 'warn'] };
  pantalla(el, '', cab(D.prueba ? 'Correos de prueba' : 'Correos enviados', D.prueba ? 'En esta versión no sale ningún correo. Aquí ves lo que habría llegado, con su enlace.' : 'Los últimos 80. No se guarda el contenido ni los enlaces.') + (l.length ? l.map((c) => card(fw(`<h2 class="crece">${esc(c.subject)}</h2>`, chip(...(E[c.estado] || [c.estado, 'mu']))), sm(`Para ${esc(c.to)}, ${K.hace(c.at, D.hoy).toLowerCase()}`), c.text ? `<p class="m-md m-lineas">${esc(c.text).replace(/(https?:\/\/[^\s]+)/g, '<a href="$1">$1</a>')}</p>` : '', c.adjuntos?.length ? sm(`Adjunto: ${esc(c.adjuntos.join(', '))}`) : '')).join('') : card(p('Todavía no hay correos.'))));
};

const R = [[/^$/, V.inicio], [/^alumno\/(\w+)$/, V.ficha], [/^alumno\/(\w+)\/plan$/, V.plan], [/^alumno\/(\w+)\/entrega\/(\w+)$/, V.entrega], [/^alumno\/(\w+)\/cerrar$/, V.cerrar], [/^agenda$/, V.agenda], [/^sesion\/(\w+)$/, V.sesion], [/^sesion\/(\w+)\/registrar$/, V.registrar], [/^plantillas$/, V.plantillas], [/^plantilla\/([\w-]+)$/, V.plantilla], [/^trabas$/, V.trabas], [/^traba\/(\w+)\/(\w+)$/, V.traba], [/^pagos$/, V.pagos], [/^pago\/(\w+)\/(\w+)$/, V.pago], [/^invitar$/, V.invitar], [/^ajustes$/, V.ajustes], [/^correos$/, V.correos]];

export async function panelView(el, [sub]) {
  const c = (sub || '').replace(/^\/|\/$/g, '');
  if (!session.me) return go(`/ingresar?next=${B}${c ? `/${c}` : ''}`);
  if (session.me.role !== 'admin') return go('/');
  sessionStorage.removeItem('mm_como');
  D = await api('/mentoria/panel');
  for (const [re, fn] of R) { const m = re.exec(c); if (m) { repintar = () => fn(el, m.slice(1)); return repintar(); } }
  return go(B);
}
