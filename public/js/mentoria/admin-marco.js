// Menú único del administrador: Usuarios en común, y Cursos y Mentoría por separado.
import { ic, esc } from './kit.js';
import { HAZ, inferior, temaBtn } from './base.js';
import { logout, pendientes } from '../app.js';

export const AREAS = [
  { id: 'usuarios', t: 'Usuarios', h: '/admin/usuarios', i: 'users', items: [] },
  { id: 'cursos', t: 'Cursos', h: '/admin/resumen', i: 'video', items: [['Resumen', '/admin/resumen', 'bars'], ['Catálogo', '/admin/cursos', 'video'], ['Pagos', '/admin/pagos', 'card'], ['Ajustes', '/admin/ajustes', 'gear']] },
  { id: 'mentoria', t: 'Mentoría', h: '/panel', i: 'route', items: [['Alumnos', '/panel', 'user'], ['Agenda', '/panel/agenda', 'cal'], ['Plantillas', '/panel/plantillas', 'list'], ['Trabas', '/panel/trabas', 'quote'], ['Pagos y cupos', '/panel/pagos', 'card'], ['Ajustes', '/panel/ajustes', 'gear']] },
];
const cuenta = (id) => `<em data-cuenta="${id}">${pendientes[id] || ''}</em>`;

// cuentas: números junto a cada sección. prueba: aviso de datos aparte. Los clics los conecta pintar().
export const acciones = { fuera: logout };
export function marco({ area, activo, cuerpo, cuentas = {}, prueba = false, clase = '' }) {
  const a = AREAS.find((x) => x.id === area);
  const lado = AREAS.map((x) => {
    const abierta = x === a;
    return `<a href="#${x.h}" class="area${abierta ? ' abierta' : ''}"${abierta && !x.items.length ? ' aria-current="page"' : ''}>${ic(x.i, 20)}${x.t}${abierta && x.items.length ? '' : cuenta(x.id)}</a>${abierta && x.items.length ? `<div class="sub">${x.items.map(([t, h]) => `<a href="#${h}"${t === activo ? ' aria-current="page"' : ''}>${t}${x.id === 'cursos' && t === 'Pagos' ? cuenta('cursos') : cuentas[t] ? `<em>${cuentas[t]}</em>` : ''}</a>`).join('')}</div>` : ''}`;
  }).join('');
  const correos = area === 'mentoria' ? `<a href="#/panel/correos">${ic('mail', 18)}${prueba ? 'Correos de prueba' : 'Correos enviados'}</a>` : '';
  const corto = { Plantillas: 'Tareas', 'Pagos y cupos': 'Pagos' };
  const abajo = a.items.length ? inferior(a.items.map(([t, h, i]) => [corto[t] || t, h, i]), corto[activo] || activo, area === 'mentoria' ? 'panel' : 'n4') : '';
  return `<aside class="m-lado adm-lado"><div class="m-fx" style="justify-content:space-between;padding-left:12px"><strong>Administrar</strong>${temaBtn()}</div><nav aria-label="Principal">${lado}</nav><div class="pie">${correos}<a href="#/">${ic('back', 18)}Ir al sitio</a><button type="button" data-a="fuera">${ic('out', 18)}Cerrar sesión</button></div></aside>
    <div class="m-cuerpo">${HAZ}${prueba ? '<div class="m-aviso">Versión de prueba. Los datos son aparte y los correos no salen.</div>' : ''}
      <header class="adm-cel m-solo-cel"><div class="m-fx"><strong class="crece">Administrar</strong><a class="m-ico" href="#/" aria-label="Ir al sitio" title="Ir al sitio">${ic('back', 21)}</a>${temaBtn()}<button type="button" class="m-ico" data-a="fuera" aria-label="Cerrar sesión" title="Cerrar sesión">${ic('out', 21)}</button></div>
        <nav class="adm-areas" aria-label="Áreas">${AREAS.map((x) => `<a href="#${x.h}"${x === a ? ' aria-current="true"' : ''}>${x.t}${cuenta(x.id)}</a>`).join('')}</nav></header>
      <div class="${esc(clase)}">${cuerpo}</div>${abajo}</div>`;
}
