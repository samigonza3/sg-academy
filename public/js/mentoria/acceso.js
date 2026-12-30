// Entrar a la mentoría: activar la cuenta con la invitación y recuperar la contraseña.
import { api, session, loadMe } from '../api.js';
import { go } from '../app.js';
import { esc, h1, h2, p, sm, st, fx, card, tile, tick, btn, field, err, formulario, trabajar, k, dialogo } from './kit.js';
import { pintar, HAZ, temaBtn } from './base.js';

const marco = (cuerpo) => `<div class="mm">${HAZ}<header class="m-head"><strong>SG Academy</strong>${temaBtn()}</header><div class="m-main" style="max-width:480px;padding-top:28px">${cuerpo}</div></div>`;
const form = (x) => `<form class="m-form m-st" style="gap:18px" novalidate>${x}</form>`;

export async function recuperarView(el) {
  pintar(el, marco(h1('Crea una contraseña nueva') + p('Te enviamos un enlace al correo. Vence en 30 minutos.') + form(field('Correo', 'email', { t: 'email', ph: 'tucorreo@ejemplo.com', v: session.me?.email || '', auto: 'email' }) + err() + btn('Enviarme el enlace', null, { submit: true })) + btn(session.me ? 'Volver' : 'Volver a ingresar', session.me ? (session.me.mentoria ? '/mentoria/preferencias' : '/cuenta') : '/ingresar', { c: 'txt' })), {
    enviar: (b) => trabajar(b, async () => {
      const f = el.querySelector('form');
      await api('/auth/recover', { method: 'POST', body: formulario(f) });
      f.outerHTML = card(fx(tile('mail'), st(p('Si el correo tiene una cuenta, el enlace llega en unos minutos.', 'm-fu'), sm('Revisa también la carpeta de correo no deseado.'))));
    }, el),
  });
}

export async function restablecerView(el, _p, query) {
  pintar(el, marco(h1(query.nueva ? 'Crea tu contraseña' : 'Escribe tu contraseña nueva') + p(query.nueva ? 'Con ella entras a tus cursos.' : 'Se cierran las sesiones abiertas en otros dispositivos.') + form(field('Contraseña nueva', 'password', { t: 'password', ph: 'Mínimo 8 caracteres', auto: 'new-password' }) + err() + btn('Guardar y entrar', null, { submit: true })) + btn('Pedir otro enlace', '/recuperar', { c: 'txt' })), {
    enviar: (b) => trabajar(b, async () => {
      const r = await api('/auth/reset', { method: 'POST', body: { token: query.token || '', ...formulario(el.querySelector('form')) } });
      session.token = r.token;
      await loadMe();
      go(session.me?.mentoriaVigente ? '/mentoria' : '/aula');
    }, el),
  });
}

export async function activarView(el, _p, query) {
  let i;
  try { i = await api('/mentoria/invitacion', { method: 'POST', body: { token: query.token || '' } }); } catch (e) {
    pintar(el, marco(`<div class="m-st" style="gap:16px">${tile('clock', true)}${h1('Este enlace ya no sirve')}${p(esc(e.message))}</div>${btn('Ingresar', '/ingresar')}`));
    return;
  }
  const info = await api('/mentoria/info').catch(() => null);
  pintar(el, marco(h1(`Tu cupo está ${k('confirmado')}`) + p(`${esc(i.nombre.split(' ')[0])}, crea tu contraseña y entra. Es el único paso antes de empezar.`)
    + form(`<div class="m-field"><label for="ac-correo">Correo</label><input class="m-in" id="ac-correo" type="email" value="${esc(i.email)}" readonly autocomplete="username"></div>`
      + field('Crea una contraseña', 'password', { t: 'password', ph: 'Mínimo 10 caracteres', auto: 'new-password', help: i.existe ? 'Ya tenías cuenta en SG Academy con este correo. Esta contraseña reemplaza la anterior.' : '' })
      + card(tick('datos', 'Autorizo guardar mis datos y los de mi negocio para esta mentoría.', { s: 'Solo los vemos tú y Samuel. Puedes pedir que se borren.' }), tick('trabas', 'Acepto que Samuel use mis trabas, sin mi nombre, como ideas de contenido.', { s: 'Opcional. Lo puedes cambiar en Mi cuenta.' }))
      + `<p class="m-sm">Lee <button type="button" class="enl" data-a="datos" style="border:0;background:none;padding:0;font:inherit;cursor:pointer">qué guardo y qué acordamos</button>.</p>` + err() + btn('Activar mi cuenta', null, { submit: true }))), {
    datos: async () => { const { datosHtml } = await import('./alumno.js'); dialogo((info ? datosHtml(info) : h2('Datos y condiciones')) + btn('Entendido', 'cerrar')); },
    enviar: (b) => trabajar(b, async () => {
      const r = await api('/mentoria/activar', { method: 'POST', body: { token: query.token, ...formulario(el.querySelector('form')) } });
      session.token = r.token;
      await loadMe();
      (await import('./alumno.js')).olvidar();
      go('/mentoria/bienvenida');
    }, el),
  });
}
