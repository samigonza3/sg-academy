// Rutas /api/mentoria/*. El alumno solo toca su propia ficha; el panel es solo para el administrador.
import crypto from 'node:crypto';
import { getJSON, putJSON, del, listJSON, store, mutate } from '../store.mjs';
import { id, hashPassword, adminCredentials } from '../auth.mjs';
import { esPrueba } from '../entorno.mjs';
import * as D from './datos.mjs';
import * as C from './correos.mjs';
import { CAMINOS, PLANTILLAS } from './plantillas.mjs';
import { reportePDF } from './reporte.mjs';
import { tic } from './reloj.mjs';
import { alumnosDePrueba } from './prueba.mjs';

const { DB, ARCHIVOS, ahora, hoy } = D;
const str = (v, m = 300) => String(v ?? '').trim().slice(0, m);
// Pesos escritos a la colombiana: «180.000» o «$180.000,50». El punto separa miles.
const num = (v, max = 1e12) => {
  const n = typeof v === 'number' ? v : Number(String(v ?? '').replace(/,\d{1,2}$/, '').replace(/[^\d]/g, ''));
  return Math.min(max, Math.max(0, Math.round(n) || 0));
};
const iso = () => new Date(ahora()).toISOString();
const sello = (t) => crypto.createHash('sha256').update(String(t)).digest('hex');
const pruebas = () => esPrueba() || !!process.env.ACADEMY_LOCAL;
const url = (v) => {
  const s = str(v, 600);
  if (!s) return '';
  const u = /^https?:\/\//i.test(s) ? s : `https://${s}`;
  try { return ['http:', 'https:'].includes(new URL(u).protocol) ? u : ''; } catch { return ''; }
};
const MOTIVOS = { entiendo: 'No entendió cómo hacerlo', tiempo: 'No tuvo tiempo', recursos: 'Falta plata, acceso o material', objetivo: 'Cambió su objetivo' };

// Lo que el alumno puede ver de su ficha
function vista(al, sesiones, aj, s) {
  const acceso = D.accesoDe(al, aj);
  const { invitacion, notas, enviados, ...resto } = al;
  const h = D.horasDe(al, sesiones, aj);
  const a = D.abiertas(al);
  const f = hoy();
  const mias = sesiones.filter((x) => x.alumno === al.id && x.estado !== 'cancelada').sort((x, y) => x.ini.localeCompare(y.ini)).map(({ borrador, notas: n, avisos, ...x }) => {
    const cerca = ahora() >= D.msDe(x.ini) - 15 * 6e4 && ahora() <= D.finDe(x) + 30 * 6e4;
    return { ...x, enlace: x.estado === 'agendada' && cerca ? x.enlace || aj.videollamada : '', cerca };
  });
  return {
    ...resto, hoy: f, dia: D.diaDe(f), acceso, horas: h, hasta: D.ultimoCiclo(al).hasta, sesiones: mias,
    tareaHoy: a[0]?.id || null, siguientes: a.slice(1, 4).map((t) => t.id),
    semanas: [...al.semanas].sort((x, y) => x.ini.localeCompare(y.ini)).map((w) => D.numeros(w, al.negocio)),
    techo: Math.max(0, (al.negocio.precio || 0) - (al.negocio.costo || 0)),
    freno: al.partida ? D.frenoDe(al.partida) : null, listaEtapas: D.ETAPAS, camino: CAMINOS[al.arranque.camino] || '',
    recursos: al.recursos, espera: al.pagos.some((p) => p.estado === 'revision'),
    ajustes: { precio: aj.precio, usd: aj.usd, horas: aj.horas, plazoDias: aj.plazoDias, textoLegal: aj.textoLegal, minimo: aj.minimo },
    pago: { llave: s.brebKey, tipo: s.brebKeyType, titular: s.brebHolder, banco: s.brebBank, qr: s.qr, horasAprobacion: s.approvalHours }, whatsapp: s.whatsapp,
  };
}

