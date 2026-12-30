// Distingue el sitio en vivo de los despliegues de prueba.
// Netlify Blobs comparte los almacenes de sitio entre producción, ramas y vistas previas,
// así que todo lo que no sea producción usa almacenes aparte y no envía correos reales.
let prueba = false;
let origen = '';

export function detectar(req, context) {
  const url = req?.url ? new URL(req.url) : null;
  const tipo = context?.deploy?.context;
  // Sin dato del despliegue: las ramas y vistas previas siempre llevan "--" en la dirección
  prueba = tipo ? tipo !== 'production' : /--/.test(url?.hostname || '');
  origen = url?.origin || '';
}

export const esPrueba = () => prueba || process.env.ACADEMY_PRUEBA === '1';
export const origenPrueba = () => origen;
