import { api, session, loadMe, activePlan, isAdmin } from '../api.js';
import { esc, icon, usd, cop, date, planName, statusBadge, toast, stars } from '../ui.js';
import { go } from '../app.js';
import { pageHero, requireLogin } from './common.js';

export async function accountView(el) {
  if (!session.me) return requireLogin(el, '/cuenta');
  if (isAdmin()) return go('/admin');
  await loadMe();
  const me = session.me;
  const [orders, courses] = await Promise.all([api('/orders'), api('/courses')]);
  const plan = activePlan();
  const owned = courses.filter((c) => (me.purchases || []).includes(c.id));

  el.innerHTML = `
    ${pageHero('Mi cuenta', 'Tu acceso y tus <span class="glow">pagos</span>', '')}
    <section class="section" style="padding-top:32px"><div class="container">
      <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(300px,1fr))">
        <div class="card">
          <span class="eyebrow">Plan</span>
          ${plan
            ? `<h3 style="margin-top:14px">${planName(plan)}</h3><p class="muted">Activo hasta el <strong>${date(me.subscription.expiresAt)}</strong>.</p>
               <div class="row">${plan === 'basic' ? '<a class="btn btn-primary btn-sm" href="#/checkout/premium">Subir a Premium</a>' : '<a class="btn btn-primary btn-sm" href="#/mentoria">Agendar mentoría</a>'}<a class="btn btn-ghost btn-sm" href="#/checkout/${plan}">Renovar</a></div>`
            : `<h3 style="margin-top:14px">Sin plan anual</h3><p class="muted">Desbloquea todos los cursos con Basic o suma mentoría con Premium.</p><a class="btn btn-primary btn-sm" href="#/precios">Ver planes</a>`}
          ${owned.length ? `<h4 style="margin-top:20px;font-size:.9rem">Cursos comprados</h4><ul style="padding-left:18px;margin:0" class="text-2">${owned.map((c) => `<li><a href="#/curso/${esc(c.slug)}">${esc(c.title)}</a></li>`).join('')}</ul>` : ''}
        </div>
        <form class="card" id="profileForm">
          <span class="eyebrow">Perfil</span>
          <div class="field" style="margin-top:14px"><label for="pf-name">Nombre</label><input class="input" id="pf-name" name="name" value="${esc(me.name)}" /></div>
          <div class="field"><label>Correo</label><input class="input" value="${esc(me.email)}" disabled /></div>
          <div class="field"><label for="pf-phone">WhatsApp</label><input class="input" id="pf-phone" name="phone" value="${esc(me.phone || '')}" /></div>
          <details><summary class="muted" style="cursor:pointer;font-weight:700;font-size:.88rem;margin-bottom:12px">Cambiar contraseña</summary>
            <div class="field"><label for="pf-cur">Contraseña actual</label><input class="input" id="pf-cur" name="currentPassword" type="password" autocomplete="current-password" /></div>
            <div class="field"><label for="pf-new">Nueva contraseña</label><input class="input" id="pf-new" name="password" type="password" autocomplete="new-password" /></div>
          </details>
          <button class="btn btn-primary btn-sm" type="submit">Guardar cambios</button>
        </form>
      </div>

      <h2 style="font-size:1.3rem;margin-top:40px">Historial de pagos</h2>
      ${orders.length ? `
        <div class="table-wrap"><table class="table">
          <thead><tr><th>Orden</th><th>Concepto</th><th>Monto</th><th>Fecha</th><th>Estado</th></tr></thead>
          <tbody>${orders.map((o) => `<tr>
            <td><strong>${esc(o.code)}</strong><div class="muted" style="font-size:.78rem">Ref. ${esc(o.reference)}</div></td>
            <td>${planName(o.plan)}${o.courseTitle ? `<div class="muted" style="font-size:.8rem">${esc(o.courseTitle)}</div>` : ''}</td>
            <td>${usd(o.amountUsd)}<div class="muted" style="font-size:.78rem">${o.amountCop ? cop(o.amountCop) : ''}</div></td>
            <td>${date(o.createdAt)}</td>
            <td>${statusBadge(o.status)}${o.note ? `<div class="muted" style="font-size:.78rem;margin-top:4px">${esc(o.note)}</div>` : ''}</td>
          </tr>`).join('')}</tbody></table></div>`
        : `<div class="card empty">${icon('card')}<p>Todavía no has hecho pagos.</p></div>`}
    </div></section>`;
  stars(el.querySelector('[data-stars]'));

  el.querySelector('#profileForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    if (!data.password) { delete data.password; delete data.currentPassword; }
    try {
      session.me = await api('/me', { method: 'PUT', body: data });
      toast('Perfil actualizado', 'ok');
      go('/cuenta');
    } catch (err) { toast(err.message, 'err'); }
  });
}
