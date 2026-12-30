import { api, session, isAdmin, protectedFile } from '../api.js';
import {
  esc, icon, usd, cop, date, dateTime, planName, statusBadge, toast, modal, confirmDialog,
  readFileAsDataUrl, coverHtml, minutes, spinner,
} from '../ui.js';
import { go, refreshPending, setBrand } from '../app.js';
import { pintar } from '../mentoria/base.js';
import { marco, acciones } from '../mentoria/admin-marco.js';
import { inicio } from './inicio.js';
import { authFormHtml, mountAuthForm } from './auth.js';

export async function adminView(el, [section = 'inicio', id]) {
  if (!isAdmin()) document.body.classList.remove('mm-on');
  if (!session.me) {
    el.innerHTML = `<section class="auth-wrap"><div class="card auth-card"><span class="eyebrow">${icon('shield')} SG Administrador</span>
      <h1 style="margin-top:14px">Acceso de administrador</h1><p class="muted">Ingresa con el correo y la contraseña de admin configurados en Netlify.</p><div id="authBox">${authFormHtml('login')}</div></div></section>`;
    const box = el.querySelector('#authBox');
    box.querySelector('.seg').remove();
    mountAuthForm(box, 'login', () => go('/admin'));
    return;
  }
  if (!isAdmin()) {
    el.innerHTML = `<div class="container section"><div class="card empty">${icon('lock')}<h3>Solo para administradores</h3><a class="btn btn-primary" href="#/">Volver</a></div></div>`;
    return;
  }

  const views = { inicio, usuarios, resumen, cursos, curso: editor, pagos, ajustes };
  const clave = views[section] ? section : 'inicio';
  const activo = { resumen: 'Resumen', cursos: 'Catálogo', curso: 'Catálogo', pagos: 'Pagos', ajustes: 'Ajustes' }[clave];
  pintar(el, `<div class="m-desk ${clave === 'inicio' ? 'mm' : ''} adm-marco">${marco({ area: ['inicio', 'usuarios'].includes(clave) ? clave : 'cursos', activo, cuerpo: `<div id="adm">${spinner()}</div>`, clase: `adm-panel${clave === 'inicio' ? ' m-panel' : ''}` })}</div>`, acciones);
  refreshPending();
  await views[clave](el.querySelector('#adm'), id, planDe);
}

// ---------------- Resumen ----------------
async function resumen(root) {
  const [s, orders] = await Promise.all([api('/admin/stats'), api('/admin/orders')]);
  const pending = orders.filter((o) => o.status === 'pending').slice(0, 5);
  const cfg = session.config;
  root.innerHTML = `
    <h1 style="font-size:1.7rem">Resumen</h1>
    ${!cfg.brebKey ? `<p class="notice warn">Aún no configuraste tu Llave Bre-B. Los estudiantes no podrán pagar. <a href="#/admin/ajustes">Configurar ahora</a></p>` : ''}
    <div class="kpis" style="margin-top:16px">
      <div class="card kpi"><span>Pagos por revisar</span><strong>${s.pending}</strong></div>
      <div class="card kpi"><span>Ingresos aprobados</span><strong>${usd(s.revenueUsd).replace(' USD', '')}</strong><small class="muted">${cop(s.revenueCop)}</small></div>
      <div class="card kpi"><span>Estudiantes</span><strong>${s.users}</strong></div>
      <div class="card kpi"><span>Planes activos</span><strong>${s.activeSubs}</strong>${s.premium ? `<small class="muted">${s.premium} con el Premium anterior</small>` : ''}</div>
      <div class="card kpi"><span>Cursos publicados</span><strong>${s.published}/${s.courses}</strong></div>
    </div>
    <div class="row between" style="margin:32px 0 12px"><h2 style="font-size:1.2rem;margin:0">Pagos pendientes</h2><a class="btn btn-ghost btn-sm" href="#/admin/pagos">Ver todos</a></div>
    ${pending.length ? ordersTable(pending) : `<div class="card empty">${icon('check')}<p>No hay pagos por revisar.</p></div>`}
    ${s.courses === 0 ? `<div class="card row between" style="margin-top:24px"><div><h3 style="margin:0">Sube tu primer curso</h3><p class="muted" style="margin:4px 0 0">Crea uno desde cero o carga un curso de ejemplo para ver cómo queda.</p></div><a class="btn btn-primary" href="#/admin/cursos">Ir a cursos</a></div>` : ''}`;
  bindOrderActions(root, () => resumen(root));
}

// ---------------- Pagos ----------------
function ordersTable(orders) {
  return `<div class="table-wrap"><table class="table">
    <thead><tr><th>Orden y estudiante</th><th>Concepto</th><th>Pago Bre-B</th><th>Estado</th></tr></thead>
    <tbody>${orders.map((o) => `<tr>
      <td><strong>${esc(o.userName)}</strong><div class="muted" style="font-size:.78rem">${esc(o.userEmail)}</div><div class="muted" style="font-size:.75rem">${esc(o.code)} · ${dateTime(o.createdAt)}</div></td>
      <td>${planName(o.plan)}${o.courseTitle ? `<div class="muted" style="font-size:.78rem">${esc(o.courseTitle)}</div>` : ''}
        <div style="margin-top:4px"><strong>${usd(o.amountUsd)}</strong>${o.amountCop ? ` <span class="muted" style="font-size:.78rem">${cop(o.amountCop)}</span>` : ''}</div></td>
      <td>Ref. <strong>${esc(o.reference)}</strong><div class="muted" style="font-size:.78rem">${esc(o.payerName)}</div>
        ${o.proofKey ? `<button class="btn btn-soft btn-sm" style="margin-top:6px" data-proof="${esc(o.proofKey)}">${icon('eye')} Comprobante</button>` : '<div class="muted" style="font-size:.75rem">Sin comprobante</div>'}</td>
      <td>${statusBadge(o.status)}${o.note ? `<div class="muted" style="font-size:.75rem;margin-top:4px">${esc(o.note)}</div>` : ''}
        <div class="actions" style="justify-content:flex-start;margin-top:8px">${o.status === 'pending'
          ? `<button class="btn btn-success btn-sm" data-approve="${esc(o.id)}">${icon('check')} Aprobar</button><button class="btn btn-ghost btn-sm" data-reject="${esc(o.id)}">Rechazar</button>`
          : `<span class="muted" style="font-size:.75rem">Revisado ${date(o.reviewedAt)}</span>`}</div></td>
    </tr>`).join('')}</tbody></table></div>`;
}

