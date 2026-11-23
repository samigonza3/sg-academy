import { esc, icon, coverHtml, minutes, usd } from '../ui.js';
import { ownsCourse } from '../api.js';

export function courseCard(c, { progress } = {}) {
  const owned = ownsCourse(c.id);
  const pct = progress && c.stats.lessons ? Math.round((progress.length / c.stats.lessons) * 100) : 0;
  const chip = c.category ? esc(c.category) : '';
  return `
  <a class="card card-hover course-card" href="#/curso/${esc(c.slug)}">
    ${coverHtml(c, chip)}
    <div class="course-body">
      <h3>${esc(c.title)}</h3>
      <p>${esc(c.subtitle || '')}</p>
      <div class="course-meta">
        <span>${icon('layers')} ${c.stats.modules} módulos</span>
        <span>${icon('play')} ${c.stats.lessons} lecciones</span>
        ${c.stats.minutes ? `<span>${icon('clock')} ${minutes(c.stats.minutes)}</span>` : ''}
      </div>
      ${owned
        ? `<div style="margin-top:12px"><div class="progress-label"><span>${progress ? 'Tu progreso' : 'Incluido en tu acceso'}</span><span>${progress ? pct + '%' : ''}</span></div><div class="progress"><i style="width:${pct}%"></i></div></div>`
        : `<div class="course-foot"><span class="price">${usd(c.price)}</span><span class="btn btn-soft btn-sm">Ver curso ${icon('right')}</span></div>`}
    </div>
  </a>`;
}

export function pageHero(eyebrow, title, lead = '') {
  return `<section class="page-hero"><canvas data-stars></canvas><div class="container">
    <span class="eyebrow">${eyebrow}</span><h1>${title}</h1>${lead ? `<p class="text-2" style="max-width:640px;font-size:1.05rem">${lead}</p>` : ''}
  </div></section>`;
}

export function requireLogin(el, next) {
  el.innerHTML = `<div class="container section"><div class="card empty" style="max-width:520px;margin:0 auto">${icon('lock')}<h3>Inicia sesión para continuar</h3><p>Esta sección es para estudiantes registrados.</p><div class="row" style="justify-content:center"><a class="btn btn-primary" href="#/ingresar?next=${encodeURIComponent(next)}">Ingresar</a><a class="btn btn-ghost" href="#/registro?next=${encodeURIComponent(next)}">Crear cuenta</a></div></div></div>`;
}
