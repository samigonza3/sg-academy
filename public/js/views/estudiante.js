// Panel del estudiante de cursos: mis cursos, marketplace y cuenta.
// Usa el mismo diseño de la mentoría, sin ruta, tareas ni preguntas iniciales.
import { api, session, loadMe, activePlan, ownsCourse, isAdmin } from '../api.js';
import { coverHtml, minutes, usd, cop, date, planName, toast } from '../ui.js';
import { go, logout } from '../app.js';
import * as K from '../mentoria/kit.js';
import { pintar, HAZ, lateral, inferior, temaBtn, quien } from '../mentoria/base.js';
import { requireLogin } from './common.js';

const { esc, h1, h2, p, sm, st, fx, fw, card, hero, chip, bar, btn, row, rows, field, err, ic, num } = K;
const NAV = [['Mis cursos', '/aula', 'video'], ['Marketplace', '/aula/cursos', 'store'], ['Mi cuenta', '/cuenta', 'user']];

function pantalla(el, activo, cuerpo, acciones = {}, listo) {
  const m = session.me;
  const items = m.mentoria ? [...NAV, ['Mi mentoría', '/mentoria', 'route']] : NAV;
  const pie = `${isAdmin() ? `<a href="#/admin">${ic('gear', 18)}SG Administrador</a>` : ''}<a href="#/">${ic('back', 18)}Ir al sitio</a>${quien(m.name)}`;
  pintar(el, `<div class="mm m-desk">${lateral(esc(session.config.siteName || 'SG Academy'), items, activo, pie)}<div class="m-cuerpo m-ancho">${HAZ}<header class="m-head"><strong>${esc(session.config.siteName || 'SG Academy')}</strong>${temaBtn()}</header><div class="m-main">${cuerpo}</div><nav-cel></nav-cel></div></div>`.replace('<nav-cel></nav-cel>', inferior(items, activo, `n${items.length}`)), acciones, listo);
}
const entrar = (el, ruta) => { document.body.classList.remove('mm-on'); requireLogin(el, ruta); };
const datos = (c) => `${c.stats.lessons} lecciones${c.stats.minutes ? `, ${minutes(c.stats.minutes)}` : ''}`;
const avance = (c, pr) => (c.stats.lessons ? Math.min(100, Math.round(((pr[c.id] || []).length / c.stats.lessons) * 100)) : 0);
const tarjeta = (c, pr) => {
  const v = pr && avance(c, pr);
  return `<a class="m-card m-curso" href="#/curso/${esc(c.slug)}">${coverHtml(c)}<h2>${esc(c.title)}</h2>${sm(datos(c))}${pr ? `<div class="fin">${fx(`<div class="crece">${bar(v)}</div>`, num(`${v}%`, 15))}</div>` : `<div class="fin">${ownsCourse(c.id) ? chip('Ya lo tienes', 'ok') : fx(`<span class="crece">${num(usd(c.price), 18)}</span>`, `<span class="m-ir">Ver curso${ic('right', 16)}</span>`)}</div>`}</a>`;
};
const grilla = (l, pr) => `<div class="m-cursos">${l.map((c) => tarjeta(c, pr)).join('')}</div>`;

export async function cursosView(el) {
  if (!session.me) return entrar(el, '/aula');
  const [cursos, pr, pagos] = await Promise.all([api('/courses'), api('/progress').catch(() => ({})), isAdmin() ? [] : api('/orders').catch(() => [])]);
  const mios = cursos.filter((c) => ownsCourse(c.id));
  const otros = cursos.filter((c) => !ownsCourse(c.id));
  const rev = pagos.filter((o) => o.status === 'pending');
  const nombre = esc(session.me.name.split(' ')[0]);
  const plan = activePlan();
  const revision = rev.length ? rows(...rev.map((o) => row('clock', `Tu pago de ${o.courseTitle ? esc(o.courseTitle) : planName(o.plan)} está en revisión`, `Se activa en menos de ${session.config.approvalHours || 12} horas`, { a: '/cuenta' }))) : '';
  if (!mios.length) {
    return pantalla(el, 'Mis cursos', h1(`Hola, ${nombre}. Elige tu ${K.k('primer curso')}.`) + p('Lo compras una vez y queda en tu panel para siempre.') + revision + (otros.length ? grilla(otros) : card(p('Aún no hay cursos publicados.'))));
  }
  // El que sigue: el más avanzado que no ha terminado; si no hay, el primero sin empezar
  const sigue = mios.filter((c) => avance(c, pr) < 100).sort((a, b) => avance(b, pr) - avance(a, pr))[0];
  return pantalla(el, 'Mis cursos', h1(`Hola, ${nombre}`) + (plan && !isAdmin() ? p(`${planName(plan)} activo hasta el ${date(session.me.subscription.expiresAt)}.`) : '') + revision
    + (sigue ? hero(fw(`<div class="m-st" style="flex:1 1 260px;gap:8px">${sm(avance(sigue, pr) ? 'Sigue donde ibas' : 'Empieza por aquí')}${h2(esc(sigue.title), 22)}${sm(`${(pr[sigue.id] || []).length} de ${sigue.stats.lessons} lecciones`)}${bar(avance(sigue, pr))}</div>`, btn(avance(sigue, pr) ? 'Continuar' : 'Empezar', `/curso/${encodeURIComponent(sigue.slug)}`, { auto: true }))) : hero(h2('Terminaste todos tus cursos', 22), p('Puedes repasarlos cuando quieras.')))
    + st(h2('Tus cursos'), grilla(mios, pr)) + (otros.length ? st(h2('Para seguir aprendiendo'), grilla(otros.slice(0, 3)), otros.length > 3 ? btn('Ver todos', '/aula/cursos', { c: 'txt' }) : '') : ''));
}

