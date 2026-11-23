// Cliente de la API y estado de sesión
const TOKEN_KEY = 'academy_token';

export const session = {
  get token() { try { return localStorage.getItem(TOKEN_KEY); } catch { return null; } },
  set token(v) { try { v ? localStorage.setItem(TOKEN_KEY, v) : localStorage.removeItem(TOKEN_KEY); } catch {} },
  me: null,
  config: null,
};

export async function api(path, { method = 'GET', body } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (session.token) headers.Authorization = `Bearer ${session.token}`;
  let res;
  try {
    res = await fetch(`/api${path}`, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined });
  } catch {
    throw new Error('Sin conexión con el servidor');
  }
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && session.token && path === '/me') {
    session.token = null;
    session.me = null;
  }
  if (!res.ok) throw Object.assign(new Error(data.error || 'Algo salió mal'), { status: res.status });
  return data;
}

// Descarga un archivo protegido (comprobantes) y devuelve una URL local
export async function protectedFile(path) {
  const res = await fetch(`/api${path}`, { headers: { Authorization: `Bearer ${session.token}` } });
  if (!res.ok) throw new Error('No se pudo abrir el archivo');
  const blob = await res.blob();
  return { url: URL.createObjectURL(blob), type: blob.type };
}

export async function loadMe() {
  if (!session.token) { session.me = null; return null; }
  try { session.me = await api('/me'); } catch { session.me = null; }
  return session.me;
}

export function isAdmin() { return session.me?.role === 'admin'; }
export function activePlan() {
  const s = session.me?.subscription;
  if (!s) return null;
  if (!s.expiresAt) return s.plan;
  return new Date(s.expiresAt) > new Date() ? s.plan : null;
}
export function ownsCourse(courseId) {
  return isAdmin() || !!activePlan() || (session.me?.purchases || []).includes(courseId);
}
