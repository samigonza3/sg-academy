import { api, session, loadMe } from '../api.js';
import { toast, stars } from '../ui.js';
import { go, refreshPending, parseHash } from '../app.js';

export function authFormHtml(mode) {
  return `
    <div class="seg" role="tablist">
      <button type="button" data-mode="login" class="${mode === 'login' ? 'on' : ''}">Ingresar</button>
      <button type="button" data-mode="register" class="${mode === 'register' ? 'on' : ''}">Crear cuenta</button>
    </div>
    <form data-auth novalidate>
      <div class="field ${mode === 'login' ? 'hidden' : ''}" data-reg><label for="a-name">Nombre completo</label><input class="input" id="a-name" name="name" autocomplete="name" /></div>
      <div class="field"><label for="a-email">Correo electrónico</label><input class="input" id="a-email" name="email" type="email" autocomplete="email" required /></div>
      <div class="field ${mode === 'login' ? 'hidden' : ''}" data-reg><label for="a-phone">WhatsApp (opcional)</label><input class="input" id="a-phone" name="phone" inputmode="tel" autocomplete="tel" /></div>
      <div class="field"><label for="a-pass">Contraseña</label><input class="input" id="a-pass" name="password" type="password" autocomplete="${mode === 'login' ? 'current-password' : 'new-password'}" required minlength="8" />
        <span class="hint ${mode === 'login' ? 'hidden' : ''}" data-reg>Mínimo 8 caracteres.</span></div>
      <button class="btn btn-primary btn-block btn-lg" type="submit">${mode === 'login' ? 'Ingresar' : 'Crear mi cuenta'}</button>
      <p class="center ${mode === 'login' ? '' : 'hidden'}" data-olvide style="margin:14px 0 0"><a href="#/recuperar">Olvidé mi contraseña</a></p>
      <div class="form-status" role="status"></div>
    </form>`;
}

// A dónde volver después de confirmar la cuenta (el checkout, por ejemplo)
function returnPath() {
  const { path, query } = parseHash();
  if (path === '/registro' || path === '/ingresar') return query.next || '/precios';
  return path;
}

// Pantalla del enlace que llega por correo
export async function verifyView(el, query) {
  if (session.me) return go('/aula');
  el.innerHTML = `
    <section class="auth-wrap"><canvas data-stars></canvas>
      <div class="card auth-card">
        <h1>Confirma tu cuenta</h1>
        <p class="muted">Escribe la contraseña que elegiste al registrarte.</p>
        <form data-verify novalidate>
          <div class="field"><label for="v-pass">Contraseña</label><input class="input" id="v-pass" name="password" type="password" autocomplete="current-password" required /></div>
          <button class="btn btn-primary btn-block btn-lg" type="submit">Confirmar mi cuenta</button>
          <div class="form-status" role="status"></div>
        </form>
        <p class="muted" style="margin-top:14px"><a href="#/registro">Crear la cuenta de nuevo</a> · <a href="#/ingresar">Ingresar</a></p>
      </div>
    </section>`;
  stars(el.querySelector('[data-stars]'));
  const form = el.querySelector('[data-verify]');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const st = form.querySelector('.form-status');
    const btn = form.querySelector('button[type=submit]');
    st.className = 'form-status';
    st.textContent = '';
    btn.disabled = true;
    try {
      const res = await api('/auth/verify', { method: 'POST', body: { token: query.token || '', password: form.elements.password.value } });
      session.token = res.token;
      await loadMe();
      toast('Cuenta creada', 'ok');
      go(res.next || '/precios');
    } catch (err) {
      st.className = 'form-status err';
      st.textContent = err.message;
      btn.disabled = false;
    }
  });
}

// Monta el formulario de auth dentro de un contenedor; llama onDone cuando hay sesión
export function mountAuthForm(root, initialMode, onDone) {
  let mode = initialMode;
  const setMode = (m) => {
    mode = m;
    root.querySelectorAll('[data-mode]').forEach((b) => b.classList.toggle('on', b.dataset.mode === m));
    root.querySelectorAll('[data-reg]').forEach((x) => x.classList.toggle('hidden', m === 'login'));
    root.querySelector('[data-olvide]').classList.toggle('hidden', m !== 'login');
    root.querySelector('button[type=submit]').textContent = m === 'login' ? 'Ingresar' : 'Crear mi cuenta';
    root.querySelector('#a-pass').autocomplete = m === 'login' ? 'current-password' : 'new-password';
    root.querySelector('.form-status').textContent = '';
  };
  root.querySelectorAll('[data-mode]').forEach((b) => b.addEventListener('click', () => setMode(b.dataset.mode)));
  const form = root.querySelector('[data-auth]');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const st = form.querySelector('.form-status');
    const btn = form.querySelector('button[type=submit]');
    const data = Object.fromEntries(new FormData(form));
    st.className = 'form-status';
    btn.disabled = true;
    const label = btn.textContent;
    btn.textContent = 'Un momento...';
    try {
      if (mode !== 'login') data.next = returnPath();
      const res = await api(mode === 'login' ? '/auth/login' : '/auth/register', { method: 'POST', body: data });
      if (res.pending) {
        form.reset();
        st.className = 'form-status ok';
        st.textContent = res.message;
        return;
      }
      session.token = res.token;
      await loadMe();
      toast(mode === 'login' ? `Hola de nuevo, ${session.me?.name?.split(' ')[0] || ''}` : 'Cuenta creada', 'ok');
      refreshPending();
      onDone?.();
    } catch (err) {
      st.className = 'form-status err';
      st.textContent = err.message;
    } finally {
      btn.disabled = false;
      btn.textContent = label;
    }
  });
}

export async function authView(el, mode, query) {
  const next = query.next || (mode === 'login' ? '/aula' : '/precios');
  const destino = () => (query.next || mode !== 'login' ? next : session.me?.role === 'admin' ? '/admin' : session.me?.mentoria ? '/mentoria' : '/aula');
  if (session.me) return go(destino());
  el.innerHTML = `
    <section class="auth-wrap"><canvas data-stars></canvas>
      <div class="card auth-card">
        <h1>${mode === 'login' ? 'Bienvenido de nuevo' : 'Crea tu cuenta'}</h1>
        <p class="muted">${mode === 'login' ? 'Ingresa para continuar con tus cursos.' : 'Con tu cuenta compras cursos, pagas tu plan y sigues tu progreso.'}</p>
        <div id="authBox">${authFormHtml(mode)}</div>
      </div>
    </section>`;
  stars(el.querySelector('[data-stars]'));
  mountAuthForm(el.querySelector('#authBox'), mode, () => go(destino()));
}
