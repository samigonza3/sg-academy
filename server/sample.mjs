// Curso de ejemplo para que veas cómo queda el aula. Bórralo cuando subas los tuyos.
export function sampleCourse() {
  return {
    title: 'Meta Ads desde cero: tu primera campaña rentable',
    subtitle: 'Estructura, públicos, creativos y lectura de métricas para dejar de quemar presupuesto.',
    description:
      'La mayoría prende anuncios y espera. Aquí vas a construir una campaña con estructura, medir lo que importa y tomar decisiones con datos.\n\n' +
      '## Qué incluye\n- Videos cortos y al grano\n- Plantillas descargables\n- Checklist de lanzamiento\n\n' +
      '**Ideal si** tienes un negocio o emprendimiento y quieres vender con pauta sin depender de una agencia.',
    outcomes: [
      'Configurar Business Manager, píxel y eventos sin errores',
      'Estructurar campañas, conjuntos y anuncios con lógica',
      'Leer CPA, ROAS y frecuencia para decidir qué escalar',
      'Crear creativos que detienen el scroll',
    ],
    cover: '',
    level: 'Principiante',
    category: 'Paid Media',
    price: 20,
    published: true,
    modules: [
      {
        title: 'Bienvenida',
        lessons: [
          {
            title: 'Cómo aprovechar este curso',
            videoUrl: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ',
            duration: 4,
            preview: true,
            content: 'Bienvenido. En esta lección vemos la ruta del curso y cómo usar las plantillas.\n\n- Mira cada lección en orden\n- Marca como completada al terminar\n- Aplica antes de avanzar',
            resources: [{ label: 'Plantilla de planeación (ejemplo)', url: 'https://example.com' }],
          },
        ],
      },
      {
        title: 'Fundamentos',
        lessons: [
          { title: 'Business Manager y píxel', videoUrl: 'https://vimeo.com/76979871', duration: 12, preview: false, content: 'Configuramos todo paso a paso.', resources: [] },
          { title: 'Estructura de campañas', videoUrl: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ', duration: 15, preview: false, content: '**Regla de oro:** un objetivo por campaña.', resources: [] },
        ],
      },
      {
        title: 'Optimización',
        lessons: [
          { title: 'Métricas que sí importan', videoUrl: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ', duration: 18, preview: false, content: 'CPA, ROAS, CTR y frecuencia explicados con casos reales.', resources: [] },
          { title: 'Cuándo y cómo escalar', videoUrl: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ', duration: 14, preview: false, content: 'Escalado vertical vs horizontal.', resources: [] },
        ],
      },
    ],
  };
}