function bindOrderActions(root, refresh) {
  root.querySelectorAll('[data-proof]').forEach((b) => b.addEventListener('click', async () => {
    try {
      const f = await protectedFile(`/admin/proofs/${encodeURIComponent(b.dataset.proof)}`);
      modal(`<h3>Comprobante</h3>${f.type.startsWith('image/') ? `<img src="${f.url}" alt="Comprobante" style="border-radius:12px;width:100%">` : `<p><a class="btn btn-primary" href="${f.url}" target="_blank" rel="noopener">Abrir PDF</a></p>`}
        <div class="modal-actions"><button class="btn btn-ghost" data-close>Cerrar</button></div>`);
    } catch (e) { toast(e.message, 'err'); }
  }));
  root.querySelectorAll('[data-approve]').forEach((b) => b.addEventListener('click', async () => {
    if (!(await confirmDialog('Aprobar pago', 'Verifica que la transferencia llegó a tu cuenta. El estudiante recibirá acceso de inmediato.', 'Aprobar y dar acceso'))) return;
    try {
      await api(`/admin/orders/${b.dataset.approve}/approve`, { method: 'POST', body: {} });
      toast('Pago aprobado. Acceso activado.', 'ok');
      refreshPending(); refresh();
    } catch (e) { toast(e.message, 'err'); }
  }));
  root.querySelectorAll('[data-reject]').forEach((b) => b.addEventListener('click', () => {
    const close = modal(`<h3>Rechazar pago</h3><div class="field"><label for="rj-note">Motivo (lo verá el estudiante)</label>
      <input class="input" id="rj-note" placeholder="Ej: no encontramos la transferencia con esa referencia" /></div>
      <div class="modal-actions"><button class="btn btn-ghost" data-close>Cancelar</button><button class="btn btn-danger" data-ok>Rechazar</button></div>`, (m) => {
      m.querySelector('[data-ok]').addEventListener('click', async () => {
        try {
          await api(`/admin/orders/${b.dataset.reject}/reject`, { method: 'POST', body: { note: m.querySelector('#rj-note').value } });
          close(); toast('Pago rechazado'); refreshPending(); refresh();
        } catch (e) { toast(e.message, 'err'); }
      });
    });
  }));
}

async function pagos(root) {
  const all = await api('/admin/orders');
  let filter = all.some((o) => o.status === 'pending') ? 'pending' : 'all';
  const paint = () => {
    const list = filter === 'all' ? all : all.filter((o) => o.status === filter);
    const count = (s) => all.filter((o) => o.status === s).length;
    root.innerHTML = `
      <h1 style="font-size:1.7rem">Pagos</h1>
      <p class="muted">Revisa que cada transferencia haya llegado a tu cuenta antes de aprobar.</p>
      <div class="filters">
        ${[['pending', `Pendientes (${count('pending')})`], ['approved', `Aprobados (${count('approved')})`], ['rejected', `Rechazados (${count('rejected')})`], ['all', `Todos (${all.length})`]]
          .map(([k, l]) => `<button data-f="${k}" class="${filter === k ? 'on' : ''}">${l}</button>`).join('')}
      </div>
      ${list.length ? ordersTable(list) : `<div class="card empty">${icon('card')}<p>No hay pagos en esta vista.</p></div>`}`;
    root.querySelectorAll('[data-f]').forEach((b) => b.addEventListener('click', () => { filter = b.dataset.f; paint(); }));
    bindOrderActions(root, () => pagos(root));
  };
  paint();
}

// ---------------- Cursos ----------------
async function cursos(root) {
  const list = await api('/admin/courses');
  root.innerHTML = `
    <div class="row between"><h1 style="font-size:1.7rem;margin:0">Cursos</h1>
      <div class="menu" id="createMenu">
        <button class="btn btn-primary btn-sm" id="newCourse" aria-haspopup="true" aria-expanded="false">${icon('plus')} Nuevo curso ${icon('down')}</button>
        <div class="menu-panel" role="menu">
          <button role="menuitem" data-create="blank">${icon('edit')} Curso en blanco</button>
          <button role="menuitem" data-create="json">${icon('file')} Importar desde JSON</button>
          <button role="menuitem" data-create="sample">${icon('zap')} Curso de ejemplo</button>
        </div>
      </div></div>
    <p class="muted" style="margin-top:8px">Organiza cada curso en módulos y lecciones. Los videos se pegan como enlace de YouTube (no listado), Vimeo, Loom, Drive o MP4.</p>
    ${list.length ? `<div class="table-wrap" style="margin-top:16px"><table class="table">
      <thead><tr><th></th><th>Curso</th><th>Contenido</th><th>Precio</th><th>Estado</th><th></th></tr></thead>
      <tbody>${list.map((c) => `<tr>
        <td style="width:80px">${c.cover ? `<img class="thumb" src="${esc(c.cover)}" alt="">` : '<div class="thumb cover-fallback"></div>'}</td>
        <td><strong>${esc(c.title)}</strong><div class="muted" style="font-size:.78rem">/${esc(c.slug)}</div></td>
        <td class="muted">${c.stats.modules} mód · ${c.stats.lessons} lecc · ${minutes(c.stats.minutes)}</td>
        <td>${usd(c.price)}</td>
        <td>${c.published ? '<span class="badge badge-approved">Publicado</span>' : '<span class="badge badge-pending">Borrador</span>'}</td>
        <td><div class="actions">
          <a class="btn btn-ghost btn-sm" href="#/curso/${esc(c.slug)}">${icon('eye')}</a>
          <a class="btn btn-soft btn-sm" href="#/admin/curso/${esc(c.id)}">${icon('edit')} Editar</a>
          <button class="btn btn-ghost btn-sm" data-del="${esc(c.id)}" data-title="${esc(c.title)}" aria-label="Eliminar">${icon('trash')}</button>
        </div></td></tr>`).join('')}</tbody></table></div>`
      : `<div class="card empty" style="margin-top:16px">${icon('book')}<h3>Aún no tienes cursos</h3><p>Crea el primero o carga el curso de ejemplo para ver cómo se ve el aula.</p></div>`}`;

  const create = async (body) => {
    try {
      const c = await api('/admin/courses', { method: 'POST', body });
      toast('Curso creado', 'ok');
      go(`/admin/curso/${c.id}`);
    } catch (e) { toast(e.message, 'err'); }
  };
  const menu = root.querySelector('#createMenu');
  const toggleMenu = (open) => {
    menu.classList.toggle('open', open);
    menu.querySelector('#newCourse').setAttribute('aria-expanded', String(open));
  };
  menu.querySelector('#newCourse').addEventListener('click', (e) => { e.stopPropagation(); toggleMenu(!menu.classList.contains('open')); });
  const onDocClick = () => {
    if (!document.body.contains(menu)) return document.removeEventListener('click', onDocClick);
    toggleMenu(false);
  };
  document.addEventListener('click', onDocClick);
  menu.querySelectorAll('[data-create]').forEach((b) => b.addEventListener('click', () => {
    toggleMenu(false);
    const kind = b.dataset.create;
    if (kind === 'blank') create({ title: 'Nuevo curso', price: session.config.prices.course, modules: [{ title: 'Módulo 1', lessons: [{ title: 'Lección 1' }] }] });
    if (kind === 'sample') create({ sample: true });
    if (kind === 'json') importJsonModal(create);
  }));
  root.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', async () => {
    if (!(await confirmDialog('Eliminar curso', `Se eliminará "${b.dataset.title}" de forma permanente. Los estudiantes que lo compraron perderán acceso.`, 'Eliminar', true))) return;
    try { await api(`/admin/courses/${b.dataset.del}`, { method: 'DELETE' }); toast('Curso eliminado'); cursos(root); }
    catch (e) { toast(e.message, 'err'); }
  }));
}

