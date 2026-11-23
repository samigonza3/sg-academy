import { session, activePlan } from '../api.js';
import { esc, icon, cop, stars } from '../ui.js';
import { pageHero } from './common.js';

export function plansHtml() {
  const { prices, copRate } = session.config;
  const plan = activePlan();
  const li = (t) => `<li>${icon('check')}<span>${t}</span></li>`;
  const copLine = (usd) => (copRate ? `Aprox. ${cop(usd * copRate)} pagando con Bre-B` : '');
  const cta = (p, label, primary) => {
    if (plan === p) return `<span class="btn btn-soft btn-block">Tu plan actual</span>`;
    if (plan === 'premium' && p === 'basic') return `<span class="btn btn-ghost btn-block" aria-disabled="true">Incluido en Premium</span>`;
    return `<a class="btn ${primary ? 'btn-primary' : 'btn-ghost'} btn-block" href="#/checkout/${p}">${label}</a>`;
  };
  return `
  <div class="plans">
    <div class="card plan card-hover">
      <h3>Por curso</h3>
      <p class="muted">Compra solo el curso que necesitas.</p>
      <div class="amount">$${prices.course}<small> USD</small></div>
      <div class="cop">Pago único. ${copLine(prices.course)}</div>
      <ul>
        ${li('Acceso de por vida al curso que elijas')}
        ${li('Todas sus lecciones, plantillas y recursos')}
        ${li('Seguimiento de tu progreso')}
        ${li('Actualizaciones de ese curso incluidas')}
      </ul>
      <a class="btn btn-ghost btn-block" href="#/marketplace">Elegir un curso</a>
    </div>
    <div class="card plan featured">
      <span class="ribbon">Más elegido</span>
      <h3>Basic anual</h3>
      <p class="muted">Todo el catálogo, todo el año.</p>
      <div class="amount">$${prices.basic}<small> USD / año</small></div>
      <div class="cop">${copLine(prices.basic)}</div>
      <ul>
        ${li('<strong>Todos los cursos</strong> del marketplace')}
        ${li('Cursos nuevos incluidos sin costo extra')}
        ${li('Plantillas y recursos descargables')}
        ${li('Ahorras desde el tercer curso')}
      </ul>
      ${cta('basic', 'Quiero Basic', true)}
    </div>
    <div class="card plan card-hover">
      <h3>Premium anual</h3>
      <p class="muted">Acompañamiento directo para avanzar más rápido.</p>
      <div class="amount">$${prices.premium}<small> USD / año</small></div>
      <div class="cop">${copLine(prices.premium)}</div>
      <ul>
        ${li('Todo lo del plan Basic')}
        ${li('<strong>Mentoría 1:1</strong> para revisar tu caso')}
        ${li('Agenda prioritaria de sesiones')}
        ${li('Feedback sobre tus campañas o proyectos')}
      </ul>
      ${cta('premium', 'Quiero Premium', false)}
    </div>
  </div>`;
}

export function faqHtml() {
  const h = session.config.approvalHours || 12;
  const qa = [
    ['¿Qué es la Llave Bre-B?', 'Es el sistema de pagos inmediatos del Banco de la República. Desde la app de tu banco o billetera (Nequi, Daviplata, Bancolombia y otras) transfieres a una llave, como un celular o correo, y el dinero llega en segundos, 24/7 y sin costo en la mayoría de entidades.'],
    ['¿Cuánto tarda en activarse mi acceso?', `Validamos cada pago manualmente. Normalmente en menos de ${h} horas tienes tu acceso activo y lo ves en Mi aula.`],
    ['¿Por qué el precio está en dólares?', 'Los precios de referencia están en USD. Al pagar con Bre-B te mostramos el valor equivalente en pesos colombianos.'],
    ['¿Qué pasa cuando termina mi plan anual?', 'Puedes renovarlo con el mismo proceso. Si no renuevas, pierdes acceso a los cursos del plan, pero conservas los cursos que hayas comprado de forma individual.'],
    ['¿Cómo funciona la mentoría 1:1?', 'Con el plan Premium entras a la sección Mentoría, agendas tu sesión y llegas con tu caso. La revisamos juntos y sales con un plan de acción.'],
  ];
  return `<div class="faq">${qa.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</div>`;
}

export async function pricingView(el) {
  el.innerHTML = `
    ${pageHero('Planes', 'Invierte en lo que <span class="glow">sí</span> te va a mover', 'Paga un curso puntual o desbloquea todo el catálogo por un año. Sin letra pequeña.')}
    <section class="section" style="padding-top:40px"><div class="container">${plansHtml()}
      <p class="center muted" style="margin-top:24px;font-size:.88rem">${icon('shield')} Pago seguro e inmediato con Llave Bre-B. Activación manual verificada.</p>
    </div></section>
    <section class="section section-alt"><div class="container narrow"><h2 class="center">Preguntas frecuentes</h2>${faqHtml()}</div></section>`;
  stars(el.querySelector('[data-stars]'));
}
