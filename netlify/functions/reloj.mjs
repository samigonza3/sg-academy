// Función programada: Netlify la ejecuta cada hora, solo en el sitio publicado.
import { detectar } from '../../server/entorno.mjs';
import { getJSON } from '../../server/store.mjs';
import { tic } from '../../server/mentoria/reloj.mjs';

export const config = { schedule: '@hourly' };

export default async (req, context) => {
  detectar(req, context);
  const r = await tic(async () => (await getJSON('settings', 'site')) || {});
  console.log('Reloj de la mentoría', JSON.stringify({ hora: r.hora, avisos: r.hecho.length }));
};
