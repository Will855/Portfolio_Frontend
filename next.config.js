/**
 * @file next.config.js
 * @description Cabeceras de seguridad del sitio publico.
 *
 * El sitio se prerenderiza de forma estatica (ver `pnpm build`: todas las
 * rutas salvo `/api/contact` son `○ (Static)` o `● (SSG)`). Por eso la CSP
 * se define aqui y no con nonces: Next.js solo puede inyectar un nonce en el
 * HTML durante el renderizado en servidor, y el HTML prerenderizado se genera
 * en el build, cuando todavia no existe ninguna peticion a la que asociar un
 * nonce. Con `proxy`/middleware los scripts del sitio se bloquean (verificado
 * en navegador: todos los chunks devolvian error de CSP y la pagina se
 * quedaba sin hidratar).
 *
 * La CSP usa por tanto `'unsafe-inline'` en `script-src` y `style-src`: es el
 * precio de mantener el prerenderizado estatico y el cacheo por CDN. El
 * resto de directivas siguen siendo restrictivas (`object-src 'none'`,
 * `base-uri 'self'`, `form-action 'self'`, `frame-ancestors 'self'`), que es
 * donde se suelen dar los ataques reales (inyeccion de HTML, exfiltracion).
 */

/** Origenes de Supabase (REST + Storage + Realtime) que usa el sitio. */
const SUPABASE_ORIGIN = 'https://iwiijvnvxgrlutwzwldk.supabase.co';

/** Origen del webhook de analitica (n8n), si esta configurado en el entorno. */
function analyticsOrigin() {
  const raw = process.env.NEXT_PUBLIC_N8N_WEBHOOK_URL;
  if (!raw) return [];
  try {
    return [new URL(raw).origin];
  } catch {
    // Una URL de webhook mal formada no debe impedir el build.
    return [];
  }
}

/**
 * Hosts externos a los que el navegador pide recursos o datos.
 *
 * - `api.github.com` / `raw.githubusercontent.com`: README de repos y notas
 *   del repositorio `knowledge-base` (`useGithubReadme`, `useGithubNotes`).
 * - `github-contributions-api.jogruber.de`: calendario de contribuciones de
 *   GitHub (`react-github-calendar`).
 * - `img.shields.io`: escudos de badges en los README que se renderizan con
 *   `react-markdown`.
 * - `*.githubusercontent.com` / `*.github.com`: imagenes de los README y
 *   avatares de GitHub.
 */
const CONNECT_SRC = [
  "'self'",
  SUPABASE_ORIGIN,
  `wss://${SUPABASE_ORIGIN.replace(/^https:\/\//, '')}`,
  'https://api.github.com',
  'https://raw.githubusercontent.com',
  'https://github-contributions-api.jogruber.de',
  // El webhook de analitica (n8n) se toma del entorno en tiempo de build:
  // si esta definido, su origen tiene que poder recibir los `fetch`.
  ...analyticsOrigin(),
].join(' ');

const IMG_SRC = [
  "'self'",
  'data:',
  'blob:',
  SUPABASE_ORIGIN,
  'https://img.shields.io',
  // En CSP el comodin `*.github.com` NO cubre el dominio desnudo, asi que
  // se listan los dos. `*.githubusercontent.com` cubre `raw.`, `user-images.`,
  // `camo.` y `avatars.`.
  'https://github.com',
  'https://*.github.com',
  'https://*.githubusercontent.com',
].join(' ');

const CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  `img-src ${IMG_SRC}`,
  "font-src 'self' data:",
  `connect-src ${CONNECT_SRC}`,
  // Los videos de los bloques de proyecto se sirven desde Supabase Storage.
  `media-src 'self' blob: data: ${SUPABASE_ORIGIN}`,
  "worker-src 'self' blob:",
  "frame-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'self'",
].join('; ');

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Next.js announce su presencia en `X-Powered-By`; no hace falta publicarla.
  poweredByHeader: false,
  images: {
    unoptimized: true,
  },
  // Permite abrir el dev server desde la IP de la LAN (p.ej. 192.168.0.60:3010
  // desde el movil). Next.js 16 bloquea por defecto los recursos de dev
  // cross-origin y la pagina se queda en "Cargando..." sin esto.
  allowedDevOrigins: ['127.0.0.1', 'localhost', '192.168.0.60'],
  // El recepcionista (`/api/chat`) lee su conocimiento de un archivo de
  // texto versionado en el repo. El trazado de ficheros lo detecta por
  // analisis estatico, pero se incluye de forma explicita para que el
  // archivo viaje siempre dentro de la funcion de servidor.
  outputFileTracingIncludes: {
    '/api/chat': ['./src/modules/receptionist/knowledge.md'],
  },
  async headers() {
    return [
      {
        // Se aplica a las paginas, a los archivos estaticos y a `/api/contact`.
        source: '/(.*)',
        headers: [
          { key: 'Content-Security-Policy', value: CSP },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
          { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
        ],
      },
    ];
  },
};

export default nextConfig;
