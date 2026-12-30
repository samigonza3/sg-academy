// Correos transaccionales con la API de Brevo.
// La verificación de registro se activa solo si existen BREVO_API_KEY y MAIL_FROM.

import { esPrueba, origenPrueba } from './entorno.mjs';
import { putJSON } from './store.mjs';

export const mailEnabled = () => !!(process.env.BREVO_API_KEY && process.env.MAIL_FROM);

// Los enlaces se arman con una URL fija, nunca con el Host de la solicitud
export function appUrl() {
  // En pruebas los correos no salen: quedan en el buzón del panel con el enlace de esa versión
  if (esPrueba() && origenPrueba()) return origenPrueba();
  const fallback = process.env.ACADEMY_LOCAL
    ? `http://localhost:${process.env.PORT || 8888}`
    : 'https://academy.samuelgonzalez.org';
  return (process.env.APP_URL || fallback).replace(/\/+$/, '');
}

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Registro de correos. En pruebas guarda el mensaje completo en vez de enviarlo.
// En vivo solo queda a quién, qué asunto y si salió: nunca el enlace.
const anotar = (r) => putJSON('correos', `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, { at: new Date().toISOString(), ...r })
  .catch((e) => console.error('No se anotó el correo', e));

export async function sendMail({ to, subject, lines, button, siteName, replyTo, attachments }) {
  const text = [...lines, ...(button ? ['', `${button.label}: ${button.url}`] : [])].join('\n');
  if (esPrueba() || (process.env.ACADEMY_LOCAL && !mailEnabled())) {
    await anotar({ to, subject, text, estado: 'prueba', adjuntos: (attachments || []).map((a) => a.name) });
    return;
  }
  if (!mailEnabled()) {
    await anotar({ to, subject, estado: 'sin configurar' });
    return;
  }
  const html = `<div style="font-family:Montserrat,Arial,sans-serif;font-size:15px;line-height:1.6;color:#040817;max-width:560px">
${lines.map((l) => `<p>${esc(l).replace(/\n/g, '<br>')}</p>`).join('\n')}
${button ? `<p><a href="${esc(button.url)}" style="display:inline-block;padding:13px 22px;background:#1E50E6;color:#fff;border-radius:999px;font-weight:700;text-decoration:none">${esc(button.label)}</a></p>
<p style="color:#566180;font-size:13px">${esc(button.url)}</p>` : ''}
</div>`;
  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': process.env.BREVO_API_KEY, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      sender: { name: siteName, email: process.env.MAIL_FROM },
      to: [{ email: to }],
      ...(replyTo ? { replyTo: { email: replyTo } } : {}),
      ...(attachments?.length ? { attachment: attachments } : {}),
      subject,
      textContent: text,
      htmlContent: html,
    }),
    signal: AbortSignal.timeout(7000),
  });
  if (!res.ok) {
    const detalle = (await res.text()).slice(0, 300);
    await anotar({ to, subject, estado: 'falló', detalle });
    throw new Error(`Brevo respondió ${res.status}: ${detalle}`);
  }
  await anotar({ to, subject, estado: 'enviado' });
}

// Ninguno de los dos correos incluye datos escritos en el formulario
export const sendVerification = ({ to, token, siteName, replyTo }) => sendMail({
  to, siteName, replyTo,
  subject: `Confirma tu cuenta en ${siteName}`,
  lines: [
    `Recibimos una solicitud para crear una cuenta en ${siteName} con este correo.`,
    'Para activarla, abre el enlace y escribe la contraseña que elegiste. El enlace vence en 24 horas.',
    'Si no fuiste tú, ignora este mensaje: la cuenta no se creará.',
  ],
  button: { label: 'Confirmar mi cuenta', url: `${appUrl()}/#/verificar?token=${token}` },
});

export const sendAccountExists = ({ to, siteName, replyTo }) => sendMail({
  to, siteName, replyTo,
  subject: `Tu cuenta en ${siteName}`,
  lines: [
    `Alguien intentó crear una cuenta en ${siteName} con este correo, pero ya está registrado.`,
    'Si fuiste tú, ingresa con tu contraseña. Si no la recuerdas, usa «Olvidé mi contraseña» al ingresar.',
    'Si no fuiste tú, ignora este mensaje: no se hizo ningún cambio.',
  ],
  button: { label: 'Ingresar', url: `${appUrl()}/#/ingresar` },
});

export const sendReset = ({ to, token, siteName, replyTo }) => sendMail({
  to, siteName, replyTo,
  subject: 'Crea una contraseña nueva',
  lines: [
    `Recibimos una solicitud para cambiar la contraseña de tu cuenta en ${siteName}.`,
    'Abre el enlace y escribe la nueva. Vence en 30 minutos y sirve una sola vez.',
    'Si no fuiste tú, ignora este mensaje: tu contraseña sigue igual.',
  ],
  button: { label: 'Crear contraseña nueva', url: `${appUrl()}/#/restablecer?token=${token}` },
});

// Invitación a los cursos desde el panel. Sin token, la persona ya tenía cuenta.
export const sendCourseInvite = ({ to, token, name, access, siteName, replyTo }) => sendMail({
  to, siteName, replyTo,
  subject: `Ya tienes acceso a ${siteName}`,
  lines: [
    `Hola, ${String(name).split(' ')[0]}. Ya tienes acceso a ${access}.`,
    token ? 'Crea tu contraseña para entrar. El enlace vence en 7 días.' : 'Entra con tu correo y tu contraseña de siempre.',
  ],
  button: token
    ? { label: 'Crear mi contraseña', url: `${appUrl()}/#/restablecer?token=${token}&nueva=1` }
    : { label: 'Ver mis cursos', url: `${appUrl()}/#/aula` },
});