// ---------------- Importar curso desde JSON ----------------
// Formato: sg-academy/course@1 (lo genera el skill "sg-academy-course-json").
// Acepta el objeto del curso directo o envuelto en { "course": {...} }, y
// también texto con bloque ```json```. Los ids se ignoran: el servidor crea nuevos.
const str = (v) => (typeof v === 'string' ? v.trim() : v == null ? '' : String(v).trim());

export function parseCourseJson(text) {
  const clean = String(text || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '');
  if (!clean) throw new Error('Pega el JSON del curso o sube un archivo .json');
  let data;
  try { data = JSON.parse(clean); } catch (e) { throw new Error(`El JSON no es válido: ${e.message}`); }
  if (data && typeof data === 'object' && data.course && typeof data.course === 'object') data = data.course;
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('El JSON debe ser un objeto con los datos del curso');

  const errors = [];
  const warnings = [];
  if (!str(data.title)) errors.push('Falta "title" (título del curso).');
  if (!Array.isArray(data.modules) || !data.modules.length) errors.push('Falta "modules": debe ser una lista con al menos un módulo.');

  const modules = (Array.isArray(data.modules) ? data.modules : []).map((m, mi) => {
    if (!m || typeof m !== 'object') { errors.push(`El módulo ${mi + 1} no es un objeto.`); return null; }
    if (!str(m.title)) errors.push(`El módulo ${mi + 1} no tiene "title".`);
    if (!Array.isArray(m.lessons) || !m.lessons.length) errors.push(`El módulo ${mi + 1} ("${str(m.title)}") no tiene "lessons".`);
    return {
      title: str(m.title),
      lessons: (Array.isArray(m.lessons) ? m.lessons : []).map((l, li) => {
        const where = `M${mi + 1} L${li + 1}`;
        if (!l || typeof l !== 'object') { errors.push(`La lección ${where} no es un objeto.`); return null; }
        if (!str(l.title)) errors.push(`La lección ${where} no tiene "title".`);
        const videoUrl = str(l.videoUrl);
        if (videoUrl && !/^https?:\/\//i.test(videoUrl)) errors.push(`${where}: "videoUrl" debe empezar por http:// o https:// (${videoUrl.slice(0, 40)}).`);
        const resources = (Array.isArray(l.resources) ? l.resources : []).map((r) => {
          if (typeof r === 'string') {
            const [label, ...rest] = r.split('|');
            const url = rest.length ? rest.join('|').trim() : label.trim();
            return { label: rest.length ? label.trim() : url, url };
          }
          return { label: str(r?.label) || str(r?.url), url: str(r?.url) };
        }).filter((r) => r.url);
        resources.filter((r) => !/^https?:\/\//i.test(r.url))
          .forEach((r) => errors.push(`${where}: el recurso debe empezar por http:// o https:// (${r.url.slice(0, 40)}).`));
        return {
          title: str(l.title),
          videoUrl,
          duration: Math.max(0, Math.round(Number(l.duration) || 0)),
          preview: l.preview === true,
          content: str(l.content),
          resources,
        };
      }).filter(Boolean),
    };
  }).filter(Boolean);

  if (errors.length) throw Object.assign(new Error(errors.slice(0, 8).join('\n')), { list: errors });

  const lessons = modules.flatMap((m) => m.lessons);
  const noVideo = lessons.filter((l) => !l.videoUrl).length;
  if (noVideo) warnings.push(`${noVideo} de ${lessons.length} lecciones no tienen video. Puedes agregarlos después en el editor.`);
  if (!lessons.some((l) => l.preview)) warnings.push('Ninguna lección es clase gratis ("preview": true). Recomendado marcar la primera.');
  if (data.published === true) warnings.push('El JSON viene como publicado: se verá en el marketplace apenas lo crees.');

  const course = {
    title: str(data.title),
    subtitle: str(data.subtitle),
    description: str(data.description),
    outcomes: (Array.isArray(data.outcomes) ? data.outcomes : []).map(str).filter(Boolean),
    cover: /^https?:\/\//i.test(str(data.cover)) ? str(data.cover) : '',
    level: str(data.level),
    category: str(data.category),
    price: Number(data.price) > 0 ? Number(data.price) : session.config.prices.course,
    published: data.published === true,
    modules,
  };
  return { course, warnings, stats: { modules: modules.length, lessons: lessons.length, minutes: lessons.reduce((a, l) => a + l.duration, 0) } };
}

function importJsonModal(create) {
  let parsed = null;
  modal(`
    <h3>Importar curso desde JSON</h3>
    <p class="muted" style="font-size:.88rem">Pega el JSON que genera el skill <strong>sg-academy-course-json</strong> o sube el archivo. El curso se crea como borrador (a menos que el JSON diga lo contrario) y luego lo ajustas en el editor.</p>
    <div class="field">
      <textarea class="input" id="jsonText" style="min-height:220px;font-family:ui-monospace,Consolas,monospace;font-size:.8rem" placeholder='{ "title": "Mi curso", "modules": [ { "title": "Módulo 1", "lessons": [ { "title": "Lección 1", "videoUrl": "https://youtu.be/..." } ] } ] }'></textarea>
    </div>
    <div class="row" style="margin-bottom:12px">
      <label class="btn btn-ghost btn-sm">${icon('upload')} Subir .json<input type="file" accept=".json,application/json,text/plain" hidden id="jsonFile" /></label>
      <button class="btn btn-soft btn-sm" id="jsonCheck">${icon('check')} Validar</button>
    </div>
    <div id="jsonResult"></div>
    <div class="modal-actions"><button class="btn btn-ghost" data-close>Cancelar</button><button class="btn btn-primary" id="jsonCreate" disabled>Crear curso</button></div>`,
  (m, close) => {
    const ta = m.querySelector('#jsonText');
    const out = m.querySelector('#jsonResult');
    const createBtn = m.querySelector('#jsonCreate');
    const check = () => {
      parsed = null;
      createBtn.disabled = true;
      try {
        parsed = parseCourseJson(ta.value);
        const { course, warnings, stats } = parsed;
        out.innerHTML = `<div class="notice">
          <strong>${esc(course.title)}</strong><br>
          ${stats.modules} módulos · ${stats.lessons} lecciones · ${minutes(stats.minutes)} · ${usd(course.price)} · ${course.published ? 'Publicado' : 'Borrador'}
          ${warnings.length ? `<ul style="margin:8px 0 0;padding-left:18px">${warnings.map((w) => `<li>${esc(w)}</li>`).join('')}</ul>` : ''}
        </div>`;
        createBtn.disabled = false;
      } catch (e) {
        out.innerHTML = `<div class="notice warn" style="white-space:pre-line"><strong>No se puede importar:</strong>\n${esc(e.message)}</div>`;
      }
    };
    ta.addEventListener('input', () => { createBtn.disabled = true; out.innerHTML = ''; });
    m.querySelector('#jsonCheck').addEventListener('click', check);
    m.querySelector('#jsonFile').addEventListener('change', async (e) => {
      const f = e.target.files[0];
      if (!f) return;
      if (f.size > 2 * 1024 * 1024) return toast('El archivo pesa más de 2 MB', 'err');
      ta.value = await f.text();
      check();
    });
    createBtn.addEventListener('click', async () => {
      if (!parsed) return;
      createBtn.disabled = true; createBtn.textContent = 'Creando...';
      close();
      await create(parsed.course);
    });
  });
}

// ---------------- Editor de curso ----------------
async function editor(root, courseId) {
  const c = await api(`/admin/courses/${encodeURIComponent(courseId)}`);
  const open = new Set();
  let dirty = false;

  const resText = (l) => (l.resources || []).map((r) => `${r.label} | ${r.url}`).join('\n');
  const parseRes = (t) => t.split('\n').map((line) => {
    const [label, ...rest] = line.split('|');
    const url = rest.join('|').trim() || (/^https?:/.test(label.trim()) ? label.trim() : '');
    return { label: rest.length ? label.trim() : url, url };
  }).filter((r) => r.url);

  const paint = () => {
    root.innerHTML = `
      <div class="row between"><a href="#/admin/cursos" class="muted" style="font-weight:600;font-size:.85rem">${icon('left')} Cursos</a>
        <div class="row"><button class="btn btn-ghost btn-sm" data-act="export">${icon('file')} Exportar JSON</button>
        <a class="btn btn-ghost btn-sm" href="#/curso/${esc(c.slug)}" target="_blank">${icon('eye')} Ver como estudiante</a></div></div>
      <h1 style="font-size:1.6rem;margin-top:12px">Editar curso</h1>

      <div class="card" style="margin-top:12px">
        <div class="form-grid">
          <div class="field" style="grid-column:1/-1"><label>Título</label><input class="input" data-k="title" value="${esc(c.title)}" /></div>
          <div class="field" style="grid-column:1/-1"><label>Subtítulo (promesa corta)</label><input class="input" data-k="subtitle" value="${esc(c.subtitle)}" /></div>
          <div class="field"><label>Categoría</label><input class="input" data-k="category" value="${esc(c.category)}" placeholder="Ej: Paid Media" /></div>
          <div class="field"><label>Nivel</label><input class="input" data-k="level" value="${esc(c.level)}" placeholder="Principiante, Intermedio..." /></div>
          <div class="field"><label>Precio individual (USD)</label><input class="input" type="number" min="0" step="1" data-k="price" value="${esc(c.price)}" /></div>
          <div class="field"><label>Orden en el marketplace</label><input class="input" type="number" data-k="order" value="${esc(c.order || 0)}" /><span class="hint">Menor número aparece primero.</span></div>
        </div>
        <div class="field"><label>Descripción (admite **negrita**, listas con - y títulos con ##)</label><textarea class="input" data-k="description" style="min-height:160px">${esc(c.description)}</textarea></div>
        <div class="field"><label>Lo que van a lograr (una por línea)</label><textarea class="input" data-k="outcomes">${esc((c.outcomes || []).join('\n'))}</textarea></div>
        <div class="field"><label>Portada (16:9)</label>
          <div class="row" style="align-items:flex-start">
            <div class="cover-preview" style="width:260px">${coverHtml(c)}</div>
            <div class="grow" style="min-width:220px">
              <input class="input" data-k="cover" value="${esc(c.cover)}" placeholder="URL de imagen o sube una" />
              <div class="row" style="margin-top:10px"><label class="btn btn-soft btn-sm">${icon('upload')} Subir imagen<input type="file" accept="image/*" hidden id="coverFile" /></label>
              ${c.cover ? `<button class="btn btn-ghost btn-sm" data-act="rmcover">Quitar</button>` : ''}</div>
            </div>
          </div>
        </div>
        <label class="check"><input type="checkbox" data-k="published" ${c.published ? 'checked' : ''} /> Publicado en el marketplace</label>
      </div>

      <div class="row between" style="margin:30px 0 12px"><h2 style="font-size:1.25rem;margin:0">Módulos y lecciones</h2>
        <button class="btn btn-soft btn-sm" data-act="addModule">${icon('plus')} Agregar módulo</button></div>

      ${c.modules.map((m, mi) => `
        <div class="card editor-module">
          <div class="editor-module-head">
            <span class="muted" style="font-weight:800;font-size:.8rem">M${mi + 1}</span>
            <input class="input input-sm grow" data-m="${mi}" data-mk="title" value="${esc(m.title)}" aria-label="Título del módulo" />
            <button class="mini-btn" data-act="mUp" data-m="${mi}" aria-label="Subir">${icon('up')}</button>
            <button class="mini-btn" data-act="mDown" data-m="${mi}" aria-label="Bajar">${icon('down')}</button>
            <button class="mini-btn danger" data-act="mDel" data-m="${mi}" aria-label="Eliminar módulo">${icon('trash')}</button>
          </div>
          ${m.lessons.map((l, li) => {
            const isOpen = open.has(l.id || `${mi}-${li}`);
            return `
            <div class="editor-lesson">
              <div class="editor-lesson-head">
                <button class="mini-btn" data-act="toggle" data-m="${mi}" data-l="${li}" aria-label="Expandir">${icon(isOpen ? 'down' : 'right')}</button>
                <input class="input input-sm grow" data-m="${mi}" data-l="${li}" data-lk="title" value="${esc(l.title)}" aria-label="Título de la lección" />
                ${l.preview ? '<span class="badge badge-info">Gratis</span>' : ''}
                ${l.videoUrl ? `<span class="muted" title="Tiene video">${icon('play')}</span>` : ''}
                <button class="mini-btn" data-act="lUp" data-m="${mi}" data-l="${li}" aria-label="Subir">${icon('up')}</button>
                <button class="mini-btn" data-act="lDown" data-m="${mi}" data-l="${li}" aria-label="Bajar">${icon('down')}</button>
                <button class="mini-btn danger" data-act="lDel" data-m="${mi}" data-l="${li}" aria-label="Eliminar lección">${icon('trash')}</button>
              </div>
              ${isOpen ? `<div class="editor-lesson-body">
                <div class="form-grid">
                  <div class="field" style="grid-column:1/-1"><label>Enlace del video</label><input class="input" data-m="${mi}" data-l="${li}" data-lk="videoUrl" value="${esc(l.videoUrl)}" placeholder="https://youtu.be/... o https://vimeo.com/..." /></div>
                  <div class="field"><label>Duración (min)</label><input class="input" type="number" min="0" data-m="${mi}" data-l="${li}" data-lk="duration" value="${esc(l.duration || 0)}" /></div>
                  <div class="field" style="align-self:end"><label class="check"><input type="checkbox" data-m="${mi}" data-l="${li}" data-lk="preview" ${l.preview ? 'checked' : ''} /> Clase gratis (vista previa)</label></div>
                </div>
                <div class="field"><label>Contenido / notas de la lección</label><textarea class="input" data-m="${mi}" data-l="${li}" data-lk="content">${esc(l.content)}</textarea></div>
                <div class="field"><label>Recursos (uno por línea: Nombre | URL)</label><textarea class="input" style="min-height:80px" data-m="${mi}" data-l="${li}" data-lk="resources" placeholder="Plantilla de campaña | https://docs.google.com/...">${esc(resText(l))}</textarea></div>
              </div>` : ''}
            </div>`;
          }).join('')}
          <div style="padding:12px 16px"><button class="btn btn-ghost btn-sm" data-act="addLesson" data-m="${mi}">${icon('plus')} Agregar lección</button></div>
        </div>`).join('')}

      <div class="savebar">
        <span class="muted" id="dirtyLabel" style="font-size:.85rem;font-weight:600">${dirty ? 'Cambios sin guardar' : 'Todo guardado'}</span>
        <button class="btn btn-primary" id="saveBtn">Guardar curso</button>
      </div>`;
  };

  const markDirty = () => { dirty = true; const d = root.querySelector('#dirtyLabel'); if (d) d.textContent = 'Cambios sin guardar'; };
  const lessonKey = (mi, li) => c.modules[mi].lessons[li].id || `${mi}-${li}`;
  const move = (arr, i, d) => { const j = i + d; if (j < 0 || j >= arr.length) return; [arr[i], arr[j]] = [arr[j], arr[i]]; };

  root.addEventListener('input', (e) => {
    const t = e.target;
    if (t.type === 'checkbox' || t.type === 'file') return;
    const val = t.value;
    if (t.dataset.k) {
      if (t.dataset.k === 'outcomes') c.outcomes = val.split('\n').map((s) => s.trim()).filter(Boolean);
      else c[t.dataset.k] = val;
      markDirty();
    } else if (t.dataset.mk) { c.modules[+t.dataset.m][t.dataset.mk] = val; markDirty(); }
    else if (t.dataset.lk) {
      const l = c.modules[+t.dataset.m].lessons[+t.dataset.l];
      l[t.dataset.lk] = t.dataset.lk === 'resources' ? parseRes(val) : val;
      markDirty();
    }
  });
  // checkbox: se maneja en 'change' (y repinta para mostrar la insignia de clase gratis)
  root.addEventListener('change', (e) => {
    const t = e.target;
    if (t.type !== 'checkbox') return;
    if (t.dataset.k) c[t.dataset.k] = t.checked;
    else if (t.dataset.lk) { c.modules[+t.dataset.m].lessons[+t.dataset.l][t.dataset.lk] = t.checked; paint(); }
    markDirty();
  });

  root.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-act]');
    if (b) {
      const mi = +b.dataset.m, li = +b.dataset.l;
      const act = b.dataset.act;
      if (act === 'addModule') c.modules.push({ title: `Módulo ${c.modules.length + 1}`, lessons: [] });
      if (act === 'mUp') move(c.modules, mi, -1);
      if (act === 'mDown') move(c.modules, mi, 1);
      if (act === 'mDel') { if (!(await confirmDialog('Eliminar módulo', 'Se borrarán también sus lecciones al guardar.', 'Eliminar', true))) return; c.modules.splice(mi, 1); }
      if (act === 'addLesson') {
        const l = { id: 'tmp_' + Math.random().toString(36).slice(2, 8), title: `Lección ${c.modules[mi].lessons.length + 1}`, videoUrl: '', duration: 0, preview: false, content: '', resources: [] };
        c.modules[mi].lessons.push(l); open.add(l.id);
      }
      if (act === 'export') {
        const out = {
          format: 'sg-academy/course@1',
          title: c.title, subtitle: c.subtitle, description: c.description, outcomes: c.outcomes || [],
          cover: c.cover, level: c.level, category: c.category, price: Number(c.price) || 0, published: !!c.published,
          modules: c.modules.map((m) => ({ title: m.title, lessons: m.lessons.map((l) => ({
            title: l.title, videoUrl: l.videoUrl || '', duration: Number(l.duration) || 0, preview: !!l.preview,
            content: l.content || '', resources: l.resources || [],
          })) })),
        };
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([JSON.stringify(out, null, 2)], { type: 'application/json' }));
        a.download = `${c.slug || 'curso'}.json`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
        if (dirty) toast('Exportado. Ojo: incluye cambios sin guardar.');
        return;
      }
      if (act === 'toggle') { const k = lessonKey(mi, li); open.has(k) ? open.delete(k) : open.add(k); paint(); return; }
      if (act === 'lUp') move(c.modules[mi].lessons, li, -1);
      if (act === 'lDown') move(c.modules[mi].lessons, li, 1);
      if (act === 'lDel') c.modules[mi].lessons.splice(li, 1);
      if (act === 'rmcover') c.cover = '';
      markDirty(); paint();
      return;
    }
    if (e.target.closest('#saveBtn')) {
      const btn = e.target.closest('#saveBtn');
      btn.disabled = true; btn.textContent = 'Guardando...';
      try {
        const payload = { ...c, modules: c.modules.map((m) => ({ ...m, lessons: m.lessons.map((l) => ({ ...l, id: String(l.id || '').startsWith('tmp_') ? undefined : l.id })) })) };
        const saved = await api(`/admin/courses/${c.id}`, { method: 'PUT', body: payload });
        // conserva lecciones abiertas tras asignar ids reales
        const oldIds = c.modules.flatMap((m) => m.lessons.map((l) => l.id));
        const newIds = saved.modules.flatMap((m) => m.lessons.map((l) => l.id));
        oldIds.forEach((o, i) => { if (open.has(o)) { open.delete(o); open.add(newIds[i]); } });
        Object.assign(c, saved);
        dirty = false;
        toast('Curso guardado', 'ok');
        paint();
      } catch (err) { toast(err.message, 'err'); btn.disabled = false; btn.textContent = 'Guardar curso'; }
    }
  });

  root.addEventListener('change', async (e) => {
    if (e.target.id !== 'coverFile') return;
    const f = e.target.files[0];
    if (!f) return;
    try {
      toast('Subiendo imagen...');
      const dataUrl = await readFileAsDataUrl(f, { maxW: 1600, quality: 0.85 });
      const r = await api('/admin/upload', { method: 'POST', body: { dataUrl } });
      c.cover = r.url; markDirty(); paint();
      toast('Imagen lista. Recuerda guardar.', 'ok');
    } catch (err) { toast(err.message, 'err'); }
  });

  paint();
}

