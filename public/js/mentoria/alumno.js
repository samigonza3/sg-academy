// Mi mentoría: lo que ve y hace el alumno.
import { api, session, protectedFile } from '../api.js';
import { go, logout } from '../app.js';
import * as K from './kit.js';
import { pintar, HAZ, lateral, inferior, temaBtn, quien } from './base.js';

const { esc, k, h1, h2, p, sm, lab, num, st, fx, fw, gr, card, hero, tile, ava, chip, bar, btn, row, rows, plano, field, opt, seg, tick, sw, suelta, err, plata, aNum, may, ic, corta, larga, hora, cuando, relativa, trabajar, formulario } = K;
const M = '/mentoria';
const NAV = [['Hoy', M, 'sun'], ['Ruta', `${M}/ruta`, 'route'], ['Números', `${M}/numeros`, 'bars'], ['Sesiones', `${M}/sesiones`, 'cal'], ['Negocio', `${M}/negocio`, 'store']];
const IC_AVISO = { msg: 'msg', cal: 'cal', route: 'route', bars: 'bars', file: 'file', card: 'card', check: 'check' };

let S = null; // la ficha
let como = null; // el administrador mirando la app de alguien
let raiz = null;
let duena = null; // de quién es la ficha que está en memoria
const q = () => (como ? `?como=${como}` : '');
export const olvidar = () => { S = null; };
async function cargar() {
  S = await api(`/mentoria/yo${q()}`);
  try { if (!como) { const t = S.tareas.find((x) => x.id === S.tareaHoy); localStorage.setItem('mm_tarea', JSON.stringify(t ? { t: t.titulo, u: session.me?.email } : null)); } } catch {}
}
async function enviar(ruta, body = {}) {
  if (como) throw new Error('Estás mirando la app del alumno. Desde aquí no se cambia nada.');
  const r = await api(`/mentoria/yo${ruta}`, { method: 'POST', body });
  if (r.listaEtapas) S = r;
  return r;
}
// Trabaja con el botón y luego va a una ruta o vuelve a pintar
const hacer = (b, ruta, body, destino) => trabajar(b, async () => {
  const r = await enviar(ruta, typeof body === 'function' ? await body() : body);
  if (typeof destino === 'function') destino(r); else if (destino) go(destino); else repintar();
  return r;
}, raiz);
let repintar = () => {};
const etapa = (n) => S.listaEtapas.find((e) => e.n === n) || S.listaEtapas[0];
const tarea = (i) => S.tareas.find((t) => t.id === i);
const sesion = (i) => S.sesiones.find((s) => s.id === i);
const proxima = () => S.sesiones.find((s) => s.estado === 'agendada' && s.ini >= S.hoy);
const nombre = () => S.nombre.split(' ')[0];
const sinLeer = () => S.avisos.filter((a) => !a.leido).length;
const h24 = (n) => `${K.dec(n)}&nbsp;${n === 1 ? 'hora' : 'horas'}`;

// ---------- Marco ----------
function pantalla(el, { nav, vuelve, cuerpo, pie = '', ancho = false, acciones, listo, limpio }) {
  const n = sinLeer();
  const cab = vuelve
    ? `<header class="m-head vuelve"><a class="m-ico" href="#${vuelve[0]}" aria-label="Volver">${ic('back', 22)}</a><strong>${vuelve[1]}</strong>${temaBtn()}</header>`
    : `<header class="m-head"><strong>Mi mentoría</strong>${temaBtn()}${limpio ? '' : `<a class="m-ico" href="#${M}/avisos" aria-label="Avisos${n ? `, ${n} sin leer` : ''}">${ic('bell', 22)}${n ? '<span class="punto"></span>' : ''}</a><a class="m-ico" href="#${M}/cuenta" aria-label="Mi cuenta">${ava(S.nombre)}</a>`}</header>`;
  const lado = limpio ? '' : lateral('Mi mentoría', [...NAV.map(([t, h, i]) => [{ Ruta: 'Mi ruta', Números: 'Mis números', Negocio: 'Mi negocio' }[t] || t, h, i]), ['Mi cuenta', `${M}/cuenta`, 'user']], { Ruta: 'Mi ruta', Números: 'Mis números', Negocio: 'Mi negocio' }[nav] || nav, `<a href="#/aula">${ic('video', 18)}Cursos de SG Academy</a>${quien(S.nombre)}`);
  const mirando = como ? `<div class="m-aviso">Estás viendo la app de ${esc(S.nombre)}<a href="#/panel/alumno/${como}">Volver al panel</a></div>` : '';
  pintar(el, `<div class="mm ${limpio ? '' : 'm-desk'}">${lado}<div class="m-cuerpo ${ancho ? 'm-ancho' : ''}">${HAZ}${mirando}${cab}<div class="m-main">${cuerpo}</div>${pie ? `<div class="m-foot">${pie}</div>` : ''}${nav ? inferior(NAV, nav) : ''}</div></div>`, acciones, (r) => { raiz = r; listo?.(r); });
}
// Formulario completo: el botón de enviar queda en el pie
const form = (cuerpo, pie) => `<form class="m-form m-st" style="gap:18px" novalidate>${cuerpo}${err()}<div class="m-st" style="gap:10px;padding-top:6px">${pie}</div></form>`;

