// Correos de la mentoría. Todos llevan un solo botón y ningún dato sensible del negocio.
import { sendMail, appUrl } from '../mail.mjs';
import { adminCredentials } from '../auth.mjs';
import { cuando, duracion, fechaCorta, plata } from './datos.mjs';

const MARCA = 'Mentoría con Samuel González';
const ir = (ruta) => `${appUrl()}/#${ruta}`;
const primero = (al) => al.nombre.split(' ')[0];

// Un correo que falla no puede tumbar lo que la persona estaba guardando
export async function intentar(fn) {
  try { await fn(); return true; } catch (e) { console.error('Correo no enviado:', e.message); return false; }
}
const alumno = (al, replyTo, m) => sendMail({ to: al.email, siteName: MARCA, replyTo, ...m });

export const correoInvitacion = (al, token, r) => alumno(al, r, {
  subject: 'Tu cupo está confirmado',
  lines: [`Hola, ${primero(al)}. Tu cupo en la mentoría está confirmado.`, 'Crea tu contraseña, revisa tu punto de partida y agenda la primera sesión. Toma unos minutos.', 'El enlace vence en 7 días.'],
  button: { label: 'Activar mi cuenta', url: ir(`/mentoria/activar?token=${token}`) },
});
export const correoRespuesta = (al, traba, r) => alumno(al, r, {
  subject: 'Samuel respondió tu traba',
  lines: [`Hola, ${primero(al)}. Ya respondí lo que me preguntaste.`, 'La respuesta y el cambio en tu plan, si lo hubo, están en la app.'],
  button: { label: 'Leer la respuesta', url: ir(`/mentoria/traba/${traba.id}`) },
});
export const correoSesion = (al, s, tipo, r) => alumno(al, r, {
  subject: { agendada: 'Tu sesión quedó agendada', movida: 'Tu sesión cambió de fecha', cancelada: 'Tu sesión fue cancelada', dia: 'Mañana es tu sesión', hora: 'Tu sesión empieza en una hora' }[tipo],
  lines: [`Hola, ${primero(al)}.`, `${cuando(s.ini)}, hora de Colombia. Dura ${duracion(s.min)}.`.replace(/^./, (c) => c.toUpperCase()),
    { cancelada: 'El tiempo volvió a tu saldo del mes. Puedes elegir otra fecha cuando quieras.', hora: 'El enlace de la videollamada se activa 15 minutos antes, dentro de la app.' }[tipo] || (s.prep?.tema ? 'Ya tengo lo que quieres tratar. Si algo cambió, puedes editarlo.' : 'Cuéntame qué quieres resolver, así aprovechamos el tiempo.')],
  button: { label: tipo === 'cancelada' ? 'Elegir otra fecha' : tipo === 'hora' ? 'Entrar a la app' : 'Preparar la sesión', url: ir(tipo === 'cancelada' ? '/mentoria/sesiones' : tipo === 'hora' ? '/mentoria' : `/mentoria/sesiones/${s.id}/preparar`) },
});
export const correoResumen = (al, s, r) => alumno(al, r, {
  subject: 'El resumen de tu sesión está listo',
  lines: [`Hola, ${primero(al)}. Ya puedes ver lo que decidimos y los acuerdos.`, 'Las tareas que salieron de la sesión ya están en tu plan.'],
  button: { label: 'Ver el resumen', url: ir(`/mentoria/sesiones/${s.id}`) },
});
export const correoTarea = (al, t, r) => alumno(al, r, {
  subject: `Para hoy: ${t.titulo}`,
  lines: [`Hola, ${primero(al)}. Esta es tu tarea de hoy: ${t.titulo}.`, `Toma cerca de ${t.min} minutos. Si no tienes tiempo, dilo en la app y la partimos en algo más corto.`],
  button: { label: 'Abrir la tarea', url: ir(`/mentoria/tarea/${t.id}`) },
});
export const correoNumeros = (al, r) => alumno(al, r, {
  subject: 'Carga tus números de la semana',
  lines: [`Hola, ${primero(al)}. Son cuatro datos y toma 5 minutos.`, 'Con ellos decidimos qué mantener y qué apagar.'],
  button: { label: 'Cargar la semana', url: ir('/mentoria/numeros/cargar') },
});
export const correoRenovar = (al, hasta, aj, r) => alumno(al, r, {
  subject: `Tu mes termina el ${fechaCorta(hasta)}`,
  lines: [`Hola, ${primero(al)}. Tu mes de mentoría termina el ${fechaCorta(hasta)}.`, `Si quieres seguir, el valor es ${plata(aj.precio)}. No hay permanencia.`, 'En la app está tu antes y después del mes.'],
  button: { label: 'Ver mi cierre del mes', url: ir('/mentoria/cierre') },
});
export const correoPago = (al, ok, nota, hasta, r) => alumno(al, r, {
  subject: ok ? 'Tu pago está confirmado' : 'No pude confirmar tu pago',
  lines: ok ? [`Hola, ${primero(al)}. Tu mes quedó confirmado hasta el ${fechaCorta(hasta)}.`, 'Ya puedes agendar tus sesiones.'] : [`Hola, ${primero(al)}. Revisé el comprobante y no coincide con el movimiento en mi cuenta.`, ...(nota ? [nota] : []), 'Puedes subir otro o responder a este correo.'],
  button: { label: ok ? 'Agendar mis sesiones' : 'Subir otro comprobante', url: ir(ok ? '/mentoria/sesiones' : '/mentoria/renovar') },
});
export const correoReporte = (al, pdf, cierre, r) => alumno(al, r, {
  subject: cierre ? 'Tu mentoría terminó. Tu reporte queda contigo' : 'Tu reporte de la mentoría',
  lines: cierre ? [`Hola, ${primero(al)}. Gracias por el trabajo de estos meses.`, 'Va adjunto tu reporte: de dónde partiste, tus números, los acuerdos y qué sigue.', 'Si quieres contarme cómo te fue, responde a este correo. Solo publico opiniones con tu permiso.'] : [`Hola, ${primero(al)}. Va adjunto tu reporte con lo que has registrado hasta hoy.`],
  button: { label: 'Abrir la app', url: ir('/mentoria/reporte') },
  attachments: [{ name: 'reporte-mentoria.pdf', content: Buffer.from(pdf).toString('base64') }],
});
export const correoAgendar = (al, r) => alumno(al, r, {
  subject: 'Tienes horas por agendar',
  lines: [`Hola, ${primero(al)}. Todavía te quedan horas de este mes.`, 'Elige el espacio que mejor te quede.'],
  button: { label: 'Agendar mi sesión', url: ir('/mentoria/sesiones/agendar') },
});
export const correoBorrado = (al, r) => alumno(al, r, {
  subject: 'Recibí tu solicitud de borrar tus datos',
  lines: [`Hola, ${primero(al)}. Recibí tu solicitud.`, 'Antes de borrar, descarga tu reporte: después no se puede recuperar. Te confirmo por aquí cuando esté hecho.'],
  button: { label: 'Descargar mi reporte', url: ir('/mentoria/reporte') },
});

// Avisos para Samuel
export function correoSamuel(subject, lines, ruta) {
  const { email } = adminCredentials();
  if (!email) return Promise.resolve();
  return sendMail({ to: email, siteName: 'Panel de mentoría', subject, lines, button: { label: 'Abrir el panel', url: ir(ruta) } });
}
