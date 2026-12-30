// Componentes de la mentoría: devuelven HTML ya escapado cuando reciben texto con esc().
import { esc, toast, readFileAsDataUrl } from '../ui.js';

const P = {
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
  route: '<circle cx="6" cy="19" r="3"/><path d="M9 19h8.5a3.5 3.5 0 0 0 0-7h-11a3.5 3.5 0 0 1 0-7H15"/><circle cx="18" cy="5" r="3"/>',
  bars: '<path d="M4 20V10M12 20V4M20 20v-7"/>',
  cal: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  store: '<path d="M3 9l1.5-5h15L21 9M4 9v11h16V9M3 9h18M9 20v-6h6v6"/>',
  bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.9 1.9 0 0 0 3.4 0"/>',
  x: '<path d="M18 6L6 18M6 6l12 12"/>',
  check: '<path d="M20 6L9 17l-5-5"/>',
  right: '<path d="M9 18l6-6-6-6"/>',
  back: '<path d="M19 12H5M12 19l-7-7 7-7"/>',
  left: '<path d="M15 18l-6-6 6-6"/>',
  up: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/>',
  down: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.700 1.700M14 11a5 5 0 0 0-7.500-.5l-3 3a5 5 0 0 0 7 7l1.700-1.700"/>',
  file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M8 13h8M8 17h5"/>',
  clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  msg: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
  help: '<circle cx="12" cy="12" r="10"/><path d="M12 8v5M12 16.500v.01"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  lock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  home: '<path d="M3 10l9-7 9 7v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"/><path d="M9 22v-8h6v8"/>',
  gear: '<path d="M4 6h10M18 6h2M4 12h2M10 12h10M4 18h8M16 18h4"/><circle cx="16" cy="6" r="2"/><circle cx="8" cy="12" r="2"/><circle cx="14" cy="18" r="2"/>',
  users: '<circle cx="9" cy="7" r="4"/><path d="M2 21v-2a4 4 0 0 1 4-4h6a4 4 0 0 1 4 4v2M16 3.200a4 4 0 0 1 0 7.700M22 21v-2a4 4 0 0 0-3-3.900"/>',
  card: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/>',
  list: '<path d="M9 6h12M9 12h12M9 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
  video: '<rect x="2" y="6" width="14" height="12" rx="2"/><path d="M16 11l6-4v10l-6-4z"/>',
  edit: '<path d="M12 20h9M16.500 3.500a2.100 2.100 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  mail: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M2 7l10 6 10-6"/>',
  quote: '<path d="M7 7H4v6h4v-3M8 10c0 4-1 6-4 7M17 7h-3v6h4v-3M18 10c0 4-1 6-4 7"/>',
  eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  out: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
};
export { esc, toast };
export const ic = (n, s = 20, w = 2) => `<svg aria-hidden="true" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${P[n] || ''}</svg>`;

// ---------- Texto y bloques ----------
export const k = (t) => `<b>${t}</b>`;
export const h1 = (t) => `<h1>${t}</h1>`;
export const h2 = (t, z) => `<h2${z ? ` style="font-size:${z}px"` : ''}>${t}</h2>`;
export const p = (t, c = '') => `<p class="${c}">${t}</p>`;
export const sm = (t) => p(t, 'm-sm');
export const lab = (t) => `<span class="m-lab">${t}</span>`;
export const num = (t, z = 26, c = '') => `<span class="m-num" style="font-size:${z}px${c ? `;color:var(--m-${c})` : ''}">${t}</span>`;
export const st = (...a) => `<div class="m-st">${a.join('')}</div>`;
export const fx = (...a) => `<div class="m-fx">${a.join('')}</div>`;
export const fw = (...a) => `<div class="m-fx m-wrap">${a.join('')}</div>`;
export const gr = (n, ...a) => `<div class="m-gr" style="--n:${n}">${a.join('')}</div>`;
export const card = (...a) => `<section class="m-card">${a.join('')}</section>`;
export const hero = (...a) => `<section class="m-card m-hero">${a.join('')}</section>`;
export const tile = (i, xl) => `<span class="m-tile ${xl ? 'xl' : ''}">${ic(i, xl ? 36 : 20)}</span>`;
export const iniciales = (n = '') => n.trim().split(/\s+/).slice(0, 2).map((x) => x[0] || '').join('').toUpperCase() || '?';
export const ava = (n) => `<span class="m-ava" aria-hidden="true">${esc(iniciales(n))}</span>`;
export const chip = (t, c = '') => `<span class="m-chip ${c}">${{ ok: ic('check', 13, 3), warn: ic('clock', 13, 2.5), bad: ic('help', 13, 2.5) }[c] || ''}${t}</span>`;
export const bar = (v) => `<div class="m-bar"><i style="width:${Math.max(0, Math.min(100, v || 0))}%"></i></div>`;