// ---------------- Usuarios ----------------
const PLANES = { cursos: 'Solo cursos', basic: 'Plan anual (Basic)', mentoria: 'Mentoría' };
const enMentoria = (u) => !!u.mentoria && u.mentoria.acceso !== 'cerrado';
const planDe = (u) => (enMentoria(u) ? 'mentoria' : u.subscription ? 'basic' : 'cursos');
const dia = (f) => date(`${f}T12:00:00`);

function planHtml(u) {
  const m = u.mentoria;
  const nota = (t) => `<div class="muted" style="font-size:.75rem">${t}</div>`;
  const notaM = m && { invitado: 'invitación enviada, falta que active', activo: `${m.termina ? 'termina el' : 'hasta'} ${dia(m.hasta)}`, gracia: `venció el ${dia(m.hasta)}, en espera del pago`, vencido: `venció el ${dia(m.hasta)}` }[m.acceso];
  const sub = u.subscription && `<span class="badge badge-info">${planName(u.subscription.plan)}</span>${nota(`hasta ${date(u.subscription.expiresAt)}`)}`;
  if (enMentoria(u)) return `<span class="badge ${m.acceso === 'activo' ? 'badge-approved' : 'badge-pending'}">Mentoría</span>${nota(notaM)}${sub ? nota(`y ${planName(u.subscription.plan)} hasta ${date(u.subscription.expiresAt)}`) : ''}`;
  return sub || '<span class="muted">Solo cursos</span>';
}

