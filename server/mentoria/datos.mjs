// Datos y reglas de la mentoría 1 a 1. Sin rutas ni pantallas: solo cálculos y acceso a datos.
import { getJSON, putJSON, listJSON, mutate, del } from '../store.mjs';
import { id } from '../auth.mjs';
import { ETAPAS, PLANTILLAS } from './plantillas.mjs';

export const DB = 'mentoria';
export const ARCHIVOS = 'mentoria-archivos';
const DIA = 864e5;
const CO = 5 * 36e5; // Colombia es UTC-5 todo el año

// ---------- Fechas (siempre en hora de Colombia) ----------
export const ahora = () => globalThis.__ahora || Date.now();
export const co = (ms = ahora()) => {
  const d = new Date(ms - CO);
  const iso = d.toISOString();
  return { fecha: iso.slice(0, 10), hora: iso.slice(11, 16), dia: d.getUTCDay() };
};
export const hoy = () => co().fecha;
export const msDe = (local) => Date.parse(`${local.length === 10 ? `${local}T00:00` : local}:00-05:00`);
export const sumar = (fecha, n) => new Date(Date.parse(`${fecha}T12:00:00Z`) + n * DIA).toISOString().slice(0, 10);
export const diaDe = (fecha) => new Date(`${fecha}T12:00:00Z`).getUTCDay();
export const entre = (a, b) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / DIA);
export const lunes = (fecha) => sumar(fecha, -((diaDe(fecha) + 6) % 7));
export function masMeses(fecha, n) {
  const [a, m, d] = fecha.split('-').map(Number);
  const ult = new Date(Date.UTC(a, m - 1 + n + 1, 0)).getUTCDate();
  return new Date(Date.UTC(a, m - 1 + n, Math.min(d, ult), 12)).toISOString().slice(0, 10);
}
export const esFecha = (v) => /^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) && !Number.isNaN(Date.parse(`${v}T12:00:00Z`));
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
export const fechaLarga = (f) => { const [, m, d] = f.split('-').map(Number); return `${DIAS[diaDe(f)]} ${d} de ${MESES[m - 1]}`; };
export const fechaCorta = (f) => { const [, m, d] = f.split('-').map(Number); return `${d} de ${MESES[m - 1]}`; };
export const mesDe = (f) => MESES[Number(f.slice(5, 7)) - 1];
export const horaLarga = (h) => { const [a, b] = h.split(':').map(Number); return `${a % 12 || 12}:${String(b).padStart(2, '0')} ${a < 12 ? 'a. m.' : 'p. m.'}`; };
export const cuando = (local) => `${fechaLarga(local.slice(0, 10))}, ${horaLarga(local.slice(11))}`;
export const plata = (n) => `${n < 0 ? '−' : ''}$${Math.abs(Math.round(n || 0)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.')}`;
export const duracion = (min) => (min < 60 ? `${min} minutos` : `${String(min / 60).replace('.', ',')} ${min === 60 ? 'hora' : 'horas'}`);

// Días hábiles de lunes a viernes (no descuenta festivos)
export function masHabiles(ms, n) {
  let { fecha } = co(ms);
  const { hora } = co(ms);
  while (n > 0) { fecha = sumar(fecha, 1); if (![0, 6].includes(diaDe(fecha))) n--; }
  return new Date(msDe(`${fecha}T${hora}`)).toISOString();
}

// ---------- Ajustes ----------
export const AJUSTES = {
  precio: 449000, usd: 129, horas: 4, cupos: 10, amarillo: 5, rojo: 10, plazoDias: 1, gracia: 3, acumulan: false,
  videollamada: '', descanso: 15, minimo: 24, disponibilidad: [], bloqueos: [],
  avisar: { ayuda: true, pago: true, rojo: true, preparar: true },
  textoLegal: '', meses: null,
};
export async function getAjustes() {
  const a = (await getJSON(DB, 'ajustes')) || {};
  return { ...AJUSTES, ...a, avisar: { ...AJUSTES.avisar, ...(a.avisar || {}) } };
}
export async function getPlantillas() {
  const p = await getJSON(DB, 'plantillas');
  return p?.lista || PLANTILLAS;
}

// ---------- Alumnos ----------
const llave = (i) => `alumno/${i}`;
const indice = (correo) => `correo/${String(correo).trim().toLowerCase()}`;
export const idPorCorreo = async (correo) => (await getJSON(DB, indice(correo)))?.id || null;
export const getAlumno = (i) => (/^[\w]+$/.test(i || '') ? getJSON(DB, llave(i)) : null);
export const listaAlumnos = () => listJSON(DB, 'alumno/');
export async function crearAlumno(al) {
  await putJSON(DB, llave(al.id), al);
  await putJSON(DB, indice(al.email), { id: al.id });
  return al;
}
// Cambia una ficha sin pisar lo que otro esté guardando al mismo tiempo
export const cambiar = (i, fn) => mutate(DB, llave(i), async (al) => {
  if (!al) throw Object.assign(new Error('Alumno no encontrado'), { status: 404 });
  return (await fn(al)) ?? al;
});
export async function borrarAlumno(al) {
  await del(DB, llave(al.id));
  await del(DB, indice(al.email));
}

