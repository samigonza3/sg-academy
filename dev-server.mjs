// Servidor local para probar sin Netlify: `npm run dev` y abre http://localhost:8888
// Guarda los datos en la carpeta .data. Admin local: admin@local.test / admin123
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';

process.env.ACADEMY_LOCAL = '1';
const { default: api } = await import('./netlify/functions/api.mjs');

const PORT = Number(process.env.PORT) || 8888;
const PUBLIC = path.resolve('public');
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.json': 'application/json',
};

http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://localhost:${PORT}`);
    if (url.pathname.startsWith('/api/')) {
      const chunks = [];
      for await (const ch of req) chunks.push(ch);
      const request = new Request(url, {
        method: req.method,
        headers: req.headers,
        body: ['GET', 'HEAD'].includes(req.method) ? undefined : Buffer.concat(chunks),
      });
      const r = await api(request);
      res.writeHead(r.status, Object.fromEntries(r.headers));
      res.end(Buffer.from(await r.arrayBuffer()));
      return;
    }
    // Simula Netlify Forms en local
    if (req.method === 'POST' && url.pathname === '/') {
      let data = '';
      for await (const ch of req) data += ch;
      console.log('[Netlify Forms simulado]', Object.fromEntries(new URLSearchParams(data)));
      res.writeHead(200); res.end('ok');
      return;
    }
    let file = path.join(PUBLIC, decodeURIComponent(url.pathname));
    if (!file.startsWith(PUBLIC)) { res.writeHead(403); res.end(); return; }
    try { if ((await fs.stat(file)).isDirectory()) file = path.join(file, 'index.html'); }
    catch { file = path.join(PUBLIC, 'index.html'); }
    const data = await fs.readFile(file);
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
    res.end(data);
  } catch (e) {
    console.error(e);
    res.writeHead(500); res.end('Error');
  }
}).listen(PORT, () => console.log(`Academia local en http://localhost:${PORT}`));
