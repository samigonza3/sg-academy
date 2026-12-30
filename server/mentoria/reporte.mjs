// Reporte en PDF, tamaño carta, con el modo Papel de la marca. Resume lo que quedó registrado.
import { PDFDocument, rgb } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import * as F from './fuentes.mjs';
import * as D from './datos.mjs';

const hex = (h) => rgb(parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255);
const C = { bg: hex('#F5F6F2'), card: hex('#FFFFFF'), tx: hex('#040817'), t2: hex('#36415E'), mu: hex('#566180'), key: hex('#1E50E6'), bd: hex('#CBD5F2'), bs: hex('#8AA3EE'), warn: hex('#8F5200'), haz: hex('#3E7BFF'), off: hex('#DEE0E1') };
const W = 612, H = 792, M = 54;
// Solo letras y signos que la fuente tiene: un emoji no puede tumbar el reporte
const limpio = (s) => String(s ?? '').replace(/[^\x20-\x7e\xa0-\xff‘’“”–—•…−€\n]/g, '').replace(/[ \t]+/g, ' ');

export async function reportePDF(al, sesiones) {
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  const f = {};
  for (const [k, v] of [['m', F.montserrat500], ['s', F.montserrat600], ['b', F.montserrat700], ['o', F.outfit600]]) f[k] = await doc.embedFont(Buffer.from(v, 'base64'), { subset: true });
  doc.setTitle(`Reporte de mentoría, ${limpio(al.nombre)}`);
  doc.setAuthor('Samuel González');
  doc.setLanguage('es-CO');

  let pg, y, n = 0;
  const partir = (t, fu, z, w) => limpio(t).split('\n').flatMap((par) => {
    const out = []; let l = '';
    for (let p of par.split(' ')) {
      while (fu.widthOfTextAtSize(p, z) > w) { let i = p.length; while (i > 1 && fu.widthOfTextAtSize(p.slice(0, i), z) > w) i--; if (l) { out.push(l); l = ''; } out.push(p.slice(0, i)); p = p.slice(i); }
      const q = l ? `${l} ${p}` : p;
      if (fu.widthOfTextAtSize(q, z) > w && l) { out.push(l); l = p; } else l = q;
    }
    out.push(l); return out;
  });
  const linea = (t, x, yy, { fu = f.m, z = 11, c = C.t2 } = {}) => pg.drawText(limpio(t), { x, y: yy, size: z, font: fu, color: c });
  const parrafo = (t, { x = M, w = W - 2 * M, fu = f.m, z = 11.5, c = C.t2, lh = 1.5, gap = 0 } = {}) => {
    for (const l of partir(t, fu, z, w)) { y -= z * lh; linea(l, x, y + z * 0.3, { fu, z, c }); }
    y -= gap;
  };
  // Rectángulo con esquinas redondeadas; `yy` es el borde de arriba
  const caja = (x, yy, w, h, { r = 13, fill = C.card, borde = C.bd, g = 0.8 } = {}) => pg.drawSvgPath(`M${r},0 H${w - r} Q${w},0 ${w},${r} V${h - r} Q${w},${h} ${w - r},${h} H${r} Q0,${h} 0,${h - r} V${r} Q0,0 ${r},0 Z`, { x, y: yy, color: fill, borderColor: borde, borderWidth: g });
  const nueva = () => {
    pg = doc.addPage([W, H]); n++; y = H - M;
    pg.drawRectangle({ x: 0, y: 0, width: W, height: H, color: C.bg });
    for (let i = 0; i < 26; i++) pg.drawSvgPath(`M${360 - i * 5},0 L${455 + i * 2.2},0 L${640 + i * 2},${560 - i * 9} L${90 - i * 6},${560 - i * 9} Z`, { x: 0, y: H, color: C.haz, opacity: 0.0075 });
    linea(`Reporte de mentoría, ${al.nombre}`, M, 34, { fu: f.s, z: 9.5 });
    const u = 'samuelgonzalez.org';
    linea(u, W - M - 30 - f.s.widthOfTextAtSize(u, 9.5), 34, { fu: f.s, z: 9.5 });
    linea(String(n), W - M - 8, 34, { fu: f.o, z: 9.5 });
  };
  const cabe = (h) => { if (y - h < 60) nueva(); };
  const titulo = (t) => { parrafo(t, { fu: f.b, z: 31, c: C.tx, lh: 1.12, gap: 12 }); };
  // Tarjeta: mide el alto con la misma lista de renglones que después dibuja
  const tarjeta = (tit, items, { destacada = false } = {}) => {
    const w = W - 2 * M - 36;
    const filas = items.flatMap((it) => {
      const z = it.z || 11, fu = it.fu || f.m, dx = it.dx || 0;
      return partir(it.t, fu, z, w - dx).map((l, i, a) => ({ l, z, fu, c: it.c || C.t2, dx, pre: i === 0 ? it.pre : null, alto: z * 1.48 + (i === a.length - 1 ? it.gap ?? 5 : 0) }));
    });
    let resto = filas; let primero = true;
    while (resto.length) {
      const cab = primero && tit ? 30 : 6;
      if (y - (cab + 26 + resto[0].alto) < 60) nueva();
      let h = cab + 22; const van = [];
      while (resto.length && y - (h + resto[0].alto) >= 56) { h += resto[0].alto; van.push(resto[0]); resto = resto.slice(1); }
      caja(M, y, W - 2 * M, h, destacada ? { borde: C.bs, g: 1.3 } : {});
      let yy = y - 14;
      if (primero && tit) { yy -= 14; linea(tit, M + 18, yy, { fu: f.b, z: 14, c: C.tx }); yy -= 10; }
      for (const r of van) { linea(r.l, M + 18 + r.dx, yy - r.z, { fu: r.fu, z: r.z, c: r.c }); if (r.pre) linea(r.pre, M + 18, yy - r.z, { fu: f.o, z: r.z, c: C.key }); yy -= r.alto; }
      y -= h + 14; primero = false;
      if (resto.length) nueva();
    }
  };

  const inc = al.cierre?.incluye || { partida: true, numeros: true, acuerdos: true, notas: false };
  const neg = al.negocio;
  const frase = neg.vende ? `Vende ${neg.vende.charAt(0).toLowerCase()}${neg.vende.slice(1)}${neg.quien ? ` a ${neg.quien}` : ''}.`.replace('..', '.') : '';
  const listas = Object.values(al.etapas).filter((e) => e.cerrada).length;
  const hechasN = D.hechas(al).length;
  const mias = sesiones.filter((s) => s.alumno === al.id && s.resumen).sort((a, b) => a.ini.localeCompare(b.ini));
  const horas = mias.reduce((t, s) => t + s.min, 0) / 60;
  const ini = al.ciclos[0].desde;
  const fin = al.cierre?.hasta && al.cierre.hasta < D.hoy() ? al.cierre.hasta : D.hoy();
  const conAno = (x) => `${D.fechaCorta(x)} de ${x.slice(0, 4)}`;

  // 1. Portada
  nueva();
  parrafo('Samuel González', { fu: f.b, z: 13, c: C.tx });
  y = H - 215;
  const g = 58;
  for (const [t, c] of [['Tu camino', C.tx], ['para ', C.tx], ['lo tuyo', C.tx]]) {
    y -= g * 1.06;
    linea(t, M, y, { fu: f.b, z: g, c });
    if (t === 'para ') linea('vender', M + f.b.widthOfTextAtSize('para ', g), y, { fu: f.b, z: g, c: C.key });
  }
  y -= 26;
  parrafo(al.nombre, { fu: f.s, z: 17, c: C.tx });
  parrafo(`Del ${conAno(ini)} al ${conAno(fin)}`, { z: 13, gap: 26 });
  if (frase) tarjeta('', [{ t: frase, fu: f.s, z: 15, c: C.tx, gap: 2 }], { destacada: true });

  // 2. De dónde partiste y dónde estás
  nueva();
  titulo('Dónde empezaste y dónde estás');
  const stats = [[`${listas} de 11`, listas === 1 ? 'etapa cerrada' : 'etapas cerradas'], [String(hechasN), hechasN === 1 ? 'tarea terminada' : 'tareas terminadas'], [`${String(horas).replace('.', ',')} h`, 'de sesiones 1 a 1']];
  const cw = (W - 2 * M - 24) / 3;
  stats.forEach(([v, t], i) => { caja(M + i * (cw + 12), y, cw, 78); linea(v, M + i * (cw + 12) + 15, y - 40, { fu: f.o, z: 27, c: C.key }); linea(t, M + i * (cw + 12) + 15, y - 62, { z: 10.5 }); });
  y -= 92;
  const rutaH = 40 + 6 * 27;
  caja(M, y, W - 2 * M, rutaH);
  linea('Tu ruta', M + 18, y - 26, { fu: f.b, z: 14, c: C.tx });
  D.ETAPAS.forEach((e, i) => {
    const x = M + 18 + (i % 2) * 238, yy = y - 54 - Math.floor(i / 2) * 27, ok = al.etapas[e.n]?.cerrada, aqui = al.etapaActual === e.n && !ok;
    pg.drawCircle({ x: x + 10, y: yy + 4, size: 10, color: ok ? C.key : C.card, borderColor: ok || aqui ? C.key : C.mu, borderWidth: aqui ? 1.8 : 1 });
    if (ok) pg.drawSvgPath('M0,3 L3,6 L8.5,0', { x: x + 5.7, y: yy + 7, borderColor: C.card, borderWidth: 1.8 });
    else linea(e.n, x + 10 - f.o.widthOfTextAtSize(e.n, 9) / 2, yy + 0.8, { fu: f.o, z: 9, c: aqui ? C.key : C.mu });
    linea(e.nombre, x + 28, yy, { fu: f.s, z: 11, c: ok || aqui ? C.tx : C.mu });
  });
  y -= rutaH + 14;
  if (al.partida && inc.partida) {
    const fr = D.frenoDe(al.partida);
    tarjeta(`Tu punto de partida, el ${D.fechaCorta(al.partida.fecha)}`, [{ t: `${al.partida.total} de 100. Lo que más te frenaba: ${fr.n.toLowerCase()}, ${al.partida.dims[0].v}.` }, { t: al.partida.dims.map((d) => `${d.n} ${d.v}`).join('  •  '), z: 10, c: C.mu, gap: 0 }]);
  }
  if (al.meta) tarjeta('Tu última meta', [{ t: `${al.meta.texto}${al.meta.total ? `. Vas en ${al.meta.actual} de ${al.meta.total}.` : '.'}`.replace('..', '.'), fu: f.s, c: C.tx, gap: 0 }]);
  if (al.cierre?.logro) tarjeta('Lo que lograste', [{ t: al.cierre.logro, fu: f.s, z: 12, c: C.tx, gap: 0 }], { destacada: true });

  // 3. Los 3 números
  const sem = [...al.semanas].sort((a, b) => a.ini.localeCompare(b.ini)).map((w) => D.numeros(w, neg));
  if (sem.length && inc.numeros) {
    nueva();
    titulo('Tus 3 números');
    parrafo('Techo es lo máximo que puedes pagar por una venta. Costo es lo que pagaste en anuncios por cada una. Queda es lo que cobraste menos costos y anuncios.', { gap: 14 });
    const cols = [0, 118, 172, 258, 334, 418];
    const cab = () => { ['Semana', 'Ventas', 'Cobrado', 'Techo', 'Costo', 'Queda'].forEach((t, i) => linea(t, M + 14 + cols[i], y - 18, { fu: f.s, z: 10, c: C.mu })); y -= 28; pg.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: 0.8, color: C.bd }); };
    cab();
    const fila = (v, neto, fuerte) => { if (y < 90) { nueva(); cab(); } y -= 24; v.forEach((t, i) => linea(t, M + 14 + cols[i], y + 8, { fu: fuerte || i === 0 || i === 5 ? f.b : f.m, z: 10.5, c: i === 5 && neto < 0 ? C.warn : i === 0 || i === 5 || fuerte ? C.tx : C.t2 })); pg.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: 0.5, color: C.bd }); };
    for (const w of sem) fila([`${w.ini.slice(8)}/${w.ini.slice(5, 7)} al ${D.sumar(w.ini, 6).slice(8)}/${D.sumar(w.ini, 6).slice(5, 7)}`, String(w.ventas), D.plata(w.cobrado), w.techo ? D.plata(w.techo) : 'Sin dato', w.costo === null ? 'Sin ventas' : D.plata(w.costo), D.plata(w.queda)], w.queda);
    const T = sem.reduce((a, w) => ({ ventas: a.ventas + w.ventas, cobrado: a.cobrado + w.cobrado, entregar: a.entregar + w.entregar, pauta: a.pauta + w.pauta }), { ventas: 0, cobrado: 0, entregar: 0, pauta: 0 });
    const t = D.numeros(T, neg);
    fila(['Total', String(T.ventas), D.plata(T.cobrado), t.techo ? D.plata(t.techo) : 'Sin dato', t.costo === null ? 'Sin ventas' : D.plata(t.costo), D.plata(t.queda)], t.queda, true);
    y -= 18;
    const ult = sem.slice(-8), hh = 200;
    cabe(hh + 20);
    caja(M, y, W - 2 * M, hh);
    linea('Lo que quedó, por semana', M + 18, y - 26, { fu: f.b, z: 14, c: C.tx });
    const max = Math.max(1, ...ult.map((w) => w.queda), 0), min = Math.min(0, ...ult.map((w) => w.queda));
    const alto = 100, base = y - 160 + (min < 0 ? (alto * -min) / (max - min) : 0) + 4, bw = (W - 2 * M - 36) / ult.length;
    pg.drawLine({ start: { x: M + 18, y: base }, end: { x: W - M - 18, y: base }, thickness: 0.8, color: C.mu });
    ult.forEach((w, i) => {
      const b = Math.max(1, (Math.abs(w.queda) / (max - min)) * alto), x = M + 18 + i * bw, bx = Math.min(46, bw * 0.6);
      pg.drawRectangle({ x: x + (bw - bx) / 2, y: w.queda >= 0 ? base : base - b, width: bx, height: b, color: w.queda >= 0 ? C.key : C.warn });
      const v = Math.abs(w.queda) >= 1e6 ? `${(w.queda / 1e6).toFixed(1).replace('.', ',').replace('-', '−')} M` : `${Math.round(w.queda / 1000)} mil`.replace('-', '−');
      linea(v, x + (bw - f.o.widthOfTextAtSize(v, 9)) / 2, w.queda >= 0 ? base + b + 5 : base - b - 11, { fu: f.o, z: 9, c: C.tx });
      const e = `${Number(w.ini.slice(8))} ${D.mesDe(w.ini).slice(0, 3)}`;
      linea(e, x + (bw - f.s.widthOfTextAtSize(e, 9)) / 2, y - hh + 14, { fu: f.s, z: 9, c: C.mu });
    });
    y -= hh + 12;
    parrafo(`${sem.length < 8 ? 'Son pocas semanas para sacar conclusiones grandes. ' : ''}Son tus números reales, no una proyección.`, { z: 10.5, c: C.mu });
  }

  // 4. Acuerdos y qué sigue
  nueva();
  titulo('Lo que acordamos y qué sigue');
  if (inc.acuerdos) tarjeta('Acuerdos por sesión', mias.length ? mias.flatMap((s) => [{ t: s.resumen.decision, dx: 104, pre: D.fechaCorta(s.ini.slice(0, 10)), c: C.tx, gap: 8 }]) : [{ t: 'Todavía no hay sesiones con resumen.' }]);
  const pend = D.abiertas(al).slice(0, 5).map((t) => t.titulo);
  const sigue = al.cierre?.sigue?.length ? al.cierre.sigue : pend;
  if (sigue.length) tarjeta('Qué sigue, en este orden', sigue.map((t, i) => ({ t, pre: String(i + 1), dx: 24, fu: f.s, z: 12.5, c: C.tx, gap: 9 })), { destacada: true });
  if (inc.notas && al.notas) tarjeta('Notas de Samuel', [{ t: al.notas }]);
  cabe(50);
  parrafo('Este reporte es informativo. Resume lo que registraste y no garantiza resultados futuros.', { z: 10, c: C.mu });

  return doc.save();
}
