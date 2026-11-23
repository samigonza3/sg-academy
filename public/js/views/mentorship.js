import { api, session, activePlan, isAdmin } from '../api.js';
import { esc, icon, netlifyForm, toast, stars } from '../ui.js';
import { pageHero } from './common.js';

export async function mentorshipView(el) {
  const premium = isAdmin() || activePlan() === 'premium';
  const cfg = session.config;

  if (!premium) {
    el.innerHTML = `
      ${pageHero('Mentoría 1:1', 'Deja de adivinar. <span class="glow">Revisemos tu caso</span>', 'La mentoría individual está incluida en el plan Premium anual.')}
      <section class="section" style="padding-top:32px"><div class="container">
        <div class="steps">
          <div class="card step"><div class="step-num">1</div><h3>Llegas con tu caso</h3><p class="muted">Tu negocio, tus campañas o tu proyecto. Con datos reales.</p></div>
          <div class="card step"><div class="step-num">2</div><h3>Lo revisamos juntos</h3><p class="muted">Diagnóstico directo: qué está frenando tus resultados y por qué.</p></div>
          <div class="card step"><div class="step-num">3</div><h3>Sales con un plan</h3><p class="muted">Acciones concretas y priorizadas para aplicar esa misma semana.</p></div>
        </div>
        <div class="card center" style="margin-top:28px;padding:36px">
          <h2>Premium por $${cfg.prices.premium} USD al año</h2>
          <p class="text-2">Incluye todos los cursos más mentoría 1:1.</p>
          <a class="btn btn-primary btn-lg" href="#/checkout/premium">Quiero Premium</a>
        </div>
      </div></section>`;
    stars(el.querySelector('[data-stars]'));
    return;
  }

  const info = await api('/mentorship').catch(() => ({}));
  const me = session.me;
  el.innerHTML = `
    ${pageHero('Mentoría 1:1', 'Agenda tu <span class="glow">sesión</span>', 'Elige un horario y cuéntanos qué quieres resolver para llegar preparados.')}
    <section class="section" style="padding-top:32px"><div class="container checkout">
      <form class="card" id="mentorForm">
        <h3>Solicitar sesión</h3>
        <div class="field"><label for="m-tema">¿Qué quieres resolver?</label><input class="input" id="m-tema" name="tema" required placeholder="Ej: mis campañas tienen CPA alto" /></div>
        <div class="field"><label for="m-disp">Disponibilidad y contexto</label><textarea class="input" id="m-disp" name="disponibilidad" placeholder="Días y horas que te sirven, links o datos útiles"></textarea></div>
        <div class="field"><label for="m-wa">WhatsApp</label><input class="input" id="m-wa" name="whatsapp" value="${esc(me.phone || '')}" /></div>
        <button class="btn btn-primary" type="submit">Enviar solicitud</button>
        <div class="form-status" role="status"></div>
      </form>
      <aside class="card">
        <span class="eyebrow">Agenda directa</span>
        ${info.url
          ? `<p class="text-2" style="margin-top:14px">Si prefieres, reserva directamente en el calendario.</p><a class="btn btn-primary btn-block" href="${esc(info.url)}" target="_blank" rel="noopener">${icon('calendar')} Abrir calendario</a>`
          : `<p class="muted" style="margin-top:14px">Envía el formulario y te contactamos para coordinar el horario.</p>`}
        ${info.whatsapp ? `<a class="btn btn-ghost btn-block" style="margin-top:10px" href="https://wa.me/${esc(info.whatsapp.replace(/\D/g, ''))}" target="_blank" rel="noopener">${icon('message')} Escribir por WhatsApp</a>` : ''}
      </aside>
    </div></section>`;
  stars(el.querySelector('[data-stars]'));

  el.querySelector('#mentorForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    if (!data.tema.trim()) return toast('Cuéntanos qué quieres resolver', 'err');
    const btn = form.querySelector('button');
    btn.disabled = true; btn.textContent = 'Enviando...';
    const res = await netlifyForm('mentoria', { nombre: me.name, email: me.email, ...data });
    const st = form.querySelector('.form-status');
    if (res && res.ok) { st.className = 'form-status ok'; st.textContent = 'Solicitud enviada. Te contactamos pronto para confirmar.'; form.reset(); }
    else { st.className = 'form-status err'; st.textContent = 'No se pudo enviar. Intenta de nuevo o escríbenos por WhatsApp.'; }
    btn.disabled = false; btn.textContent = 'Enviar solicitud';
  });
}
