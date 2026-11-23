import { api } from '../api.js';
import { esc, icon, stars } from '../ui.js';
import { courseCard, pageHero } from './common.js';

export async function marketplaceView(el) {
  const courses = await api('/courses');
  const cats = [...new Set(courses.map((c) => c.category).filter(Boolean))];
  let cat = '';
  let q = '';

  el.innerHTML = `
    ${pageHero('Marketplace', 'Cursos para <span class="glow">aplicar</span>, no solo para ver', 'Compra uno o desbloquéalos todos con el plan anual.')}
    <section class="section" style="padding-top:32px"><div class="container">
      <div class="row between" style="margin-bottom:22px">
        <div class="filters" style="margin:0" id="cats">
          <button class="on" data-cat="">Todos</button>
          ${cats.map((c) => `<button data-cat="${esc(c)}">${esc(c)}</button>`).join('')}
        </div>
        <input class="input input-sm" id="search" placeholder="Buscar curso..." style="max-width:260px" aria-label="Buscar curso" />
      </div>
      <div id="list"></div>
      <div class="card row between" style="margin-top:36px">
        <div><h3 style="margin:0">¿Quieres todos los cursos?</h3><p class="muted" style="margin:4px 0 0">Con el plan Basic anual accedes a todo el catálogo y a los cursos nuevos.</p></div>
        <a class="btn btn-primary" href="#/precios">Ver planes</a>
      </div>
    </div></section>`;
  stars(el.querySelector('[data-stars]'));

  const list = el.querySelector('#list');
  const paint = () => {
    const items = courses.filter((c) => (!cat || c.category === cat) &&
      (!q || `${c.title} ${c.subtitle}`.toLowerCase().includes(q)));
    list.innerHTML = items.length
      ? `<div class="grid grid-3">${items.map((c) => courseCard(c)).join('')}</div>`
      : `<div class="card empty">${icon('book')}<h3>${courses.length ? 'Sin resultados' : 'Aún no hay cursos publicados'}</h3><p>${courses.length ? 'Prueba con otra búsqueda.' : 'Vuelve pronto.'}</p></div>`;
  };
  paint();
  el.querySelector('#cats').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    cat = b.dataset.cat;
    el.querySelectorAll('#cats button').forEach((x) => x.classList.toggle('on', x === b));
    paint();
  });
  el.querySelector('#search').addEventListener('input', (e) => { q = e.target.value.trim().toLowerCase(); paint(); });
}
