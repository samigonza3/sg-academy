// Inicio de SG Administrador: ingresos de todo el negocio y el resumen de la mentoría.
import { api, session } from '../api.js';
import * as K from '../mentoria/kit.js';
import { resumenMentoria } from '../mentoria/panel.js';

const { esc, h1, h2, p, sm, num, fw, card, hero, chip, btn, row, rows, plata, may } = K;
const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const compacto = (n) => (n >= 1e6 ? `$${K.dec(Math.round(n / 1e5) / 10)} M` : n >= 1000 ? `$${Math.round(n / 1000)} mil` : `$${n}`);
const suma = (l) => l.reduce((t, x) => t + x.cop, 0);

// Todo lo cobrado, en pesos. Las cortesías y las invitaciones canceladas no cuentan.
export function ingresos(ordenes, alumnos, trm) {
  const de = (iso) => K.local(iso).slice(0, 10);
  const cursos = ordenes.filter((o) => o.status === 'approved').map((o) => ({ tipo: 'cursos', quien: o.userName, que: o.plan === 'course' ? o.courseTitle || 'Curso' : 'Basic anual', cop: o.amountCop || Math.round((o.amountUsd || 0) * trm), fecha: de(o.reviewedAt || o.createdAt) }));
  const mentoria = alumnos.filter((a) => a.activado || a.estado !== 'cerrado').flatMap((a) => a.pagos.filter((x) => x.estado === 'confirmado' && x.monto > 0).map((x) => ({ tipo: 'mentoria', quien: a.nombre, que: `Mentoría, mes ${x.ciclo}`, cop: x.moneda === 'USD' ? Math.round(x.monto * trm) : x.monto, usd: x.moneda === 'USD' ? x.monto : 0, fecha: de(x.revisado || x.at) })));
  return [...cursos, ...mentoria].sort((a, b) => b.fecha.localeCompare(a.fecha));
}

function grafica(meses) {
  const tope = Math.max(...meses.map((m) => m.total)) || 1e6;
  const paso = [1, 2, 2.5, 5, 10].map((x) => x * 10 ** Math.floor(Math.log10(tope / 2))).find((x) => x * 2 >= tope);
  const max = paso * 2;
  const seg = (v, c) => (v ? `<i class="${c}" style="height:${(v / max) * 100}%"></i>` : '');
  return `<div class="ing-ley"><span><i class="men"></i>Mentoría</span><span><i class="cur"></i>Cursos y Basic</span></div>
    <div class="ing-graf"><div class="ing-eje" aria-hidden="true">${[max, paso, 0].map((v) => `<span>${compacto(v)}</span>`).join('')}</div>
    <div class="ing-cols">${meses.map((m, i) => `<div class="ing-col" tabindex="0" role="img" aria-label="${may(m.nombre)}: ${plata(m.total)}. Mentoría ${plata(m.mentoria)}, cursos y Basic ${plata(m.cursos)}"><div class="ing-pila">${i === meses.length - 1 && m.total ? `<b style="bottom:calc(${(m.total / max) * 100}% + 6px)">${compacto(m.total)}</b>` : ''}${seg(m.cursos, 'cur')}${seg(m.mentoria, 'men')}</div><span>${m.corto}</span>
      <div class="ing-tip" aria-hidden="true"><strong>${plata(m.total)}</strong><small>${may(m.nombre)}</small><span><i class="men"></i><b>${plata(m.mentoria)}</b> Mentoría</span><span><i class="cur"></i><b>${plata(m.cursos)}</b> Cursos y Basic</span></div></div>`).join('')}</div></div>
    <details class="ing-tabla"><summary>Ver en tabla</summary><div class="m-tabla"><table style="min-width:0"><thead><tr><th scope="col">Mes</th><th scope="col">Mentoría</th><th scope="col">Cursos y Basic</th><th scope="col">Total</th></tr></thead><tbody>${meses.map((m) => `<tr><th scope="row">${may(m.nombre)}</th><td>${plata(m.mentoria)}</td><td>${plata(m.cursos)}</td><td>${plata(m.total)}</td></tr>`).join('')}</tbody></table></div></details>`;
}

