import { api, session, isAdmin, protectedFile } from '../api.js';
import {
  esc, icon, usd, cop, date, dateTime, planName, statusBadge, toast, modal, confirmDialog,
  readFileAsDataUrl, coverHtml, minutes,
} from '../ui.js';
import { go, refreshPending, setBrand } from '../app.js';
import { authFormHtml, mountAuthForm } from './auth.js';

const NAV = [
  ['resumen', 'Resumen', 'grid'],
  ['cursos', 'Cursos', 'book'],
  ['pagos', 'Pagos', 'card'],
  ['usuarios', 'Usuarios', 'users'],
  ['ajustes', 'Ajustes', 'settings'],
];

export async function adminView(el, [section = 'resumen', id]) {
  if (!session.me) {
    el.innerHTML = `<section class="auth-wrap"><div class="card auth-card"><span class="eyebrow">${icon('shield')} Admin</span>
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

  const activeKey = section === 'curso' ? 'cursos' : section;
  el.innerHTML = `
    <div class="container admin">
      <nav class="card admin-nav" aria-label="Admin">
        ${NAV.map(([k, label, ic]) => `<a href="#/admin/${k}" class="${activeKey === k ? 'active' : ''}">${icon(ic)} ${label}<span data-badge="${k}"></span></a>`).join('')}
      </nav>
      <div id="adm"></div>
    </div>`;
  const root = el.querySelector('#adm');
  const views = { resumen, cursos, curso: editor, pagos, usuarios, ajustes };
  await (views[section] || resumen)(root, id);
  paintPendingBadge(el);
}

async function paintPendingBadge(el) {
  try {
    const s = await api('/admin/stats');
    const b = el.querySelector('[data-badge="pagos"]');
    if (b) b.outerHTML = s.pending ? `<span class="badge badge-count">${s.pending}</span>` : '';
  } catch {}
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
      <div class="card kpi"><span>Planes activos</span><strong>${s.activeSubs}</strong><small class="muted">${s.premium} Premium</small></div>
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
      <div class="row"><button class="btn btn-ghost btn-sm" id="sample">${icon('zap')} Curso de ejemplo</button><button class="btn btn-primary btn-sm" id="newCourse">${icon('plus')} Nuevo curso</button></div></div>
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
  root.querySelector('#newCourse').addEventListener('click', () => create({ title: 'Nuevo curso', price: session.config.prices.course, modules: [{ title: 'Módulo 1', lessons: [{ title: 'Lección 1' }] }] }));
  root.querySelector('#sample').addEventListener('click', () => create({ sample: true }));
  root.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', async () => {
    if (!(await confirmDialog('Eliminar curso', `Se eliminará "${b.dataset.title}" de forma permanente. Los estudiantes que lo compraron perderán acceso.`, 'Eliminar', true))) return;
    try { await api(`/admin/courses/${b.dataset.del}`, { method: 'DELETE' }); toast('Curso eliminado'); cursos(root); }
    catch (e) { toast(e.message, 'err'); }
  }));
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
        <a class="btn btn-ghost btn-sm" href="#/curso/${esc(c.slug)}" target="_blank">${icon('eye')} Ver como estudiante</a></div>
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
async function usuarios(root) {
  const [users, courses] = await Promise.all([api('/admin/users'), api('/admin/courses')]);
  const title = (id) => courses.find((c) => c.id === id)?.title || 'Curso eliminado';
  let q = '';
  const paint = () => {
    const list = users.filter((u) => !q || `${u.name} ${u.email}`.toLowerCase().includes(q));
    root.querySelector('#ulist').innerHTML = list.length ? `<div class="table-wrap"><table class="table">
      <thead><tr><th>Estudiante</th><th>Plan</th><th>Cursos</th><th>Registro</th><th></th></tr></thead>
      <tbody>${list.map((u) => `<tr>
        <td><strong>${esc(u.name)}</strong><div class="muted" style="font-size:.78rem">${esc(u.email)}${u.phone ? ` · ${esc(u.phone)}` : ''}</div></td>
        <td>${u.subscription ? `<span class="badge ${u.subscription.plan === 'premium' ? 'badge-approved' : 'badge-info'}">${planName(u.subscription.plan)}</span><div class="muted" style="font-size:.75rem">hasta ${date(u.subscription.expiresAt)}</div>` : '<span class="muted">Ninguno</span>'}</td>
        <td>${(u.purchases || []).length}</td>
        <td class="muted">${date(u.createdAt)}</td>
        <td><div class="actions"><button class="btn btn-soft btn-sm" data-manage="${esc(u.email)}">Gestionar acceso</button></div></td>
      </tr>`).join('')}</tbody></table></div>` : `<div class="card empty">${icon('users')}<p>${users.length ? 'Sin resultados' : 'Aún no hay estudiantes registrados.'}</p></div>`;
    root.querySelectorAll('[data-manage]').forEach((b) => b.addEventListener('click', () => manage(users.find((u) => u.email === b.dataset.manage))));
  };

  const manage = (u) => {
    const close = modal(`
      <h3>${esc(u.name)}</h3><p class="muted" style="margin-top:-6px">${esc(u.email)}</p>
      <div class="notice" style="margin-bottom:16px">${u.subscription ? `Plan <strong>${planName(u.subscription.plan)}</strong> hasta el ${date(u.subscription.expiresAt)}.` : 'Sin plan anual activo.'}</div>
      <h4 style="font-size:.9rem">Dar acceso manual</h4>
      <div class="row" style="margin-bottom:12px">
        <button class="btn btn-soft btn-sm" data-a="basic">+12 meses Basic</button>
        <button class="btn btn-soft btn-sm" data-a="premium">+12 meses Premium</button>
        ${u.subscription ? '<button class="btn btn-ghost btn-sm" data-a="revoke-sub">Quitar plan</button>' : ''}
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
      <input class="input input-sm" id="uq" placeholder="Buscar por nombre o correo" style="max-width:280px" aria-label="Buscar usuario" /></div>
    <p class="muted" style="margin-top:8px">${users.length} estudiantes registrados. Puedes dar o quitar acceso manualmente.</p>
    <div id="ulist"></div>`;
  root.querySelector('#uq').addEventListener('input', (e) => { q = e.target.value.trim().toLowerCase(); paint(); });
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
          <div class="field"><label>Premium anual (USD)</label><input class="input" type="number" min="0" name="price_premium" value="${esc(s.prices.premium)}" /></div>
          <div class="field"><label>Horas promedio de activación</label><input class="input" type="number" min="1" name="approvalHours" value="${esc(s.approvalHours)}" /></div>
        </div>
      </div>
      <div class="card">
        <h3>Mentoría y soporte</h3>
        <div class="form-grid">
          <div class="field" style="grid-column:1/-1"><label>Enlace de agenda para Premium (Calendly, Google Calendar...)</label><input class="input" name="mentorshipUrl" value="${esc(s.mentorshipUrl)}" placeholder="https://calendly.com/..." /></div>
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
    const body = { ...d, prices: { course: d.price_course, basic: d.price_basic, premium: d.price_premium } };
    try {
      const saved = await api('/admin/settings', { method: 'PUT', body });
      session.config = { ...session.config, ...saved };
      setBrand(saved.siteName);
      toast('Ajustes guardados', 'ok');
      ajustes(root);
    } catch (err) { toast(err.message, 'err'); }
  });
}