export async function mentoria({ req, seg, method, auth, body, dep }) {
  const { HttpError, json, limitar, ip, getSettings, getUser, saveUser, newUser, cleanUser, signToken, saveFile, serveFile, darBasic } = dep;
  const no = (st, m) => { throw new HttpError(st, m); };
  const [, a, b, c, d] = seg;
  const POST = method === 'POST';
  const GET = method === 'GET';
  const s = await getSettings();
  const resp = s.supportEmail;
  const TIPOS = ['image/png', 'image/jpeg', 'image/webp', 'application/pdf'];
  const pdf = (bytes) => new Response(bytes, { headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': 'attachment; filename="reporte-mentoria.pdf"', 'Cache-Control': 'private, no-store' } });
  const guardar = async (al, dataUrl, nombre) => {
    if (al.archivos.length >= 200) no(400, 'Llegaste al límite de archivos. Escríbele a Samuel.');
    const fid = id('f_');
    const key = await saveFile(ARCHIVOS, `${al.id}/${fid}`, dataUrl, TIPOS);
    return { id: fid, key: key.split('/')[1], nombre: str(nombre, 120) || 'archivo', peso: Math.round((dataUrl.length * 3) / 4), at: iso() };
  };

  // ---------- Sin sesión ----------
  if (a === 'info' && GET) {
    const aj = await D.getAjustes();
    return json({ precio: aj.precio, usd: aj.usd, horas: aj.horas, plazoDias: aj.plazoDias, textoLegal: aj.textoLegal, prueba: pruebas() });
  }
  const porInvitacion = async (token) => {
    const inv = await getJSON(DB, `invitacion/${sello(token)}`);
    const al = inv && inv.vence > ahora() ? await D.getAlumno(inv.id) : null;
    if (!al || al.invitacion !== sello(token)) no(400, 'El enlace venció o ya se usó. Pídele a Samuel uno nuevo o ingresa con tu correo.');
    return al;
  };
  if (a === 'invitacion' && POST) {
    await limitar([{ scope: 'invitacion', value: ip, limit: 30, windowMs: 9e5 }]);
    const al = await porInvitacion((await body()).token);
    return json({ nombre: al.nombre, email: al.email, existe: !!(await getUser(al.email)) });
  }
  if (a === 'activar' && POST) {
    await limitar([{ scope: 'invitacion', value: ip, limit: 30, windowMs: 9e5 }]);
    const { token, password, datos, trabas } = await body();
    const al = await porInvitacion(token);
    if (!datos) no(400, 'Para guardar tu avance necesito tu autorización de datos');
    if (String(password || '').length < 10) no(400, 'La contraseña debe tener al menos 10 caracteres');
    const texto = (await D.getAjustes()).textoLegal;
    // El enlace solo llega al dueño del correo, así que también sirve para una cuenta que ya existía
    const user = (await getUser(al.email)) || newUser({ email: al.email, name: al.nombre, phone: al.whatsapp, passHash: '' });
    user.passHash = hashPassword(String(password));
    user.passAt = Date.now();
    delete user.invitado;
    await D.cambiar(al.id, (x) => {
      x.estado = 'activo'; x.invitacion = null; x.activado = iso(); x.actividad = iso();
      x.permisos = { ...x.permisos, datos: { at: iso(), texto: sello(texto).slice(0, 12) }, trabas: !!trabas };
    });
    await saveUser(user);
    await del(DB, `invitacion/${sello(token)}`);
    return json({ token: signToken({ sub: al.email, role: 'user' }), user: cleanUser(user) });
  }

  if (!auth) no(401, 'Inicia sesión para continuar');
  const aj = await D.getAjustes();

  // ---------- Archivos: el dueño o el administrador ----------
  if (a === 'archivo' && b && c && GET) {
    if (auth.role !== 'admin' && (await D.idPorCorreo(auth.sub)) !== b) no(403, 'Este archivo no es tuyo');
    return serveFile(ARCHIVOS, `${b}/${c}`);
  }

  // ==================== ALUMNO ====================
  if (a === 'yo') {
    const como = new URL(req.url).searchParams.get('como');
    const viendo = auth.role === 'admin' && como;
    if (auth.role === 'admin' && !(viendo && GET)) no(403, 'Desde el panel solo puedes mirar la app del alumno');
    const uid = viendo ? como : await D.idPorCorreo(auth.sub);
    let al = uid ? await D.getAlumno(uid) : null;
    if (!al || (al.estado === 'invitado' && !viendo)) no(404, 'Esta cuenta no tiene mentoría');
    let ses = await D.getSesiones();
    const responder = async (extra = {}) => json({ ...vista(al, ses, aj, s), ...extra });
    const acc = D.accesoDe(al, aj);

    if (GET && !b) return responder();
    if (b === 'reporte' && GET) return pdf(await reportePDF(al, ses));
    if (b === 'espacios' && GET) {
      const q = new URL(req.url).searchParams;
      const min = [30, 60, 90, 120].includes(Number(q.get('min'))) ? Number(q.get('min')) : 60;
      return json({ min, espacios: D.espacios({ al, sesiones: ses, aj, min, moviendo: q.get('moviendo') }), hasta: D.ultimoCiclo(al).hasta });
    }
    if (!POST) no(404, 'Ruta no encontrada');

    const datos = await body();
    const f = async (fn, { actividad = true } = {}) => { al = await D.cambiar(al.id, async (x) => { await fn(x); if (actividad) x.actividad = iso(); }); };
    const avisarSamuel = (cond, ...m) => (cond ? C.intentar(() => C.correoSamuel(...m)) : null);

    // Disponible aunque el mes haya terminado
    if (b === 'reporte-correo') {
      await limitar([{ scope: 'reporte', value: al.id, limit: 5, windowMs: 36e5 }]);
      const bytes = await reportePDF(al, ses);
      if (!(await C.intentar(() => C.correoReporte(al, bytes, false, resp)))) no(502, 'No pude enviar el correo. Descarga el PDF o intenta más tarde.');
      return responder();
    }
    if (b === 'pago') {
      if (al.pagos.some((p) => p.estado === 'revision') && !datos.otro) no(400, 'Ya tienes un comprobante en revisión');
      if (!datos.archivo) no(400, 'Sube el comprobante');
      const arch = await guardar(al, datos.archivo, datos.nombre || 'comprobante');
      await f((x) => {
        x.pagos.filter((p) => p.estado === 'revision').forEach((p) => { p.estado = 'reemplazado'; });
        x.pagos.push({ id: id('p_'), tipo: 'cop', monto: aj.precio, moneda: 'COP', estado: 'revision', archivo: arch, meta: str(datos.meta, 300), at: iso(), ciclo: x.ciclos.length + 1 });
        x.salida = null;
      });
      await avisarSamuel(aj.avisar.pago, `${al.nombre} subió un comprobante`, [`${al.nombre} quiere renovar su mes. Valor: ${D.plata(aj.precio)}.`, 'Compáralo con el movimiento en tu banco antes de confirmar.'], '/panel/pagos');
      return responder();
    }
    if (b === 'avisos') { await f((x) => { x.avisos.forEach((v) => { if (!datos.id || v.id === datos.id) v.leido = true; }); }, { actividad: false }); return responder(); }
    if (b === 'preferencias') {
      await f((x) => {
        for (const k of Object.keys(x.prefs)) if (typeof datos[k] === 'boolean') x.prefs[k] = datos[k];
        for (const k of ['trabas', 'grabar']) if (typeof datos[k] === 'boolean') x.permisos[k] = datos[k];
      }, { actividad: false });
      return responder();
    }
    if (b === 'borrar') {
      await f((x) => { x.pideBorrar = iso(); }, { actividad: false });
      await C.intentar(() => C.correoBorrado(al, resp));
      await avisarSamuel(true, `${al.nombre} pidió borrar sus datos`, ['Confírmale por correo cuando lo hagas. El botón está al final de su ficha.'], `/panel/alumno/${al.id}`);
      return responder();
    }
    if (!['activo', 'gracia'].includes(acc)) no(403, 'Tu mes terminó. Puedes descargar tu reporte o renovar.');

    if (b === 'arranque') {
      await f((x) => {
        if (datos.camino in CAMINOS) x.arranque.camino = datos.camino;
        if (['3 a 5', '6 a 8', '9 a 12', 'Más'].includes(datos.horas)) x.arranque.horas = datos.horas;
        if (datos.hecho) x.arranque.hecho = true;
      });
      return responder();
    }
    if (b === 'partida') { await f((x) => { x.partida = D.calcularPartida({ ...datos, puntajes: null }); }); return responder(); }
    if (b === 'listo') { await f((x) => { x.listos[str(datos.k, 60)] = !!datos.v; }); return responder(); }
    if (b === 'negocio') {
      await f((x) => {
        const n = x.negocio;
        for (const k of ['vende', 'quien', 'problema', 'limite', 'whatsapp']) if (k in datos) n[k] = str(datos[k], 300);
        if ('enlace' in datos) n.enlace = url(datos.enlace);
        for (const k of ['precio', 'costo']) if (k in datos) n[k] = num(datos[k]);
      });
      return responder();
    }
    if (b === 'meta') { await f((x) => { if (x.meta) x.meta.actual = num(datos.actual, 1e9); }); return responder(); }
    if (b === 'checkin') {
      const e = Number(datos.energia);
      if (!(e >= 1 && e <= 5)) no(400, 'Elige tu energía del 1 al 5');
      await f((x) => {
        x.checkins = x.checkins.filter((k) => k.fecha !== hoy());
        x.checkins.push({ fecha: hoy(), energia: Math.round(e), avance: ['si', 'poco', 'no'].includes(datos.avance) ? datos.avance : '', nota: str(datos.nota, 600) });
        x.checkins = x.checkins.slice(-120);
      });
      return responder();
    }
    if (b === 'semana') {
      const ini = D.esFecha(datos.ini) ? D.lunes(datos.ini) : D.lunes(hoy());
      if (ini > hoy()) no(400, 'Esa semana todavía no empieza');
      await f((x) => {
        x.semanas = x.semanas.filter((w) => w.ini !== ini);
        x.semanas.push({ ini, ventas: num(datos.ventas, 1e5), cobrado: num(datos.cobrado), entregar: num(datos.entregar), pauta: num(datos.pauta), conversaciones: num(datos.conversaciones, 1e5), pidieron: num(datos.pidieron, 1e5) });
      });
      return responder();
    }

    // ----- Tareas -----
    if (b === 'tarea' && c) {
      if (!al.tareas.some((t) => t.id === c)) no(404, 'Esa tarea ya no está en tu plan');
      const de = (x) => x.tareas.find((t) => t.id === c);
      if (d === 'paso') { await f((x) => { const p = de(x).pasos[Number(datos.i)]; if (p) p.done = !!datos.v; }); return responder(); }
      if (d === 'entregar') {
        const enlace = url(datos.enlace);
        if (datos.enlace && !enlace) no(400, 'El enlace no parece válido');
        const arch = datos.archivo ? await guardar(al, datos.archivo, datos.nombre) : null;
        if (!arch && !enlace && !str(datos.aprendizaje)) no(400, 'Sube un archivo, pega un enlace o cuéntame qué aprendiste');
        await f((x) => {
          const t = de(x);
          t.estado = 'entregada'; t.pasos.forEach((p) => { p.done = true; });
          t.entrega = { archivo: arch || t.entrega?.archivo || null, enlace, aprendizaje: str(datos.aprendizaje, 1500), at: iso() };
          if (arch) x.archivos.unshift({ ...arch, origen: t.titulo });
        });
        return responder();
      }
      if (d === 'plan' && !datos.aplicar) return json(D.planAjustado(al, c));
      if (d === 'plan') {
        await f((x) => {
          const t = de(x);
          const p = D.planAjustado(x, c);
          t.fecha = p.primera.fecha;
          if (p.partes) {
            const listos = t.pasos.filter((q) => q.done);
            const resto = D.tareaDesde({ ...t, pasos: p.segunda.pasos, min: t.minCorta }, { fecha: p.segunda.fecha, origen: 'ajuste' });
            t.corto = true; t.tituloLargo ||= t.titulo;
            t.titulo = p.primera.titulo; t.pasos = [...listos, ...p.primera.pasos]; t.min = t.minCorta;
            if (resto.pasos.length) x.tareas.push(resto);
          }
          for (const q of p.pasan) x.tareas.find((y) => y.id === q.id).fecha = q.nueva;
          x.trabas.unshift({ id: id('r_'), tareaId: c, tarea: t.tituloLargo || t.titulo, etapa: t.etapa, motivo: 'tiempo', tema: '', estado: 'resuelta', mensajes: [{ de: 'app', t: 'Dijo que no tuvo tiempo. La app partió la tarea.', at: iso() }], at: iso(), cambio: 'La tarea se partió en dos' });
        });
        return responder();
      }
    }

    // ----- Trabas -----
    if (b === 'traba' && !c) {
      const texto = str(datos.texto, 2000);
      if (texto.length < 5) no(400, 'Cuéntame un poco más para poder ayudarte');
      const t = al.tareas.find((x) => x.id === datos.tareaId);
      const arch = datos.archivo ? await guardar(al, datos.archivo, datos.nombre) : null;
      const tr = {
        id: id('r_'), tareaId: t?.id || null, tarea: t?.titulo || '', etapa: t?.etapa || al.etapaActual, motivo: datos.motivo in MOTIVOS ? datos.motivo : 'entiendo', tema: '',
        estado: 'abierta', mensajes: [{ de: 'alumno', t: texto, archivo: arch, at: iso() }], at: iso(), vence: D.masHabiles(ahora(), aj.plazoDias), cambio: '',
      };
      await f((x) => { x.trabas.unshift(tr); if (arch) x.archivos.unshift({ ...arch, origen: 'Me trabé' }); });
      await avisarSamuel(aj.avisar.ayuda, `${al.nombre} pidió ayuda`, [`«${texto.slice(0, 400)}»`, `Eligió: ${MOTIVOS[tr.motivo]}. Tu plazo vence el ${D.cuando(`${D.co(Date.parse(tr.vence)).fecha}T${D.co(Date.parse(tr.vence)).hora}`)}.`], `/panel/traba/${al.id}/${tr.id}`);
      return responder({ traba: tr.id });
    }
    if (b === 'traba' && c) {
      const t0 = al.trabas.find((x) => x.id === c) || no(404, 'No encontré esa traba');
      const texto = str(datos.texto, 2000);
      await f((x) => {
        const t = x.trabas.find((y) => y.id === t0.id);
        if (d === 'resuelta') t.estado = 'resuelta';
        else if (d === 'sesion') { t.enSesion = true; if (t.estado === 'abierta') t.vence = null; } else if (texto) {
          t.mensajes.push({ de: 'alumno', t: texto, at: iso() });
          t.estado = 'abierta'; t.vence = D.masHabiles(ahora(), aj.plazoDias);
        }
      });
      if (!d && texto) await avisarSamuel(aj.avisar.ayuda, `${al.nombre} volvió a escribir`, [`«${texto.slice(0, 400)}»`], `/panel/traba/${al.id}/${c}`);
      return responder();
    }

    // ----- Archivos -----
    if (b === 'archivo') {
      if (d === 'quitar') {
        const x0 = al.archivos.find((x) => x.id === c) || no(404, 'No encontré ese archivo');
        if (al.tareas.some((t) => t.entrega?.archivo?.id === c)) no(400, 'Este archivo es parte de una entrega');
        await f((x) => { x.archivos = x.archivos.filter((y) => y.id !== c); });
        await del(ARCHIVOS, `${al.id}/${x0.key}`);
        return responder();
      }
      const arch = await guardar(al, datos.archivo, datos.nombre);
      await f((x) => { x.archivos.unshift({ ...arch, origen: 'Subido por ti' }); });
      return responder();
    }

    // ----- Sesiones -----
    if (b === 'sesion') {
      const mia = c && ses.find((x) => x.id === c && x.alumno === al.id && x.estado === 'agendada');
      if (c && !mia) no(404, 'No encontré esa sesión');
      if (d === 'preparar') {
        const arch = datos.archivo ? await guardar(al, datos.archivo, datos.nombre) : null;
        ses = await D.cambiarSesiones((l) => {
          const x = l.find((y) => y.id === c);
          x.prep = { tema: str(datos.tema, 1500), enlace: url(datos.enlace), archivo: arch || x.prep?.archivo || null, at: iso() };
        });
        await f((x) => { if (arch) x.archivos.unshift({ ...arch, origen: 'Para la sesión' }); });
        return responder();
      }
      if (d === 'cancelar') {
        if (D.msDe(mia.ini) < ahora()) no(400, 'Esa sesión ya empezó');
        ses = await D.cambiarSesiones((l) => { const x = l.find((y) => y.id === c); x.estado = 'cancelada'; x.motivo = str(datos.motivo, 400); });
        await f(() => {});
        await Promise.all([C.intentar(() => C.correoSesion(al, mia, 'cancelada', resp)), avisarSamuel(true, `${al.nombre} canceló su sesión`, [D.cuando(mia.ini), ...(datos.motivo ? [`«${str(datos.motivo, 400)}»`] : [])], '/panel/agenda')]);
        return responder();
      }
      const min = [30, 60, 90, 120].includes(Number(datos.min)) ? Number(datos.min) : 60;
      const ini = String(datos.ini || '');
      if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(ini)) no(400, 'Elige día y hora');
      if (mia && D.msDe(mia.ini) < ahora()) no(400, 'Esa sesión ya empezó');
      const nueva = { id: id('s_'), alumno: al.id, nombre: al.nombre, ini, min, estado: 'agendada', prep: null, resumen: null, avisos: {}, creada: iso() };
      ses = await D.cambiarSesiones((l) => {
        // Se vuelve a revisar con la lista más reciente: otra persona pudo tomar el espacio
        const libres = D.espacios({ al, sesiones: l, aj, min, moviendo: c || null });
        if (!libres[ini.slice(0, 10)]?.includes(ini.slice(11))) no(409, 'Ese espacio ya no está disponible. Elige otro.');
        if (c) { const x = l.find((y) => y.id === c); x.ini = ini; x.min = min; x.avisos = {}; x.motivo = str(datos.motivo, 400); } else l.push(nueva);
      });
      await f((x) => { x.arranque.hecho = true; });
      const q = ses.find((x) => x.id === (c || nueva.id));
      await Promise.all([C.intentar(() => C.correoSesion(al, q, c ? 'movida' : 'agendada', resp)), avisarSamuel(true, `${al.nombre} ${c ? 'movió' : 'agendó'} una sesión`, [`${D.cuando(ini)}. ${D.duracion(min)}.`], '/panel/agenda')]);
      return responder({ sesion: q.id });
    }

    if (b === 'salir') {
      const hasta = D.ultimoCiclo(al).hasta;
      await f((x) => { x.salida = datos.seguir ? null : { motivo: str(datos.motivo, 120), nota: str(datos.nota, 1000), at: iso(), hasta }; });
      if (!datos.seguir) await avisarSamuel(true, `${al.nombre} termina su mentoría`, [`Motivo: ${str(datos.motivo, 120) || 'no lo dijo'}.`, `Su acceso sigue hasta el ${D.fechaCorta(hasta)}.`], `/panel/alumno/${al.id}`);
      return responder();
    }
    no(404, 'Ruta no encontrada');
  }

  // ==================== PANEL ====================
  if (a !== 'panel') no(404, 'Ruta no encontrada');
  if (auth.role !== 'admin') no(403, 'Solo para administradores');

  const todo = async () => {
    const [als, ses, pls, ideas, resps] = await Promise.all([D.listaAlumnos(), D.getSesiones(), D.getPlantillas(), getJSON(DB, 'ideas'), getJSON(DB, 'respuestas')]);
    const m = await D.getAjustes();
    return {
      hoy: hoy(), hora: D.co().hora, prueba: pruebas(), ajustes: m, plantillas: pls, etapas: D.ETAPAS, caminos: CAMINOS, motivos: MOTIVOS, ideas: ideas?.lista || [], respuestas: resps?.lista || [],
      sesiones: ses.sort((x, y) => x.ini.localeCompare(y.ini)), breb: { llave: s.brebKey, titular: s.brebHolder },
      alumnos: als.map(({ invitacion, enviados, ...al }) => ({
        ...al, invitacionVigente: !!invitacion, semaforo: D.semaforo(al, m), acceso: D.accesoDe(al, m), cupo: D.ocupaCupo(al, m), horas: D.horasDe(al, ses, m), hasta: D.ultimoCiclo(al).hasta,
        semanas: [...al.semanas].sort((x, y) => x.ini.localeCompare(y.ini)).map((w) => D.numeros(w, al.negocio)), freno: al.partida ? D.frenoDe(al.partida) : null, caminoTexto: CAMINOS[al.arranque.camino] || '',
      })).sort((x, y) => y.creado.localeCompare(x.creado)),
    };
  };
  if (GET && !b) return json(await todo());
  if (GET && b === 'correos') {
    const l = await listJSON('correos');
    return json(l.sort((x, y) => y.at.localeCompare(x.at)).slice(0, 80));
  }
  if (GET && b === 'copia') {
    const datos = { fecha: iso(), alumnos: await D.listaAlumnos(), sesiones: await D.getSesiones(), ajustes: aj, plantillas: await D.getPlantillas() };
    datos.alumnos.forEach((x) => { delete x.invitacion; });
    return json(datos);
  }
  if (GET && b === 'reporte' && c) {
    const al = (await D.getAlumno(c)) || no(404, 'Alumno no encontrado');
    return pdf(await reportePDF(al, await D.getSesiones()));
  }
  if (!POST) no(404, 'Ruta no encontrada');
  const datos = await body();
  const ok = async (extra = {}) => json({ ...(await todo()), ...extra });

  const invitar = async (al) => {
    const token = crypto.randomBytes(32).toString('base64url');
    await putJSON(DB, `invitacion/${sello(token)}`, { id: al.id, vence: ahora() + 7 * 864e5 });
    await D.cambiar(al.id, (x) => { x.invitacion = sello(token); });
    return C.intentar(() => C.correoInvitacion(al, token, resp));
  };

  const cerrar = async (al, d) => {
    const hasta = d.ahora ? hoy() : D.ultimoCiclo(al).hasta;
    const cerrado = await D.cambiar(al.id, (x) => {
      x.estado = 'cerrado';
      x.cierre = { logro: str(d.logro, 2000), sigue: str(d.sigue, 3000).split('\n').map((l) => l.replace(/^\s*(\d+[.)]|-)\s*/, '').trim()).filter(Boolean).slice(0, 8), incluye: { partida: true, numeros: true, acuerdos: true, notas: false, ...(d.incluye || {}) }, at: iso(), hasta };
      D.avisar(x, 'file', 'Tu reporte está listo', 'Descárgalo cuando quieras', '/mentoria/reporte');
    });
    if (d.correo === false) return null;
    const bytes = await reportePDF(cerrado, await D.getSesiones());
    return C.intentar(() => C.correoReporte(cerrado, bytes, true, resp));
  };

  if (b === 'invitar') {
    const nombre = str(datos.nombre, 80);
    const email = str(datos.email, 120).toLowerCase();
    if (!nombre) no(400, 'Escribe el nombre');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) no(400, 'El correo no parece válido');
    if (email === adminCredentials().email) no(400, 'Ese es tu correo de administrador. Usa otro para el alumno.');
    if (await D.idPorCorreo(email)) no(409, 'Ese correo ya tiene mentoría. Búscalo en Alumnos.');
    const als = await D.listaAlumnos();
    if (als.filter((x) => D.ocupaCupo(x, aj)).length >= aj.cupos) no(409, `Los ${aj.cupos} cupos están ocupados`);
    const al = D.nuevoAlumno({ nombre, email, whatsapp: str(datos.whatsapp, 30), desde: D.esFecha(datos.desde) ? datos.desde : hoy(), tipo: ['cop', 'usd', 'cortesia'].includes(datos.pago) ? datos.pago : 'cop', aj });
    await D.crearAlumno(al);
    return ok({ nuevo: al.id, correo: await invitar(al) });
  }

  // Cambia a una persona entre solo cursos, Basic y mentoría (Admin > Usuarios)
  if (b === 'plan') {
    const { plan } = datos;
    const email = str(datos.email, 120).toLowerCase();
    if (!['cursos', 'basic', 'mentoria'].includes(plan)) no(400, 'Elige un plan');
    const user = await getUser(email);
    const i = await D.idPorCorreo(email);
    let al = i && await D.getAlumno(i);
    if (!user && !al) no(404, 'Usuario no encontrado');
    const acceso = al ? D.accesoDe(al, aj) : null;

    if (plan === 'mentoria') {
      const tipo = ['cop', 'usd', 'cortesia'].includes(datos.pago) ? datos.pago : no(400, 'Elige cómo pagó');
      const nombre = user?.name || al?.nombre;
      if (al && acceso === 'activo' && (al.estado === 'cerrado' || al.salida)) {
        // Sigue dentro del mes que ya pagó: se reabre sin cobrar otra vez
        await D.cambiar(al.id, (x) => { x.estado = 'activo'; x.cierre = null; x.salida = null; });
        return json({ hecho: 'reabierta' });
      }
      if (al && D.ocupaCupo(al, aj)) no(409, 'Esta persona ya está en la mentoría');
      if ((await D.listaAlumnos()).filter((x) => D.ocupaCupo(x, aj)).length >= aj.cupos) no(409, `Los ${aj.cupos} cupos están ocupados. Libera uno o amplíalos en Ajustes de la mentoría.`);
      const nuevo = D.nuevoAlumno({ nombre, email, whatsapp: str(user?.phone, 30), desde: hoy(), tipo, aj });
      if (al?.activado) {
        al = await D.cambiar(al.id, (x) => {
          const u = D.ultimoCiclo(x);
          const desde = u.hasta > hoy() ? u.hasta : hoy();
          x.ciclos.push({ desde, hasta: D.masMeses(desde, 1) });
          x.pagos.push({ ...nuevo.pagos[0], ciclo: x.ciclos.length });
          x.estado = 'activo'; x.salida = null; x.cierre = null; x.actividad = iso();
          D.avisar(x, 'card', 'Tu mentoría está activa de nuevo', `Tienes ${aj.horas} horas nuevas para agendar`, '/mentoria/sesiones');
        });
        return json({ hecho: 'activada', correo: await C.intentar(() => C.correoPago(al, true, '', D.ultimoCiclo(al).hasta, resp)) });
      }
      if (al) al = await D.cambiar(al.id, (x) => { x.estado = 'invitado'; x.cierre = null; x.ciclos = nuevo.ciclos; x.pagos = nuevo.pagos; });
      else al = await D.crearAlumno(nuevo);
      return json({ hecho: 'invitada', correo: await invitar(al) });
    }

    if (plan === 'basic' && !user) no(400, 'Esta persona todavía no tiene cuenta en la Academy. Pídele que se registre y luego dale Basic.');
    let correo;
    if (al && !al.activado) {
      if (al.estado !== 'cerrado') {
        if (al.invitacion) await del(DB, `invitacion/${al.invitacion}`);
        await D.cambiar(al.id, (x) => { x.estado = 'cerrado'; x.invitacion = null; x.cierre = { logro: '', sigue: [], incluye: {}, at: iso(), hasta: hoy() }; });
      }
    } else if (al && acceso !== 'cerrado') correo = await cerrar(al, { ahora: datos.cuando !== 'fin', correo: !!datos.reporte });
    if (user) {
      if (plan === 'basic') darBasic(user); else user.subscription = null;
      await saveUser(user);
    }
    return json({ hecho: plan, correo });
  }

  if (b === 'ajustes') {
    const n = (k, max) => (datos[k] === undefined ? aj[k] : num(datos[k], max));
    const hora = (v) => /^([01]\d|2[0-4]):[0-5]\d$/.test(v || '');
    const nuevo = {
      ...aj, precio: n('precio'), usd: n('usd', 1e6), horas: Math.max(1, n('horas', 40)), cupos: Math.max(1, n('cupos', 200)),
      amarillo: Math.max(1, n('amarillo', 90)), rojo: Math.max(2, n('rojo', 180)), plazoDias: Math.max(1, n('plazoDias', 15)), gracia: n('gracia', 30),
      descanso: n('descanso', 240), minimo: n('minimo', 720), acumulan: datos.acumulan === undefined ? aj.acumulan : !!datos.acumulan,
      videollamada: datos.videollamada === undefined ? aj.videollamada : url(datos.videollamada),
      textoLegal: datos.textoLegal === undefined ? aj.textoLegal : str(datos.textoLegal, 30000),
      meses: datos.meses === undefined ? aj.meses : num(datos.meses, 240) || null,
      avisar: Object.fromEntries(Object.keys(aj.avisar).map((k) => [k, datos.avisar?.[k] === undefined ? aj.avisar[k] : !!datos.avisar[k]])),
      disponibilidad: Array.isArray(datos.disponibilidad) ? datos.disponibilidad.map((x) => ({ dia: Number(x.dia), desde: x.desde, hasta: x.hasta })).slice(0, 30) : aj.disponibilidad,
      bloqueos: Array.isArray(datos.bloqueos) ? [...new Set(datos.bloqueos.filter(D.esFecha))].sort().slice(-200) : aj.bloqueos,
    };
    if (nuevo.rojo <= nuevo.amarillo) no(400, 'El rojo debe tener más días que el amarillo');
    if (nuevo.disponibilidad.some((x) => !(x.dia >= 0 && x.dia <= 6) || !hora(x.desde) || !hora(x.hasta) || x.desde >= x.hasta)) no(400, 'Revisa los horarios: la hora de inicio va antes que la de cierre');
    await putJSON(DB, 'ajustes', nuevo);
    return ok();
  }

  if (b === 'plantilla') {
    await mutate(DB, 'plantillas', (p) => {
      if (datos.quitar) p.lista = p.lista.filter((x) => x.id !== datos.quitar);
      else {
        const t = D.tareaDesde(datos, { fecha: hoy() });
        if (!t.titulo) no(400, 'Escribe el título');
        const limpia = {
          id: datos.id || id('k_'), etapa: t.etapa, caminos: (datos.caminos || []).filter((x) => x in CAMINOS), min: t.min, minCorta: t.minCorta, titulo: t.titulo, porque: t.porque,
          pasos: t.pasos.map((x) => x.t), cierre: t.cierre, corta: t.corta, ejemplo: t.ejemplo, recursos: (datos.recursos || []).map((r) => ({ titulo: str(r.titulo, 120), url: url(r.url) })).filter((r) => r.titulo && r.url).slice(0, 10),
        };
        const i = p.lista.findIndex((x) => x.id === limpia.id);
        if (i >= 0) p.lista[i] = limpia; else p.lista.push(limpia);
      }
    }, { lista: PLANTILLAS });
    return ok();
  }
  if (b === 'idea') {
    await mutate(DB, 'ideas', (p) => { if (datos.quitar) p.lista = p.lista.filter((x) => x.id !== datos.quitar); else p.lista.unshift({ id: id('i_'), t: str(datos.t, 600), motivo: str(datos.motivo, 80), at: iso() }); }, { lista: [] });
    if (datos.trabaId) await D.cambiar(datos.alumno, (x) => { const t = x.trabas.find((y) => y.id === datos.trabaId); if (!x.permisos.trabas) no(403, 'No dio permiso para usar sus trabas'); if (t) t.idea = true; });
    return ok();
  }
  if (b === 'reloj') { const r = await tic(getSettings, { forzar: !!datos.forzar && pruebas() }); return ok({ reloj: r }); }
  if (b === 'prueba') {
    if (!pruebas()) no(403, 'Los alumnos ficticios solo existen en la versión de prueba');
    await alumnosDePrueba({ getUser, saveUser, newUser, aj });
    return ok();
  }

  // Entrar como un alumno ficticio para recorrer su app. En vivo no existe.
  if (b === 'entrar') {
    if (!pruebas()) no(403, 'Solo existe en la versión de prueba');
    const al = await D.getAlumno(datos.alumno);
    if (!al || !/@ejemplo\.com$/.test(al.email)) no(400, 'Solo sirve para alumnos ficticios');
    return json({ token: signToken({ sub: al.email, role: 'user' }) });
  }

  // ----- Sesiones desde el panel -----
  if (b === 'sesion') {
    let nuevo = null;
    const al = await D.getAlumno(c ? (await D.getSesiones()).find((x) => x.id === c)?.alumno : datos.alumno);
    if (!al) no(404, 'Alumno no encontrado');
    const valida = (v) => /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v || '') || no(400, 'Elige fecha y hora');
    if (!c) {
      valida(datos.ini);
      nuevo = { id: id('s_'), alumno: al.id, nombre: al.nombre, ini: datos.ini, min: Math.min(480, Math.max(15, num(datos.min) || 60)), estado: 'agendada', prep: null, resumen: null, avisos: {}, creada: iso() };
      await D.cambiarSesiones((l) => { l.push(nuevo); });
      await C.intentar(() => C.correoSesion(al, nuevo, 'agendada', resp));
      return ok({ sesion: nuevo.id });
    }
    if (d === 'mover' || d === 'cancelar') {
      if (d === 'mover') valida(datos.ini);
      const l = await D.cambiarSesiones((x) => { const q = x.find((y) => y.id === c); if (d === 'cancelar') q.estado = 'cancelada'; else { q.ini = datos.ini; q.min = num(datos.min) || q.min; q.avisos = {}; } });
      const q = l.find((x) => x.id === c);
      await D.cambiar(al.id, (x) => D.avisar(x, 'cal', d === 'mover' ? 'Tu sesión cambió de fecha' : 'Tu sesión fue cancelada', D.cuando(q.ini), '/mentoria/sesiones'));
      await C.intentar(() => C.correoSesion(al, q, d === 'mover' ? 'movida' : 'cancelada', resp));
      return ok();
    }
    if (d === 'notas') { await D.cambiarSesiones((l) => { l.find((y) => y.id === c).notas = str(datos.notas, 6000); }); return ok(); }
    if (d === 'registrar') {
      const r = {
        decision: str(datos.decision, 1500), apagar: str(datos.apagar, 300), mantener: str(datos.mantener, 300), escalar: str(datos.escalar, 300),
        acuerdos: (datos.acuerdos || []).map((x) => ({ t: str(x.t, 200), quien: x.quien === 'samuel' ? 'samuel' : 'alumno', fecha: D.esFecha(x.fecha) ? x.fecha : '' })).filter((x) => x.t).slice(0, 15),
        min: Math.min(480, Math.max(0, Math.round((Number(String(datos.horas).replace(',', '.')) || 0) * 60))), meta: str(datos.meta, 300), metaTotal: num(datos.metaTotal, 1e9), grabacion: url(datos.grabacion), nota: str(datos.nota, 3000),
      };
      if (!datos.publicar) { await D.cambiarSesiones((l) => { l.find((y) => y.id === c).borrador = r; }); return ok(); }
      if (!r.decision) no(400, 'Escribe la decisión principal antes de publicar');
      if (r.grabacion && !al.permisos.grabar) no(400, `${al.nombre} no autorizó grabar. Quita el enlace o pídele que lo active en sus permisos.`);
      let primera = false;
      const l = await D.cambiarSesiones((x) => {
        const q = x.find((y) => y.id === c);
        primera = !q.resumen;
        q.resumen = { ...r, at: iso() }; q.borrador = null; q.estado = 'hecha';
        if (datos.descontar !== false && r.min) q.min = r.min;
      });
      const q = l.find((x) => x.id === c);
      await D.cambiar(al.id, (x) => {
        if (primera && datos.crear !== false) {
          for (const u of r.acuerdos.filter((y) => y.quien === 'alumno')) x.tareas.push(D.tareaDesde({ titulo: u.t, etapa: x.etapaActual, porque: 'Lo acordamos en la sesión.', min: 45, cierre: 'Está hecho y me cuentas cómo te fue.' }, { fecha: u.fecha || D.sumar(hoy(), 3), origen: 'sesion' }));
        }
        if (r.meta) x.meta = { texto: r.meta, actual: r.meta === x.meta?.texto ? x.meta.actual : 0, total: r.metaTotal };
        D.avisar(x, 'file', 'Resumen de la sesión listo', D.fechaCorta(q.ini.slice(0, 10)), `/mentoria/sesiones/${c}`);
      });
      if (datos.correo !== false) await C.intentar(() => C.correoResumen(al, q, resp));
      return ok();
    }
  }

  // ----- Ficha de un alumno -----
  if (b === 'alumno' && c && d) {
    let al = (await D.getAlumno(c)) || no(404, 'Alumno no encontrado');
    const f = async (fn) => { al = await D.cambiar(c, fn); };
    const tarea = (x) => x.tareas.find((t) => t.id === datos.tareaId) || no(404, 'No encontré esa tarea');

    if (d === 'invitacion') { if (al.estado !== 'invitado') no(400, 'Ya activó su cuenta'); return ok({ correo: await invitar(al) }); }
    if (d === 'recordar') { return ok({ correo: await C.intentar(() => C.correoAgendar(al, resp)) }); }
    if (d === 'notas') { await f((x) => { x.notas = str(datos.notas, 8000); }); return ok(); }
    if (d === 'partida') { await f((x) => { x.partida = D.calcularPartida({ puntajes: datos.puntajes || {} }); }); return ok(); }
    if (d === 'tarea') {
      const p = datos.plantilla ? (await D.getPlantillas()).find((x) => x.id === datos.plantilla) : null;
      const t = D.tareaDesde({ ...(p || {}), ...datos.tarea }, { fecha: datos.fecha });
      if (!t.titulo) no(400, 'Escribe el título de la tarea');
      await f((x) => { x.tareas.push(t); if (al.estado === 'activo') D.avisar(x, 'route', 'Tienes una tarea nueva', t.titulo, `/mentoria/tarea/${t.id}`); });
      return ok();
    }
    if (d === 'editar-tarea') {
      await f((x) => {
        const t = tarea(x);
        const n = D.tareaDesde({ ...t, ...datos.tarea }, { fecha: datos.tarea?.fecha || t.fecha });
        for (const k of ['titulo', 'porque', 'pasos', 'cierre', 'etapa', 'min', 'minCorta', 'corta', 'fecha', 'ejemplo']) t[k] = n[k];
      });
      return ok();
    }
    if (d === 'quitar-tarea') { await f((x) => { tarea(x); x.tareas = x.tareas.filter((t) => t.id !== datos.tareaId); }); return ok(); }
    if (d === 'revisar') {
      await f((x) => {
        const t = tarea(x);
        t.estado = datos.ok ? 'revisada' : 'ajuste'; t.comentario = str(datos.comentario, 1500);
        if (!datos.ok) t.fecha = t.fecha < hoy() ? hoy() : t.fecha;
        D.avisar(x, 'check', datos.ok ? 'Samuel revisó tu entrega' : 'Samuel te pidió un ajuste', t.comentario || t.titulo, `/mentoria/tarea/${t.id}`);
      });
      return ok();
    }
    if (d === 'meta') { await f((x) => { const t = str(datos.texto, 300); x.meta = t ? { texto: t, actual: num(datos.actual, 1e9), total: num(datos.total, 1e9) } : null; }); return ok(); }
    if (d === 'etapa') {
      const n = D.ETAPAS.find((e) => e.n === datos.n) || no(400, 'Etapa inválida');
      await f((x) => {
        const e = (x.etapas[n.n] ||= {});
        if (datos.cierre !== undefined) e.cierre = str(datos.cierre, 400);
        if (datos.total !== undefined) { e.total = num(datos.total, 1e6); e.actual = num(datos.actual, 1e6); }
        if (datos.accion === 'cerrar') {
          e.cerrada = hoy();
          const sig = D.ETAPAS.find((y) => y.n > n.n && !x.etapas[y.n]?.cerrada);
          if (x.etapaActual === n.n && sig) x.etapaActual = sig.n;
          D.avisar(x, 'route', `Cerraste la etapa ${n.n}, ${n.nombre}`, sig ? `Sigue ${sig.nombre}` : 'Completaste la ruta', '/mentoria/ruta');
        }
        if (datos.accion === 'abrir') { e.cerrada = null; x.etapaActual = n.n; }
        if (datos.accion === 'actual') x.etapaActual = n.n;
      });
      return ok();
    }
    if (d === 'responder') {
      const texto = str(datos.texto, 3000);
      if (!texto) no(400, 'Escribe tu respuesta');
      let tr;
      await f((x) => {
        tr = x.trabas.find((y) => y.id === datos.trabaId) || no(404, 'No encontré esa traba');
        tr.mensajes.push({ de: 'samuel', t: texto, at: iso() });
        tr.estado = 'respondida'; tr.vence = null; if (datos.tema) tr.tema = str(datos.tema, 80);
        const t = x.tareas.find((y) => y.id === tr.tareaId);
        const p = datos.plan || {};
        if (p.tipo === 'cambiar' && str(p.titulo)) {
          const nueva = D.tareaDesde({ titulo: p.titulo, min: p.min || 45, etapa: tr.etapa, porque: 'La cambiamos por lo que me contaste.', cierre: p.cierre, pasos: p.pasos }, { fecha: p.fecha || hoy(), origen: 'ajuste' });
          if (t) x.tareas = x.tareas.filter((y) => y.id !== t.id);
          x.tareas.push(nueva); tr.cambio = `Cambié la tarea por: ${nueva.titulo}`; tr.tareaId = nueva.id;
        } else if (p.tipo === 'mover' && t && D.esFecha(p.fecha)) { t.fecha = p.fecha; tr.cambio = `Moví la tarea al ${D.fechaLarga(p.fecha)}`; } else if (p.tipo === 'paso' && t && str(p.paso)) { t.pasos.push({ t: str(p.paso, 240), done: false }); tr.cambio = 'Agregué un paso a tu tarea'; } else if (p.tipo === 'sesion') { tr.enSesion = true; tr.cambio = 'Lo vemos en la próxima sesión'; }
        D.avisar(x, 'msg', 'Samuel respondió tu traba', `«${texto.slice(0, 90)}${texto.length > 90 ? '…' : ''}»`, `/mentoria/traba/${tr.id}`);
      });
      if (datos.guardar) await mutate(DB, 'respuestas', (p) => { p.lista.unshift({ id: id('q_'), motivo: tr.motivo, tema: tr.tema, t: texto, at: iso() }); p.lista = p.lista.slice(0, 100); }, { lista: [] });
      if (al.prefs.respuesta) await C.intentar(() => C.correoRespuesta(al, tr, resp));
      return ok();
    }
    if (d === 'lectura') { await f((x) => { x.lecturas.unshift({ id: id('l_'), t: str(datos.t, 2000), at: iso() }); D.avisar(x, 'bars', 'Samuel leyó tus números', str(datos.t, 90), '/mentoria/numeros/historial'); }); return ok(); }
    if (d === 'recurso') {
      await f((x) => {
        if (datos.quitar) x.recursos = x.recursos.filter((r) => r.id !== datos.quitar);
        else {
          const r = { id: id('e_'), titulo: str(datos.titulo, 120), sub: str(datos.sub, 160), url: url(datos.url), texto: str(datos.texto, 4000), at: iso() };
          if (!r.titulo || (!r.url && !r.texto)) no(400, 'Pon un título y un enlace o un texto');
          x.recursos.unshift(r); D.avisar(x, 'file', 'Samuel te dejó un recurso', r.titulo, '/mentoria/recursos');
        }
      });
      return ok();
    }
    if (d === 'pago') {
      let hasta;
      const vuelve = !D.ocupaCupo(al, aj);
      if (datos.ok && vuelve && (await D.listaAlumnos()).filter((x) => D.ocupaCupo(x, aj)).length >= aj.cupos) no(409, 'Los cupos están ocupados. Libera uno o amplíalos en Ajustes.');
      await f((x) => {
        let p = x.pagos.find((y) => y.id === datos.pagoId);
        if (datos.manual) { p = { id: id('p_'), tipo: datos.manual, monto: datos.manual === 'cop' ? aj.precio : datos.manual === 'usd' ? aj.usd : 0, moneda: datos.manual === 'usd' ? 'USD' : 'COP', estado: 'revision', at: iso(), ciclo: x.ciclos.length + 1 }; x.pagos.push(p); }
        if (p?.estado !== 'revision') no(400, 'Ese pago ya fue revisado');
        p.estado = datos.ok ? 'confirmado' : 'rechazado'; p.revisado = iso(); p.nota = str(datos.nota, 300);
        if (datos.ok) {
          const u = D.ultimoCiclo(x);
          const desde = u.hasta > hoy() || D.accesoDe(al, aj) === 'gracia' ? u.hasta : hoy();
          x.ciclos.push({ desde, hasta: D.masMeses(desde, 1) });
          x.estado = x.activado ? 'activo' : 'invitado'; x.salida = null; x.cierre = null;
          if (p.meta) x.meta = { texto: p.meta, actual: 0, total: 0 };
          x.actividad = x.actividad && !vuelve ? x.actividad : iso();
        }
        hasta = D.ultimoCiclo(x).hasta;
        D.avisar(x, 'card', datos.ok ? 'Tu pago está confirmado' : 'No pude confirmar tu pago', datos.ok ? `Tienes ${aj.horas} horas nuevas para agendar` : p.nota || 'Sube otro comprobante', datos.ok ? '/mentoria/sesiones' : '/mentoria/renovar');
      });
      await C.intentar(() => C.correoPago(al, !!datos.ok, str(datos.nota, 300), hasta, resp));
      return ok();
    }
    if (d === 'cerrar') return ok({ correo: await cerrar(al, datos) });
    if (d === 'reabrir') { await f((x) => { x.estado = x.activado ? 'activo' : 'invitado'; x.cierre = null; x.salida = null; }); return ok(); }
    if (d === 'borrar') {
      if (str(datos.confirmar) !== al.nombre) no(400, 'Escribe el nombre completo para confirmar');
      const st = await store(ARCHIVOS);
      const { blobs } = await st.list({ prefix: `${al.id}/` });
      await Promise.all(blobs.map((x) => st.delete(x.key)));
      await D.cambiarSesiones((l) => { for (let i = l.length - 1; i >= 0; i--) if (l[i].alumno === al.id) l.splice(i, 1); });
      await D.borrarAlumno(al);
      return ok();
    }
  }
  no(404, 'Ruta no encontrada');
}
