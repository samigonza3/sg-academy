import { api, session } from '../api.js';
import { esc, icon, md, videoEmbed, coverHtml, minutes, usd, toast, stars } from '../ui.js';

export async function courseView(el, [slug, lessonId]) {
  const course = await api(`/courses/${encodeURIComponent(slug)}`);
  const lessons = course.modules.flatMap((m) => m.lessons.map((l) => ({ ...l, moduleId: m.id })));
  const requested = lessonId && lessons.find((l) => l.id === lessonId);

  if (course.access || (requested && !requested.locked)) {
    let lesson = requested;
    if (!lesson) {
      const done = new Set(course.progress || []);
      lesson = lessons.find((l) => !done.has(l.id)) || lessons[0];
    }
    if (!lesson) return salesPage(el, course);
    return player(el, course, lessons, lesson);
  }
  if (requested?.locked) toast('Esta lección es parte del curso completo', '');
  return salesPage(el, course);
}

function salesPage(el, course) {
  const cfg = session.config;
  const s = course.stats;
  const previewLesson = course.modules.flatMap((m) => m.lessons).find((l) => l.preview);
  el.innerHTML = `
    <section class="page-hero"><canvas data-stars></canvas><div class="container">
      <a href="#/marketplace" class="muted" style="font-size:.85rem;font-weight:600">${icon('left')} Marketplace</a>
      <div class="chip-row" style="margin-top:14px">${course.category ? `<span class="chip">${esc(course.category)}</span>` : ''}${course.level ? `<span class="chip">${esc(course.level)}</span>` : ''}</div>
      <h1 style="max-width:780px">${esc(course.title)}</h1>
      <p class="text-2" style="max-width:720px;font-size:1.05rem">${esc(course.subtitle || '')}</p>
      <div class="course-meta" style="font-size:.88rem">
        <span>${icon('layers')} ${s.modules} módulos</span><span>${icon('play')} ${s.lessons} lecciones</span>${s.minutes ? `<span>${icon('clock')} ${minutes(s.minutes)}</span>` : ''}
      </div>
    </div></section>
    <section class="section" style="padding-top:32px"><div class="container course-layout">
      <div class="stack">
        ${course.outcomes?.length ? `<div class="card"><h3>Lo que vas a lograr</h3><ul class="outcomes">${course.outcomes.map((o) => `<li>${icon('check')}<span>${esc(o)}</span></li>`).join('')}</ul></div>` : ''}
        ${course.description ? `<div class="card prose">${md(course.description)}</div>` : ''}
        <div>
          <h2 style="font-size:1.4rem;margin-top:12px">Contenido del curso</h2>
          <div class="outline">
            ${course.modules.map((m, i) => `
              <details ${i === 0 ? 'open' : ''}>
                <summary><span>${esc(m.title)}</span><small>${m.lessons.length} lecciones</small></summary>
                ${m.lessons.map((l) => `
                  <div class="lesson-row">
                    ${icon(l.locked ? 'lock' : 'play')}
                    <span class="grow">${l.locked ? esc(l.title) : `<a href="#/curso/${esc(course.slug)}/${esc(l.id)}">${esc(l.title)}</a>`}</span>
                    ${l.preview ? '<span class="badge badge-info">Vista previa</span>' : ''}
                    ${l.duration ? `<span class="muted" style="font-size:.8rem">${minutes(l.duration)}</span>` : ''}
                  </div>`).join('')}
              </details>`).join('')}
          </div>
        </div>
      </div>
      <aside class="card buy-card">
        ${coverHtml(course)}
        <div class="inner">
          <div class="price">${usd(course.price)}</div>
          <p class="muted" style="font-size:.85rem">Pago único${cfg.copRate ? `, aprox. $${Math.round(course.price * cfg.copRate).toLocaleString('es-CO')} COP` : ''}. Acceso de por vida.</p>
          <a class="btn btn-primary btn-block btn-lg" href="#/checkout/course/${esc(course.slug)}">Comprar este curso</a>
          ${previewLesson ? `<a class="btn btn-ghost btn-block" style="margin-top:10px" href="#/curso/${esc(course.slug)}/${esc(previewLesson.id)}">${icon('eye')} Ver clase gratis</a>` : ''}
          <div class="notice" style="margin-top:16px">
            <strong>¿Te interesan varios?</strong> Con <a href="#/checkout/basic">Basic</a> por $${cfg.prices.basic} USD al año tienes este y todos los demás cursos.
          </div>
        </div>
      </aside>
    </div></section>`;
  stars(el.querySelector('[data-stars]'));
}