// ---------- Acciones: `a` es una ruta (#/...) o el nombre de una acción ----------
const dat = (o = {}) => Object.entries(o).map(([q, v]) => ` data-${q}="${esc(v)}"`).join('');
export function btn(t, a, { c = '', i = '', d, peq, auto, submit } = {}) {
  const cls = `m-btn ${c} ${peq ? 'peq' : ''} ${auto ? 'auto' : ''}`;
  const x = `${i ? ic(i, 18) : ''}<span>${t}</span>`;
  if (a?.startsWith?.('/')) return `<a class="${cls}" href="#${a}">${x}</a>`;
  if (/^https?:/.test(a || '')) return `<a class="${cls}" href="${esc(a)}" target="_blank" rel="noopener">${x}</a>`;
  return `<button class="${cls}" type="${submit ? 'submit' : 'button'}"${a ? ` data-a="${a}"` : ''}${dat(d)}>${x}</button>`;
}
export function row(i, t, s, { a, der, d } = {}) {
  const x = `${i ? tile(i) : ''}<span class="t">${t}${s ? `<small>${s}</small>` : ''}</span>${der ?? (a ? ic('right', 18) : '')}`;
  if (a?.startsWith?.('/')) return `<a class="m-row" href="#${a}">${x}</a>`;
  if (/^https?:/.test(a || '')) return `<a class="m-row" href="${esc(a)}" target="_blank" rel="noopener">${x}</a>`;
  if (a) return `<button type="button" class="m-row" data-a="${a}"${dat(d)}>${x}</button>`;
  return `<div class="m-row">${x}</div>`;
}
export const rows = (...r) => (r.filter(Boolean).length ? `<section class="m-rows">${r.join('')}</section>` : '');
export const plano = (...r) => `<div class="m-rows plano">${r.join('')}</div>`;

