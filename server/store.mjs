// Capa de almacenamiento.
// En Netlify usa Netlify Blobs (sin configuración extra).
// En local (ACADEMY_LOCAL=1) guarda todo en la carpeta .data para poder probar sin cuenta.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { esPrueba } from './entorno.mjs';

const LOCAL = !!process.env.ACADEMY_LOCAL;
const cache = {};

export async function store(base) {
  // Las versiones de prueba nunca leen ni escriben los datos del sitio en vivo
  const name = esPrueba() ? `prueba-${base}` : base;
  if (cache[name]) return cache[name];
  if (LOCAL) {
    cache[name] = fsStore(name);
  } else {
    const { getStore } = await import('@netlify/blobs');
    cache[name] = getStore({ name, consistency: 'strong' });
  }
  return cache[name];
}

// En local, una escritura a la vez por archivo
const filas = new Map();
function enFila(k, fn) {
  const p = (filas.get(k) || Promise.resolve()).then(fn, fn);
  filas.set(k, p.catch(() => {}));
  return p;
}

function fsStore(name) {
  const root = path.resolve(process.env.ACADEMY_DATA_DIR || '.data', name);
  const fp = (key) => path.join(root, encodeURIComponent(key).replace(/\*/g, '%2A'));

  const etagOf = (buf) => crypto.createHash('sha1').update(buf).digest('hex');
  async function read(key, opts = {}) {
    try {
      const buf = await fs.readFile(fp(key));
      if (opts.type === 'json') return JSON.parse(buf.toString('utf8'));
      if (opts.type === 'arrayBuffer') return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
      return buf.toString('utf8');
    } catch (e) {
      if (e.code === 'ENOENT') return null;
      throw e;
    }
  }

  return {
    get: read,
    async getWithMetadata(key, opts = {}) {
      const data = await read(key, opts);
      if (data === null) return null;
      let metadata = {};
      try { metadata = JSON.parse(await fs.readFile(fp(key) + '.meta', 'utf8')); } catch {}
      return { data, metadata, etag: etagOf(await fs.readFile(fp(key))) };
    },
    async setJSON(key, value, opts = {}) {
      return enFila(fp(key), async () => {
        await fs.mkdir(root, { recursive: true });
        let actual = null;
        try { actual = etagOf(await fs.readFile(fp(key))); } catch {}
        if (opts.onlyIfNew && actual) return { modified: false };
        if (opts.onlyIfMatch && actual !== opts.onlyIfMatch) return { modified: false };
        await fs.writeFile(fp(key), JSON.stringify(value, null, 2));
        return { modified: true };
      });
    },
    async set(key, data, opts = {}) {
      await fs.mkdir(root, { recursive: true });
      await fs.writeFile(fp(key), Buffer.from(data));
      if (opts.metadata) await fs.writeFile(fp(key) + '.meta', JSON.stringify(opts.metadata));
    },
    async delete(key) {
      await fs.rm(fp(key), { force: true });
      await fs.rm(fp(key) + '.meta', { force: true });
    },
    async list({ prefix = '' } = {}) {
      let names = [];
      try { names = await fs.readdir(root); } catch {}
      const blobs = names
        .filter((n) => !n.endsWith('.meta'))
        .map((n) => ({ key: decodeURIComponent(n) }))
        .filter((b) => b.key.startsWith(prefix));
      return { blobs };
    },
  };
}

// Helpers de alto nivel
export async function getJSON(storeName, key) {
  const s = await store(storeName);
  return s.get(key, { type: 'json' });
}

export async function putJSON(storeName, key, value) {
  const s = await store(storeName);
  await s.setJSON(key, value);
  return value;
}

export async function del(storeName, key) {
  const s = await store(storeName);
  await s.delete(key);
}

export async function listJSON(storeName, prefix = '') {
  const s = await store(storeName);
  const { blobs } = await s.list({ prefix });
  const items = await Promise.all(blobs.map((b) => s.get(b.key, { type: 'json' })));
  return items.filter(Boolean);
}

// Lee, cambia y guarda sin pisar cambios simultáneos: si alguien escribió primero, repite.
// `fn` recibe el valor actual (o `inicial`) y lo modifica o devuelve uno nuevo.
export async function mutate(storeName, key, fn, inicial = null) {
  const s = await store(storeName);
  for (let i = 0; i < 6; i++) {
    const r = await s.getWithMetadata(key, { type: 'json' });
    const actual = r ? r.data : structuredClone(inicial);
    const nuevo = (await fn(actual)) ?? actual;
    if (nuevo === null) return null;
    const w = await s.setJSON(key, nuevo, r ? { onlyIfMatch: r.etag } : { onlyIfNew: true });
    if (w?.modified !== false) return nuevo;
    await new Promise((ok) => setTimeout(ok, 40 * (i + 1) + Math.random() * 60));
  }
  throw new Error('No se pudo guardar. Intenta de nuevo.');
}