export function nuevoAlumno({ nombre, email, whatsapp = '', desde, tipo = 'cop', aj }) {
  const n = id('a_');
  return {
    id: n, nombre, email: email.trim().toLowerCase(), whatsapp, estado: 'invitado', creado: new Date(ahora()).toISOString(),
    invitacion: null, permisos: { datos: null, trabas: false, grabar: false },
    prefs: { tarea: true, sesion: true, respuesta: true, numeros: true },
    arranque: { camino: '', horas: '', hecho: false }, partida: null,
    negocio: { vende: '', quien: '', problema: '', precio: 0, costo: 0, limite: '', enlace: '', whatsapp: '' },
    meta: null, etapaActual: '00', etapas: {}, tareas: [], trabas: [], checkins: [], semanas: [], lecturas: [],
    archivos: [], recursos: [], avisos: [], listos: {}, enviados: {}, notas: '',
    ciclos: [{ desde, hasta: masMeses(desde, 1) }],
    pagos: [{
      id: id('p_'), tipo, monto: tipo === 'cop' ? aj.precio : tipo === 'usd' ? aj.usd : 0, moneda: tipo === 'usd' ? 'USD' : 'COP',
      estado: 'confirmado', at: new Date(ahora()).toISOString(), ciclo: 1,
    }],
    salida: null, cierre: null, actividad: null, activado: null,
  };
}

// ---------- Sesiones: un solo documento, para que dos personas no tomen el mismo espacio ----------
export const getSesiones = async () => (await getJSON(DB, 'sesiones'))?.lista || [];
export const cambiarSesiones = async (fn) => (await mutate(DB, 'sesiones', async (d) => { await fn(d.lista); return d; }, { lista: [] })).lista;
export const vivas = (ss) => ss.filter((s) => s.estado !== 'cancelada');
export const finDe = (s) => msDe(s.ini) + s.min * 6e4;

// ---------- Ciclo, horas y acceso ----------
export const ultimoCiclo = (al) => al.ciclos[al.ciclos.length - 1];
export const cicloEn = (al, fecha) => al.ciclos.find((c) => fecha >= c.desde && fecha < c.hasta) || null;

export function horasDe(al, sesiones, aj, ciclo = cicloEn(al, hoy()) || ultimoCiclo(al)) {
  const usadasEn = (c) => vivas(sesiones).filter((s) => s.alumno === al.id && s.ini.slice(0, 10) >= c.desde && s.ini.slice(0, 10) < c.hasta)
    .reduce((t, s) => t + s.min, 0) / 60;
  const i = al.ciclos.indexOf(ciclo);
  const extra = aj.acumulan && i > 0 ? Math.max(0, aj.horas - usadasEn(al.ciclos[i - 1])) : 0;
  const total = aj.horas + extra;
  const usadas = usadasEn(ciclo);
  return { total, usadas, quedan: Math.max(0, total - usadas), desde: ciclo.desde, hasta: ciclo.hasta, mes: al.ciclos.length ? i + 1 : 1 };
}

// 'activo' | 'gracia' | 'vencido' | 'cerrado' | 'invitado'
export function accesoDe(al, aj) {
  if (al.estado === 'invitado') return 'invitado';
  const { hasta } = ultimoCiclo(al);
  const f = hoy();
  if (al.estado === 'cerrado') return f < (al.cierre?.hasta || hasta) ? 'activo' : 'cerrado';
  if (f < hasta) return 'activo';
  if (al.salida) return 'cerrado';
  if (al.pagos.some((p) => p.estado === 'revision')) return 'gracia';
  return f < sumar(hasta, aj.gracia) ? 'gracia' : 'vencido';
}
export const conAcceso = (al, aj) => ['activo', 'gracia'].includes(accesoDe(al, aj));
export const ocupaCupo = (al, aj) => al.estado === 'invitado' || ['activo', 'gracia'].includes(accesoDe(al, aj));