export async function inicio(root, _, planDe) {
  const [D, ordenes, personas] = await Promise.all([api('/mentoria/panel'), api('/admin/orders'), api('/admin/users')]);
  const l = ingresos(ordenes, D.alumnos, Number(session.config.copRate) || 0);
  const [a, m] = D.hoy.split('-').map(Number);
  const meses = Array.from({ length: 6 }, (_x, i) => {
    const f = new Date(Date.UTC(a, m - 6 + i, 1)); const k = f.toISOString().slice(0, 7); const de = l.filter((x) => x.fecha.startsWith(k));
    const men = suma(de.filter((x) => x.tipo === 'mentoria')); const cur = suma(de.filter((x) => x.tipo === 'cursos'));
    return { corto: MES[f.getUTCMonth()], nombre: `${MESES[f.getUTCMonth()]} de ${f.getUTCFullYear()}`, mentoria: men, cursos: cur, total: men + cur, n: de.length };
  });
  const este = meses[5]; const antes = meses[4];
  const dif = este.total - antes.total;
  const enPlan = (k) => personas.filter((u) => planDe(u) === k).length;
  const porRev = ordenes.filter((o) => o.status === 'pending');
  const R = resumenMentoria(D);
  const stat = (t, v, s, z = 30) => card(p(t, 'm-md m-fu'), num(v, z), p(s, 'm-md'));
  const usd = l.some((x) => x.usd);
  const falta = !session.config.brebKey ? rows(row('card', 'Falta tu llave Bre-B', 'Sin ella nadie puede pagar los cursos ni Basic', { a: '/admin/ajustes' })) : '';
  root.innerHTML = (`<div class="m-st" style="gap:24px">
    <header class="m-cab"><div>${h1('Hola, Samuel')}${p(`${may(K.larga(D.hoy))}. ${R.titulo}.`)}</div></header>
    <div class="ing-dos">
      ${card(fw(`<div class="crece m-st" style="gap:4px;min-width:200px">${p(`Ingresos de ${MESES[m - 1]}`, 'm-md m-fu')}${num(plata(este.total), 42)}${p(antes.total || este.total ? (dif === 0 ? 'Igual que el mes pasado' : `${plata(Math.abs(dif))} ${dif > 0 ? 'más' : 'menos'} que en ${MESES[(m + 10) % 12]}`) : 'Todavía no entra ningún pago. Cuando apruebes el primero, se suma aquí.', 'm-md')}</div>`), grafica(meses))}
      <div class="m-st" style="gap:16px">${stat('Mentoría este mes', plata(este.mentoria), 'Pagos confirmados')}${stat('Cursos y Basic este mes', plata(este.cursos), 'Pagos aprobados')}${stat('Total desde el inicio', plata(suma(l)), `${l.length} ${l.length === 1 ? 'pago' : 'pagos'}${usd ? '. Los dólares van con la TRM de Ajustes' : ''}`)}</div>
    </div>
    ${falta}${porRev.length ? hero(fw(`<div class="crece m-st" style="flex-basis:300px;gap:6px">${fw(chip('Por revisar', 'warn'))}${h2(porRev.length === 1 ? `${esc(porRev[0].userName)} pagó ${porRev[0].plan === 'course' ? 'un curso' : 'Basic'}` : `${porRev.length} pagos de cursos y Basic por revisar`, 21)}${p('Compáralo con el movimiento en tu banco antes de aprobar.')}</div>`, btn('Revisar', '/admin/pagos', { auto: true }))) : ''}
    ${R.urgente}
    ${fw(`<h2 class="crece" style="font-size:22px">Mentoría</h2>`, `<a class="m-ir" href="#/panel">Abrir el panel de mentoría${K.ic('right', 16)}</a>`)}
    ${R.cifras}${R.tabla}
    <div class="m-two"><div>${card(h2('Últimos pagos'), l.length ? `<div class="m-st" style="gap:0">${l.slice(0, 6).map((x) => `<div class="ing-pago"><div><strong>${esc(x.quien)}</strong>${sm(`${esc(x.que)}, ${K.corta(x.fecha)}`)}</div>${num(plata(x.cop), 16)}</div>`).join('')}</div>` : p('Todavía no hay pagos.'))}</div>
    <div>${card(h2('Personas por plan'), `<div class="m-st" style="gap:0">${[['Mentoría', 'mentoria'], ['Basic', 'basic'], ['Solo cursos', 'cursos']].map(([t, k]) => `<div class="ing-pago"><strong>${t}</strong>${num(enPlan(k), 18)}</div>`).join('')}</div>`, `<a class="m-ir" href="#/admin/usuarios">Ver usuarios${K.ic('right', 16)}</a>`)}</div></div>
  </div>`).replace(/([ap]\. m\.)\.(?!\.)/g, '$1');
}
