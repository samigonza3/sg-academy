// Marco común del alumno y del panel: encabezado, menú, tema y clics.
import { ic, ava, esc, enlazarCampos, toast } from './kit.js';
import { cambiarTema, parseHash } from '../app.js';

export const temaBtn = (borde) => {
  const osc = document.documentElement.dataset.theme === 'dark';
  const t = osc ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro';
  return `<button type="button" class="m-ico ${borde ? 'borde' : ''}" data-a="tema" aria-label="${t}" title="${t}">${ic(osc ? 'sun' : 'moon', 21)}</button>`;
};
export const HAZ = '<div class="m-haz" aria-hidden="true"></div>';
export const lateral = (marca, items, activo, pie) => `<aside class="m-lado"><strong>${marca}</strong><nav aria-label="Principal">${items.map(([t, h, i, n]) => `<a href="#${h}"${t === activo ? ' aria-current="page"' : ''}>${ic(i, 20)}${t}${n ? `<em>${n}</em>` : ''}</a>`).join('')}</nav><div class="pie">${pie}</div></aside>`;
export const inferior = (items, activo, c = '') => `<nav class="m-nav ${c}" aria-label="Principal">${items.map(([t, h, i]) => `<a href="#${h}"${t === activo ? ' aria-current="page"' : ''}>${ic(i, 22)}${t}</a>`).join('')}</nav>`;
export const quien = (n) => `<span class="m-fx" style="padding:8px 12px">${ava(n)}<span style="font-size:14px;font-weight:600">${esc(n)}</span></span>`;

// Pinta y conecta. `acciones` recibe los clics de [data-a] y los cambios de los campos con data-a.
export function pintar(el, html, acciones = {}, listo) {
  document.body.classList.add('mm-on');
  el.innerHTML = html.replace(/([ap]\. m\.)\.(?!\.)/g, '$1');
  const raiz = el.firstElementChild;
  enlazarCampos(raiz);
  const correr = async (n, x, e) => {
    if (n === 'tema') { cambiarTema(); x.outerHTML = temaBtn(x.classList.contains('borde')); return; }
    if (!acciones[n]) return;
    try { await acciones[n](x, e); } catch (err) { console.error(err); toast(err.message, 'err'); }
  };
  raiz.addEventListener('click', (e) => {
    const x = e.target.closest('[data-a]');
    if (!x || x.matches('input,select,textarea') || x.closest('form.m-form') && x.type === 'submit') return;
    correr(x.dataset.a, x, e);
  });
  raiz.addEventListener('change', (e) => { const x = e.target.closest('[data-a]'); if (x?.matches('input,select,textarea')) correr(x.dataset.a, x, e); });
  raiz.addEventListener('submit', (e) => { e.preventDefault(); const f = e.target; correr(f.dataset.enviar || 'enviar', f.querySelector('[type=submit]') || e.submitter, e); });
  listo?.(raiz);
}
export const rutaActual = () => parseHash();
