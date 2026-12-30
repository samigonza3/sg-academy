import { api, session, loadMe, isAdmin, activePlan } from './api.js';
import { esc, icon, initials, stopStars, spinner, toast } from './ui.js';
import { homeView } from './views/home.js';
import { marketplaceView } from './views/marketplace.js';
import { pricingView } from './views/pricing.js';
import { courseView } from './views/course.js';
import { checkoutView } from './views/checkout.js';
import { authView, verifyView } from './views/auth.js';
import { cursosView, mercadoView, cuentaView } from './views/estudiante.js';
import { adminView } from './views/admin.js';
import { recuperarView, restablecerView, activarView } from './mentoria/acceso.js';

// La mentoría y su panel se cargan solo cuando alguien entra a ellos
const alumno = async (...a) => (await import('./mentoria/alumno.js')).alumnoView(...a);
const panel = async (...a) => (await import('./mentoria/panel.js')).panelView(...a);

const view = document.getElementById('view');

const routes = [
  [/^\/?$/, homeView],
  [/^\/marketplace$/, marketplaceView],
  [/^\/precios$/, pricingView],
  [/^\/curso\/([^/]+)(?:\/([^/]+))?$/, courseView],
  [/^\/aula$/, cursosView],
  [/^\/aula\/cursos$/, mercadoView],
  [/^\/checkout\/(course|basic)(?:\/([^/]+))?$/, checkoutView],
  [/^\/ingresar$/, (el, p, q) => authView(el, 'login', q)],
  [/^\/registro$/, (el, p, q) => authView(el, 'register', q)],
  [/^\/verificar$/, (el, p, q) => verifyView(el, q)],
  [/^\/cuenta$/, cuentaView],
  [/^\/recuperar$/, recuperarView],
  [/^\/restablecer$/, restablecerView],
  [/^\/mentoria\/activar$/, activarView],
  // Quien no tiene mentoría ve los precios; el alumno, su app; el administrador, su panel
  [/^\/mentoria(\/.*)?$/, (...a) => (session.me ? alumno(...a) : /^\/mentoria\/./.test(parseHash().path) ? go(`/ingresar?next=${parseHash().path}`) : pricingView(...a))],
  [/^\/panel(\/.*)?$/, panel],
  // Enlace antiguo del plan Premium
  [/^\/checkout\/premium$/, pricingView],
  [/^\/admin(?:\/([a-z]+))?(?:\/([^/]+))?$/, adminView],
];

export function go(path) {
  if (location.hash === '#' + path) render();
  else location.hash = path;
}

export function parseHash() {
  const raw = decodeURIComponent(location.hash.slice(1) || '/');
  const [path, qs] = raw.split('?');
  return { path: path || '/', query: Object.fromEntries(new URLSearchParams(qs || '')) };
}

let renderId = 0;
export async function render() {
  const id = ++renderId;
  const { path, query } = parseHash();
  stopStars();
  document.getElementById('modalRoot').innerHTML = '';
  document.querySelectorAll('dialog.m-dlg').forEach((d) => d.close());
  if (!/^\/(mentoria|panel|aula|cuenta|admin)/.test(path)) document.body.classList.remove('mm-on');
  renderChrome(path);
  for (const [re, fn] of routes) {
    const m = re.exec(path);
    if (m) {
      // Dentro de la mentoría se conserva la pantalla mientras carga la siguiente
      if (!document.body.classList.contains('mm-on')) view.innerHTML = spinner();
      try {
        await fn(view, m.slice(1).map((x) => (x ? decodeURIComponent(x) : x)), query);
      } catch (e) {
        if (id !== renderId) return;
        console.error(e);
        document.body.classList.remove('mm-on');
        view.innerHTML = `<div class="container section empty">${icon('zap')}<h3>No pudimos cargar esta página</h3><p>${esc(e.message)}</p><a class="btn btn-primary" href="#/">Volver al inicio</a></div>`;
      }
      if (id === renderId && !query.keepScroll) window.scrollTo({ top: 0 });
      return;
    }
  }
  view.innerHTML = `<div class="container section empty">${icon('zap')}<h3>Página no encontrada</h3><a class="btn btn-primary" href="#/">Ir al inicio</a></div>`;
}