// ---------- Los 3 números ----------
export function numeros(s, neg = {}) {
  const n = (v) => Number(v) || 0;
  const ventas = n(s.ventas);
  const techo = ventas > 0 ? Math.round((n(s.cobrado) - n(s.entregar)) / ventas) : Math.max(0, n(neg.precio) - n(neg.costo));
  const costo = ventas > 0 ? Math.round(n(s.pauta) / ventas) : null;
  const queda = n(s.cobrado) - n(s.entregar) - n(s.pauta);
  let veredicto = 'sin-pauta';
  if (n(s.pauta) > 0) veredicto = ventas === 0 ? (techo && n(s.pauta) >= techo ? 'apagar' : 'esperar') : costo <= techo ? 'mantener' : 'apagar';
  return { ...s, techo, costo, queda, veredicto };
}

// ---------- Tareas ----------
export const abiertas = (al) => al.tareas.filter((t) => ['pendiente', 'ajuste'].includes(t.estado))
  .sort((a, b) => (a.fecha || '9').localeCompare(b.fecha || '9') || (a.orden || 0) - (b.orden || 0));
export const hechas = (al) => al.tareas.filter((t) => ['entregada', 'revisada'].includes(t.estado));

export function tareaDesde(p, { fecha, origen = 'plan' }) {
  const s = (v, m) => String(v ?? '').trim().slice(0, m);
  return {
    id: id('t_'), titulo: s(p.titulo, 160), porque: s(p.porque, 600), etapa: ETAPAS.some((e) => e.n === p.etapa) ? p.etapa : '00',
    pasos: (Array.isArray(p.pasos) ? p.pasos : []).map((x) => ({ t: s(x?.t ?? x, 240), done: !!x?.done })).filter((x) => x.t).slice(0, 12),
    cierre: s(p.cierre, 400), min: Math.min(600, Math.max(5, Number(p.min) || 30)), minCorta: Math.min(120, Math.max(5, Number(p.minCorta) || 15)),
    corta: s(p.corta, 160), ejemplo: p.ejemplo?.texto ? { texto: s(p.ejemplo.texto, 1200), puntos: (p.ejemplo.puntos || []).map((x) => s(x, 160)).filter(Boolean).slice(0, 5) } : null,
    recursos: (p.recursos || []).slice(0, 10), fecha: esFecha(fecha) ? fecha : hoy(), estado: 'pendiente', entrega: null, comentario: '', origen,
    creada: new Date(ahora()).toISOString(),
  };
}

// Propuesta cuando alguien no tuvo tiempo: la tarea se parte en dos y lo demás se corre
export function planAjustado(al, tareaId) {
  const t = al.tareas.find((x) => x.id === tareaId);
  if (!t) return null;
  const f = hoy();
  const domingo = sumar(lunes(f), 6);
  const faltan = t.pasos.filter((p) => !p.done);
  const mitad = Math.max(1, Math.ceil(faltan.length / 2));
  const primera = { titulo: t.corta || (faltan[0]?.t ?? t.titulo), fecha: f, min: t.minCorta, pasos: faltan.slice(0, mitad) };
  const segunda = { titulo: t.titulo, fecha: sumar(f, 1), min: t.minCorta, pasos: faltan.slice(mitad) };
  const otras = abiertas(al).filter((x) => x.id !== t.id && x.fecha <= domingo);
  const quedan = otras.filter((x) => x.min <= 15);
  const pasan = otras.filter((x) => x.min > 15);
  const semana = [primera, segunda, ...quedan];
  return {
    tareaId, primera, segunda, partes: faltan.length > 1 || !!t.corta,
    quedan: quedan.map(({ id: i, titulo, fecha, min }) => ({ id: i, titulo, fecha, min })),
    pasan: pasan.map(({ id: i, titulo, fecha, min }) => ({ id: i, titulo, fecha, min, nueva: sumar(fecha < f ? f : fecha, 7) })),
    antes: { tareas: otras.length + 1, min: t.min }, despues: { tareas: semana.length, min: t.minCorta },
  };
}

// ---------- Semáforo ----------
export function semaforo(al, aj) {
  if (al.estado === 'invitado') return { color: 'gris', texto: 'Sin activar', dias: 0 };
  const acc = accesoDe(al, aj);
  if (acc === 'cerrado') return { color: 'gris', texto: 'Mentoría cerrada', dias: 0 };
  if (acc === 'vencido') return { color: 'gris', texto: 'Mes vencido', dias: 0 };
  const dias = entre(co(Date.parse(al.actividad || al.activado || al.creado)).fecha, hoy());
  if (al.trabas.some((t) => t.estado === 'abierta')) return { color: 'rojo', texto: 'Pidió ayuda', dias };
  if (dias >= aj.rojo) return { color: 'rojo', texto: `Quieto hace ${dias} días`, dias };
  if (dias >= aj.amarillo) return { color: 'amarillo', texto: `Quieto hace ${dias} días`, dias };
  return { color: 'verde', texto: 'Avanza', dias };
}