// ---------- 1. Arranque ----------
const V = {};
V.bienvenida = (el) => pantalla(el, {
  limpio: true,
  cuerpo: h1(`${may(numTexto(S.ajustes.horas))} horas al mes. El resto pasa ${k('aquí')}.`) + p('En las sesiones decidimos. Entre una y otra, la app te dice qué hacer.')
    + rows(row('sun', 'Una tarea a la vez', 'Siempre sabes qué sigue y cuánto toma.'), row('bars', 'Tus 3 números cada semana', 'Con ellos decidimos qué mantener y qué apagar.'), row('help', 'Un botón para cuando te trabes', `Respondo en máximo ${plazo()}.`), row('cal', `${S.ajustes.horas} horas al mes conmigo`, 'Tú eliges cómo repartirlas.'))
    + sm('El avance depende de tu oferta, tu ejecución y tu constancia. Aquí no hay ingresos garantizados.'),
  pie: btn('Ver mi punto de partida', `${M}/partida`),
});
const numTexto = (n) => ['cero', 'una', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez'][n] || String(n);
const plazo = () => `${S.ajustes.plazoDias} ${S.ajustes.plazoDias === 1 ? 'día hábil' : 'días hábiles'}`;

V.partida = (el, [], qy) => {
  const vuelve = S.arranque.hecho ? [`${M}/negocio`, 'Mi negocio'] : [`${M}/bienvenida`, 'Tu arranque, 1 de 3'];
  if (!S.partida || qy.rehacer) {
    return pantalla(el, {
      vuelve, limpio: !S.arranque.hecho,
      cuerpo: h1(`Ubiquemos tu ${k('punto de partida')}`) + p('Son las mismas preguntas del Diagnóstico para Vender en Internet. No es una nota: dice por dónde empezar.') + form(
        st(h2('¿Has vendido algo antes?'), opt('experiencia', 'nunca', 'Nunca he vendido nada'), opt('experiencia', 'informal', 'Algo informal, a conocidos o por catálogo'), opt('experiencia', 'redes', 'Sí, por Instagram, WhatsApp o Marketplace'), opt('experiencia', 'negocio', 'Tengo o tuve un negocio con clientes'))
        + st(h2('¿Cuántas horas reales a la semana puedes dedicarle?'), seg('tiempo', [['menos_5', 'Menos de 5'], ['5_10', '5 a 10'], ['10_20', '10 a 20'], ['mas_20', 'Más de 20']], '', 2))
        + st(h2('¿Cuáles de estas herramientas ya has usado?'), card([['meta', 'Administrador de anuncios de Meta'], ['tiktok', 'TikTok Ads'], ['tienda', 'Shopify u otro creador de tiendas'], ['edicion', 'Canva o CapCut'], ['ia', 'ChatGPT, Claude u otra IA'], ['hojas', 'Excel o Google Sheets']].map(([a, b]) => tick(`h_${a}`, b)).join('')))
        + st(h2('¿Con cuánto dinero cuentas para arrancar?'), p('Sin endeudarte y sin tocar tus gastos.', 'm-md'), opt('capital', 'menos_300', 'Menos de $1,2 millones'), opt('capital', '300_1000', 'De $1,2 a 4 millones'), opt('capital', '1000_2500', 'De $4 a 10 millones'), opt('capital', 'mas_2500', 'Más de $10 millones'), opt('capital', 'atado', 'Lo tengo, pero está atado', 'Un CDT, una liquidación o un pago pendiente'))
        + st(h2('¿Qué tan bien manejas esto hoy?'), ...[['creativos', 'Grabar y editar videos'], ['copy', 'Escribir textos y ofertas'], ['campanas', 'Armar campañas y presupuestos'], ['metricas', 'Leer métricas y decidir con ellas'], ['landing', 'Construir y mejorar una página']].map(([a, b]) => st(p(b, 'm-fu'), seg(`s_${a}`, [['1', 'No sé'], ['2', 'A medias'], ['3', 'Lo domino']], '')))),
        btn('Ver mi punto de partida', null, { submit: true }),
      ),
      acciones: {
        enviar: (b) => hacer(b, '/partida', () => {
          const f = formulario(raiz.querySelector('form'));
          const hab = ['creativos', 'copy', 'campanas', 'metricas', 'landing'];
          if (!f.experiencia || !f.tiempo || !f.capital || hab.some((x) => !f[`s_${x}`])) throw new Error('Te falta responder alguna pregunta');
          return { experiencia: f.experiencia, tiempo: f.tiempo, capital: f.capital, herramientas: Object.keys(f).filter((x) => x.startsWith('h_') && f[x]), habilidades: Object.fromEntries(hab.map((x) => [x, Number(f[`s_${x}`])])) };
        }, `${M}/partida`),
      },
    });
  }
  const d = S.partida.dims;
  return pantalla(el, {
    vuelve, limpio: !S.arranque.hecho,
    cuerpo: h1(`${S.arranque.hecho ? 'Empezaste' : 'Empiezas'} en ${k(S.partida.total)} de 100`) + p('Sale de las preguntas del Diagnóstico para Vender en Internet. No es una nota: dice por dónde empezar.')
      + hero(lab(S.arranque.hecho ? 'Lo que más te frenaba' : 'Lo que más te frena hoy'), h2(d[0].v >= 70 ? 'Partes con una base pareja' : S.freno.t, 22), p(d[0].v >= 70 ? 'Ningún punto te frena de verdad. Vamos directo a tu oferta.' : S.freno.s, 'm-md'))
      + card(d.map((x, i) => st(fx(p(x.n, 'm-md m-fu'), num(x.v, 16, i === 0 ? 'key' : '')), `<div class="m-bar"><i style="width:${x.v}%;${i ? 'background:var(--m-mu)' : ''}"></i></div>`)).join(''))
      + btn('Mis respuestas cambiaron', `${M}/partida?rehacer=1`, { c: 'txt' }),
    pie: S.arranque.hecho ? '' : btn('Es correcto, seguir', `${M}/arranque`),
  });
};

V.arranque = (el) => pantalla(el, {
  vuelve: S.arranque.hecho ? [`${M}/negocio`, 'Mi negocio'] : [`${M}/partida`, 'Tu arranque, 2 de 3'], limpio: !S.arranque.hecho,
  cuerpo: h1('¿Qué vas a vender?') + form(
    st(...[['servicio', 'Un servicio', 'Tu oficio o conocimiento, por horas o paquete'], ['fisico', 'Un producto físico', 'Se empaca y se envía'], ['artesania', 'Una artesanía', 'La haces con tus manos'], ['digital', 'Un producto digital', 'Plantilla, guía o archivo'], ['nose', 'Aún no lo sé', 'Lo decidimos en la primera sesión']].map(([v, a, b]) => opt('camino', v, a, b, S.arranque.camino === v)))
    + st(h2('¿Cuántas horas reales tienes por semana?'), seg('horas', ['3 a 5', '6 a 8', '9 a 12', 'Más'].map((x) => [x, x]), S.arranque.horas), sm('Descuenta empleo, familia y descanso. El plan se arma con este dato.')),
    btn(S.arranque.hecho ? 'Guardar' : 'Seguir', null, { submit: true }),
  ),
  acciones: { enviar: (b) => hacer(b, '/arranque', () => { const f = formulario(raiz.querySelector('form')); if (!f.camino || !f.horas) throw new Error('Elige qué vas a vender y tus horas'); return f; }, S.arranque.hecho ? `${M}/negocio` : `${M}/primera`) },
});

// ---------- Agendar: sirve para la primera sesión, para otra y para mover ----------
async function agenda(el, { id, primera }) {
  const mov = id && sesion(id);
  let min = mov?.min || (primera ? 120 : 60);
  let dia = null; let h = null; let libres = {}; let ver = S.hoy.slice(0, 7);
  const traer = async () => {
    const r = await api(`/mentoria/yo/espacios?min=${min}${mov ? `&moviendo=${id}` : ''}${como ? `&como=${como}` : ''}`);
    libres = r.espacios;
    const f = Object.keys(libres).sort();
    if (!libres[dia]) dia = null;
    if (f.length && !f.some((x) => x.startsWith(ver))) ver = f[0].slice(0, 7);
    h = null;
  };
  await traer();
  const pinta = () => {
    const hay = Object.keys(libres).length;
    const queda = S.horas.quedan + (mov && mov.ini.slice(0, 10) < S.horas.hasta ? mov.min / 60 : 0);
    pantalla(el, {
      vuelve: primera ? [`${M}/arranque`, 'Tu arranque, 3 de 3'] : [`${M}/sesiones`, 'Mis sesiones'], limpio: primera,
      cuerpo: h1(primera ? 'Agenda tu primera sesión' : 'Elige día y hora')
        + (primera ? p('Definimos la meta del mes, las etapas que tocan y tus primeras tareas. Dos horas suelen ser suficientes.') : mov ? card(lab('Hoy está para'), h2(may(cuando(mov.ini)))) : '')
        + st(p('Duración', 'm-md m-fu'), `<div class="m-seg" style="--n:4">${[[30, '30 min'], [60, '1 hora'], [90, '1,5 h'], [120, '2 horas']].map(([v, t]) => `<label><input type="radio" name="min" value="${v}" data-a="min"${v === min ? ' checked' : ''}>${t}</label>`).join('')}</div>`)
        + (hay ? K.calendario(ver, { libres, sel: dia, hoy: S.hoy }) : hero(h2('No hay espacios para esa duración'), p(queda * 60 < min ? `Te quedan ${h24(queda)} de este mes. Prueba con menos tiempo${S.espera ? '' : ' o renueva para abrir el siguiente'}.` : 'Samuel aún no abre más horarios. Prueba otra duración o escríbele.', 'm-md')))
        + (dia ? st(sm(`${may(larga(dia))}, hora de Colombia`), `<div class="m-seg" style="--n:3">${libres[dia].map((x) => `<button type="button" class="m-hora" data-a="hora" data-h="${x}" aria-pressed="${x === h}">${hora(x)}</button>`).join('')}</div>`) : '')
        + (h ? sm(queda - min / 60 >= 0 && dia < S.horas.hasta ? `Después de esta sesión te quedan ${h24(queda - min / 60)} de este mes.` : '') : '') + err(),
      pie: btn(h ? `Confirmar ${larga(dia)}, ${hora(h)}` : 'Elige un día y una hora', 'confirmar') + (primera ? btn('Agendar después', 'luego', { c: 'txt' }) : ''),
      acciones: {
        min: async (x) => { min = Number(x.value); await traer(); pinta(); },
        mes: (x) => { ver = K.otroMes(ver, Number(x.dataset.n)); if (ver < S.hoy.slice(0, 7)) ver = S.hoy.slice(0, 7); pinta(); },
        dia: (x) => { dia = x.dataset.f; h = libres[dia].length === 1 ? libres[dia][0] : null; pinta(); },
        hora: (x) => { h = x.dataset.h; pinta(); },
        confirmar: async (b) => {
          if (!h) { raiz.querySelector('.m-err').textContent = 'Elige un día y una hora'; return; }
          const r = await hacer(b, mov ? `/sesion/${id}` : '/sesion', { ini: `${dia}T${h}`, min }, (x) => go(`${M}/sesiones/${x.sesion}/lista`));
          if (!r) { const m = raiz.querySelector('.m-err').textContent; await traer(); pinta(); raiz.querySelector('.m-err').textContent = m; }
        },
        luego: (b) => hacer(b, '/arranque', { hecho: true }, M),
      },
      listo: (r) => { r.querySelector('[data-a="confirmar"]').disabled = !h; },
    });
  };
  pinta();
}
V.primera = (el) => agenda(el, { primera: true });
V.agendar = (el) => agenda(el, {});
V.mover = (el, [i]) => (sesion(i) ? agenda(el, { id: i }) : go(`${M}/sesiones`));

// ---------- 2. Hoy ----------
function semana() {
  const l = K.lunes(S.hoy);
  return `<div class="m-semana">${['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((d, i) => {
    const f = K.sumar(l, i);
    const hecha = S.tareas.some((t) => t.entrega && K.local(t.entrega.at).slice(0, 10) === f) || S.checkins.some((c) => c.fecha === f);
    const ses = S.sesiones.some((s) => s.ini.slice(0, 10) === f && s.estado === 'agendada');
    return `<div class="${f === S.hoy ? 'hoy' : ''}"><small>${d}</small>${num(Number(f.slice(8)), 17)}<span>${ses ? ic('video', 14) : hecha ? ic('check', 14, 3) : ''}</span></div>`;
  }).join('')}</div>`;
}
const PREVIO = [['q', 'Qué quieres vender, en una frase'], ['tres', 'Tres personas que podrían comprarte'], ['cuanto', 'Cuánto puedes invertir sin tocar tus gastos']];
function videollamada(s) {
  if (s.cerca && s.enlace) return btn('Entrar a la videollamada', s.enlace, { i: 'video' });
  return '';
}
V.hoy = (el) => {
  if (S.acceso === 'vencido' || S.acceso === 'cerrado') return V.sinacceso(el);
  if (!S.arranque.hecho) return V.bienvenida(el);
  const t = tarea(S.tareaHoy);
  const px = proxima();
  const resp = S.trabas.find((x) => x.estado === 'respondida' && S.avisos.some((a) => !a.leido && a.href?.endsWith(x.id)));
  const ult = S.checkins.at(-1);
  const hecho = S.tareas.some((x) => x.entrega) || S.sesiones.some((s) => s.estado === 'hecha');
  const aviso = S.acceso === 'gracia' || K.entre(S.hoy, S.hasta) <= 5
    ? rows(row('card', S.espera ? 'Tu pago está en revisión' : S.acceso === 'gracia' ? 'Tu mes terminó' : `Tu mes termina el ${corta(S.hasta)}`, S.espera ? 'Tu acceso sigue igual' : 'Mira tu cierre y decide si sigues', { a: S.espera ? `${M}/pago` : `${M}/cierre` })) : '';

  if (!t && !hecho) {
    return pantalla(el, {
      nav: 'Hoy',
      cuerpo: h1(px ? `Nos vemos el ${k(K.DIAS[K.diaDe(px.ini.slice(0, 10))])}` : `Falta tu ${k('primera sesión')}`)
        + (px ? hero(lab('Primera sesión'), h2(may(cuando(px.ini)), 21), p(`${may(K.horas(px.min))} por videollamada. El enlace aparece aquí 15 minutos antes.`, 'm-md'), videollamada(px), btn('Contarte qué quiero lograr', `${M}/sesiones/${px.id}/preparar`, { c: px.enlace ? 'sec' : '' })) : hero(h2('Elige cuándo empezamos'), p('En esa sesión definimos tu meta y tus primeras tareas.', 'm-md'), btn('Agendar', `${M}/sesiones/agendar`)))
        + h2('Llega con esto listo') + card(PREVIO.map(([a, b]) => tick(`p_${a}`, b, { on: S.listos[`p_${a}`], tacha: true, d: { a: 'listo' } })).join('')) + sm('Tu ruta y tus tareas se activan al terminar la sesión.'),
      acciones: { listo: (x) => enviar('/listo', { k: x.name, v: x.checked }) },
    });
  }
  const sig = S.siguientes.map(tarea);
  const fecha = (x) => `${x.fecha < S.hoy ? `Era para el ${corta(x.fecha)}` : relativa(x.fecha, S.hoy)}, ${x.min} min`;
  const principal = t ? hero(fw(chip(etapa(t.etapa).nombre), chip(`${t.min} min`, 'mu'), t.estado === 'ajuste' ? chip('Pide un ajuste', 'warn') : t.fecha < S.hoy ? chip(`Desde el ${corta(t.fecha)}`, 'mu') : ''), h2(esc(t.titulo), 24), p(esc(t.estado === 'ajuste' && t.comentario ? t.comentario : t.porque), 'm-md'), btn(t.pasos.some((x) => x.done) ? 'Seguir' : 'Empezar', `${M}/tarea/${t.id}`), btn('Me trabé', `${M}/tarea/${t.id}/trabado`, { c: 'sec' }))
    : hero(h2('Terminaste lo que tenías', 23), p(px ? 'Descansa o adelanta la preparación de tu sesión.' : 'Agenda tu próxima sesión para definir lo que sigue.', 'm-md'), px ? btn('Preparar la sesión', `${M}/sesiones/${px.id}/preparar`) : btn('Agendar sesión', `${M}/sesiones/agendar`));
  const ultima = S.semanas.at(-1);
  pantalla(el, {
    nav: 'Hoy', ancho: true,
    cuerpo: st(p(may(larga(S.hoy)), 'm-md m-fu'), h1(t ? `Hoy, una sola ${k('cosa')}` : `Hoy vas ${k('al día')}`)) + aviso
      + `<div class="m-two"><div style="gap:18px">${semana()}${principal}${rows(
        resp && row('msg', 'Samuel respondió tu traba', `«${esc(resp.mensajes.findLast((m) => m.de === 'samuel').t.slice(0, 70))}»`, { a: `${M}/traba/${resp.id}` }),
        (!ult || K.entre(ult.fecha, S.hoy) >= 3) && row('sun', '¿Cómo va tu semana?', 'Check-in de 30 segundos', { a: `${M}/checkin` }),
        px && row('video', `Sesión ${relativa(px.ini.slice(0, 10), S.hoy).toLowerCase()}, ${hora(px.ini.slice(11))}`, px.prep?.tema ? 'Ya dijiste qué quieres tratar' : 'Aún no dices qué quieres tratar', { a: `${M}/sesiones/${px.id}/preparar` }),
      )}${px ? videollamada(px) : ''}</div><div style="gap:18px">${sig.length ? st(h2('Después de esta'), rows(...sig.map((x) => row(null, esc(x.titulo), fecha(x), { der: chip(etapa(x.etapa).nombre), a: `${M}/tarea/${x.id}` })))) : ''}${ultima ? card(lab('Tus 3 números'), ultima.costo !== null && ultima.techo ? K.techo(ultima.costo, ultima.techo) : '', fx(p('Lo que quedó', 'm-md'), num(plata(ultima.queda), 22)), btn('Ver mis números', `${M}/numeros`, { c: 'sec', peq: true })) : ''}</div></div>`,
  });
};

V.checkin = (el) => pantalla(el, {
  vuelve: [M, 'Check-in'],
  cuerpo: h1('¿Cómo va tu semana?') + p('Dos veces por semana. Con esto ajusto la carga de tareas.') + form(
    st(h2('Tu energía para esto'), seg('energia', [1, 2, 3, 4, 5].map((n) => [n, n]), ''), `<div class="m-fx" style="justify-content:space-between"><span class="m-lab" style="color:var(--m-mu)">Sin fuerza</span><span class="m-lab" style="color:var(--m-mu)">Con toda</span></div>`)
    + st(h2('¿Pudiste avanzar?'), opt('avance', 'si', 'Sí, terminé lo que tocaba'), opt('avance', 'poco', 'Un poco', 'Empecé y me faltó tiempo'), opt('avance', 'no', 'No pude'))
    + field('Algo que Samuel deba saber (opcional)', 'nota', { ph: 'Ejemplo: esta semana tengo cierre en la oficina', area: 2 }),
    btn('Guardar', null, { submit: true }),
  ),
  acciones: { enviar: (b) => hacer(b, '/checkin', () => formulario(raiz.querySelector('form')), () => { K.toast('Guardado. Gracias por contarme.', 'ok'); go(M); }) },
});

// ---------- Tareas ----------
const conTarea = (fn) => (el, [i], qy) => { const t = tarea(i); if (!t) { K.toast('Esa tarea ya no está en tu plan'); return go(M); } return fn(el, t, qy); };
V.tarea = conTarea((el, t) => {
  const hecha = ['entregada', 'revisada'].includes(t.estado);
  pantalla(el, {
    vuelve: [M, 'Hoy'],
    cuerpo: fw(chip(etapa(t.etapa).nombre), chip(`${t.min} min`, 'mu'), hecha ? chip(t.estado === 'revisada' ? 'Revisada' : 'Entregada', 'ok') : chip(`Para ${relativa(t.fecha, S.hoy).toLowerCase()}`, 'mu')) + h1(esc(t.titulo))
      + (t.comentario ? hero(lab('Comentario de Samuel'), p(esc(t.comentario), 'm-fu m-lineas')) : '')
      + (t.porque ? card(h2('Por qué va ahora'), p(esc(t.porque))) : '')
      + (t.pasos.length ? card(h2('Paso a paso'), `<div>${t.pasos.map((x, i) => tick(`p${i}`, esc(x.t), { on: x.done, tacha: true, fijo: hecha, d: { a: 'paso', i } })).join('')}</div>`) : '')
      + (t.cierre ? card(h2('Está terminada cuando'), p(esc(t.cierre))) : '')
      + (hecha ? card(h2('Lo que entregaste'), p(esc(t.entrega?.aprendizaje || 'Sin comentario.'), 'm-lineas'), t.entrega?.enlace ? btn('Abrir el enlace', t.entrega.enlace, { c: 'sec', peq: true }) : '', t.entrega?.archivo ? btn('Abrir el archivo', 'abrir', { c: 'sec', peq: true, d: { key: t.entrega.archivo.key } }) : '') : '')
      + rows(t.ejemplo && row('file', 'Ver un ejemplo', 'Para que lo digas a tu manera', { a: `${M}/tarea/${t.id}/ejemplo` }), ...(t.recursos || []).map((r) => row('link', esc(r.titulo), 'Recurso de la tarea', { a: r.url })), row('route', `Etapa ${t.etapa}, ${etapa(t.etapa).nombre}`, etapa(t.etapa).pregunta, { a: `${M}/ruta/${t.etapa}` })),
    pie: hecha ? '' : btn('Ya la terminé', `${M}/tarea/${t.id}/entregar`) + btn('Me trabé', `${M}/tarea/${t.id}/trabado`, { c: 'sec' }),
    acciones: { paso: (x) => enviar(`/tarea/${t.id}/paso`, { i: Number(x.dataset.i), v: x.checked }).catch((e) => { x.checked = !x.checked; throw e; }), abrir },
  });
});
async function abrir(x) {
  const w = window.open('', '_blank');
  try { const f = await protectedFile(`/mentoria/archivo/${S.id}/${encodeURIComponent(x.dataset.key)}`); if (w) w.location = f.url; else K.descargar(f.url, x.dataset.nombre || 'archivo'); } catch (e) { w?.close(); throw e; }
}
V.entregar = conTarea((el, t) => pantalla(el, {
  vuelve: [`${M}/tarea/${t.id}`, 'Tarea'],
  cuerpo: h1('Muéstrame cómo quedó') + p('Una captura, un enlace o lo que aprendiste. Con uno basta. Lo revisamos en la sesión.') + form(suelta() + field('O pega un enlace', 'enlace', { ph: 'https://', v: t.entrega?.enlace || '', mode: 'url' }) + field('¿Qué aprendiste?', 'aprendizaje', { ph: 'Ejemplo: dos me preguntaron el precio antes de ver ejemplos', area: 3, v: t.entrega?.aprendizaje || '' }), btn('Entregar', null, { submit: true })),
  acciones: { enviar: (b) => hacer(b, `/tarea/${t.id}/entregar`, async () => ({ ...formulario(raiz.querySelector('form')), ...(await K.leerArchivo(raiz.querySelector('[type=file]'))) }), `${M}/tarea/${t.id}/lista`) },
}));
V.terminada = conTarea((el, t) => {
  const de = S.tareas.filter((x) => x.etapa === t.etapa);
  const ok = de.filter((x) => x.entrega && x.estado !== 'ajuste').length;
  const sig = tarea(S.tareaHoy);
  pantalla(el, {
    limpio: true,
    cuerpo: `<div class="m-st" style="gap:20px;padding-top:44px">${tile('check', true)}${h1(`Listo. ${k('Una menos')}.`)}${p(`Con esta completas ${ok} de ${de.length} ${de.length === 1 ? 'tarea' : 'tareas'} de ${etapa(t.etapa).nombre}.`)}${bar((ok / de.length) * 100)}</div>`
      + (sig ? card(lab(sig.fecha > S.hoy ? `Sigue ${relativa(sig.fecha, S.hoy).toLowerCase()}` : 'La que sigue'), h2(esc(sig.titulo)), p(`${sig.min} min.`, 'm-md')) : '') + sm('Si hoy ya no te da la energía, descansa. La siguiente ya tiene su día.'),
    pie: btn('Volver a Hoy', M) + btn('Ver mi ruta', `${M}/ruta`, { c: 'sec' }),
  });
});
V.trabado = conTarea((el, t) => {
  const it = (i, a, b, h) => `<a class="m-opt" href="#${M}/tarea/${t.id}/${h}">${tile(i)}<span class="t">${a}<small>${b}</small></span>${ic('right', 18)}</a>`;
  pantalla(el, {
    vuelve: [`${M}/tarea/${t.id}`, 'Tarea'],
    cuerpo: h1(`¿Qué te ${k('frenó')}?`) + p('Lo que ya hiciste queda guardado. Según lo que elijas, la tarea cambia o me llega un aviso.')
      + st(it('help', 'No entiendo cómo hacerlo', t.ejemplo ? 'Te muestro un ejemplo y, si no basta, me preguntas' : 'Me cuentas dónde quedaste y te respondo', t.ejemplo ? 'ejemplo?traba=1' : 'preguntar?motivo=entiendo'), it('clock', 'No tuve tiempo', `La partimos en algo de ${t.minCorta} minutos y movemos lo demás`, 'ajustado'), it('card', 'Me falta plata, acceso o material', 'Buscamos otra forma de avanzar', 'preguntar?motivo=recursos'), it('route', 'Cambió mi objetivo', 'Lo revisamos antes de seguir', 'preguntar?motivo=objetivo'))
      + sm('Decirlo a tiempo me ayuda a ajustar tu plan.'),
  });
});
V.ejemplo = conTarea((el, t, qy) => (t.ejemplo ? pantalla(el, {
  vuelve: [`${M}/tarea/${t.id}${qy.traba ? '/trabado' : ''}`, qy.traba ? 'Me trabé' : 'Tarea'],
  cuerpo: h1(`Mira un ${k('ejemplo')}`) + p('Así puede sonar. Cámbialo a tu manera de hablar.') + hero(lab('Ejemplo'), `<p class="m-fu m-lineas" style="font-size:18px">${esc(t.ejemplo.texto)}</p>`, btn('Copiar', 'copiar', { c: 'sec', peq: true }))
    + (t.ejemplo.puntos.length ? card(h2('¿Qué tiene este ejemplo?'), `<div>${t.ejemplo.puntos.map((x) => tick('', esc(x), { on: true, fijo: true })).join('')}</div>`) : ''),
  pie: btn('Ya entendí, seguir', `${M}/tarea/${t.id}`) + btn('Sigo sin entender', `${M}/tarea/${t.id}/preguntar?motivo=entiendo`, { c: 'sec' }),
  acciones: { copiar: () => K.copiar(t.ejemplo.texto) },
}) : go(`${M}/tarea/${t.id}/preguntar?motivo=entiendo`)));
V.preguntar = conTarea((el, t, qy) => pantalla(el, {
  vuelve: [`${M}/tarea/${t.id}/trabado`, 'Me trabé'],
  cuerpo: h1('Cuéntame dónde quedaste') + card(lab('Sobre la tarea'), p(esc(t.titulo), 'm-fu')) + form(field(qy.motivo === 'recursos' ? '¿Qué te falta y qué has intentado?' : qy.motivo === 'objetivo' ? '¿Qué cambió?' : '¿Qué intentaste y qué pasó?', 'texto', { area: 5, ph: 'Con tus palabras. No tiene que quedar bonito.' }) + suelta('Agregar captura (opcional)') + card(fx(tile('clock'), p(`Respondo en máximo ${plazo()}. Si es de fondo, lo pasamos a la sesión.`, 'm-md'))), btn('Enviar a Samuel', null, { submit: true })),
  acciones: { enviar: (b) => hacer(b, '/traba', async () => ({ tareaId: t.id, motivo: qy.motivo || 'entiendo', ...formulario(raiz.querySelector('form')), ...(await K.leerArchivo(raiz.querySelector('[type=file]'))) }), (r) => go(`${M}/traba/${r.traba}`)) },
}));
V.traba = (el, [i]) => {
  const t = S.trabas.find((x) => x.id === i);
  if (!t) return go(M);
  if (!como && S.avisos.some((a) => !a.leido && a.href?.endsWith(i))) S.avisos.filter((a) => !a.leido && a.href?.endsWith(i)).forEach((a) => { enviar('/avisos', { id: a.id }).catch(() => {}); });
  const viva = t.estado !== 'resuelta';
  const est = { abierta: chip(t.enSesion ? 'Va para la sesión' : 'Esperando respuesta', 'warn'), respondida: chip('Respondida', 'ok'), resuelta: chip('Resuelta', 'mu') }[t.estado];
  return pantalla(el, {
    vuelve: [M, 'Me trabé'],
    cuerpo: card(lab('Tu traba'), p(esc(t.tarea || 'Pregunta general'), 'm-fu'), est)
      + t.mensajes.map((m) => `<div class="m-bub ${m.de === 'alumno' ? 'yo' : ''}"><p>${esc(m.t)}</p>${m.archivo ? btn('Ver archivo', 'abrir', { c: 'txt', peq: true, auto: true, d: { key: m.archivo.key } }) : ''}${sm(`${{ alumno: 'Tú', samuel: 'Samuel', app: 'La app' }[m.de]}, ${K.hace(m.at, S.hoy).toLowerCase()}`)}</div>`).join('')
      + (t.estado === 'abierta' && t.vence ? sm(`Te respondo antes del ${cuando(K.local(t.vence))}.`) : '')
      + (t.cambio ? card(lab('Cambio en tu plan'), p(`${esc(t.cambio)}.`.replace('..', '.'), 'm-md'), tarea(t.tareaId) ? btn('Abrir la tarea', `${M}/tarea/${t.tareaId}`, { peq: true }) : '') : '')
      + (viva ? form(field(t.estado === 'abierta' ? 'Agregar algo' : 'Responder', 'texto', { ph: 'Escribe aquí', area: 2 }), btn('Enviar', null, { submit: true, c: 'sec' })) : ''),
    pie: viva ? btn('Ya lo resolví', 'resuelta') + (t.enSesion ? '' : btn('Pasarlo a la sesión', 'sesion', { c: 'sec' })) : '',
    acciones: { abrir, enviar: (b) => hacer(b, `/traba/${i}`, () => { const f = formulario(raiz.querySelector('form')); if (!f.texto.trim()) throw new Error('Escribe tu mensaje'); return f; }), resuelta: (b) => hacer(b, `/traba/${i}/resuelta`, {}, tarea(t.tareaId) ? `${M}/tarea/${t.tareaId}` : M), sesion: (b) => hacer(b, `/traba/${i}/sesion`, {}, () => { K.toast('Queda en la agenda de tu próxima sesión', 'ok'); repintar(); }) },
  });
};
V.ajustado = conTarea(async (el, t) => {
  const x = como ? null : await api(`/mentoria/yo/tarea/${t.id}/plan`, { method: 'POST', body: {} });
  if (!x) return go(`${M}/tarea/${t.id}`);
  const cambio = (l, a, b) => st(sm(l), fw(`<s class="m-num" style="font-size:15px;color:var(--m-mu)">${a}</s>`, ic('right', 16), num(b, 20)));
  const f = (o) => row(null, esc(o.titulo), relativa(o.fecha, S.hoy), { der: chip(`${o.min} min`, 'mu') });
  return pantalla(el, {
    vuelve: [`${M}/tarea/${t.id}/trabado`, 'Me trabé'],
    cuerpo: h1(`Así queda tu ${k('semana')}`) + p(`${x.partes ? 'Partí la tarea en algo más corto' : 'Dejé la tarea para hoy'}${x.pasan.length ? ' y moví lo que no es urgente' : ''}. La fecha de tu sesión no cambia.`)
      + hero(gr(2, cambio('Tareas esta semana', x.antes.tareas, x.despues.tareas - (x.segunda.pasos.length ? 0 : 1)), cambio('Tiempo por tarea', `${x.antes.min} min`, `${x.despues.min} min`)))
      + rows(f(x.primera), x.partes && x.segunda.pasos.length ? f(x.segunda) : '', ...x.quedan.map(f)) + (x.pasan.length ? card(lab('Pasa a la otra semana'), ...x.pasan.map((o) => p(esc(o.titulo), 'm-fu'))) : '') + err(),
    pie: btn('Usar este plan', 'usar') + btn('Dejarlo como estaba', M, { c: 'txt' }),
    acciones: { usar: (b) => hacer(b, `/tarea/${t.id}/plan`, { aplicar: true }, M) },
  });
});

// ---------- 3. Ruta ----------
const progreso = (n) => { const l = S.tareas.filter((t) => t.etapa === n); return [l.filter((t) => t.entrega && t.estado !== 'ajuste').length, l.length]; };
V.ruta = (el) => {
  const listas = S.listaEtapas.filter((e) => S.etapas[e.n]?.cerrada).length;
  const m = S.meta;
  pantalla(el, {
    nav: 'Ruta',
    cuerpo: h1(listas === 11 ? `Completaste ${k('la ruta')}` : `Vas en la etapa ${k(S.etapaActual)}`) + fw(S.camino ? chip(`Camino: ${S.camino.toLowerCase()}`) : '', chip(`${listas} de 11 listas`, 'mu'))
      + (m ? card(lab('Tu meta'), h2(esc(m.texto)), m.total ? fx(`<div class="crece">${bar((m.actual / m.total) * 100)}</div>`, num(`${K.miles(m.actual)} de ${K.miles(m.total)}`, 16)) : '', m.total ? `<div class="m-fx"><button type="button" class="m-ico borde" data-a="meta" data-n="-1" aria-label="Restar uno">−</button>${sm('Actualízala cuando avances').replace('class="', 'style="text-align:center" class="')}<button type="button" class="m-ico borde" data-a="meta" data-n="1" aria-label="Sumar uno">${ic('plus', 18)}</button></div>` : '') : card(lab('Tu meta'), p('La definimos en la próxima sesión.')))
      + `<div class="m-ruta">${S.listaEtapas.map((e) => {
        const ok = S.etapas[e.n]?.cerrada; const aqui = e.n === S.etapaActual && !ok; const [a, b] = progreso(e.n);
        return `<a href="#${M}/ruta/${e.n}" class="${ok ? 'lista' : aqui ? 'aqui' : ''}"><span class="d">${ok ? ic('check', 18, 3) : e.n}</span><span class="t">${e.nombre}${aqui ? `<small>Estás aquí${b ? `. ${a} de ${b} tareas` : ''}</small>` : ''}</span></a>`;
      }).join('')}</div>`,
    acciones: { meta: (x) => hacer(x, '/meta', { actual: Math.max(0, m.actual + Number(x.dataset.n)) }) },
  });
};
V.etapa = (el, [n]) => {
  const e = etapa(n); const d = S.etapas[e.n] || {}; const l = S.tareas.filter((t) => t.etapa === e.n);
  const act = S.tareaHoy && tarea(S.tareaHoy)?.etapa === e.n;
  const ses = S.sesiones.filter((s) => s.resumen).at(-1);
  pantalla(el, {
    vuelve: [`${M}/ruta`, 'Mi ruta'],
    cuerpo: fw(chip(`Etapa ${e.n}`), d.cerrada ? chip(`Cerrada el ${corta(d.cerrada)}`, 'ok') : chip(e.n === S.etapaActual ? 'En curso' : 'Más adelante', 'mu')) + h1(e.nombre) + p(e.pregunta)
      + hero(lab('La cierras cuando'), `<p class="m-fu" style="font-size:17px">${esc(d.cierre || e.cierre)}</p>`, d.total ? fx(`<div class="crece">${bar((d.actual / d.total) * 100)}</div>`, num(`${d.actual} de ${d.total}`, 16)) : '')
      + (l.length ? st(h2('Tareas'), rows(...l.map((t) => row(t.entrega && t.estado !== 'ajuste' ? 'check' : null, esc(t.titulo), t.entrega && t.estado !== 'ajuste' ? 'Terminada' : `${relativa(t.fecha, S.hoy)}, ${t.min} min`, { a: `${M}/tarea/${t.id}` })))) : card(p(e.n > S.etapaActual ? 'Las tareas aparecen cuando llegues a esta etapa.' : 'Esta etapa no tiene tareas en tu plan.', 'm-md')))
      + (ses ? rows(row('msg', 'Lo que acordamos', `Sesión del ${corta(ses.ini.slice(0, 10))}`, { a: `${M}/sesiones/${ses.id}` })) : ''),
    pie: act ? btn('Hacer la tarea de hoy', `${M}/tarea/${S.tareaHoy}`) : '',
  });
};

// ---------- Números ----------
const VER = {
  mantener: ['ok', 'Puedes mantener el anuncio'], apagar: ['bad', 'Cuesta más de lo que puedes pagar'], esperar: ['warn', 'Aún no hay ventas para decidir'], 'sin-pauta': ['mu', 'Semana sin anuncios'],
};
const explica = (w) => (w.costo === null ? (w.pauta ? `Pusiste ${plata(w.pauta)} en anuncios y todavía no hay ventas.` : 'No hubo ventas ni anuncios.') : w.pauta ? `Cada venta te costó ${plata(w.costo)} y podías pagar hasta ${plata(w.techo)}.` : 'Vendiste sin gastar en anuncios.');
const n3 = (i, t, v, d, c) => card(lab(`${i}. ${t}`), num(v, 34, c), p(d, 'm-md'));
V.numeros = (el) => {
  const w = S.semanas.at(-1);
  const ventas = S.semanas.reduce((a, x) => a + x.ventas, 0);
  if (!ventas) {
    const n = S.negocio;
    return pantalla(el, {
      nav: 'Números',
      cuerpo: h1(`Todavía no hay ventas. ${w?.conversaciones ? `Hay ${k('conversaciones')}.` : `Empieza por ${k('tu techo')}.`}`) + p('Mientras llega la primera, mide lo que sí controlas.')
        + hero(lab(w ? `Semana del ${K.semanaDe(w.ini)}` : 'Esta semana'), gr(2, st(num(w?.conversaciones || 0, 44), p('conversaciones reales', 'm-md')), st(num(w?.pidieron || 0, 44), p('pidieron precio', 'm-md'))), w?.pauta ? p(explica(w), 'm-md') : '')
        + card(h2('Calcula tu techo antes de vender'), p('Precio menos lo que te cuesta entregar. Es lo máximo que podrías pagar por una venta.', 'm-md'), form(gr(2, field('Precio', 'precio', { t: 'plata', v: n.precio || '', ph: '180.000' }), field('Costo de entregar', 'costo', { t: 'plata', v: n.costo || '', ph: '20.000' })) + fx(p('Tu techo', 'm-fu'), `<span class="m-num" data-techo style="font-size:26px;color:var(--m-key)">${S.techo ? plata(S.techo) : '$0'}</span>`), btn('Guardar mi techo', null, { submit: true, c: 'sec' }))),
      pie: btn('Cargar la semana', `${M}/numeros/cargar`) + (S.semanas.length ? btn('Ver todas las semanas', `${M}/numeros/historial`, { c: 'txt' }) : ''),
      acciones: { enviar: (b) => hacer(b, '/negocio', () => formulario(raiz.querySelector('form')), () => { K.toast('Techo guardado', 'ok'); repintar(); }) },
      listo: (r) => r.querySelector('form').addEventListener('input', () => { const f = formulario(r.querySelector('form')); const t = aNum(f.precio) - aNum(f.costo); r.querySelector('[data-techo]').textContent = plata(Math.max(0, t)); }),
    });
  }
  return pantalla(el, {
    nav: 'Números',
    cuerpo: st(p(`Semana del ${K.semanaDe(w.ini)}`, 'm-md m-fu'), h1(w.queda >= 0 ? `Te quedaron ${k(plata(w.queda))}` : `Esta semana faltaron ${k(plata(-w.queda))}`))
      + hero(p(explica(w), 'm-fu'), w.costo !== null && w.techo > 0 ? K.techo(w.costo, w.techo) : '', chip(VER[w.veredicto][1], VER[w.veredicto][0]))
      + n3(1, 'Tu techo', w.techo > 0 ? plata(w.techo) : 'Sin dato', 'Lo máximo que puedes pagar por conseguir una venta sin perder.') + n3(2, 'Tu costo', w.costo === null ? 'Sin ventas' : plata(w.costo), 'Lo que pagaste de verdad en anuncios por cada venta.', 'key') + n3(3, 'Lo que queda', plata(w.queda), 'Lo que cobraste menos costos y anuncios.', w.queda < 0 ? 'warn' : '')
      + (S.semanas.length > 1 ? card(h2('Lo que quedó, por semana'), K.barras(S.semanas)) : '') + btn('Ver todas las semanas', `${M}/numeros/historial`, { c: 'txt' }),
    pie: btn('Cargar una semana', `${M}/numeros/cargar`),
  });
};
V.cargar = (el, [], qy) => {
  const esta = K.lunes(S.hoy);
  const ini = qy.ini || (K.diaDe(S.hoy) === 0 || S.semanas.some((w) => w.ini === K.sumar(esta, -7)) ? esta : K.sumar(esta, -7));
  const w = S.semanas.find((x) => x.ini === ini) || {};
  const v = (x) => (w[x] === undefined ? '' : w[x]);
  pantalla(el, {
    vuelve: [`${M}/numeros`, 'Mis números'],
    cuerpo: h1('Cuatro datos y listo') + p('Los 3 números se calculan solos.')
      + form(field('Semana', 'ini', { v: ini, t: Array.from({ length: 10 }, (_, i) => K.sumar(esta, -7 * i)).map((f) => [f, `${K.semanaDe(f)}${S.semanas.some((x) => x.ini === f) ? ' (ya cargada)' : ''}`]) })
        + field('¿Cuántas ventas cerraste?', 'ventas', { t: 'number', mode: 'numeric', v: v('ventas'), ph: '0', help: 'Solo las que ya te pagaron.' }) + field('¿Cuánto cobraste en total?', 'cobrado', { t: 'plata', v: v('cobrado'), ph: '0' }) + field('¿Cuánto te costó entregarlas?', 'entregar', { t: 'plata', v: v('entregar'), ph: '0', help: 'Programas, materiales, comisiones, envíos.' }) + field('¿Cuánto pusiste en anuncios?', 'pauta', { t: 'plata', v: v('pauta'), ph: '0', help: 'Si no pautaste, escribe 0.' })
        + gr(2, field('Conversaciones reales', 'conversaciones', { t: 'number', v: v('conversaciones'), ph: '0' }), field('Pidieron precio', 'pidieron', { t: 'number', v: v('pidieron'), ph: '0' }))
        + hero(`<div class="m-gr" style="--n:3" data-res aria-live="polite"></div>`), btn('Guardar semana', null, { submit: true })),
    acciones: { enviar: (b) => hacer(b, '/semana', () => { const f = formulario(raiz.querySelector('form')); if (f.ventas === '' && f.pauta === '' && f.conversaciones === '') throw new Error('Escribe al menos las ventas. Si no hubo, pon 0.'); return f; }, `${M}/numeros`) },
    listo: (r) => {
      const f = r.querySelector('form');
      const calc = () => {
        const x = formulario(f); const n = aNum(x.ventas); const c = aNum(x.cobrado); const e = aNum(x.entregar); const a = aNum(x.pauta);
        const te = n ? Math.round((c - e) / n) : S.techo;
        r.querySelector('[data-res]').innerHTML = [['Techo', te > 0 ? plata(te) : 'Sin dato'], ['Costo', n ? plata(Math.round(a / n)) : 'Sin ventas'], ['Queda', plata(c - e - a)]].map(([l, y]) => st(sm(l), num(y, 17))).join('');
      };
      calc(); f.addEventListener('input', calc);
      f.elements.ini.addEventListener('change', () => go(`${M}/numeros/cargar?ini=${f.elements.ini.value}`));
    },
  });
};
V.historial = (el) => {
  const l = S.semanas; const vt = l.reduce((a, w) => a + w.ventas, 0); const q = l.reduce((a, w) => a + w.queda, 0);
  if (!l.length) return go(`${M}/numeros`);
  return pantalla(el, {
    vuelve: [`${M}/numeros`, 'Mis números'],
    cuerpo: h1(`${l.length === 1 ? 'Una semana' : `${l.length} semanas`}, ${k(vt === 1 ? 'una venta' : `${vt} ventas`)}`) + p(`${q >= 0 ? `Te quedaron ${plata(q)}` : `Has puesto ${plata(-q)} más de lo que entró`} después de costos y anuncios.`)
      + (l.length > 1 ? card(h2('Lo que quedó, por semana'), K.barras(l)) : '')
      + rows(...[...l].reverse().map((w) => row(null, K.semanaDe(w.ini), w.ventas ? `${w.ventas} ${w.ventas === 1 ? 'venta' : 'ventas'}, costo ${plata(w.costo)}` : `Sin ventas, ${plata(w.pauta)} en anuncios`, { der: num(plata(w.queda), 16, w.queda < 0 ? 'warn' : ''), a: `${M}/numeros/cargar?ini=${w.ini}` })))
      + S.lecturas.map((x) => card(lab('Lectura de Samuel'), p(esc(x.t), 'm-fu m-lineas'), sm(K.hace(x.at, S.hoy)))).join('') + (l.length < 8 ? sm('Pocas semanas no alcanzan para conclusiones grandes. Sirven para decidir la siguiente.') : ''),
  });
};

// ---------- 4. Sesiones ----------
V.sesiones = (el) => {
  const px = proxima(); const otras = S.sesiones.filter((s) => s.estado === 'agendada' && s.ini >= S.hoy && s !== px); const ant = S.sesiones.filter((s) => s.estado === 'hecha' || (s.estado === 'agendada' && s.ini < S.hoy)).reverse(); const h = S.horas;
  pantalla(el, {
    nav: 'Sesiones',
    cuerpo: h1(h.quedan ? `Te quedan ${k(h24(h.quedan))} por agendar` : `Ya usaste ${k('tus horas')} del mes`) + card(fx(p(`Hasta el ${corta(h.hasta)}`, 'm-md m-fu'), num(`${K.dec(h.usadas)} de ${K.dec(h.total)} h`, 15)), bar((h.usadas / h.total) * 100))
      + (px ? hero(lab('Próxima'), h2(may(cuando(px.ini)), 21), p(`${may(K.horas(px.min))}. ${px.prep?.tema ? esc(px.prep.tema.slice(0, 120)) : 'Aún no dices qué quieres tratar.'}`, 'm-md'), videollamada(px), btn('Preparar la sesión', `${M}/sesiones/${px.id}/preparar`), btn('Cambiar la fecha', `${M}/sesiones/${px.id}/cambiar`, { c: 'sec' })) : hero(h2('No tienes sesión agendada'), p('Elige el espacio que mejor te quede.', 'm-md'), btn('Agendar sesión', `${M}/sesiones/agendar`)))
      + rows(...otras.map((s) => row('cal', may(cuando(s.ini)), K.horas(s.min), { a: `${M}/sesiones/${s.id}/cambiar` })))
      + (ant.length ? st(h2('Anteriores'), rows(...ant.map((s) => row('file', `${may(larga(s.ini.slice(0, 10)))}, ${K.horas(s.min)}`, s.resumen ? esc(s.resumen.decision.slice(0, 80)) : 'El resumen todavía no está listo', { a: s.resumen ? `${M}/sesiones/${s.id}` : undefined })))) : '')
      + (px && h.quedan >= 0.5 ? btn('Agendar otra sesión', `${M}/sesiones/agendar`, { c: 'txt', i: 'plus' }) : ''),
  });
};
const conSesion = (fn) => (el, [i]) => { const s = sesion(i); if (!s) return go(`${M}/sesiones`); return fn(el, s); };
const calendarios = (s) => {
  const z = (ms) => new Date(ms).toISOString().replace(/[-:]|\.\d{3}/g, ''); const a = Date.parse(`${s.ini}:00-05:00`); const b = a + s.min * 6e4; const u = `${location.origin}/#${M}/sesiones`;
  return { google: `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent('Mentoría con Samuel González')}&dates=${z(a)}/${z(b)}&details=${encodeURIComponent(`El enlace de la videollamada se activa 15 minutos antes en ${u}`)}`, ics: ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//SG Academy//Mentoria//ES', 'BEGIN:VEVENT', `UID:${s.id}@academy.samuelgonzalez.org`, `DTSTAMP:${z(Date.now())}`, `DTSTART:${z(a)}`, `DTEND:${z(b)}`, 'SUMMARY:Mentoría con Samuel González', `DESCRIPTION:El enlace se activa 15 minutos antes en ${u}`, 'BEGIN:VALARM', 'TRIGGER:-PT1H', 'ACTION:DISPLAY', 'DESCRIPTION:Mentoría', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n') };
};
V.lista = conSesion((el, s) => {
  const c = calendarios(s);
  pantalla(el, {
    limpio: true,
    cuerpo: `<div class="m-st" style="gap:18px;padding-top:40px">${tile('cal', true)}${h1('Queda agendada')}<p class="m-fu" style="font-size:17px">${may(cuando(s.ini))}, hora de Colombia. ${may(K.horas(s.min))}.</p>${p('Te llega un recordatorio el día anterior y una hora antes.')}</div>`
      + rows(row('cal', 'Agregar a Google Calendar', 'Se abre con los datos listos', { a: c.google }), row('down', 'Agregar a Apple u Outlook', 'Descarga el evento', { a: 'ics' }), row('video', 'Entrar a la videollamada', 'Se activa 15 minutos antes', { der: ic('lock', 18) })),
    pie: btn('Preparar la sesión', `${M}/sesiones/${s.id}/preparar`) + btn('Volver a Hoy', M, { c: 'sec' }),
    acciones: { ics: () => K.descargar(URL.createObjectURL(new Blob([c.ics], { type: 'text/calendar' })), 'mentoria.ics') },
  });
});
V.cambiar = conSesion((el, s) => (s.estado !== 'agendada' ? go(`${M}/sesiones/${s.id}`) : pantalla(el, {
  vuelve: [`${M}/sesiones`, 'Mis sesiones'],
  cuerpo: h1('Cambiar tu sesión') + card(lab('Hoy está para'), h2(may(cuando(s.ini)))) + form(st(opt('que', 'mover', 'Moverla a otra fecha', 'Eliges un nuevo horario disponible', true), opt('que', 'cancelar', 'Cancelarla por ahora', `Tu tiempo vuelve al saldo del mes`)) + field('¿Qué pasó? (opcional)', 'motivo', { ph: 'Me ayuda a proponerte un mejor horario', area: 2 }) + card(fx(tile('clock'), p('Avísame con la mayor anticipación posible para poder darle ese espacio a otra persona.', 'm-md'))), btn('Seguir', null, { submit: true })),
  acciones: { enviar: async (b) => { const f = formulario(raiz.querySelector('form')); if (f.que === 'mover') return go(`${M}/sesiones/${s.id}/mover`); if (!(await K.confirmar('¿Cancelar la sesión?', `${may(cuando(s.ini))}. Las horas vuelven a tu saldo.`, 'Sí, cancelarla', 'bad'))) return null; return hacer(b, `/sesion/${s.id}/cancelar`, f, () => { K.toast('Sesión cancelada', 'ok'); go(`${M}/sesiones`); }); } },
})));
V.preparar = conSesion((el, s) => {
  const w = S.semanas.at(-1); const tr = S.trabas.filter((t) => t.enSesion || t.estado === 'abierta');
  const ag = [w && `Leer los números del ${K.semanaDe(w.ini)}`, ...tr.map((t) => `Tu traba: ${esc((t.mensajes[0].t || '').slice(0, 90))}`), S.meta ? `Revisar tu meta: ${esc(S.meta.texto)}` : 'Definir tu meta'].filter(Boolean);
  pantalla(el, {
    vuelve: [`${M}/sesiones`, may(larga(s.ini.slice(0, 10)))],
    cuerpo: h1(`Que ${s.min === 60 ? 'esa hora' : s.min < 60 ? 'esos minutos' : `esas ${K.horas(s.min).replace(' ', '&nbsp;')}`} ${k(s.min === 60 ? 'rinda' : 'rindan')}`) + videollamada(s) + form(field('Lo más importante que quieres resolver', 'tema', { v: s.prep?.tema || '', area: 3, ph: 'Una sola cosa, la que más te mueve la aguja' })
      + card(h2('Ya queda en la agenda'), `<div>${ag.map((t) => tick('', t, { on: true, fijo: true })).join('')}</div>`) + field('Enlace para revisar (opcional)', 'enlace', { ph: 'https://', v: s.prep?.enlace || '', mode: 'url' }) + suelta(s.prep?.archivo ? `${esc(s.prep.archivo.nombre)}, guardado` : 'O sube un archivo (opcional)')
      + card(h2('Antes de entrar'), `<div>${[['num', 'Cargar los números de esta semana'], ['adm', 'Tener abierto lo que quieres mostrarme']].map(([a, b]) => tick(`s_${s.id}_${a}`, b, { on: S.listos[`s_${s.id}_${a}`], tacha: true, d: { a: 'listo' } })).join('')}</div>`), btn('Guardar', null, { submit: true })),
    acciones: { listo: (x) => enviar('/listo', { k: x.name, v: x.checked }), enviar: (b) => hacer(b, `/sesion/${s.id}/preparar`, async () => ({ ...formulario(raiz.querySelector('form')), ...(await K.leerArchivo(raiz.querySelector('[type=file]'))) }), () => { K.toast('Guardado. Samuel lo lee antes de la sesión.', 'ok'); go(`${M}/sesiones`); }) },
  });
});
V.resumen = conSesion((el, s) => {
  const r = s.resumen;
  if (!r) return go(s.estado === 'agendada' ? `${M}/sesiones/${s.id}/preparar` : `${M}/sesiones`);
  const ame = [['Apagar', r.apagar], ['Mantener', r.mantener], ['Escalar', r.escalar]];
  return pantalla(el, {
    vuelve: [`${M}/sesiones`, 'Mis sesiones'],
    cuerpo: st(p(`${may(larga(s.ini.slice(0, 10)))}, ${K.horas(s.min)}`, 'm-md m-fu'), h1('Lo que quedó de la sesión')) + hero(lab('Lo que decidimos'), `<p class="m-fu m-lineas" style="font-size:17px">${esc(r.decision)}</p>`)
      + (r.acuerdos.length ? card(h2('Acuerdos'), plano(...r.acuerdos.map((x) => row(x.quien === 'samuel' ? 'user' : 'check', esc(x.t), `${x.quien === 'samuel' ? 'Samuel' : 'Tú'}${x.fecha ? `, ${corta(x.fecha)}` : ''}`)))) : '')
      + (ame.some(([, v]) => v) ? card(h2('Apagar, mantener, escalar'), ...ame.map(([a, v]) => `<div class="m-fx" style="align-items:flex-start"><span class="m-lab" style="width:78px;font-size:14px;line-height:1.5">${a}</span>${p(esc(v || 'Nada por ahora'), 'm-md')}</div>`)) : '')
      + (r.meta ? card(lab('Tu meta'), h2(esc(r.meta))) : '') + (r.nota ? card(h2('Notas de Samuel'), p(esc(r.nota), 'm-lineas')) : '') + (r.grabacion ? rows(row('video', 'Ver la grabación', 'Autorizaste grabarla', { a: r.grabacion })) : ''),
  });
});

// ---------- 5. Negocio, recursos, avisos, cuenta ----------
const frase = () => { const n = S.negocio; return n.vende ? `Vendo ${n.vende.charAt(0).toLowerCase()}${n.vende.slice(1)}${n.quien ? ` a ${n.quien}` : ''}${n.problema ? `, que hoy ${/^(tiene|publica|no |se )/i.test(n.problema) ? '' : 'tienen este problema: '}${n.problema.charAt(0).toLowerCase()}${n.problema.slice(1)}` : ''}.`.replace('..', '.') : ''; };
V.negocio = (el) => {
  const n = S.negocio;
  pantalla(el, {
    nav: 'Negocio',
    cuerpo: h1(`Tu negocio en una ${k('frase')}`) + hero(`<p class="m-fu" style="font-size:18px;line-height:1.4">${frase() ? esc(frase()) : 'Escríbela en un minuto: qué vendes, a quién y qué problema le resuelves.'}</p>`, btn(frase() ? 'Editar' : 'Escribirla', `${M}/negocio/editar`, { c: frase() ? 'sec' : '', peq: true }))
      + rows(row(null, 'Camino', '', { der: `<span class="m-fu">${S.camino || 'Por definir'}</span>`, a: `${M}/arranque` }), row(null, 'Precio', '', { der: num(n.precio ? plata(n.precio) : 'Falta', 16) }), row(null, 'Costo de entregar', '', { der: num(n.precio ? plata(n.costo) : 'Falta', 16) }), row(null, 'Límite', '', { der: `<span class="m-fu">${esc(n.limite || 'Por definir')}</span>` }))
      + rows(n.enlace && row('link', 'Mi página o Instagram', esc(n.enlace.replace(/^https?:\/\//, '')), { a: n.enlace }), row('file', 'Archivos y recursos', `${S.archivos.length + S.recursos.length} en total`, { a: `${M}/recursos` }), row('route', 'Mi punto de partida', S.partida ? `${S.partida.total} de 100 el ${corta(S.partida.fecha)}` : 'Aún no lo respondes', { a: `${M}/partida` })),
  });
};
V.editar = (el) => {
  const n = S.negocio;
  pantalla(el, {
    vuelve: [`${M}/negocio`, 'Mi negocio'],
    cuerpo: h1('Mantén esto al día') + p('Lo leo antes de cada sesión.') + form(field('¿Qué vendes?', 'vende', { v: n.vende, area: 2, ph: 'Un paquete mensual de 8 diseños para redes' }) + field('¿A quién?', 'quien', { v: n.quien, ph: 'Negocios de comida de tu ciudad' }) + field('¿Qué problema le resuelves?', 'problema', { v: n.problema, area: 2, ph: 'Publican sin orden y sin tiempo' }) + gr(2, field('Precio', 'precio', { t: 'plata', v: n.precio || '' }), field('Costo de entregar', 'costo', { t: 'plata', v: n.costo || '' })) + field('¿Cuál es tu límite?', 'limite', { v: n.limite, ph: '8 clientes al mes' }) + field('Instagram o página', 'enlace', { v: n.enlace, ph: 'https://', mode: 'url' }) + field('WhatsApp de ventas', 'whatsapp', { v: n.whatsapp, ph: '300 000 0000', t: 'tel' }), btn('Guardar cambios', null, { submit: true })),
    acciones: { enviar: (b) => hacer(b, '/negocio', () => formulario(raiz.querySelector('form')), `${M}/negocio`) },
  });
};
V.recursos = (el) => pantalla(el, {
  vuelve: [`${M}/negocio`, 'Mi negocio'],
  cuerpo: h1('Todo en un solo lugar') + (S.recursos.length ? st(h2('Samuel te asignó'), rows(...S.recursos.map((r) => row(r.url ? 'link' : 'file', esc(r.titulo), esc(r.sub || (r.url ? 'Enlace' : 'Texto para copiar')), { a: r.url || 'texto', d: { id: r.id } })))) : '')
    + st(h2('Tus archivos'), S.archivos.length ? rows(...S.archivos.map((a) => `<div class="m-row">${tile('file')}<button type="button" class="t" style="border:0;background:none;padding:0;text-align:left;color:inherit;cursor:pointer" data-a="abrir" data-key="${esc(a.key)}" data-nombre="${esc(a.nombre)}">${esc(a.nombre)}<small>${esc(a.origen || '')}, ${corta(K.local(a.at))}</small></button>${S.tareas.some((t) => t.entrega?.archivo?.id === a.id) ? '' : `<button type="button" class="m-ico" data-a="quitar" data-id="${a.id}" aria-label="Quitar ${esc(a.nombre)}">×</button>`}</div>`)) : card(p('Aquí quedan las capturas y documentos que subas.', 'm-md')))
    + form(suelta('Subir archivo'), btn('Guardar archivo', null, { submit: true, c: 'sec' })),
  acciones: {
    abrir, texto: (x) => { const r = S.recursos.find((y) => y.id === x.dataset.id); K.dialogo(`${h2(esc(r.titulo), 21)}<p class="m-lineas">${esc(r.texto)}</p>${btn('Copiar', 'copiar')}${btn('Cerrar', 'cerrar', { c: 'txt' })}`, (d) => d.querySelector('[data-a="copiar"]').addEventListener('click', () => K.copiar(r.texto))); },
    quitar: async (x) => { if (await K.confirmar('¿Quitar este archivo?', 'Se borra de tu mentoría y no se puede recuperar.', 'Quitar', 'bad')) await hacer(x, `/archivo/${x.dataset.id}/quitar`, {}); },
    enviar: (b) => hacer(b, '/archivo', async () => { const a = await K.leerArchivo(raiz.querySelector('[type=file]')); if (!a.archivo) throw new Error('Elige un archivo primero'); return a; }),
  },
});
V.avisos = (el) => {
  const f = (a) => row(IC_AVISO[a.tipo] || 'bell', esc(a.t), esc([a.s, corta(K.local(a.at))].filter(Boolean).join('. ')), { a: 'ir', d: { id: a.id, href: a.href } });
  const n = S.avisos.filter((a) => !a.leido); const v = S.avisos.filter((a) => a.leido).slice(0, 25);
  pantalla(el, {
    vuelve: [M, 'Hoy'],
    cuerpo: h1('Avisos') + (n.length ? st(fx('<h2 class="crece">Sin leer</h2>', btn('Marcar leídos', 'todos', { c: 'txt', peq: true, auto: true })), rows(...n.map(f))) : '') + (v.length ? st(h2('Antes'), rows(...v.map(f))) : '') + (S.avisos.length ? '' : card(p('Aquí te aviso cuando responda, cuando esté el resumen de una sesión y cuando algo cambie en tu plan.', 'm-md'))),
    acciones: { ir: async (x) => { if (!como) await enviar('/avisos', { id: x.dataset.id }).catch(() => {}); go(x.dataset.href); }, todos: (b) => hacer(b, '/avisos', {}) },
  });
};
const wa = (t) => (S.whatsapp ? `https://wa.me/${S.whatsapp.replace(/\D/g, '')}?text=${encodeURIComponent(t)}` : '');
V.cuenta = (el) => pantalla(el, {
  vuelve: [M, 'Hoy'], nav: 'Mi cuenta',
  cuerpo: fx(ava(S.nombre), st(h1(esc(S.nombre)), sm(esc(S.email)))) + hero(fw('<h2 class="crece">Mentoría 1 a 1</h2>', S.espera ? chip('Pago en revisión', 'warn') : S.salida ? chip('Termina pronto', 'mu') : S.acceso === 'gracia' ? chip('Mes vencido', 'warn') : chip('Activa', 'ok')), p(`Mes ${S.horas.mes}. ${S.salida ? 'Termina' : S.acceso === 'gracia' ? 'Terminó' : 'Se renueva'} el ${corta(S.hasta)}.`, 'm-md'), btn('Ver cierre del mes y renovar', `${M}/cierre`, { peq: true }))
    + rows(row('bell', 'Avisos', 'Por correo y en la app', { a: `${M}/preferencias` }), row('lock', 'Mis datos y permisos', 'Qué se guarda y quién lo ve', { a: `${M}/preferencias` }), row('down', 'Descargar mi reporte', 'PDF con tu avance', { a: `${M}/reporte` }))
    + rows(row('video', 'Cursos de SG Academy', 'Tus cursos y compras', { a: '/aula' }), wa('') && row('msg', 'Escribirle a Samuel', 'Por WhatsApp, para temas de cuenta', { a: wa('Hola, Samuel. Te escribo por mi mentoría.') }), row('out', 'Cerrar sesión', '', { a: 'salir' }), !S.salida && row('user', 'Terminar mi mentoría', '', { a: `${M}/salir` })),
  acciones: { salir: () => { olvidar(); logout(); } },
});
V.preferencias = (el) => pantalla(el, {
  vuelve: [`${M}/cuenta`, 'Mi cuenta'],
  cuerpo: h1('Avisos y datos') + `<form class="m-form m-st" style="gap:18px" data-prefs>${st(h2('Cuándo te aviso por correo'), rows(sw('tarea', 'Tarea del día', 'A las 7:00 p. m.', S.prefs.tarea), sw('sesion', 'Recordatorio de sesión', 'Un día y una hora antes', S.prefs.sesion), sw('respuesta', 'Respuesta a mis trabas', 'Apenas responda', S.prefs.respuesta), sw('numeros', 'Cargar mis números', 'Los domingos', S.prefs.numeros)))}${st(h2('Mis permisos'), rows(sw('grabar', 'Grabar las sesiones', 'Solo las vemos tú y yo', S.permisos.grabar), sw('trabas', 'Usar mis trabas sin mi nombre', 'Como ideas de contenido', S.permisos.trabas)))}</form>`
    + rows(row('file', 'Datos y condiciones', 'Qué guardo y qué acordamos', { a: `${M}/datos` }), row('down', 'Descargar todo lo mío', 'Reporte en PDF', { a: `${M}/reporte` }), row('lock', 'Cambiar contraseña', 'Te llega un enlace al correo', { a: '/recuperar' }), S.pideBorrar ? row('help', 'Ya pediste borrar tus datos', `El ${corta(K.local(S.pideBorrar))}. Te confirmo por correo.`) : row('help', 'Pedir que borren mis datos', 'Se confirma por correo', { a: 'borrar' })),
  acciones: { borrar: async (x) => { if (await K.confirmar('¿Pedir que borre tus datos?', 'Samuel recibe tu solicitud y te confirma por correo. Descarga antes tu reporte: después no se puede recuperar.', 'Sí, pedirlo', 'bad')) await hacer(x, '/borrar', {}); } },
  listo: (r) => r.querySelector('[data-prefs]').addEventListener('change', (e) => enviar('/preferencias', { [e.target.name]: e.target.checked }).then(() => K.toast('Guardado', 'ok')).catch((x) => { e.target.checked = !e.target.checked; K.toast(x.message, 'err'); })),
});
export function datosHtml(a) {
  return h1('Qué guardo y qué acordamos') + p('Resumen en palabras simples. Abajo está el texto completo.')
    + card(h2('Tus datos'), plano(row('user', 'Qué se guarda', 'Correo, punto de partida, tareas, números y archivos'), row('eye', 'Quién lo ve', 'Solo tú y Samuel'), row('lock', 'Para qué', 'Para tu mentoría y tu reporte'), row('help', 'Cómo borrarlo', 'Desde Mi cuenta, en Mis datos')))
    + card(h2('La mentoría'), plano(row('cal', `${a.horas} horas al mes`, 'Sesiones 1 a 1 por videollamada'), row('card', `${plata(a.precio)} al mes`, 'Se renueva mes a mes'), row('file', 'Si te vas', 'Descargas tu reporte en PDF')))
    + (a.textoLegal ? card(h2('Texto completo'), p(esc(a.textoLegal), 'm-md m-lineas')) : sm('El texto legal completo se publicará aquí.'));
}
V.datos = (el) => pantalla(el, { vuelve: [`${M}/preferencias`, 'Avisos y datos'], cuerpo: datosHtml(S.ajustes) });

// ---------- 6. Cierre, renovación y salida ----------
V.cierre = (el) => {
  const h = S.horas; const en = (f) => f >= h.desde && f < h.hasta;
  const hechas = S.tareas.filter((t) => t.entrega && en(K.local(t.entrega.at).slice(0, 10))).length; const total = S.tareas.filter((t) => en(t.fecha)).length;
  const sem = S.semanas.filter((w) => en(w.ini) || en(K.sumar(w.ini, 6))); const q = sem.reduce((a, w) => a + w.queda, 0); const cerr = S.listaEtapas.filter((e) => en(S.etapas[e.n]?.cerrada || '')).length; const m = S.meta; const nota = S.lecturas[0];
  pantalla(el, {
    vuelve: [`${M}/cuenta`, 'Mi cuenta'],
    cuerpo: h1(`Tu mes ${h.mes}, ${k('en limpio')}`) + p(`Del ${corta(h.desde)} al ${corta(h.hasta)}.`)
      + (m ? hero(lab('Tu meta'), h2(esc(m.texto)), m.total ? st(fx(num(K.miles(m.actual), 44, 'key'), p(`de ${K.miles(m.total)}`)), p(m.actual >= m.total ? 'Meta cumplida.' : 'Lo que falta es el punto de partida del próximo mes.', 'm-fu')) : '') : '')
      + rows(row('route', 'Etapas cerradas este mes', '', { der: num(cerr, 18) }), row('check', 'Tareas terminadas', total ? `De ${Math.max(total, hechas)} del mes` : '', { der: num(hechas, 18) }), row('cal', 'Horas usadas', '', { der: num(`${K.dec(h.usadas)} de ${K.dec(h.total)}`, 18) }), sem.length && row('bars', 'Lo que quedó', `En ${sem.length} ${sem.length === 1 ? 'semana' : 'semanas'}`, { der: num(plata(q), 18, q < 0 ? 'warn' : '') }))
      + (nota ? card(lab('Lo que veo'), p(esc(nota.t), 'm-fu m-lineas'), sm('Samuel')) : ''),
    pie: S.espera ? btn('Ver mi pago', `${M}/pago`) : btn('Seguir otro mes', `${M}/renovar`) + (S.salida ? '' : btn('Terminar aquí', `${M}/salir`, { c: 'sec' })),
  });
};
V.renovar = (el) => {
  const g = S.pago;
  pantalla(el, {
    vuelve: [S.acceso === 'vencido' || S.acceso === 'cerrado' ? M : `${M}/cierre`, 'Volver'], limpio: ['vencido', 'cerrado'].includes(S.acceso),
    cuerpo: h1(S.acceso === 'cerrado' || S.acceso === 'vencido' ? 'Volver a la mentoría' : 'Renovar otro mes') + hero(fw(`<p class="m-fu">Mentoría 1 a 1, ${S.ajustes.horas} horas</p>`, num(plata(S.ajustes.precio), 26)), p('Un mes, sin permanencia. Incluye la app.', 'm-md'))
      + (g.llave ? card(h2('Paga a esta llave Bre-B'), fx(`<div class="crece m-st" style="gap:4px">${sm(`Llave${g.tipo ? `, ${esc(g.tipo.toLowerCase())}` : ''}`)}<span class="m-num" style="font-size:18px;white-space:normal;overflow-wrap:anywhere">${esc(g.llave)}</span></div>`, btn('Copiar', 'copiar', { c: 'sec', peq: true, auto: true })), g.titular ? st(sm('A nombre de'), p(esc(g.titular + (g.banco ? `, ${g.banco}` : '')), 'm-fu')) : '', g.qr && /^(https?:|\/api\/files\/)/.test(g.qr) ? `<img class="m-img" style="max-width:220px" src="${esc(g.qr)}" alt="Código QR para pagar">` : '') : card(p('Escríbele a Samuel para recibir los datos de pago.')))
      + form(suelta('Subir el comprobante') + field('Meta para el nuevo mes (opcional)', 'meta', { area: 2, ph: 'Que 5 de mis 6 clientes renueven' }), btn('Enviar comprobante', null, { submit: true })),
    acciones: { copiar: () => K.copiar(g.llave), enviar: (b) => hacer(b, '/pago', async () => { const a = await K.leerArchivo(raiz.querySelector('[type=file]')); if (!a.archivo) throw new Error('Sube la captura o el PDF del comprobante'); return { ...a, ...formulario(raiz.querySelector('form')), otro: S.espera }; }, `${M}/pago`) },
  });
};
V.pago = (el) => {
  const x = S.pagos.find((y) => y.estado === 'revision');
  if (!x) return go(`${M}/cuenta`);
  return pantalla(el, {
    limpio: true,
    cuerpo: `<div class="m-st" style="gap:18px;padding-top:44px">${tile('clock', true)}${h1('Estoy revisando tu pago')}${p('Te aviso apenas lo confirme. Mientras tanto, tu acceso sigue igual.')}</div>` + rows(row('check', 'Comprobante recibido', K.hace(x.at, S.hoy)), row('clock', 'Confirmación de Samuel', `En menos de ${S.pago.horasAprobacion || 12} horas`), row('cal', `Agendar tus ${S.ajustes.horas} horas nuevas`, 'Se abre al confirmar')),
    pie: btn('Volver a Hoy', M) + btn('Subir otro comprobante', `${M}/renovar`, { c: 'txt' }),
  });
};
V.salir = (el) => (S.salida ? go(`${M}/reporte`) : pantalla(el, {
  vuelve: [`${M}/cuenta`, 'Mi cuenta'],
  cuerpo: h1('Terminar tu mentoría') + p(`Tu acceso sigue hasta el ${corta(S.hasta)}. Después solo podrás descargar tu reporte.`) + form(st(h2('¿Por qué paras?'), ...['Logré lo que buscaba', 'No tengo tiempo ahora', 'Se sale de mi presupuesto', 'No era lo que esperaba'].map((t) => opt('motivo', t, t))) + field('Cuéntame más (opcional)', 'nota', { ph: 'Me sirve para mejorar', area: 2 }) + card(fx(tile('file'), p('Tu reporte en PDF incluye tu ruta, tus números, los acuerdos y qué sigue.', 'm-md'))), btn(`Terminar el ${corta(S.hasta)}`, null, { submit: true, c: 'bad' }) + btn('Seguir en la mentoría', `${M}/cuenta`, { c: 'sec' })),
  acciones: { enviar: (b) => hacer(b, '/salir', () => formulario(raiz.querySelector('form')), `${M}/reporte`) },
}));
async function bajarPdf(b) {
  await trabajar(b, async () => { const f = await protectedFile(`/mentoria/yo/reporte${q()}`); K.descargar(f.url, `reporte-mentoria-${nombre().toLowerCase().normalize('NFD').replace(/[^a-z]/g, '')}.pdf`); }, raiz);
}
V.reporte = (el) => {
  const fuera = ['vencido', 'cerrado'].includes(S.acceso);
  pantalla(el, {
    vuelve: [fuera ? M : `${M}/cuenta`, fuera ? 'Volver' : 'Mi cuenta'], limpio: fuera,
    cuerpo: h1(`Todo tu camino, en un ${k('PDF')}`) + p(S.salida ? `Tu mentoría termina el ${corta(S.hasta)}. El reporte es tuyo: sirve para seguir por tu cuenta o para retomar después.` : 'Es tuyo. Sirve para seguir por tu cuenta o para retomar después.')
      + `<button type="button" data-a="pdf" aria-label="Descargar el reporte" style="align-self:center;display:flex;flex-direction:column;justify-content:space-between;width:200px;height:259px;padding:20px;border:0;border-radius:10px;background:#F5F6F2;color:#040817;text-align:left;transform:rotate(-1.5deg);box-shadow:0 12px 30px -8px rgba(62,123,255,.55);cursor:pointer"><span style="font-size:12px;font-weight:600">Samuel González</span><span style="font-size:24px;line-height:1.1;font-weight:700;letter-spacing:-.03em">Tu camino para <span style="color:#1E50E6">vender</span> lo tuyo</span><span style="font-size:12px;font-weight:600;color:#4A5570">${esc(S.nombre)}</span></button>`
      + card(h2('Qué trae'), ...['De dónde partiste y dónde estás', 'Etapas cerradas y tareas hechas', 'Tus 3 números, semana a semana', 'Acuerdos de cada sesión', 'Qué sigue, en orden'].map((t) => `<div class="m-fx" style="color:var(--m-ac)">${ic('check', 18, 3)}${p(t, 'm-md m-fu')}</div>`)) + err() + (S.salida && !fuera ? btn('Cambié de idea, quiero seguir', 'seguir', { c: 'txt' }) : ''),
    pie: btn('Descargar PDF', 'pdf', { i: 'down' }) + btn('Enviármelo al correo', 'correo', { c: 'sec', i: 'mail' }),
    acciones: { pdf: bajarPdf, correo: (b) => hacer(b, '/reporte-correo', {}, () => K.toast(`Va camino a ${S.email}`, 'ok')), seguir: (b) => hacer(b, '/salir', { seguir: true }, `${M}/cuenta`) },
  });
};
V.sinacceso = (el) => pantalla(el, {
  limpio: true,
  cuerpo: `<div class="m-st" style="gap:14px;padding-top:28px">${h1(`Tu mentoría terminó. Lo tuyo ${k('queda')}.`)}${p(`Terminó el ${corta(S.cierre?.hasta || S.hasta)}. Tu reporte sigue disponible aquí.`)}</div>` + (S.espera ? rows(row('clock', 'Tu pago está en revisión', 'Te aviso apenas lo confirme', { a: `${M}/pago` })) : '') + btn('Descargar mi reporte', `${M}/reporte`, { i: 'down' })
    + rows(!S.espera && row('route', 'Volver a la mentoría', 'Retomas donde quedaste, si hay cupo', { a: `${M}/renovar` }), row('video', 'Cursos de SG Academy', 'Tus cursos comprados siguen activos', { a: '/aula' }), wa('') && row('msg', 'Escribirle a Samuel', 'Por WhatsApp', { a: wa('Hola, Samuel. Terminé mi mentoría y quiero preguntarte algo.') })),
  pie: btn('Cerrar sesión', 'fuera', { c: 'txt' }), acciones: { fuera: () => { olvidar(); logout(); } },
});
function sinConexion(el, volver) {
  let t = null;
  try { const x = JSON.parse(localStorage.getItem('mm_tarea')); if (x && x.u === session.me?.email) t = x.t; } catch {}
  pintar(el, `<div class="mm">${HAZ}<header class="m-head"><strong>Mi mentoría</strong>${temaBtn()}</header><div class="m-main"><div class="m-st" style="gap:18px;padding-top:60px">${tile('help', true)}${h1('No pude cargar tu plan')}${p('Revisa tu conexión y vuelve a intentar. Lo que ya guardaste no se perdió.')}</div>${t ? card(lab('Tu última tarea guardada'), h2(esc(t)), p('Puedes seguirla sin internet y entregarla después.', 'm-md')) : ''}</div><div class="m-foot">${btn('Volver a intentar', 'otra')}</div></div>`, { otra: volver });
}

// ---------- Rutas ----------
const R = [
  [/^$/, V.hoy], [/^bienvenida$/, V.bienvenida], [/^partida$/, V.partida], [/^arranque$/, V.arranque], [/^primera$/, V.primera], [/^checkin$/, V.checkin],
  [/^tarea\/(\w+)$/, V.tarea], [/^tarea\/(\w+)\/entregar$/, V.entregar], [/^tarea\/(\w+)\/lista$/, V.terminada], [/^tarea\/(\w+)\/trabado$/, V.trabado], [/^tarea\/(\w+)\/ejemplo$/, V.ejemplo], [/^tarea\/(\w+)\/preguntar$/, V.preguntar], [/^tarea\/(\w+)\/ajustado$/, V.ajustado], [/^traba\/(\w+)$/, V.traba],
  [/^ruta$/, V.ruta], [/^ruta\/(\d\d)$/, V.etapa], [/^numeros$/, V.numeros], [/^numeros\/cargar$/, V.cargar], [/^numeros\/historial$/, V.historial],
  [/^sesiones$/, V.sesiones], [/^sesiones\/agendar$/, V.agendar], [/^sesiones\/(\w+)$/, V.resumen], [/^sesiones\/(\w+)\/lista$/, V.lista], [/^sesiones\/(\w+)\/cambiar$/, V.cambiar], [/^sesiones\/(\w+)\/mover$/, V.mover], [/^sesiones\/(\w+)\/preparar$/, V.preparar],
  [/^negocio$/, V.negocio], [/^negocio\/editar$/, V.editar], [/^recursos$/, V.recursos], [/^avisos$/, V.avisos], [/^cuenta$/, V.cuenta], [/^preferencias$/, V.preferencias], [/^datos$/, V.datos],
  [/^cierre$/, V.cierre], [/^renovar$/, V.renovar], [/^pago$/, V.pago], [/^salir$/, V.salir], [/^reporte$/, V.reporte],
];
const LIBRES = [V.hoy, V.renovar, V.pago, V.reporte, V.avisos];

export async function alumnoView(el, [sub], query) {
  const camino = (sub || '').replace(/^\/|\/$/g, '');
  if (!session.me) return go(`/ingresar?next=${M}${camino ? `/${camino}` : ''}`);
  if (session.me.role === 'admin') {
    if (query.como) { sessionStorage.setItem('mm_como', query.como); }
    const c = sessionStorage.getItem('mm_como');
    if (!c) return go('/panel');
    if (c !== como) { como = c; S = null; }
  } else if (como) { como = null; S = null; }
  if (!como && !session.me.mentoria) { document.body.classList.remove('mm-on'); return go('/precios'); }
  if (duena !== session.me.email) { duena = session.me.email; S = null; }
  const volver = () => alumnoView(el, [sub], query);
  repintar = volver;
  // La ficha se refresca al volver a Hoy o cuando nunca se ha cargado
  try { if (!S || camino === '' || camino === 'avisos' || camino === 'sesiones') await cargar(); } catch (e) {
    if (e.status === 401) { session.token = null; session.me = null; return go(`/ingresar?next=${M}`); }
    if (e.status) throw e;
    return sinConexion(el, volver);
  }
  for (const [re, fn] of R) {
    const m = re.exec(camino);
    if (m) {
      if (['vencido', 'cerrado'].includes(S.acceso) && !LIBRES.includes(fn)) return V.sinacceso(el);
      return fn(el, m.slice(1), query);
    }
  }
  return go(M);
}
