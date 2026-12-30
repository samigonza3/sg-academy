// Lo que pasa solo, cada hora: recordatorios, semáforo, renovaciones y copia diaria.
// Cada aviso deja una marca, así que correr dos veces la misma hora no repite nada.
import { putJSON, store } from '../store.mjs';
import * as D from './datos.mjs';
import * as C from './correos.mjs';

const { ahora } = D;

export async function tic(getSettings, { forzar = false } = {}) {
  const [als, ses, aj, s] = await Promise.all([D.listaAlumnos(), D.getSesiones(), D.getAjustes(), getSettings()]);
  const { fecha, hora, dia } = D.co();
  const h = Number(hora.slice(0, 2));
  const r = s.supportEmail;
  const hecho = [];
  // Marca primero y envía después. Si otra ejecución ya la marcó, no hace nada.
  const unaVez = async (al, clave, aviso, correo) => {
    if (al.enviados?.[clave]) return;
    let mio = false;
    await D.cambiar(al.id, (x) => {
      mio = !x.enviados?.[clave];
      if (!mio) return;
      x.enviados = Object.fromEntries(Object.entries({ ...(x.enviados || {}), [clave]: fecha }).filter(([, f]) => f >= D.sumar(fecha, -70)));
      if (aviso) D.avisar(x, ...aviso);
    });
    if (!mio) return;
    hecho.push(`${al.nombre}: ${clave}`);
    if (correo) await C.intentar(correo);
  };

  await Promise.all(als.filter((al) => al.estado === 'activo').map(async (al) => {
    const acc = D.accesoDe(al, aj);
    const { hasta } = D.ultimoCiclo(al);
    const activo = ['activo', 'gracia'].includes(acc);

    if (activo && (forzar || h === 19)) {
      const t = D.abiertas(al).find((x) => x.fecha <= fecha);
      if (t && al.prefs.tarea) await unaVez(al, `tarea:${fecha}`, null, () => C.correoTarea(al, t, r));
    }
    if (activo && dia === 0 && h >= 17 && al.prefs.numeros && !al.semanas.some((w) => w.ini === D.lunes(fecha))) {
      await unaVez(al, `numeros:${fecha}`, ['bars', 'Falta cargar tus números', 'Son cuatro datos', '/mentoria/numeros/cargar'], () => C.correoNumeros(al, r));
    }
    const faltan = D.entre(fecha, hasta);
    if (activo && !al.salida && h >= 9 && (faltan === 5 || faltan === 1) && !al.pagos.some((p) => p.estado === 'revision')) {
      await unaVez(al, `renovar:${hasta}:${faltan}`, ['card', `Tu mes termina el ${D.fechaCorta(hasta)}`, 'Mira tu antes y después', '/mentoria/cierre'], () => C.correoRenovar(al, hasta, aj, r));
    }
    if (activo && aj.avisar.rojo) {
      const sem = D.semaforo(al, aj);
      if (sem.dias >= aj.rojo) await unaVez(al, `rojo:${al.actividad?.slice(0, 10)}`, null, () => C.correoSamuel(`${al.nombre} lleva ${sem.dias} días sin actividad`, ['Un mensaje corto suele bastar para que vuelva.'], `/panel/alumno/${al.id}`));
    }
    for (const t of al.trabas.filter((x) => x.estado === 'abierta' && x.vence && Date.parse(x.vence) - ahora() < 4 * 36e5)) {
      if (aj.avisar.ayuda) await unaVez(al, `vence:${t.id}:${t.mensajes.length}`, null, () => C.correoSamuel(`Vence tu respuesta a ${al.nombre}`, [`«${t.mensajes[0].t.slice(0, 300)}»`], `/panel/traba/${al.id}/${t.id}`));
    }
    for (const q of ses.filter((x) => x.alumno === al.id && x.estado === 'agendada')) {
      const falta = (D.msDe(q.ini) - ahora()) / 36e5;
      if (falta > 2 && falta <= 24.5) {
        if (al.prefs.sesion) await unaVez(al, `dia:${q.id}:${q.ini}`, ['cal', `Tu sesión es el ${D.cuando(q.ini)}`, q.prep?.tema ? 'Todo listo' : 'Aún no dices qué quieres tratar', `/mentoria/sesiones/${q.id}/preparar`], () => C.correoSesion(al, q, 'dia', r));
        if (aj.avisar.preparar) await unaVez(al, `preparar:${q.id}:${q.ini}`, null, () => C.correoSamuel(`Mañana tienes sesión con ${al.nombre}`, [D.cuando(q.ini), q.prep?.tema ? `Quiere resolver: ${q.prep.tema.slice(0, 300)}` : 'Aún no ha dicho qué quiere tratar.'], `/panel/sesion/${q.id}`));
      }
      if (falta > 0 && falta <= 1.05 && al.prefs.sesion) await unaVez(al, `hora:${q.id}:${q.ini}`, null, () => C.correoSesion(al, q, 'hora', r));
    }
  }));

  // Copia diaria de todas las fichas. Se guardan los últimos 30 días.
  const c = await store('mentoria-copias');
  const { blobs } = await c.list();
  if (!blobs.some((b) => b.key === fecha)) {
    await putJSON('mentoria-copias', fecha, { at: new Date(ahora()).toISOString(), alumnos: als, sesiones: ses, ajustes: aj, plantillas: await D.getPlantillas() });
    await Promise.all(blobs.filter((b) => b.key < D.sumar(fecha, -30)).map((b) => c.delete(b.key)));
    hecho.push('copia diaria');
    // El registro de correos y las invitaciones vencidas no se guardan para siempre
    const cs = await store('correos');
    const lc = (await cs.list()).blobs;
    await Promise.all(lc.filter((b) => Number(b.key.split('-')[0]) < ahora() - 60 * 864e5).slice(0, 200).map((b) => cs.delete(b.key)));
    const m = await store(D.DB);
    for (const b of (await m.list({ prefix: 'invitacion/' })).blobs) {
      const v = await m.get(b.key, { type: 'json' });
      if (!v || v.vence < ahora()) await m.delete(b.key);
    }
  }
  return { hora: `${fecha} ${hora}`, hecho };
}
