import { api, session } from '../api.js';
import { esc, icon, stars } from '../ui.js';
import { courseCard } from './common.js';
import { plansHtml, faqHtml } from './pricing.js';

export async function homeView(el) {
  const courses = await api('/courses').catch(() => []);
  const lessons = courses.reduce((a, c) => a + c.stats.lessons, 0);
  const featured = courses.slice(0, 3);
  const cfg = session.config;

  el.innerHTML = `
  <section class="hero">
    <canvas data-stars></canvas>
    <div class="container">
      <span class="eyebrow">${icon('star')} Cursos prácticos + mentoría</span>
      <h1>Aprende con un sistema y convierte tu conocimiento en <span class="glow">resultados</span></h1>
      <p class="lead">La mayoría consume tutoriales sueltos y no aplica nada. Aquí sigues una ruta clara, lección por lección, con plantillas y acompañamiento real.</p>
      <div class="row" style="justify-content:center">
        <a class="btn btn-primary btn-lg" href="#/marketplace">Explorar cursos ${icon('right')}</a>
        <a class="btn btn-ghost btn-lg" href="#/precios">Ver planes</a>
      </div>
      <p class="note">100% práctico. Pagas con Llave Bre-B en segundos.</p>
      <div class="stats-strip">
        <div class="stat-pill"><strong>${courses.length}</strong><span>cursos disponibles</span></div>
        <div class="stat-pill"><strong>${lessons}</strong><span>lecciones en video</span></div>
        <div class="stat-pill"><strong>1:1</strong><span>mentoría en Premium</span></div>
      </div>
    </div>
  </section>

  <section class="section">
    <div class="container">
      <div class="row between" style="margin-bottom:24px">
        <div><span class="eyebrow">Marketplace</span><h2 style="margin-top:12px">Cursos destacados</h2></div>
        <a class="btn btn-ghost" href="#/marketplace">Ver todos</a>
      </div>
      ${featured.length
        ? `<div class="grid grid-3">${featured.map((c) => courseCard(c)).join('')}</div>`
        : `<div class="card empty">${icon('book')}<h3>Muy pronto</h3><p>Estamos preparando los primeros cursos.</p></div>`}
    </div>
  </section>

  <section class="section section-alt">
    <div class="container">
      <div class="center" style="margin-bottom:36px"><span class="eyebrow">Cómo funciona</span><h2 style="margin-top:12px">De cero a aprendiendo en 3 pasos</h2></div>
      <div class="steps">
        <div class="card step"><div class="step-num">1</div><h3>Elige tu plan</h3><p class="muted">Un curso puntual por $${cfg.prices.course} USD o todo el catálogo con Basic o Premium.</p></div>
        <div class="card step"><div class="step-num">2</div><h3>Paga con Llave Bre-B</h3><p class="muted">Transfiere desde tu banco o billetera y sube el comprobante. Sin tarjetas.</p></div>
        <div class="card step"><div class="step-num">3</div><h3>Entra a tu aula</h3><p class="muted">Validamos tu pago y desbloqueas tus cursos con seguimiento de progreso.</p></div>
      </div>
    </div>
  </section>

  <section class="section">
    <div class="container">
      <div class="center" style="margin-bottom:40px"><span class="eyebrow">Precios</span><h2 style="margin-top:12px">Elige cómo quieres aprender</h2></div>
      ${plansHtml()}
    </div>
  </section>

  <section class="section section-alt">
    <div class="container narrow"><h2 class="center">Preguntas frecuentes</h2>${faqHtml()}</div>
  </section>

  <section class="hero" style="padding:72px 0">
    <canvas data-stars></canvas>
    <div class="container">
      <h2>Tu próximo nivel empieza con <span class="glow">una lección</span></h2>
      <p class="lead" style="margin-bottom:24px">${esc(cfg.tagline || '')}</p>
      <a class="btn btn-primary btn-lg" href="#/precios">Unirme ahora</a>
    </div>
  </section>`;
  el.querySelectorAll('[data-stars]').forEach(stars);
}
