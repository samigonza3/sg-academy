// Correos transaccionales con la API de Brevo.
// La verificación de registro se activa solo si existen BREVO_API_KEY y MAIL_FROM.

export const mailEnabled = () => !!(process.env.BREVO_API_KEY && process.env.MAIL_FROM);

// Los enlaces se arman con una URL fija, nunca con el Host de la solicitud
export function appUrl() {
  const fallback = process.env.ACADEMY_LOCAL
    ? `http://localhost:${process.env.PORT || 8888}`
    : 'https://academy.samuelgonzalez.org';
  return (process.env.APP_URL || fallback).replace(/\/+$/, '');
}

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

async function sendMail({ to, subject, lines, button, siteName, replyTo }) {
  const text = [...lines, '', `${button.label}: ${button.url}`].join('\n');
  const html = `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#111">
${lines.map((l) => `<p>${esc(l)}</p>`).join('\n')}
<p><a href="${esc(button.url)}" style="display:inline-block;padding:12px 20px;background:#2563eb;color:#fff;border-radius:8px;text-decoration:none">${esc(button.label)}</a></p>
<p style="color:#666;font-size:13px">${esc(button.url)}</p>
</div>`;
  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': process.env.BREVO_API_KEY, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      sender: { name: siteName, email: process.env.MAIL_FROM },
      to: [{ email: to }],
      ...(replyTo ? { replyTo: { email: replyTo } } : {}),
      subject,
      textContent: text,
      htmlContent: html,
    }),
    signal: AbortSignal.timeout(7000),
  });
  if (!res.ok) throw new Error(`Brevo respondió ${res.status}: ${(await res.text()).slice(0, 300)}`);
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
    'Si fuiste tú, ingresa con tu contraseña. Si no la recuerdas, responde a este correo o escribe a soporte.',
    'Si no fuiste tú, ignora este mensaje: no se hizo ningún cambio.',
  ],
  button: { label: 'Ingresar', url: `${appUrl()}/#/ingresar` },
});
