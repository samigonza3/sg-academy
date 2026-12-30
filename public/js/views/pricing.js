import { session, activePlan } from '../api.js';
import { esc, icon, cop, stars } from '../ui.js';
import { pageHero } from './common.js';

// El precio sale de los ajustes de la mentoría (Panel > Ajustes), así se cambia en un solo lugar
function mentoriaHtml(li) {
  const m = session.config.mentoria;
  if (!m) return '';
  return `
    <div class="card plan card-hover">
      <h3>Mentoría 1 a 1</h3>
      <p class="muted">Con Samuel, sobre tu negocio.</p>
      <div class="amount">$${m.usd}<small> USD / mes</small></div>
      <div class="cop">${cop(m.precio)} al mes pagando con Bre-B</div>
      <ul>
        ${li(`<strong>${m.horas} horas al mes</strong> por videollamada`)}
        ${li('Tu ruta, tus tareas y tus números en la app')}
        ${li(`Respuesta cuando te trabes, en máximo ${m.plazoDias} ${m.plazoDias === 1 ? 'día hábil' : 'días hábiles'}`)}
        ${li('Mes a mes, sin permanencia. No incluye los cursos')}
      </ul>
      ${session.me?.mentoria ? '<a class="btn btn-ghost btn-block" href="#/mentoria">Ir a mi mentoría</a>' : '<a class="btn btn-ghost btn-block" href="https://samuelgonzalez.org/diagnostico">Hacer el diagnóstico gratis</a>'}
    </div>`;
}

export function plansHtml() {
  const { prices, copRate, mentoria } = session.config;
  const plan = activePlan();
  const li = (t) => `<li>${icon('check')}<span>${t}</span></li>`;
  const copLine = (usd) => (copRate ? `Aprox. ${cop(usd * copRate)} pagando con Bre-B` : '');
  const cta = (p, label, primary) => {
    if (plan === p) return `<span class="btn btn-soft btn-block">Tu plan actual</span>`;
    // Cuentas con el antiguo Premium: conservan su acceso hasta que venza
    if (plan === 'premium' && p === 'basic') return `<span class="btn btn-soft btn-block">Incluido en tu plan</span>`;
    return `<a class="btn ${primary ? 'btn-primary' : 'btn-ghost'} btn-block" href="#/checkout/${p}">${label}</a>`;
  };
  return `
  <div class="plans${mentoria ? ' tres' : ''}">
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
    </div>${mentoriaHtml(li)}
  </div>`;
}

export function faqHtml() {
  const h = session.config.approvalHours || 12;
  const qa = [
    ['¿Qué es la Llave Bre-B?', 'Es el sistema de pagos inmediatos del Banco de la República. Desde la app de tu banco o billetera (Nequi, Daviplata, Bancolombia y otras) transfieres a una llave, como un celular o correo, y el dinero llega en segundos, 24/7 y sin costo en la mayoría de entidades.'],
    ['¿Cuánto tarda en activarse mi acceso?', `Validamos cada pago manualmente. Normalmente en menos de ${h} horas tienes tu acceso activo y lo ves en Mi panel.`],
    ['¿Por qué el precio está en dólares?', 'Los precios de referencia están en USD. Al pagar con Bre-B te mostramos el valor equivalente en pesos colombianos.'],
    ['¿Qué pasa cuando termina mi plan anual?', 'Puedes renovarlo con el mismo proceso. Si no renuevas, pierdes acceso a los cursos del plan, pero conservas los cursos que hayas comprado de forma individual.'],
    ['¿Los planes incluyen mentoría 1 a 1?', 'No. Por curso y Basic incluyen los cursos y sus recursos. La mentoría 1 a 1 se paga aparte, mes a mes. El primer paso es el diagnóstico gratuito en samuelgonzalez.org/diagnostico: ahí ves si es para ti.'],
  ];
  return `<div class="faq">${qa.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</div>`;
}

export async function pricingView(el) {
  el.innerHTML = `
    ${pageHero('Planes', 'Invierte en lo que <span class="glow">sí</span> te va a mover', 'Paga un curso puntual, desbloquea todo el catálogo por un año o trabaja 1&nbsp;a&nbsp;1 con Samuel. Sin letra pequeña.')}
    <section class="section" style="padding-top:40px"><div class="container">${plansHtml()}
      <p class="center muted" style="margin-top:24px;font-size:.88rem">${icon('shield')} Pago seguro e inmediato con Llave Bre-B. Activación manual verificada.</p>
    </div></section>
    <section class="section section-alt"><div class="container narrow"><h2 class="center">Preguntas frecuentes</h2>${faqHtml()}</div></section>`;
  stars(el.querySelector('[data-stars]'));
}