// ---------- Tema claro / oscuro ----------
function setTheme(t) {
  document.documentElement.dataset.theme = t;
  try { localStorage.setItem('theme', t); } catch {}
  paintThemeBtn();
  document.dispatchEvent(new Event('themechange'));
}
export function cambiarTema() { setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'); }
function paintThemeBtn() {
  const dark = document.documentElement.dataset.theme === 'dark';
  const b = document.getElementById('themeToggle');
  b.innerHTML = icon(dark ? 'sun' : 'moon');
  b.title = dark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro';
}
document.getElementById('themeToggle').addEventListener('click', cambiarTema);

// ---------- Barra superior y pestañas ----------
// Lo que espera al administrador en cada área
export const pendientes = { cursos: 0, mentoria: 0 };

function renderChrome(path) {
  const me = session.me;
  const porHacer = pendientes.cursos + pendientes.mentoria;
  const tabs = [
    ['/', 'Inicio', (p) => p === '/'],
    ['/marketplace', 'Marketplace', (p) => p.startsWith('/marketplace')],
    ...(me ? [['/aula', 'Mi panel', (p) => p.startsWith('/curso')]] : []),
    ['/precios', 'Precios', (p) => p.startsWith('/precios') || p.startsWith('/checkout') || p === '/mentoria'],
    ...(me?.mentoria ? [['/mentoria', 'Mi mentoría', () => false]] : []),
    ...(isAdmin() ? [['/admin', `Admin${porHacer ? ` <span class="badge badge-count">${porHacer}</span>` : ''}`, (p) => p.startsWith('/admin')]] : []),
  ];
  document.getElementById('tabs').innerHTML = tabs
    .map(([href, label, active]) => `<a class="tab ${active(path) ? 'active' : ''}" href="#${href}">${label}</a>`)
    .join('');

  const slot = document.getElementById('userSlot');
  if (!me) {
    slot.innerHTML = `<div class="row" style="gap:8px"><a class="btn btn-ghost btn-sm" href="#/ingresar">Ingresar</a><a class="btn btn-primary btn-sm" href="#/precios">Unirme</a></div>`;
    return;
  }
  const plan = activePlan();
  const planLabel = isAdmin() ? 'Administrador' : plan ? `Plan ${plan === 'premium' ? 'Premium' : 'Basic'}` : 'Sin plan anual';
  slot.innerHTML = `
    <div class="menu" id="userMenu">
      <button class="menu-btn" aria-haspopup="true" aria-label="Menú de usuario"><span class="avatar">${esc(initials(me.name))}</span></button>
      <div class="menu-panel">
        <div class="who"><strong>${esc(me.name)}</strong><span>${esc(me.email)}</span><div style="margin-top:6px"><span class="badge badge-info">${planLabel}</span></div></div>
        ${me.mentoria ? `<a href="#/mentoria">${icon('zap')} Mi mentoría</a>` : ''}
        <a href="#/aula">${icon('book')} Mi panel</a>
        ${isAdmin() ? `<a href="#/admin">${icon('shield')} SG Administrador</a>` : `<a href="#/cuenta">${icon('user')} Mi cuenta y pagos</a>`}
        <button data-logout>${icon('logout')} Cerrar sesión</button>
      </div>
    </div>`;
  const menu = slot.querySelector('#userMenu');
  menu.querySelector('.menu-btn').addEventListener('click', (e) => { e.stopPropagation(); menu.classList.toggle('open'); });
  menu.querySelector('[data-logout]').addEventListener('click', logout);
}
document.addEventListener('click', () => document.getElementById('userMenu')?.classList.remove('open'));

export function logout() {
  session.token = null;
  session.me = null;
  toast('Sesión cerrada');
  go('/');
}

export function setBrand(name) {
  document.title = name;
  ['brandName', 'footerName', 'footerName2'].forEach((i) => { const el = document.getElementById(i); if (el) el.textContent = name; });
}

async function refreshPending() {
  if (!isAdmin()) return;
  try {
    const s = await api('/admin/stats');
    Object.assign(pendientes, { cursos: s.pending, mentoria: s.mentoria || 0 });
    document.querySelectorAll('[data-cuenta]').forEach((x) => { x.textContent = pendientes[x.dataset.cuenta] || ''; });
    renderChrome(parseHash().path);
  } catch {}
}

// ---------- Inicio ----------
async function boot() {
  paintThemeBtn();
  document.getElementById('year').textContent = new Date().getFullYear();
  try { session.config = await api('/config'); setBrand(session.config.siteName); } catch { session.config = { prices: { course: 20, basic: 50 }, copRate: 4000 }; }
  await loadMe();
  window.addEventListener('hashchange', render);
  await render();
  refreshPending();
}
export { refreshPending };
boot();