function player(el, course, lessons, lesson) {
  const done = new Set(course.progress || []);
  const idx = lessons.findIndex((l) => l.id === lesson.id);
  const prev = lessons[idx - 1];
  const next = lessons[idx + 1];
  const pct = () => (lessons.length ? Math.round((done.size / lessons.length) * 100) : 0);
  const canTrack = course.access && !!session.me;

  el.innerHTML = `
    <div class="container classroom">
      <aside class="card cr-side">
        <div class="cr-side-head">
          <a href="${course.access ? '#/aula' : '#/curso/' + esc(course.slug)}" class="muted" style="font-size:.8rem;font-weight:600">${icon('left')} ${course.access ? 'Mis cursos' : 'Volver al curso'}</a>
          <h2 style="margin-top:10px">${esc(course.title)}</h2>
          ${course.access ? `<div class="progress-label"><span>Progreso</span><span id="pctLabel">${pct()}%</span></div><div class="progress"><i id="pctBar" style="width:${pct()}%"></i></div>` : ''}
        </div>
        ${course.modules.map((m) => `
          <div class="cr-module ${m.lessons.some((l) => l.id === lesson.id) ? '' : 'closed'}">
            <button type="button" data-toggle>${esc(m.title)} ${icon('down')}</button>
            <div class="cr-lessons">
              ${m.lessons.map((l) => `
                <a class="cr-lesson ${l.id === lesson.id ? 'active' : ''} ${l.locked ? 'locked' : ''}" href="#/curso/${esc(course.slug)}/${esc(l.id)}">
                  ${l.locked ? icon('lock') : `<span class="tick ${done.has(l.id) ? 'done' : ''}" data-tick="${esc(l.id)}">${icon('check')}</span>`}
                  <span class="grow">${esc(l.title)}</span>
                  ${l.duration ? `<span class="muted" style="font-size:.75rem">${l.duration}m</span>` : ''}
                </a>`).join('')}
            </div>
          </div>`).join('')}
      </aside>

      <article class="card cr-main">
        <div class="player ${lesson.videoUrl ? '' : 'player-empty'}">${lesson.videoUrl ? videoEmbed(lesson.videoUrl) : `<div>${icon('book')}<p style="margin-top:8px">Lección de lectura</p></div>`}</div>
        <div class="cr-body">
          ${!course.access ? `<div class="notice" style="margin-bottom:18px"><strong>Clase gratis.</strong> Desbloquea el curso completo por ${usd(course.price)} o todo el catálogo con Basic. <a href="#/checkout/course/${esc(course.slug)}">Comprar ahora</a></div>` : ''}
          <div class="row between" style="align-items:flex-start">
            <div class="grow" style="min-width:220px"><h1>${esc(lesson.title)}</h1>${lesson.duration ? `<p class="muted" style="font-size:.85rem">${icon('clock')} ${minutes(lesson.duration)}</p>` : ''}</div>
            ${canTrack ? `<button class="btn ${done.has(lesson.id) ? 'btn-success' : 'btn-ghost'}" id="doneBtn">${icon('check')} <span>${done.has(lesson.id) ? 'Completada' : 'Marcar como completada'}</span></button>` : ''}
          </div>
          ${lesson.content ? `<div class="prose" style="margin-top:14px">${md(lesson.content)}</div>` : ''}
          ${lesson.resources?.length ? `<h3 style="margin-top:24px">Recursos</h3><div class="resources">${lesson.resources.map((r) => `<a class="resource" href="${esc(r.url)}" target="_blank" rel="noopener">${icon('file')} ${esc(r.label || r.url)}</a>`).join('')}</div>` : ''}
          <div class="cr-nav">
            ${prev ? `<a class="btn btn-ghost" href="#/curso/${esc(course.slug)}/${esc(prev.id)}">${icon('left')} Anterior</a>` : '<span></span>'}
            ${next ? `<a class="btn btn-primary" href="#/curso/${esc(course.slug)}/${esc(next.id)}" id="nextBtn">Siguiente ${icon('right')}</a>` : course.access ? `<span class="badge badge-approved" style="padding:10px 16px">Terminaste el contenido ${icon('star')}</span>` : ''}
          </div>
        </div>
      </article>
    </div>`;

  el.querySelectorAll('[data-toggle]').forEach((b) => b.addEventListener('click', () => b.parentElement.classList.toggle('closed')));

  const btn = el.querySelector('#doneBtn');
  btn?.addEventListener('click', async () => {
    const now = !done.has(lesson.id);
    btn.disabled = true;
    try {
      const r = await api('/progress', { method: 'POST', body: { courseId: course.id, lessonId: lesson.id, done: now } });
      done.clear(); r.progress.forEach((x) => done.add(x));
      btn.className = `btn ${now ? 'btn-success' : 'btn-ghost'}`;
      btn.querySelector('span').textContent = now ? 'Completada' : 'Marcar como completada';
      el.querySelector(`[data-tick="${CSS.escape(lesson.id)}"]`)?.classList.toggle('done', now);
      el.querySelector('#pctLabel').textContent = pct() + '%';
      el.querySelector('#pctBar').style.width = pct() + '%';
      if (now && next) toast('Lección completada. Vamos con la siguiente.', 'ok');
      if (now && !next) toast('Completaste el curso. Excelente trabajo.', 'ok');
    } catch (e) { toast(e.message, 'err'); }
    btn.disabled = false;
  });
}