async function usuarios(root) {
  let [users, courses] = await Promise.all([api('/admin/users'), api('/admin/courses')]);
  const title = (id) => courses.find((c) => c.id === id)?.title || 'Curso eliminado';
  const ment = session.config?.mentoria || {};
  let q = '';
  let filtro = '';
  const paint = () => {
    root.querySelector('#ucount').textContent = `${users.length} ${users.length === 1 ? 'persona' : 'personas'}: ${Object.keys(PLANES).map((k) => `${users.filter((u) => planDe(u) === k).length} en ${PLANES[k]}`).join(', ')}.`;
    const list = users.filter((u) => (!q || `${u.name} ${u.email}`.toLowerCase().includes(q)) && (!filtro || planDe(u) === filtro));
    root.querySelector('#ulist').innerHTML = list.length ? `<div class="table-wrap"><table class="table tabla-usuarios">
      <thead><tr><th>Estudiante</th><th>Plan</th><th>Cursos</th><th>Registro</th><th></th></tr></thead>
      <tbody>${list.map((u) => `<tr>
        <td><strong>${esc(u.name)}</strong><div class="muted" style="font-size:.78rem">${esc(u.email)}${u.phone ? ` · ${esc(u.phone)}` : ''}</div>${u.invitado ? '<div style="margin-top:4px"><span class="badge badge-pending">Invitación enviada, falta que entre</span></div>' : ''}</td>
        <td>${planHtml(u)}</td>
        <td>${(u.purchases || []).length}</td>
        <td class="muted">${u.sinCuenta ? 'Sin cuenta aún' : date(u.createdAt)}</td>
        <td><div class="actions" style="flex-wrap:nowrap"><button class="btn btn-primary btn-sm" data-plan="${esc(u.email)}">Cambiar plan</button>${u.sinCuenta ? '' : `<button class="btn btn-soft btn-sm" data-manage="${esc(u.email)}">Más</button>`}</div></td>
      </tr>`).join('')}</tbody></table></div>` : `<div class="card empty">${icon('users')}<p>${users.length ? 'Sin resultados' : 'Aún no hay estudiantes registrados.'}</p></div>`;
    root.querySelectorAll('[data-manage]').forEach((b) => b.addEventListener('click', () => manage(users.find((u) => u.email === b.dataset.manage))));
    root.querySelectorAll('[data-plan]').forEach((b) => b.addEventListener('click', () => cambiarPlan(users.find((u) => u.email === b.dataset.plan))));
  };

  const invitarCursos = () => {
    const lista = courses.filter((c) => c.published);
    const { prices, copRate } = session.config;
    modal(`
      <h3>Invitar a los cursos</h3><p class="muted" style="margin-top:-6px">Le llega un correo para crear su contraseña y entrar.</p>
      <form novalidate>
        <div class="field"><label for="invNombre">Nombre</label><input class="input" id="invNombre" placeholder="Nombre y apellido" autocomplete="off" /></div>
        <div class="field"><label for="invCorreo">Correo</label><input class="input" id="invCorreo" type="email" placeholder="correo@ejemplo.com" autocomplete="off" /></div>
        <strong style="font-size:.9rem">¿A qué le das acceso?</strong>
        <div class="plan-ops">
          <label class="plan-op"><input type="checkbox" name="basic" /><span><strong>Plan anual (Basic)</strong><small>Todos los cursos durante 12 meses, ${usd(prices.basic)}</small></span></label>
          ${lista.map((c) => `<label class="plan-op"><input type="checkbox" name="curso" value="${esc(c.id)}" /><span><strong>${esc(c.title)}</strong><small>${usd(c.price || prices.course)}</small></span></label>`).join('')}
        </div>
        <div class="field"><label for="invPago">Pago</label><select class="input" id="invPago"><option value="pagado">Ya pagó</option><option value="cortesia">Cortesía, no cuenta como venta</option></select></div>
        <div class="modal-actions"><button type="button" class="btn btn-ghost" data-close>Cancelar</button><button class="btn btn-primary" type="submit">Enviar invitación</button></div>
      </form>`,
    (el, close) => {
      const basic = el.querySelector('[name=basic]');
      const cs = [...el.querySelectorAll('[name=curso]')];
      const pagado = el.querySelector('#invPago').options[0];
      const total = () => {
        // Basic ya incluye todos los cursos
        cs.forEach((x) => { x.disabled = basic.checked; if (basic.checked) x.checked = false; });
        const t = basic.checked ? prices.basic : cs.filter((x) => x.checked).reduce((s, x) => s + (Number(lista.find((c) => c.id === x.value).price) || prices.course), 0);
        pagado.textContent = t ? `Ya pagó ${cop(t * copRate)}` : 'Ya pagó';
      };
      el.addEventListener('change', total);
      el.querySelector('#invNombre').focus();
      el.querySelector('form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const b = el.querySelector('[type=submit]'); b.disabled = true;
        const name = el.querySelector('#invNombre').value.trim();
        try {
          const r = await api('/admin/users/invitar', { method: 'POST', body: {
            name, email: el.querySelector('#invCorreo').value, acceso: basic.checked ? 'basic' : 'cursos',
            courses: cs.filter((x) => x.checked).map((x) => x.value), pago: el.querySelector('#invPago').value,
          } });
          close();
          toast(r.correo ? `Listo. Le enviamos el correo a ${name}.` : 'Ya tiene el acceso, pero el correo no salió. Reenvíalo desde Más.', r.correo ? 'ok' : 'err');
          users = await api('/admin/users'); paint();
        } catch (err) { toast(err.message, 'err'); b.disabled = false; }
      });
    });
  };

  const cambiarPlan = (u) => {
    const actual = planDe(u);
    const m = u.mentoria;
    // Todavía está dentro del mes que pagó, aunque la mentoría ya tenga fecha de cierre
    const reabre = !!m && m.acceso === 'activo' && m.termina;
    const renueva = m?.acceso === 'vencido';
    const usd = Number(ment.usd) || 0;
    const detalle = {
      cursos: 'Entra solo a los cursos que compró y al marketplace.',
      basic: 'Entra a todos los cursos durante 12 meses.',
      mentoria: 'Entra a la app de la mentoría 1 a 1. Conserva sus cursos y su plan anual.',
    };
    modal(`
      <h3>Plan de ${esc(u.name)}</h3><p class="muted" style="margin-top:-6px">${esc(u.email)}</p>
      <div class="plan-ops" role="radiogroup" aria-label="Plan">
        ${Object.keys(PLANES).map((k) => `<label class="plan-op"><input type="radio" name="plan" value="${k}" ${k === actual ? 'checked' : ''} ${k === 'basic' && u.sinCuenta ? 'disabled' : ''}/><span><strong>${PLANES[k]}</strong>${k === actual ? ' <span class="badge badge-info">Plan actual</span>' : ''}<small>${k === 'basic' && u.sinCuenta ? 'Primero tiene que crear su cuenta en la Academy.' : detalle[k]}</small></span></label>`).join('')}
      </div>
      <div id="planExtra"></div>
      ${enMentoria(u) ? `<a href="#/panel/alumno/${esc(m.id)}" data-close style="display:inline-block;margin-top:12px;font-size:.88rem;font-weight:700">Abrir su ficha de mentoría</a>` : ''}
      <div class="modal-actions"><button class="btn btn-ghost" data-close>Cancelar</button><button class="btn btn-primary" data-ok disabled>Guardar cambio</button></div>`,
    (el, close) => {
      const extra = el.querySelector('#planExtra');
      const ok = el.querySelector('[data-ok]');
      const elegido = () => el.querySelector('[name=plan]:checked').value;
      const sale = () => enMentoria(u) && elegido() !== 'mentoria';
      const pinta = () => {
        const k = elegido();
        const reabrir = k === 'mentoria' && reabre;
        const renovar = k === 'mentoria' && renueva;
        ok.disabled = k === actual && !reabrir && !renovar;
        ok.textContent = renovar ? 'Renovar un mes' : reabrir ? 'Que continúe en la mentoría' : ok.disabled ? 'Guardar cambio' : `Pasar a ${PLANES[k]}`;
        let h = '';
        if (reabrir) h = `<div class="notice">Su mentoría termina el ${dia(m.hasta)}. Puedes dejar que continúe, sin cobrarle otra vez este mes.</div>`;
        else if (k === 'mentoria' && (k !== actual || renovar)) {
          h = `<div class="field"><label for="planPago">Pago del mes</label><select class="input" id="planPago">
            <option value="cop">Ya pagó ${cop(ment.precio)}</option><option value="usd">Ya pagó USD ${usd}</option><option value="cortesia">Cortesía, no cuenta como venta</option></select></div>
            <div class="notice">${m ? 'Vuelve con todo su historial y le llega un correo de confirmación.' : 'Le llega un correo para activar la mentoría y crear su contraseña. Ocupa un cupo desde ahora.'}</div>`;
        } else if (sale() && m.acceso === 'invitado') h = '<div class="notice">Se cancela la invitación y se libera el cupo.</div>';
        else if (sale()) {
          h = `${m.acceso === 'activo' ? `<div class="field"><label for="planCuando">¿Cuándo sale de la mentoría?</label><select class="input" id="planCuando"><option value="fin">Al terminar el mes que pagó, el ${dia(m.hasta)}</option><option value="ahora">Ahora mismo</option></select></div>` : ''}
            <label class="row" style="margin-bottom:14px;font-size:.9rem;flex-wrap:nowrap"><input type="checkbox" id="planReporte" checked /> Enviarle su reporte en PDF por correo</label>
            <div class="notice">Su historial queda guardado y puede volver después.</div>`;
        }
        if (k === 'cursos' && u.subscription) h += `<div class="notice" style="margin-top:10px">Pierde el ${planName(u.subscription.plan)} que tenía hasta el ${date(u.subscription.expiresAt)}.</div>`;
        extra.innerHTML = h;
      };
      el.querySelectorAll('[name=plan]').forEach((r) => r.addEventListener('change', pinta));
      ok.addEventListener('click', async () => {
        ok.disabled = true;
        const plan = elegido();
        const alFinal = extra.querySelector('#planCuando')?.value === 'fin';
        try {
          const r = await api('/mentoria/panel/plan', { method: 'POST', body: {
            email: u.email, plan, pago: extra.querySelector('#planPago')?.value || 'cop',
            cuando: extra.querySelector('#planCuando')?.value || 'ahora', reporte: !!extra.querySelector('#planReporte')?.checked,
          } });
          close();
          const falla = r.correo === false;
          toast(falla ? 'El plan cambió, pero el correo no salió. Reenvíalo desde su ficha de mentoría.' : r.hecho === 'invitada' ? 'Listo. Le enviamos el correo para activar la mentoría.' : alFinal ? `Listo. ${u.name} sigue en la mentoría hasta el ${dia(m.hasta)} y luego queda en ${PLANES[plan]}.` : `Listo. ${u.name} quedó en ${PLANES[plan]}.`, falla ? 'err' : 'ok');
          users = await api('/admin/users');
          paint();
        } catch (e) { toast(e.message, 'err'); ok.disabled = false; }
      });
      pinta();
    });
  };

  const manage = (u) => {
    const close = modal(`
      <h3>${esc(u.name)}</h3><p class="muted" style="margin-top:-6px">${esc(u.email)}</p>
      <div class="notice" style="margin-bottom:16px">${planHtml(u)}</div>
      ${u.invitado ? `<div class="row between" style="margin-bottom:16px"><span class="muted" style="font-size:.88rem">Todavía no crea su contraseña.</span><button class="btn btn-soft btn-sm" data-reenviar>Reenviar invitación</button></div>` : ''}
      <h4 style="font-size:.9rem">Dar acceso adicional</h4>
      <div class="row" style="margin-bottom:12px">
        <button class="btn btn-soft btn-sm" data-a="basic">Sumar 12 meses de plan anual</button>
        ${u.subscription ? '<button class="btn btn-ghost btn-sm" data-a="revoke-sub">Quitar plan anual</button>' : ''}
      </div>
      <div class="row" style="margin-bottom:18px">
        <select class="input input-sm grow" id="grantCourse">${courses.filter((c) => !(u.purchases || []).includes(c.id)).map((c) => `<option value="${esc(c.id)}">${esc(c.title)}</option>`).join('') || '<option value="">Ya tiene todos</option>'}</select>
        <button class="btn btn-soft btn-sm" data-a="course">Dar curso</button>
      </div>
      ${(u.purchases || []).length ? `<h4 style="font-size:.9rem">Cursos comprados</h4>${u.purchases.map((id) => `<div class="summary-line"><span>${esc(title(id))}</span><button class="btn btn-ghost btn-sm" data-a="revoke-course" data-c="${esc(id)}">Quitar</button></div>`).join('')}` : ''}
      <div class="modal-actions" style="justify-content:space-between"><button class="btn btn-ghost btn-sm" data-deluser style="color:var(--danger)">${icon('trash')} Eliminar cuenta</button><button class="btn btn-primary" data-close>Listo</button></div>`,
      (m) => {
        m.querySelectorAll('[data-a]').forEach((b) => b.addEventListener('click', async () => {
          const action = b.dataset.a;
          const courseId = action === 'course' ? m.querySelector('#grantCourse').value : b.dataset.c;
          if (action === 'course' && !courseId) return;
          try {
            const updated = await api(`/admin/users/${encodeURIComponent(u.email)}/access`, { method: 'POST', body: { action, courseId } });
            Object.assign(u, updated);
            toast('Acceso actualizado', 'ok');
            close(); paint(); manage(u);
          } catch (e) { toast(e.message, 'err'); }
        }));
        m.querySelector('[data-reenviar]')?.addEventListener('click', async (e) => {
          e.target.disabled = true;
          try { const r = await api(`/admin/users/${encodeURIComponent(u.email)}/reenviar`, { method: 'POST', body: {} }); toast(r.correo ? 'Invitación enviada' : 'El correo no salió. Intenta más tarde.', r.correo ? 'ok' : 'err'); } catch (x) { toast(x.message, 'err'); }
          e.target.disabled = false;
        });
        m.querySelector('[data-deluser]').addEventListener('click', async () => {
          close();
          if (!(await confirmDialog('Eliminar cuenta', `Se eliminará la cuenta de ${u.email} y su progreso. Sus órdenes quedan en el historial.`, 'Eliminar', true))) return;
          try {
            await api(`/admin/users/${encodeURIComponent(u.email)}`, { method: 'DELETE' });
            users.splice(users.indexOf(u), 1); toast('Cuenta eliminada'); paint();
          } catch (e) { toast(e.message, 'err'); }
        });
      });
  };

  root.innerHTML = `
    <div class="row between"><h1 style="font-size:1.7rem;margin:0">Usuarios</h1>
      <div class="menu" id="invMenu">
        <button class="btn btn-primary btn-sm" aria-haspopup="true" aria-expanded="false">${icon('plus')} Invitar ${icon('down')}</button>
        <div class="menu-panel" role="menu">
          <button role="menuitem" data-inv="mentoria">${icon('zap')} A la mentoría</button>
          <button role="menuitem" data-inv="cursos">${icon('book')} A los cursos</button>
        </div>
      </div></div>
    <p class="muted" id="ucount" style="margin-top:8px"></p>
    <div class="row" style="margin-bottom:14px"><input class="input input-sm grow" id="uq" placeholder="Buscar por nombre o correo" aria-label="Buscar usuario" />
      <select class="input input-sm" id="uplan" style="width:auto" aria-label="Filtrar por plan"><option value="">Todos los planes</option>${Object.entries(PLANES).map(([k, t]) => `<option value="${k}">${t}</option>`).join('')}</select></div>
    <div id="ulist"></div>`;
  root.querySelector('#uq').addEventListener('input', (e) => { q = e.target.value.trim().toLowerCase(); paint(); });
  const menu = root.querySelector('#invMenu');
  const abrir = (si) => { menu.classList.toggle('open', si); menu.firstElementChild.setAttribute('aria-expanded', String(si)); };
  menu.firstElementChild.addEventListener('click', (e) => { e.stopPropagation(); abrir(!menu.classList.contains('open')); });
  const fuera = () => { if (!document.body.contains(menu)) return document.removeEventListener('click', fuera); abrir(false); };
  document.addEventListener('click', fuera);
  menu.querySelector('[data-inv=mentoria]').addEventListener('click', () => go('/panel/invitar'));
  menu.querySelector('[data-inv=cursos]').addEventListener('click', () => { abrir(false); invitarCursos(); });
  root.querySelector('#uplan').addEventListener('change', (e) => { filtro = e.target.value; paint(); });
  paint();
}

