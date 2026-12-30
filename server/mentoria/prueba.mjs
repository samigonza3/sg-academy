// Alumnos ficticios. Solo existen en la versión de prueba y en local.
// Personajes inventados. No tienen contraseña conocida: se entra con «Entrar como» desde el panel.
import crypto from 'node:crypto';
import { putJSON } from '../store.mjs';
import { hashPassword, id } from '../auth.mjs';
import * as D from './datos.mjs';
import { PLANTILLAS } from './plantillas.mjs';

const P = (i) => PLANTILLAS.find((x) => x.id === `base-${i}`);

export async function alumnosDePrueba({ getUser, saveUser, newUser, aj }) {
  const f = D.hoy();
  const at = (n, h = '15:00') => new Date(D.msDe(`${D.sumar(f, n)}T${h}`)).toISOString();
  const sesiones = [];
  // Próximo día con esa cuenta, desde pasado mañana
  const prox = (dia) => { let x = D.sumar(f, 2); while (D.diaDe(x) !== dia) x = D.sumar(x, 1); return x; };
  const tarea = (p, fecha, extra = {}) => ({ ...D.tareaDesde(P(p), { fecha }), ...extra });
  const lista = (p, dias, extra = {}) => { const t = tarea(p, D.sumar(f, -dias)); t.pasos.forEach((x) => { x.done = true; }); return { ...t, estado: 'revisada', entrega: { archivo: null, enlace: '', aprendizaje: 'Quedó hecho.', at: at(-dias) }, ...extra }; };
  const cerradas = (n, desde) => Object.fromEntries(D.ETAPAS.slice(0, n).map((e, i) => [e.n, { cerrada: D.sumar(f, -desde + Math.floor((i * (desde - 1)) / n)) }]));
  const base = (d) => { const al = D.nuevoAlumno({ ...d, aj }); al.pagos[0].at = at(-d.dias); Object.assign(al, { estado: 'activo', activado: at(-d.dias), actividad: at(d.ultima ?? 0, '08:00'), permisos: { datos: { at: at(-d.dias), texto: 'prueba' }, trabas: !!d.trabas, grabar: !!d.grabar } }); return al; };

  const n = base({ nombre: 'Natalia Andrea', email: 'natalia@ejemplo.com', desde: D.sumar(f, -46), dias: 46, grabar: true });
  n.ciclos = [{ desde: D.sumar(f, -46), hasta: D.sumar(f, -16) }, { desde: D.sumar(f, -16), hasta: D.sumar(f, 14) }];
  n.pagos.push({ id: id('p_'), tipo: 'cop', monto: aj.precio, moneda: 'COP', estado: 'confirmado', at: at(-16), ciclo: 2 });
  n.arranque = { camino: 'servicio', horas: '6 a 8', hecho: true };
  n.partida = { total: 44, fecha: D.sumar(f, -46), dims: [['experiencia', 'Experiencia comercial', 22], ['tiempo', 'Tiempo disponible', 35], ['herramientas', 'Herramientas', 48], ['capital', 'Capital', 55], ['capacidades', 'Capacidades digitales', 62]].map(([i, a, v]) => ({ id: i, n: a, v })) };
  n.negocio = { vende: 'un paquete mensual de diseños para redes', quien: 'negocios de comida de Manizales', problema: 'publican sin orden', precio: 180000, costo: 20000, limite: '8 clientes al mes', enlace: 'https://ejemplo.com', whatsapp: '' };
  n.meta = { texto: 'Llegar a 6 clientes con tu paquete mensual', actual: 4, total: 6 };
  n.etapas = { ...cerradas(6, 45), '06': { total: 10, actual: 7 } };
  n.etapaActual = '06';
  const cinco = tarea('cinco', f); cinco.pasos[0].done = true; cinco.pasos[1].done = true;
  const conocidos = tarea('referidos', D.sumar(f, -3), { titulo: 'Arma tu lista de 10 conocidos', estado: 'entregada', cierre: 'Tienes 10 nombres con negocio y la última vez que hablaste con cada uno.', entrega: { archivo: null, enlace: 'https://ejemplo.com/lista', aprendizaje: 'Conozco más gente con negocio de la que creía. Tres ya me habían preguntado por diseños.', at: at(-3) } });
  n.tareas = [cinco, { ...tarea('videos', D.sumar(f, 1)), titulo: 'Publica el caso de la panadería', min: 50, etapa: '05' }, tarea('techo', D.sumar(f, 3), { titulo: 'Revisa tu techo con el precio nuevo', min: 15 }), conocidos, lista('oferta', 30), lista('techo', 28), lista('perfil', 22), lista('videos', 10), lista('referidos', 6)];
  n.trabas = [
    { id: id('r_'), tareaId: cinco.id, tarea: cinco.titulo, etapa: '06', motivo: 'entiendo', tema: 'Precio y miedo a cobrar', estado: 'respondida', at: at(-1, '19:40'), vence: null, cambio: 'Agregué un paso a tu tarea', mensajes: [{ de: 'alumno', t: 'Me pidieron precio por hora y no supe qué decir. Tengo miedo de cobrar mucho.', at: at(-1, '19:40') }, { de: 'samuel', t: 'Cobra el paquete, no la hora. Di: «El paquete mensual vale $180.000 y trae 8 diseños». Luego espera su respuesta.', at: at(0, '08:15') }] },
    { id: id('r_'), tareaId: null, tarea: 'Publica 2 videos cortos', etapa: '05', motivo: 'tiempo', tema: '', estado: 'resuelta', at: at(-14), vence: null, cambio: 'La tarea se partió en dos', mensajes: [{ de: 'app', t: 'Dijo que no tuvo tiempo. La app partió la tarea.', at: at(-14) }] },
  ];
  n.checkins = [[-14, 4], [-10, 2], [-7, 3], [-3, 4]].map(([d, e]) => ({ fecha: D.sumar(f, d), energia: e, avance: 'poco', nota: '' }));
  const lu = D.lunes(f);
  n.semanas = [[-28, 0, 0, 0, 40000], [-21, 1, 180000, 20000, 85000], [-14, 1, 180000, 20000, 70000], [-7, 2, 360000, 40000, 90000]].map(([d, v, c, e, p], i) => ({ ini: D.sumar(lu, d), ventas: v, cobrado: c, entregar: e, pauta: p, conversaciones: 2 + i, pidieron: 1 + i }));
  n.lecturas = [{ id: id('l_'), t: 'El anuncio del antes y después trae las ventas. El del precio no trajo ninguna: se apaga.', at: at(-2) }];
  n.recursos = [{ id: id('e_'), titulo: 'Mensaje para abrir conversación', sub: 'Plantilla de texto', url: '', texto: P('cinco').ejemplo.texto, at: at(-5) }];
  n.notas = 'Le cuesta hablar de precio. Se suelta cuando ve ejemplos.';
  n.avisos = [{ id: id('v_'), tipo: 'msg', t: 'Samuel respondió tu traba', s: 'Hoy, 8:15 a. m.', href: `/mentoria/traba/${n.trabas[0].id}`, at: at(0, '08:15'), leido: false }, { id: id('v_'), tipo: 'route', t: 'Cerraste la etapa 05, Contenido', s: 'Sigue Marketing', href: '/mentoria/ruta', at: at(-6), leido: true }];

  const b = base({ nombre: 'Brayan Stiven', email: 'brayan@ejemplo.com', desde: D.sumar(f, -8), dias: 8, ultima: -1, trabas: true });
  b.arranque = { camino: 'digital', horas: '3 a 5', hecho: true };
  b.partida = D.calcularPartida({ puntajes: { experiencia: 40, tiempo: 15, herramientas: 68, capital: 15, capacidades: 50 } });
  b.negocio = { ...b.negocio, vende: 'plantillas de Notion', quien: 'estudiantes que trabajan', problema: 'se les cruzan las entregas', precio: 35000, costo: 3000 };
  b.meta = { texto: 'Vender 10 plantillas', actual: 2, total: 10 };
  b.etapas = cerradas(5, 7); b.etapaActual = '05';
  const pauta = tarea('pauta', D.sumar(f, -1)); pauta.etapa = '05';
  b.tareas = [pauta, tarea('videos', D.sumar(f, 4)), lista('frase', 6), lista('oferta', 5)];
  b.trabas = [{ id: id('r_'), tareaId: pauta.id, tarea: pauta.titulo, etapa: '05', motivo: 'recursos', tema: '', estado: 'abierta', at: at(-1, '18:10'), vence: D.masHabiles(Date.parse(at(-1, '18:10')), aj.plazoDias), cambio: '', mensajes: [{ de: 'alumno', t: 'Me salió un gasto en la casa y no tengo para el anuncio. ¿Paro hasta el otro mes?', at: at(-1, '18:10') }] }];
  b.checkins = [{ fecha: D.sumar(f, -2), energia: 2, avance: 'no', nota: '' }];

  const p = base({ nombre: 'Paola', email: 'paola@ejemplo.com', desde: D.sumar(f, -58), dias: 58, ultima: -6 });
  p.ciclos = [{ desde: D.sumar(f, -58), hasta: D.sumar(f, -28) }, { desde: D.sumar(f, -28), hasta: D.sumar(f, 2) }];
  p.arranque = { camino: 'fisico', horas: '9 a 12', hecho: true };
  p.partida = D.calcularPartida({ puntajes: { experiencia: 90, tiempo: 45, herramientas: 85, capital: 75, capacidades: 60 } });
  p.negocio = { ...p.negocio, vende: 'organizadores para cocina', quien: 'familias en apartamentos pequeños', problema: 'no les cabe nada', precio: 89000, costo: 41000 };
  p.etapas = cerradas(10, 55); p.etapaActual = '10';
  p.tareas = [tarea('escalar', D.sumar(f, -2)), lista('costoentrega', 9)];
  p.semanas = [[-14, 22, 1958000, 902000, 640000], [-7, 19, 1691000, 779000, 980000]].map(([d, v, c, e, q]) => ({ ini: D.sumar(lu, d), ventas: v, cobrado: c, entregar: e, pauta: q, conversaciones: 0, pidieron: 0 }));
  p.pagos.push({ id: id('p_'), tipo: 'cop', monto: aj.precio, moneda: 'COP', estado: 'confirmado', at: at(-28), ciclo: 2 });
  p.pagos.push({ id: id('p_'), tipo: 'cop', monto: aj.precio, moneda: 'COP', estado: 'revision', archivo: null, meta: 'Mantener el costo por venta bajo el techo', at: at(0, '07:20'), ciclo: 3 });

  const ses = (al, ini, min, extra = {}) => sesiones.push({ id: id('s_'), alumno: al.id, nombre: al.nombre, ini, min, estado: 'agendada', prep: null, resumen: null, avisos: {}, creada: at(-10), ...extra });
  const res = (decision, extra = {}) => ({ estado: 'hecha', resumen: { decision, apagar: '', mantener: '', escalar: '', acuerdos: [], min: 120, meta: '', metaTotal: 0, grabacion: '', nota: '', at: at(-10), ...extra } });
  ses(n, `${D.sumar(f, -40)}T09:00`, 120, res('Vender un servicio y dejar listos precio y cliente.'));
  ses(n, `${D.sumar(f, -26)}T09:00`, 120, res('Un paquete mensual de $180.000 con 8 diseños.'));
  ses(n, `${D.sumar(f, -13)}T18:00`, 120, res('Vender un solo paquete mensual de $180.000 con 8 diseños. Los trabajos sueltos se pausan.', { apagar: 'Anuncio del precio por hora', mantener: 'Anuncio del antes y después', acuerdos: [{ t: 'Subir los 3 videos del antes y después', quien: 'alumno', fecha: D.sumar(f, -8) }, { t: 'Revisar el texto del anuncio', quien: 'samuel', fecha: D.sumar(f, -9) }], nota: 'Media página de notas de la sesión.' }));
  ses(n, `${prox(6)}T09:00`, 120, { prep: { tema: 'Subir el precio del paquete sin perder a los cuatro clientes que ya tengo.', enlace: '', archivo: null, at: at(0) } });
  ses(b, `${D.sumar(f, -5)}T19:00`, 60, res('Vender una sola plantilla, la de entregas de la universidad.', { min: 60 }));
  ses(b, `${prox(5)}T19:00`, 60, { prep: { tema: 'Revisar mi página de venta', enlace: '', archivo: null, at: at(0) } });
  ses(p, `${D.sumar(f, -20)}T10:00`, 120, res('Cambiar de transportadora y medir la entrega por ciudad.'));

  // Se reemplazan solo los ficticios: el resto de la versión de prueba queda igual
  const correos = [n, b, p].map((x) => x.email);
  for (const e of correos) { const v = await D.idPorCorreo(e); const al = v && (await D.getAlumno(v)); if (al) await D.borrarAlumno(al); }
  for (const al of [n, b, p]) {
    await D.crearAlumno(al);
    const u = (await getUser(al.email)) || newUser({ email: al.email, name: al.nombre, phone: '', passHash: '' });
    u.passHash = hashPassword(crypto.randomBytes(24).toString('hex'));
    await saveUser(u);
  }
  const vivos = new Set((await D.listaAlumnos()).map((x) => x.id));
  await D.cambiarSesiones((l) => { const q = [...l.filter((x) => vivos.has(x.alumno)), ...sesiones]; l.length = 0; l.push(...q); });
  if (!aj.disponibilidad.length) await putJSON(D.DB, 'ajustes', { ...aj, disponibilidad: [{ dia: 2, desde: '18:00', hasta: '21:00' }, { dia: 5, desde: '18:00', hasta: '21:00' }, { dia: 6, desde: '08:00', hasta: '16:00' }], videollamada: aj.videollamada || 'https://ejemplo.com/videollamada' });
}
