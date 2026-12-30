# SG Academy

Plataforma de cursos estilo comunidad (inspirada en Skool) con marketplace, planes, pagos con Llave Bre-B, aula con progreso y panel de administración. Fondo blanco por defecto y modo oscuro azul galaxia.

## Qué incluye

- **Inicio, Marketplace y Precios**: curso individual $20 USD, Basic anual $50 (todos los cursos). Los precios se editan desde Admin.
- **Checkout con Llave Bre-B**: el estudiante crea su cuenta, ve tu llave, el monto en COP (según la TRM que configures), transfiere y sube el comprobante.
- **Aprobación manual**: en Admin, Cursos, Pagos ves el comprobante y apruebas. El acceso se activa al instante (curso de por vida o 12 meses de plan).
- **Aula**: módulos y lecciones con video (YouTube no listado, Vimeo, Loom, Drive o MP4), notas, recursos y progreso por lección. Clases gratis de vista previa.
- El plan Premium se retiró el 30 dic 2026. Quien lo tenga conserva su acceso hasta que venza. La mentoría 1 a 1 se vende en samuelgonzalez.org.
- **Admin** (`#/admin`): «SG Administrador», con Inicio (ingresos y resumen de la mentoría), Usuarios (invitar a la mentoría o a los cursos, ver y cambiar el plan de cada persona), Cursos (resumen, catálogo, pagos y ajustes) y el enlace al panel de mentoría (`#/panel`).
- **Netlify Forms**: `pagos` (aviso de cada comprobante nuevo). Activa las notificaciones por correo en Netlify.
- **Netlify Blobs** como base de datos (usuarios, cursos, órdenes, progreso, imágenes y comprobantes). No requiere configuración.

## Desplegar en Netlify

> Esta app usa una función (backend), así que **no** sirve el drag and drop. Usa Git o la CLI.

1. Sube esta carpeta a un repositorio de GitHub y conéctalo en Netlify (**Add new site > Import from Git**). No necesita comando de build; Netlify lee `netlify.toml`.
2. En **Site configuration > Environment variables** crea:
   - `ADMIN_EMAIL`: tu correo de admin
   - `ADMIN_PASSWORD`: una contraseña fuerte
   - `AUTH_SECRET`: texto aleatorio largo (mínimo 16 caracteres, ideal 40+)
   - Opcional, para verificar el correo al registrarse (con Brevo): `BREVO_API_KEY` y `MAIL_FROM` (remitente de un dominio autenticado en Brevo). Con las dos, el registro envía un enlace y responde igual exista o no la cuenta. Sin ellas, la cuenta se crea al instante. `/api/health` muestra el estado en `emailVerification`. `APP_URL` cambia la base de los enlaces (por defecto `https://academy.samuelgonzalez.org`).
3. Vuelve a desplegar. Entra a `tu-sitio.netlify.app/#/admin` con tu correo y contraseña de admin.
4. En **Admin > Cursos > Ajustes** configura tu Llave Bre-B, titular, banco, QR (opcional) y TRM.
5. En Netlify, **Forms > Form notifications**, agrega un correo para el formulario `pagos`.

6. Dominio: en **Domain management > Add a domain** agrega `academy.samuelgonzalez.org`. Si el DNS de samuelgonzalez.org está en Netlify se configura solo; si está en otro proveedor, crea un registro **CNAME** `academy` apuntando a `tu-sitio.netlify.app`. Netlify emite el certificado HTTPS automáticamente.

Con la CLI: `npm i -g netlify-cli`, luego `netlify deploy --prod` desde esta carpeta.

El menú de samuelgonzalez.org ya enlaza aquí (ACADEMY), y `robots.txt` y `sitemap.xml` de este subdominio están en `public/`.

## Probar en local

```
npm install
npm run dev
```

Abre http://localhost:8888. Admin local: `admin@local.test` / `admin123`. Los datos se guardan en `.data/`.

## Subir tus cursos

1. Admin > Cursos > Catálogo > **Nuevo curso** (o **Curso de ejemplo** para ver cómo queda).
2. Completa título, promesa, descripción, portada y precio.
3. Agrega módulos y lecciones. Pega el enlace del video (en YouTube súbelo como **No listado**).
4. Marca la primera lección como **Clase gratis** para que funcione como gancho.
5. Activa **Publicado** y guarda.

## Importar cursos desde JSON

En **Admin > Cursos > Catálogo > Nuevo curso > Importar desde JSON** pegas o subes un archivo con el formato `sg-academy/course@1`, lo validas y se crea como borrador. El skill de Claude Code `sg-academy-course-json` genera ese JSON a partir de un temario, guion o lista de videos. En el editor de cada curso, **Exportar JSON** descarga el curso en el mismo formato para editarlo y volver a importarlo.

Estructura mínima:

```json
{
  "title": "Mi curso",
  "modules": [
    { "title": "Módulo 1", "lessons": [ { "title": "Lección 1", "videoUrl": "https://youtu.be/...", "duration": 8, "preview": true } ] }
  ]
}
```

Campos opcionales del curso: `subtitle`, `description` (markdown simple), `outcomes` (lista), `cover` (URL https), `level`, `category`, `price` (USD), `published`. De cada lección: `content` y `resources` (`[{ "label", "url" }]`). Los `id` se ignoran.

## Notas

- Los enlaces de video solo se envían a quien tiene acceso, pero un video de YouTube no listado sigue siendo visible para quien tenga el enlace. Para mayor protección usa Vimeo con privacidad por dominio.
- Si más adelante quieres cobro automático (tarjeta, PSE), el punto de integración es la ruta `POST /api/orders` en `netlify/functions/api.mjs`.

## Mentoría 1 a 1

Área del alumno en `#/mentoria` y panel en `#/panel` (solo el administrador). Reglas y datos en `server/mentoria/`, pantallas en `public/js/mentoria/`.

- **Versión de prueba.** Todo despliegue que no sea producción (y el servidor local) guarda en almacenes aparte con el prefijo `prueba-` y no envía correos: se leen en Panel, Correos de prueba. Ahí también están los botones de alumnos ficticios y «Entrar como alumno».
- **Avisos.** `netlify/functions/reloj.mjs` corre cada hora, solo en producción. En prueba se corre con el botón «Correr los avisos de la hora».
- **Copias.** Una al día, por 30 días, más la descarga desde Ajustes.
- **Pruebas.** `npm test`.