// ---------------- Ajustes ----------------
async function ajustes(root) {
  const s = await api('/admin/settings');
  root.innerHTML = `
    <h1 style="font-size:1.7rem">Ajustes</h1>
    <form id="setForm" class="stack">
      <div class="card">
        <h3>Marca</h3>
        <div class="form-grid">
          <div class="field"><label>Nombre de la academia</label><input class="input" name="siteName" value="${esc(s.siteName)}" /></div>
          <div class="field"><label>Frase de cierre</label><input class="input" name="tagline" value="${esc(s.tagline)}" /></div>
        </div>
      </div>
      <div class="card">
        <h3>Llave Bre-B</h3>
        <p class="muted" style="font-size:.88rem">Es lo que verán los estudiantes al pagar. Puedes usar tu celular, cédula, correo o una llave alfanumérica registrada en tu banco.</p>
        <div class="form-grid">
          <div class="field"><label>Llave</label><input class="input" name="brebKey" value="${esc(s.brebKey)}" placeholder="Ej: 3001234567 o @tunombre" /></div>
          <div class="field"><label>Tipo de llave</label><select class="input" name="brebKeyType">${['Celular', 'Cédula', 'Correo', 'Alfanumérica', 'NIT'].map((t) => `<option ${s.brebKeyType === t ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
          <div class="field"><label>Titular (como aparece al transferir)</label><input class="input" name="brebHolder" value="${esc(s.brebHolder)}" /></div>
          <div class="field"><label>Banco o billetera</label><input class="input" name="brebBank" value="${esc(s.brebBank)}" placeholder="Ej: Bancolombia" /></div>
        </div>
        <div class="field"><label>Código QR (opcional)</label>
          <div class="row">${s.qr ? `<img src="${esc(s.qr)}" alt="QR" style="width:90px;border-radius:10px;background:#fff;padding:6px">` : ''}
            <label class="btn btn-soft btn-sm">${icon('upload')} Subir QR<input type="file" accept="image/*" hidden id="qrFile" /></label>
            ${s.qr ? '<button type="button" class="btn btn-ghost btn-sm" id="rmQr">Quitar</button>' : ''}</div>
          <input type="hidden" name="qr" value="${esc(s.qr)}" />
        </div>
      </div>
      <div class="card">
        <h3>Precios</h3>
        <div class="form-grid">
          <div class="field"><label>Curso individual (USD)</label><input class="input" type="number" min="0" name="price_course" value="${esc(s.prices.course)}" /><span class="hint">Valor por defecto. Cada curso puede tener el suyo.</span></div>
          <div class="field"><label>TRM para Bre-B (COP por 1 USD)</label><input class="input" type="number" min="0" name="copRate" value="${esc(s.copRate)}" /></div>
          <div class="field"><label>Basic anual (USD)</label><input class="input" type="number" min="0" name="price_basic" value="${esc(s.prices.basic)}" /></div>
          <div class="field"><label>Horas promedio de activación</label><input class="input" type="number" min="1" name="approvalHours" value="${esc(s.approvalHours)}" /></div>
        </div>
      </div>
      <div class="card">
        <h3>Soporte</h3>
        <div class="form-grid">
          <div class="field"><label>WhatsApp (con indicativo, ej: 573001234567)</label><input class="input" name="whatsapp" value="${esc(s.whatsapp)}" /></div>
          <div class="field"><label>Correo de soporte</label><input class="input" name="supportEmail" value="${esc(s.supportEmail)}" /></div>
        </div>
      </div>
      <div class="savebar"><span class="muted" style="font-size:.85rem;font-weight:600">Los cambios se aplican de inmediato</span><button class="btn btn-primary" type="submit">Guardar ajustes</button></div>
    </form>`;

  const form = root.querySelector('#setForm');
  root.querySelector('#qrFile').addEventListener('change', async (e) => {
    const f = e.target.files[0]; if (!f) return;
    try {
      const dataUrl = await readFileAsDataUrl(f, { maxW: 800, quality: 0.9 });
      const r = await api('/admin/upload', { method: 'POST', body: { dataUrl } });
      form.qr.value = r.url;
      toast('QR subido. Guarda para aplicarlo.', 'ok');
    } catch (err) { toast(err.message, 'err'); }
  });
  root.querySelector('#rmQr')?.addEventListener('click', () => { form.qr.value = ''; toast('QR quitado. Guarda para aplicarlo.'); });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(form));
    const body = { ...d, prices: { course: d.price_course, basic: d.price_basic } };
    try {
      const saved = await api('/admin/settings', { method: 'PUT', body });
      session.config = { ...session.config, ...saved };
      setBrand(saved.siteName);
      toast('Ajustes guardados', 'ok');
      ajustes(root);
    } catch (err) { toast(err.message, 'err'); }
  });
}