// ---------- Formularios ----------
let nf = 0;
export function field(l, name, { v = '', ph = '', t = 'text', help = '', area = 0, req, list, mode, auto } = {}) {
  const i = `mf${++nf}`;
  const at = `id="${i}" name="${name}" placeholder="${esc(ph)}" class="m-in"${req ? ' required' : ''}${help ? ` aria-describedby="${i}h"` : ''}${auto ? ` autocomplete="${auto}"` : ''}`;
  const c = Array.isArray(t)
    ? `<select ${at}>${t.map(([a, b]) => `<option value="${esc(a)}"${String(a) === String(v) ? ' selected' : ''}>${esc(b)}</option>`).join('')}</select>`
    : area ? `<textarea ${at} rows="${area}">${esc(v)}</textarea>`
      : `<input ${at} type="${t === 'plata' ? 'text' : t}" value="${esc(t === 'plata' && v !== '' ? miles(v) : v)}"${t === 'plata' ? ' inputmode="numeric" data-plata' : ''}${mode ? ` inputmode="${mode}"` : ''}${list ? ` list="${i}l"` : ''}>${list ? `<datalist id="${i}l">${list.map((x) => `<option value="${esc(x)}">`).join('')}</datalist>` : ''}`;
  return `<div class="m-field"><label for="${i}">${l}</label>${c}${help ? `<p class="m-sm" id="${i}h">${help}</p>` : ''}</div>`;
}
export const opt = (name, v, t, s, on) => `<label class="m-opt"><input type="radio" name="${name}" value="${v}"${on ? ' checked' : ''}><span class="r"></span><span class="t">${t}${s ? `<small>${s}</small>` : ''}</span></label>`;
export const seg = (name, ops, v, n = ops.length) => `<div class="m-seg" style="--n:${n}" role="radiogroup">${ops.map(([a, b]) => `<label><input type="radio" name="${name}" value="${a}"${String(a) === String(v) ? ' checked' : ''}>${b}</label>`).join('')}</div>`;
export const filtro = (name, ops, v) => seg(name, ops, v).replace('m-seg"', 'm-seg libre"');
export const tick = (name, t, { on, s, d, tacha, fijo } = {}) => `<label class="m-tick ${tacha ? 'tacha' : ''} ${fijo ? 'fijo' : ''}"><input type="checkbox" name="${name}"${on ? ' checked' : ''}${fijo ? ' disabled' : ''}${dat(d)}><span class="c">${ic('check', 14, 3)}</span><span class="t">${t}${s ? `<small>${s}</small>` : ''}</span></label>`;
export const sw = (name, t, s, on) => row(null, t, s, { der: `<label class="m-sw"><input type="checkbox" role="switch" name="${name}" aria-label="${esc(t)}"${on ? ' checked' : ''}><i></i></label>` });
export const suelta = (t = 'Subir captura o archivo', s = 'Imagen o PDF, hasta 4 MB') => `<label class="m-suelta">${ic('up', 26)}<span data-nom>${t}</span><small>${s}</small><input type="file" name="archivo" accept="image/png,image/jpeg,image/webp,application/pdf"></label>`;
export const err = () => '<p class="m-err" role="alert"></p>';

