// Menú de SG Administrador. Mentoría abre su propio panel completo.
import { ic, esc } from './kit.js';
import { HAZ, inferior, temaBtn } from './base.js';
import { logout, pendientes } from '../app.js';

export const NOMBRE = 'SG Administrador';
const AREAS = [
  { id: 'inicio', t: 'Inicio', h: '/admin', i: 'home', items: [] },
  { id: 'usuarios', t: 'Usuarios', h: '/admin/usuarios', i: 'users', items: [] },
  { id: 'cursos', t: 'Cursos', h: '/admin/resumen', i: 'video', items: [['Resumen', '/admin/resumen', 'bars'], ['Catálogo', '/admin/cursos', 'video'], ['Pagos', '/admin/pagos', 'card'], ['Ajustes', '/admin/ajustes', 'gear']] },
  { id: 'mentoria', t: 'Mentoría', h: '/panel', i: 'route', items: [] },
];
const cuenta = (id) => `<em data-cuenta="${id}">${pendientes[id] || ''}</em>`;

// Los clics los conecta pintar()
export const acciones = { fuera: logout };
export function marco({ area, activo, cuerpo, clase = '' }) {
  const a = AREAS.find((x) => x.id === area);
  const lado = AREAS.map((x) => {
    const abierta = x === a;
    return `<a href="#${x.h}" class="area${abierta ? ' abierta' : ''}"${abierta && !x.items.length ? ' aria-current="page"' : ''}>${ic(x.i, 20)}${x.t}${abierta && x.items.length ? '' : cuenta(x.id)}</a>${abierta && x.items.length ? `<div class="sub">${x.items.map(([t, h]) => `<a href="#${h}"${t === activo ? ' aria-current="page"' : ''}>${t}${t === 'Pagos' ? cuenta('cursos') : ''}</a>`).join('')}</div>` : ''}`;
  }).join('');
  const abajo = a.items.length ? inferior(a.items, activo, 'n4') : '';
  return `<aside class="m-lado adm-lado"><div class="m-fx" style="justify-content:space-between;padding-left:12px"><strong>${NOMBRE}</strong>${temaBtn()}</div><nav aria-label="Principal">${lado}</nav><div class="pie"><a href="#/">${ic('back', 18)}Ir al sitio</a><button type="button" data-a="fuera">${ic('out', 18)}Cerrar sesión</button></div></aside>
    <div class="m-cuerpo">${HAZ}
      <header class="adm-cel m-solo-cel"><div class="m-fx"><strong class="crece">${NOMBRE}</strong><a class="m-ico" href="#/" aria-label="Ir al sitio" title="Ir al sitio">${ic('back', 21)}</a>${temaBtn()}<button type="button" class="m-ico" data-a="fuera" aria-label="Cerrar sesión" title="Cerrar sesión">${ic('out', 21)}</button></div>
        <nav class="adm-areas" aria-label="Áreas">${AREAS.map((x) => `<a href="#${x.h}"${x === a ? ' aria-current="true"' : ''}>${x.t}${cuenta(x.id)}</a>`).join('')}</nav></header>
      <div class="${esc(clase)}">${cuerpo}</div>${abajo}</div>`;
}
