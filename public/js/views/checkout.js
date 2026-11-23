import { api, session, activePlan, ownsCourse, isAdmin } from '../api.js';
import { esc, icon, usd, cop, planName, copyText, readFileAsDataUrl, netlifyForm, toast, stars } from '../ui.js';
import { go, render } from '../app.js';
import { authFormHtml, mountAuthForm } from './auth.js';
import { pageHero } from './common.js';

const PLAN_INCLUDES = {
  course: ['Acceso de por vida a este curso', 'Lecciones, plantillas y recursos', 'Seguimiento de progreso'],
  basic: ['Todos los cursos durante 12 meses', 'Cursos nuevos incluidos', 'Plantillas y recursos'],
  premium: ['Todo lo de Basic durante 12 meses', 'Mentoría 1:1', 'Agenda prioritaria'],
};

export async function checkoutView(el, [plan, courseRef]) {
  session.config = await api('/config').catch(() => session.config);
  const cfg = session.config;
  let course = null;
  if (plan === 'course') {
    if (!courseRef) return go('/marketplace');
    course = await api(`/courses/${encodeURIComponent(courseRef)}`);
    if (session.me && ownsCourse(course.id)) { toast('Ya tienes acceso a este curso', 'ok'); return go(`/curso/${course.slug}`); }
  }
  const current = activePlan();
  if (session.me && !isAdmin() && plan !== 'course' && current === 'premium') {
    toast('Tu plan Premium ya incluye todo', 'ok');
    return go('/aula');
  }

  const amountUsd = plan === 'course' ? course.price : cfg.prices[plan];
  const amountCop = Math.round(amountUsd * (cfg.copRate || 0));
  const title = plan === 'course' ? course.title : planName(plan);

  el.innerHTML = `
    ${pageHero('Checkout', `Estás a un paso de <span class="glow">empezar</span>`, '')}
    <section class="section" style="padding-top:28px"><div class="container checkout">
      <div id="ckMain"></div>
      <aside class="card">
        <span class="eyebrow">Tu compra</span>
        <h3 style="margin:14px 0 4px">${esc(title)}</h3>
        <p class="muted" style="font-size:.88rem">${plan === 'course' ? 'Curso individual, pago único' : 'Suscripción anual'}</p>
        <ul class="howto" style="margin:14px 0 18px">${PLAN_INCLUDES[plan].map((t) => `<li style="align-items:center">${esc(t)}</li>`).join('')}</ul>
        <div class="summary-line"><span class="muted">Precio</span><strong>${usd(amountUsd)}</strong></div>
        ${cfg.copRate ? `<div class="summary-line"><span class="muted">A pagar con Bre-B</span><strong>${cop(amountCop)}</strong></div>` : ''}
        ${current && plan !== 'course' && current !== plan ? `<p class="notice" style="margin-top:12px">Tienes Basic activo. Al pasar a Premium se suman 12 meses desde tu fecha de vencimiento actual.</p>` : ''}
        ${current === plan ? `<p class="notice" style="margin-top:12px">Ya tienes este plan. Este pago renueva 12 meses más.</p>` : ''}
        <p class="muted" style="font-size:.8rem;margin:14px 0 0">${icon('shield')} Activamos tu acceso cuando verificamos el pago (menos de ${cfg.approvalHours || 12} h).</p>
      </aside>
    </div></section>`;
  stars(el.querySelector('[data-stars]'));

  const main = el.querySelector('#ckMain');

  const paintAuth = () => {
    main.innerHTML = `
      <div class="stepper"><span class="on">1. Tu cuenta</span><span>2. Pago Bre-B</span><span>3. Confirmación</span></div>
      <div class="card"><h2 style="font-size:1.4rem">Crea tu cuenta o ingresa</h2>
      <p class="muted">Tu acceso queda asociado a este correo.</p>${authFormHtml('register')}</div>`;
    mountAuthForm(main, 'register', () => render());
  };

  if (!session.me) return paintAuth();
  if (isAdmin()) {
    main.innerHTML = `<div class="card empty">${icon('shield')}<h3>Eres administrador</h3><p>Ya tienes acceso total. Usa una cuenta de estudiante para probar el checkout.</p></div>`;
    return;
  }

  const orders = await api('/orders').catch(() => []);
  const pending = orders.find((o) => o.status === 'pending' && o.plan === plan && (plan !== 'course' || o.courseId === course.id));

  const hasKey = !!cfg.brebKey;
  main.innerHTML = `
    <div class="stepper"><span>1. Tu cuenta ${icon('check')}</span><span class="on">2. Pago Bre-B</span><span>3. Confirmación</span></div>
    ${pending ? `<p class="notice warn" style="margin-bottom:16px">Ya enviaste un pago para esto el ${new Date(pending.createdAt).toLocaleDateString('es-CO')} y está en revisión. Puedes verlo en <a href="#/cuenta">Mi cuenta</a>.</p>` : ''}
    <div class="breb-box">
      <div class="row between" style="align-items:flex-start">
        <div style="min-width:0">
          <div class="label">Transfiere a la Llave Bre-B</div>
          ${hasKey
            ? `<div class="breb-key" id="brebKey">${esc(cfg.brebKey)}</div>
               <div style="font-size:.88rem;color:#C9D9FF">${esc(cfg.brebKeyType || 'Llave')}${cfg.brebHolder ? ` · A nombre de <strong style="color:#fff">${esc(cfg.brebHolder)}</strong>` : ''}${cfg.brebBank ? ` · ${esc(cfg.brebBank)}` : ''}</div>
               <button class="btn btn-ghost btn-sm" style="margin-top:12px" data-copy="${esc(cfg.brebKey)}">${icon('copy')} Copiar llave</button>`
            : `<div class="breb-key" style="font-size:1.1rem">Llave pendiente de configurar</div><div style="font-size:.85rem;color:#C9D9FF">El administrador debe agregarla en Admin, Ajustes.</div>`}
        </div>
        ${cfg.qr ? `<img class="breb-qr" src="${esc(cfg.qr)}" alt="Código QR Bre-B" />` : ''}
      </div>
      <div class="amount-box">
        <div><small>Monto en pesos</small><strong>${cfg.copRate ? cop(amountCop) : usd(amountUsd)}</strong>${cfg.copRate ? `<button class="btn btn-ghost btn-sm" style="margin-top:8px" data-copy="${amountCop}">${icon('copy')} Copiar monto</button>` : ''}</div>
        <div><small>Equivale a</small><strong>${usd(amountUsd)}</strong><small>${cfg.copRate ? `TRM de referencia: $${Number(cfg.copRate).toLocaleString('es-CO')}` : ''}</small></div>
      </div>
    </div>

    <div class="card" style="margin-top:20px">
      <h3>Cómo pagar</h3>
      <ol class="howto">
        <li>Abre la app de tu banco o billetera (Nequi, Daviplata, Bancolombia, etc.).</li>
        <li>Elige <strong>&nbsp;Transferir con llave Bre-B</strong>&nbsp;y pega la llave de arriba.</li>
        <li>Verifica que el nombre del destinatario coincida y envía el monto exacto.</li>
        <li>Toma captura del comprobante y completa el formulario de abajo.</li>
      </ol>
    </div>

    <form class="card" style="margin-top:20px" id="payForm" novalidate>
      <h3>Confirma tu pago</h3>
      <div class="form-grid">
        <div class="field"><label for="p-payer">Nombre del titular que pagó</label><input class="input" id="p-payer" name="payerName" value="${esc(session.me.name)}" required /></div>
        <div class="field"><label for="p-ref">Número de comprobante o referencia</label><input class="input" id="p-ref" name="reference" placeholder="Ej: M123456789" required /></div>
      </div>
      <div class="field">
        <label>Captura o PDF del comprobante</label>
        <label class="dropzone" id="drop">
          <input type="file" accept="image/*,application/pdf" hidden id="p-file" />
          <span id="dropText">${icon('upload')} Toca para subir el comprobante (recomendado)</span>
          <img id="dropImg" class="hidden" alt="Vista previa del comprobante" />
        </label>
      </div>
      <button class="btn btn-primary btn-lg btn-block" type="submit" ${hasKey ? '' : 'disabled'}>Ya pagué, enviar comprobante</button>
      <div class="form-status" role="status"></div>
    </form>`;

  main.querySelectorAll('[data-copy]').forEach((b) => b.addEventListener('click', () => copyText(b.dataset.copy)));

  let proof = null;
  main.querySelector('#p-file').addEventListener('change', async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    if (f.size > 8 * 1024 * 1024) { toast('El archivo es muy pesado (máx 8 MB)', 'err'); return; }
    proof = await readFileAsDataUrl(f, { maxW: 1400, quality: 0.8 });
    const img = main.querySelector('#dropImg');
    main.querySelector('#dropText').innerHTML = `${icon('check')} ${esc(f.name)}`;
    if (f.type.startsWith('image/')) { img.src = proof; img.classList.remove('hidden'); } else img.classList.add('hidden');
  });

  main.querySelector('#payForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    const st = form.querySelector('.form-status');
    const btn = form.querySelector('button[type=submit]');
    const data = Object.fromEntries(new FormData(form));
    btn.disabled = true; btn.textContent = 'Enviando...'; st.className = 'form-status'; st.textContent = '';
    try {
      const order = await api('/orders', { method: 'POST', body: { plan, courseId: course?.id, reference: data.reference, payerName: data.payerName, proof } });
      netlifyForm('pagos', {
        orden: order.code, nombre: session.me.name, email: session.me.email, plan: planName(plan),
        curso: course?.title || '', monto_usd: order.amountUsd, monto_cop: order.amountCop,
        comprobante: order.reference, titular: order.payerName,
      });
      paintSuccess(order);
    } catch (err) {
      st.className = 'form-status err'; st.textContent = err.message;
      btn.disabled = false; btn.textContent = 'Ya pagué, enviar comprobante';
    }
  });

  function paintSuccess(order) {
    main.innerHTML = `
      <div class="stepper"><span>1. Tu cuenta ${icon('check')}</span><span>2. Pago Bre-B ${icon('check')}</span><span class="on">3. Confirmación</span></div>
      <div class="card center" style="padding:44px 28px">
        <div class="success-icon">${icon('check')}</div>
        <h2>Recibimos tu comprobante</h2>
        <p class="text-2">Orden <strong>${esc(order.code)}</strong>. Vamos a verificar la transferencia y activar tu acceso en menos de ${cfg.approvalHours || 12} horas. Lo verás en Mi aula.</p>
        <div class="row" style="justify-content:center;margin-top:8px">
          <a class="btn btn-primary" href="#/cuenta">Ver estado del pago</a>
          <a class="btn btn-ghost" href="#/marketplace">Seguir explorando</a>
        </div>
      </div>`;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}
