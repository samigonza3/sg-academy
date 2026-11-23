import { api, session, activePlan, ownsCourse, isAdmin } from '../api.js';
import { esc, icon, date, stars } from '../ui.js';
import { courseCard, pageHero, requireLogin } from './common.js';

export async function classroomView(el) {
  if (!session.me) return requireLogin(el, '/aula');
  const [courses, progress] = await Promise.all([api('/courses'), api('/progress').catch(() => ({}))]);
  const mine = courses.filter((c) => ownsCourse(c.id));
  const others = courses.filter((c) => !ownsCourse(c.id));
  const plan = activePlan();
  const sub = session.me.subscription;
  const first = session.me.name.split(' ')[0];

  const planInfo = isAdmin()
    ? 'Acceso de administrador a todo el contenido.'
    : plan
      ? `Plan ${plan === 'premium' ? 'Premium' : 'Basic'} activo hasta el ${date(sub.expiresAt)}.`
      : mine.length ? 'Tienes cursos comprados de forma individual.' : 'Aún no tienes cursos activos.';

  el.innerHTML = `
    ${pageHero('Mi aula', `Hola, <span class="glow">${esc(first)}</span>`, planInfo)}
    <section class="section" style="padding-top:32px"><div class="container">
      ${mine.length
        ? `<h2 style="font-size:1.3rem">Tus cursos</h2><div class="grid grid-3">${mine.map((c) => courseCard(c, { progress: progress[c.id] || [] })).join('')}</div>`
        : `<div class="card empty">${icon('book')}<h3>Tu aula está vacía</h3><p>Compra un curso o activa un plan anual. Si ya pagaste, tu acceso aparecerá aquí cuando validemos el comprobante.</p>
            <div class="row" style="justify-content:center"><a class="btn btn-primary" href="#/precios">Ver planes</a><a class="btn btn-ghost" href="#/cuenta">Estado de mis pagos</a></div></div>`}
      ${others.length ? `<h2 style="font-size:1.3rem;margin-top:48px">Disponibles en el marketplace</h2><div class="grid grid-3">${others.map((c) => courseCard(c)).join('')}</div>` : ''}
      ${plan === 'premium' || isAdmin() ? `<div class="card row between" style="margin-top:36px"><div><h3 style="margin:0">Tu mentoría 1:1</h3><p class="muted" style="margin:4px 0 0">Agenda tu sesión y llega con tu caso listo.</p></div><a class="btn btn-primary" href="#/mentoria">${icon('calendar')} Agendar</a></div>` : ''}
    </div></section>`;
  stars(el.querySelector('[data-stars]'));
}