let cat = '';
export async function mercadoView(el) {
  if (!session.me) { document.body.classList.remove('mm-on'); return go('/marketplace'); }
  const cursos = await api('/courses');
  const cats = [...new Set(cursos.map((c) => c.category).filter(Boolean))];
  if (!cats.includes(cat)) cat = '';
  const ver = () => {
    const l = cursos.filter((c) => !cat || c.category === cat);
    pantalla(el, 'Marketplace', h1('Marketplace') + p('Compra el curso que necesitas y empieza hoy.')
      + (cats.length > 1 ? `<div class="m-seg libre">${[['', 'Todos'], ...cats.map((x) => [x, x])].map(([v, t]) => `<label><input type="radio" name="cat" value="${esc(v)}" data-a="cat"${v === cat ? ' checked' : ''}>${esc(t)}</label>`).join('')}</div>` : '')
      + (l.length ? grilla(l) : card(p('Aún no hay cursos publicados.')))
      + (activePlan() || isAdmin() ? '' : rows(row('list', '¿Quieres todos los cursos?', `Basic: USD ${session.config.prices.basic} al año, con los cursos nuevos incluidos`, { a: '/precios' }))), { cat: (x) => { cat = x.value; ver(); } });
  };
  return ver();
}

export async function cuentaView(el) {
  if (!session.me) return entrar(el, '/cuenta');
  if (isAdmin()) return go('/admin');
  await loadMe();
  if (!session.me) return entrar(el, '/cuenta');
  const m = session.me;
  const [pagos, cursos] = await Promise.all([api('/orders'), api('/courses')]);
  const plan = activePlan();
  const comprados = cursos.filter((c) => (m.purchases || []).includes(c.id));
  const EST = { pending: ['En revisión', 'warn'], approved: ['Aprobado', 'ok'], rejected: ['Rechazado', 'bad'] };
  const guardar = (f, armar) => (b) => K.trabajar(b, async () => { session.me = { ...session.me, ...(await api('/me', { method: 'PUT', body: armar(K.formulario(el.querySelector(f))) })) }; toast('Guardado', 'ok'); go('/cuenta'); });
  return pantalla(el, 'Mi cuenta', h1('Mi cuenta') + `<div class="m-two"><div>${
    card(h2('Tu acceso'), plan ? p(`${planName(plan)}, hasta el ${date(m.subscription.expiresAt)}.`) : comprados.length ? p('Tus cursos son tuyos para siempre.') : p('Todavía no tienes cursos.'), comprados.length ? `<div class="m-rows plano">${comprados.map((c) => row('video', esc(c.title), datos(c), { a: `/curso/${encodeURIComponent(c.slug)}` })).join('')}</div>` : '', plan ? btn('Renovar', '/checkout/basic', { c: 'sec', peq: true }) : comprados.length ? '' : btn('Ver cursos', '/aula/cursos', { peq: true }))
  }${card(h2('Tus pagos'), pagos.length ? `<div class="m-rows plano">${pagos.map((o) => row(null, `${o.courseTitle ? esc(o.courseTitle) : planName(o.plan)}`, `${o.amountCop ? cop(o.amountCop) : usd(o.amountUsd)}, ${date(o.createdAt)}. Orden ${esc(o.code)}${o.note ? `. ${esc(o.note)}` : ''}`, { der: chip(...(EST[o.status] || [o.status, 'mu'])) })).join('')}</div>` : p('Todavía no has hecho pagos.', 'm-md'))}</div><div>${
    card(h2('Tus datos'), `<form class="m-form m-st" style="gap:16px" data-enviar="perfil" novalidate>${field('Nombre', 'name', { v: m.name, auto: 'name' })}${field('WhatsApp', 'phone', { v: m.phone || '', t: 'tel', auto: 'tel' })}${sm(esc(m.email))}${err()}${btn('Guardar', null, { submit: true, c: 'sec' })}</form>`)
  }${card(h2('Contraseña'), `<form class="m-form m-st" style="gap:16px" data-enviar="clave" novalidate>${field('Actual', 'currentPassword', { t: 'password', auto: 'current-password' })}${field('Nueva', 'password', { t: 'password', ph: 'Mínimo 8 caracteres', auto: 'new-password' })}${err()}${btn('Cambiar contraseña', null, { submit: true, c: 'sec' })}</form>`, btn('No recuerdo la actual', '/recuperar', { c: 'txt', peq: true }))
  }${btn('Ir al sitio', '/', { c: 'txt', peq: true })}${btn('Cerrar sesión', 'fuera', { c: 'txt', i: 'out' })}</div></div>`, {
    fuera: logout,
    perfil: guardar('[data-enviar=perfil]', (f) => f),
    clave: guardar('[data-enviar=clave]', (f) => { if (!f.password) throw new Error('Escribe la contraseña nueva'); return f; }),
  });
}
