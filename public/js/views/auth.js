import { api, session, loadMe } from '../api.js';
import { toast, stars } from '../ui.js';
import { go, refreshPending } from '../app.js';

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
      <div class="form-status" role="status"></div>
    </form>`;
}

// Monta el formulario de auth dentro de un contenedor; llama onDone cuando hay sesión
export function mountAuthForm(root, initialMode, onDone) {
  let mode = initialMode;
  const setMode = (m) => {
    mode = m;
    root.querySelectorAll('[data-mode]').forEach((b) => b.classList.toggle('on', b.dataset.mode === m));
    root.querySelectorAll('[data-reg]').forEach((x) => x.classList.toggle('hidden', m === 'login'));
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
      const res = await api(mode === 'login' ? '/auth/login' : '/auth/register', { method: 'POST', body: data });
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
  if (session.me) return go(next);
  el.innerHTML = `
    <section class="auth-wrap"><canvas data-stars></canvas>
      <div class="card auth-card">
        <h1>${mode === 'login' ? 'Bienvenido de nuevo' : 'Crea tu cuenta'}</h1>
        <p class="muted">${mode === 'login' ? 'Ingresa para continuar con tus cursos.' : 'Con tu cuenta compras cursos, pagas tu plan y sigues tu progreso.'}</p>
        <div id="authBox">${authFormHtml(mode)}</div>
      </div>
    </section>`;
  stars(el.querySelector('[data-stars]'));
  mountAuthForm(el.querySelector('#authBox'), mode, () => go(session.me?.role === 'admin' && !query.next ? '/admin' : next));
}