// ---------- Números y fechas ----------
export const miles = (n) => String(Math.abs(Math.round(Number(n) || 0))).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
export const plata = (n) => `${n < 0 ? '−' : ''}$${miles(n)}`;
export const aNum = (v) => Number(String(v ?? '').replace(/[^\d]/g, '')) || 0;
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
export const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
export const may = (s) => s.charAt(0).toUpperCase() + s.slice(1);
export const sumar = (f, n) => new Date(Date.parse(`${f}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
export const diaDe = (f) => new Date(`${f}T12:00:00Z`).getUTCDay();
export const lunes = (f) => sumar(f, -((diaDe(f) + 6) % 7));
export const mes = (f) => MESES[Number(f.slice(5, 7)) - 1];
export const corta = (f) => `${Number(f.slice(8, 10))} de ${mes(f)}`;
export const larga = (f) => `${DIAS[diaDe(f)]} ${corta(f)}`;
export const hora = (h) => { const [a, b] = h.split(':').map(Number); return `${a % 12 || 12}:${String(b).padStart(2, '0')} ${a % 24 < 12 ? 'a. m.' : 'p. m.'}`; };
export const cuando = (l) => `${larga(l.slice(0, 10))}, ${hora(l.slice(11, 16))}`;
export const local = (iso) => new Date(Date.parse(iso) - 5 * 36e5).toISOString().slice(0, 16);
export const horas = (min) => (min < 60 ? `${min} min` : `${String(min / 60).replace('.', ',')} ${min === 60 ? 'hora' : 'horas'}`);
export const dec = (n) => String(Math.round(n * 100) / 100).replace('.', ',');
export const entre = (a, b) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 864e5);
export function relativa(f, hoy) {
  const n = entre(hoy, f);
  if (n === 0) return 'Hoy';
  if (n === 1) return 'Mañana';
  if (n === -1) return 'Ayer';
  return n > 1 && n < 7 ? may(DIAS[diaDe(f)]) : corta(f);
}
export const semanaDe = (ini) => { const b = sumar(ini, 6); return mes(ini) === mes(b) ? `${Number(ini.slice(8))} al ${corta(b)}` : `${corta(ini)} al ${corta(b)}`; };
export const hace = (iso, hoy) => { const l = local(iso); return `${relativa(l.slice(0, 10), hoy)}, ${hora(l.slice(11))}`; };

// ---------- Gráficos ----------
export function techo(costo, tope) {
  if (!tope) return '';
  const esc1 = Math.max(tope / 0.78, (costo || 0) * 1.05);
  const a = ((costo || 0) / esc1) * 100;
  const b = (tope / esc1) * 100;
  return `<div class="m-techo" role="img" aria-label="Tu costo por venta, ${plata(costo || 0)}, está ${costo > tope ? 'por encima' : 'por debajo'} de tu techo, ${plata(tope)}"><i></i><i class="v ${costo > tope ? 'pasa' : ''}" style="width:${a}%"></i><b style="left:${b}%"></b><span style="left:0;top:68px;color:var(--m-${costo > tope ? 'warn' : 'ac'})">Costo ${plata(costo || 0)}</span><span style="top:0;${b > 55 ? `right:${100 - b}%` : `left:${b}%`}">Techo ${plata(tope)}</span></div>`;
}
export function barras(sem, H = 130) {
  const w = sem.slice(-6);
  const mx = Math.max(0, ...w.map((x) => x.queda));
  const mn = Math.min(0, ...w.map((x) => x.queda));
  const alto = H - 44;
  const u = alto / (mx - mn || 1);
  const z = 22 + mx * u;
  const t = (n) => (Math.abs(n) >= 1e6 ? `${n < 0 ? '−' : ''}$${dec(Math.abs(n) / 1e6)} M` : Math.abs(n) >= 1000 ? `${n < 0 ? '−' : ''}$${Math.round(Math.abs(n) / 1000)} mil` : plata(n));
  return `<div class="m-barras" role="img" aria-label="Lo que quedó por semana: ${w.map((x) => `${corta(x.ini)}, ${plata(x.queda)}`).join('; ')}"><hr style="top:${z}px">${w.map((x) => {
    const h = Math.max(2, Math.abs(x.queda) * u);
    const y = x.queda >= 0 ? z - h : z;
    return `<div style="height:${H + 34}px"><i class="${x.queda < 0 ? 'neg' : ''}" style="top:${y}px;height:${h}px"></i><b style="top:${x.queda >= 0 ? y - 20 : y + h + 2}px">${t(x.queda)}</b><small>${Number(x.ini.slice(8))} ${mes(x.ini).slice(0, 3)}</small></div>`;
  }).join('')}</div>`;
}

// ---------- Comportamiento ----------
export async function leerArchivo(input) {
  const f = input?.files?.[0];
  if (!f) return {};
  if (f.type === 'application/pdf' && f.size > 4 * 1024 * 1024) throw new Error('El PDF pesa más de 4 MB. Prueba con una captura.');
  if (!/^(image\/(png|jpeg|webp)|application\/pdf)$/.test(f.type)) throw new Error('Sube una imagen o un PDF');
  const archivo = await readFileAsDataUrl(f);
  if (archivo.length > 5.8 * 1024 * 1024) throw new Error('El archivo pesa más de 4 MB');
  return { archivo, nombre: f.name };
}
export function formulario(f) {
  const o = {};
  for (const e of f.elements) {
    if (!e.name || e.type === 'file') continue;
    if (e.type === 'checkbox') o[e.name] = e.checked;
    else if (e.type === 'radio') { if (e.checked) o[e.name] = e.value; } else o[e.name] = e.value;
  }
  return o;
}
// Un botón que trabaja: se apaga, muestra el error en el formulario y no deja doble clic
export async function trabajar(boton, fn, raiz = document) {
  const e = boton?.closest('form')?.querySelector('.m-err') || raiz.querySelector('.m-err');
  if (e) e.textContent = '';
  if (boton) boton.disabled = true;
  try { return await fn(); } catch (x) {
    if (e) { e.textContent = x.message; e.scrollIntoView({ block: 'nearest' }); } else toast(x.message, 'err');
    return undefined;
  } finally { if (boton?.isConnected) boton.disabled = false; }
}
export async function copiar(t) {
  try { await navigator.clipboard.writeText(t); toast('Copiado', 'ok'); } catch { toast('No pude copiar. Mantén presionado el texto.', 'err'); }
}
export function dialogo(html, alAbrir) {
  const d = document.createElement('dialog');
  d.className = 'm-dlg';
  d.innerHTML = `<form class="mm" method="dialog">${html}</form>`;
  document.body.append(d);
  d.addEventListener('close', () => d.remove());
  d.addEventListener('click', (e) => { if (e.target === d || e.target.closest('[data-a="cerrar"]')) d.close(); });
  enlazarCampos(d);
  d.showModal();
  alAbrir?.(d, () => d.close());
  return d;
}
export const confirmar = (t, s, ok, c = '') => new Promise((r) => {
  let v = false;
  const d = dialogo(`${h2(t, 21)}${p(s)}<div class="m-st">${btn(ok, 'ok', { c })}${btn('Volver', 'cerrar', { c: 'txt' })}</div>`, (x, cerrar) => x.querySelector('[data-a="ok"]').addEventListener('click', () => { v = true; cerrar(); }));
  d.addEventListener('close', () => r(v));
});
export function enlazarCampos(el) {
  el.querySelectorAll('[data-plata]').forEach((i) => i.addEventListener('input', () => { const n = i.value.replace(/\D/g, '').slice(0, 12); i.value = n ? miles(n) : ''; }));
  el.querySelectorAll('.m-suelta input').forEach((i) => i.addEventListener('change', () => { const f = i.files[0]; if (f) i.closest('.m-suelta').querySelector('[data-nom]').textContent = `${f.name}, listo`; }));
}
export function descargar(url, nombre) {
  const a = document.createElement('a');
  a.href = url; a.download = nombre; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
export function calendario(mesVer, { libres, sel, hoy, bloqueados }) {
  const [a, m] = mesVer.split('-').map(Number);
  const n = new Date(Date.UTC(a, m, 0)).getUTCDate();
  const ini = (diaDe(`${mesVer}-01`) + 6) % 7;
  const d = Array.from({ length: n }, (_, i) => {
    const f = `${mesVer}-${String(i + 1).padStart(2, '0')}`;
    const ok = bloqueados ? f >= hoy : !!libres[f];
    return `<button type="button" data-a="dia" data-f="${f}" aria-label="${larga(f)}${bloqueados?.includes(f) ? ', bloqueado' : ''}" aria-pressed="${f === sel}" class="${bloqueados?.includes(f) ? 'no' : ''}" ${ok ? '' : 'disabled'}>${i + 1}</button>`;
  }).join('');
  return card(fx(`<h2 class="crece">${may(MESES[m - 1])} de ${a}</h2>`, `<button type="button" class="m-ico" data-a="mes" data-n="-1" aria-label="Mes anterior">${ic('left')}</button><button type="button" class="m-ico" data-a="mes" data-n="1" aria-label="Mes siguiente">${ic('right')}</button>`), `<div class="m-cal">${['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((x) => `<small>${x}</small>`).join('')}${'<span></span>'.repeat(ini)}${d}</div>`);
}
export const otroMes = (v, n) => { const [a, m] = v.split('-').map(Number); return new Date(Date.UTC(a, m - 1 + n, 1, 12)).toISOString().slice(0, 7); };