// ---------- Espacios libres para agendar ----------
const aMin = (h) => { const [a, b] = h.split(':').map(Number); return a * 60 + b; };
const aHora = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

export function espacios({ al, sesiones, aj, min, moviendo = null, dias = 60 }) {
  const otras = vivas(sesiones).filter((s) => s.id !== moviendo && s.estado === 'agendada').map((s) => [msDe(s.ini) - aj.descanso * 6e4, finDe(s) + aj.descanso * 6e4]);
  const sin = sesiones.filter((s) => s.id !== moviendo);
  const limite = ahora() + aj.minimo * 36e5;
  const out = {};
  for (let i = 0; i <= dias; i++) {
    const f = sumar(hoy(), i);
    if (aj.bloqueos.includes(f)) continue;
    const c = cicloEn(al, f);
    if (!c || horasDe(al, sin, aj, c).quedan * 60 < min) continue;
    const libres = [];
    for (const v of aj.disponibilidad.filter((x) => Number(x.dia) === diaDe(f))) {
      for (let m = aMin(v.desde); m + min <= aMin(v.hasta); m += 30) {
        const a = msDe(`${f}T${aHora(m)}`);
        const b = a + min * 6e4;
        if (a >= limite && !otras.some(([x, y]) => a < y && b > x)) libres.push(aHora(m));
      }
    }
    if (libres.length) out[f] = [...new Set(libres)].sort();
  }
  return out;
}

// ---------- Punto de partida: mismas preguntas y puntajes del Diagnóstico para Vender en Internet ----------
export const PARTIDA = [
  { id: 'experiencia', n: 'Experiencia comercial', peso: 1, t: 'Nunca has vendido lo tuyo', s: 'La técnica se aprende. Primero necesitas entender por qué alguien te compra.' },
  { id: 'tiempo', n: 'Tiempo disponible', peso: 1.2, t: 'Tu semana no tiene espacio todavía', s: 'Al inicio el tiempo pesa más que el dinero. El plan se arma con tus horas reales.' },
  { id: 'herramientas', n: 'Herramientas', peso: 0.8, t: 'Te falta entrar a las herramientas', s: 'Eso se resuelve rápido y casi todo tiene versión gratis.' },
  { id: 'capital', n: 'Capital', peso: 1, t: 'Hay poco margen para probar', s: 'Empezamos por lo que cuesta cero: conversaciones y contenido.' },
  { id: 'capacidades', n: 'Capacidades digitales', peso: 1.2, t: 'Te faltan habilidades clave', s: 'No tienes que dominarlas todas. Aprendes cada una cuando llegues a su etapa.' },
];
const PUNTOS = {
  experiencia: { nunca: 15, informal: 40, redes: 70, negocio: 90 },
  tiempo: { menos_5: 15, '5_10': 45, '10_20': 75, mas_20: 95 },
  capital: { menos_300: 15, '300_1000': 45, '1000_2500': 75, mas_2500: 95, atado: 60 },
};
export function calcularPartida(r) {
  const acotar = (v) => Math.max(0, Math.min(100, Math.round(Number(v) || 0)));
  let v;
  if (r.puntajes) v = Object.fromEntries(PARTIDA.map((d) => [d.id, acotar(r.puntajes[d.id])]));
  else {
    const hab = ['creativos', 'copy', 'campanas', 'metricas', 'landing'].map((k) => Math.min(3, Math.max(1, Number(r.habilidades?.[k]) || 1)));
    v = {
      experiencia: PUNTOS.experiencia[r.experiencia] ?? 15, tiempo: PUNTOS.tiempo[r.tiempo] ?? 15, capital: PUNTOS.capital[r.capital] ?? 15,
      herramientas: acotar(Math.min(6, (r.herramientas || []).length) * 17),
      capacidades: acotar(((hab.reduce((a, b) => a + b, 0) / 5 - 1) / 2) * 100),
    };
  }
  const total = acotar(PARTIDA.reduce((a, d) => a + v[d.id] * d.peso, 0) / PARTIDA.reduce((a, d) => a + d.peso, 0));
  const dims = PARTIDA.map((d) => ({ id: d.id, n: d.n, v: v[d.id] })).sort((a, b) => a.v - b.v);
  return { total, dims, fecha: hoy() };
}
export const frenoDe = (partida) => PARTIDA.find((d) => d.id === partida.dims[0].id);

// ---------- Avisos dentro de la app ----------
export function avisar(al, tipo, titulo, sub, href) {
  al.avisos.unshift({ id: id('v_'), tipo, t: titulo, s: sub, href, at: new Date(ahora()).toISOString(), leido: false });
  al.avisos = al.avisos.slice(0, 60);
}

export { ETAPAS };
