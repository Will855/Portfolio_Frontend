-- =============================================================
-- Nuevos proyectos del portfolio: ids '8', '9', '10'
--   8) Rick & Doom: Dimensión C-137  (juego web HTML autocontenido)
--   9) Quirona Comercial              (catalogo/checkout Next.js + Three.js)
--  10) Copa Inter-Urbanizaciones      (FutsalPro: API Go + PWA React)
--
-- Solo filas de catálogo de proyectos: no se tocan filas de datos
-- de otros dominios (hero_content, info_sections, certificates, etc.).
--
-- Idempotente: se puede reejecutar sin duplicar (ON CONFLICT DO UPDATE).
-- =============================================================

-- -------------------------------------------------------------
-- 1) Tarjetas del catálogo (tabla `cards`)
-- -------------------------------------------------------------
insert into public.cards (
  id,
  title,
  description,
  button_text,
  image_path,
  code_url,
  demo_url,
  bg_image_path,
  "order",
  problem_solved,
  architectural_doc,
  category,
  tags
) values
  (
    '8',
    'Rick & Doom C-137',
    'Juego FPS retro estilo Doom en un unico archivo HTML, con motor de raycasting y efectos retro.',
    'Ver más...',
    'cards/web8.webp',
    'https://github.com/Will855/rick-doom-c137',
    '/demos/rick-doom/index.html',
    'projects-bg/bg-proyecto2.jpg',
    8,
    'Poder Enjoyar un shooter retro con la tematica de Rick and Morty sin instalar nada: un solo HTML autocontenido que se abre en cualquier navegador, sin build ni servidor.',
    'Arquitectura de pagina unica: renderizado por canvas 2D con un motor de raycasting propio (columnas DDA), loop de animacion con requestAnimationFrame y separation FOV (0.66) para dar sensacion de velocidad, sprites recortados con IA transparent y HUD dibujado sobre el mismo buffer. Toda la logica (input de teclado/raton, colisiones, enemigos, disparos, audio con WebAudio) vive en el propio documento, sin dependencias externas ni bundler.',
    'Frontend',
    array['HTML5', 'Canvas 2D', 'Raycasting', 'WebAudio', 'GameDev']::text[]
  ),
  (
    '9',
    'Quirona Comercial',
    'Catalogo y checkout interactivo con motor grafico WebGL 3D, estado global atomico y despacho asincrono de ordenes.',
    'Ver más...',
    'cards/web9.webp',
    'https://github.com/Will855/quirona_comercial',
    'https://quirona-comercial.vercel.app',
    'projects-bg/bg-proyecto2.jpg',
    9,
    'Construir una tienda online con una experiencia de producto realista: variantes de color, carrito persistente, conversion de moneda (USD/VES) sin errores de punto flotante y confirmacion de compra sin bloquear la interfaz.',
    'Next.js 15 con App Router separando RSC de Client Components; motor WebGL sobre Three.js puro con amortiguacion angular exponencial y limite de pixelRatio paramoviles; estado global con Zustand y persistencia controlada en LocalStorage; Route Handlers (/api/orders, /api/products, /api/exchange-rate) para el despacho asincrono de ordenes; catalogo y normalizacion de precios en la capa de servidor.',
    'Full Stack',
    array['Next.js 15', 'React 19', 'Three.js', 'WebGL', 'Zustand', 'Route Handlers']::text[]
  ),
  (
    '10',
    'Copa Inter-Urb',
    'Plataforma multi-torneo de futsal: API en Go (PostgreSQL + Redis + WebSocket) y PWA React offline-first.',
    'Ver más...',
    'cards/web10.webp',
    'https://github.com/Will855/copa-urb',
    'http://192.168.0.60:5173/',
    'projects-bg/bg-proyecto2.jpg',
    10,
    'Gestionar copas de futsal entre urbanizaciones con una mesa tecnica que debe funcionar sin cobertura en cancha, con dos tablets operando en paralelo y sin perder eventos.',
    'Backend en Go 1.23 con chi y coder/websocket: PostgreSQL 16 via pgx, Redis 7 para PubSub/cache, multi-tenancy por tournament_id y event sourcing ligero sobre match_events. Reloj autoritativo sin deriva (el servidor transmite transiciones de estado, cada cliente calcula el tiempo con correccion de clock skew). Frontend React 19 + Vite 6 + Tailwind v4 como PWA: TanStack Query, Zustand y Dexie (IndexedDB) para la cola outbox con idempotencia exactly-once (client_mutation_id), Workbox para el service worker.',
    'Full Stack',
    array['Go', 'PostgreSQL', 'Redis', 'WebSocket', 'React 19', 'PWA', 'Offline-first']::text[]
  )
on conflict (id) do update set
  title             = excluded.title,
  description       = excluded.description,
  button_text       = excluded.button_text,
  image_path        = excluded.image_path,
  code_url          = excluded.code_url,
  demo_url          = excluded.demo_url,
  bg_image_path     = excluded.bg_image_path,
  "order"           = excluded."order",
  problem_solved    = excluded.problem_solved,
  architectural_doc = excluded.architectural_doc,
  category          = excluded.category,
  tags              = excluded.tags,
  updated_at        = now();

-- -------------------------------------------------------------
-- 2) Metadata de proyectos (tabla `projects_meta`, usada por useProjectsMeta)
-- -------------------------------------------------------------
insert into public.projects_meta (id, bg_image_path, code_url, demo_url, "order", updated_at) values
  ('8',  'projects-bg/bg-proyecto2.jpg', 'https://github.com/Will855/rick-doom-c137',        '/demos/rick-doom/index.html',            8,  now()),
  ('9',  'projects-bg/bg-proyecto2.jpg', 'https://github.com/Will855/quirona_comercial',  'https://quirona-comercial.vercel.app',     9,  now()),
  ('10', 'projects-bg/bg-proyecto2.jpg', 'https://github.com/Will855/copa-urb',          'http://192.168.0.60:5173/',             10, now())
on conflict (id) do update set
  bg_image_path = excluded.bg_image_path,
  code_url      = excluded.code_url,
  demo_url      = excluded.demo_url,
  "order"       = excluded."order",
  updated_at    = now();

-- -------------------------------------------------------------
-- 3) Contenido editable por proyecto (tabla `project_content`)
--    Formato consumido por useProjectContent: type 'text' | 'image' | 'video',
--    content en Markdown, caption, "order".
-- -------------------------------------------------------------

-- --- Proyecto 8: Rick & Doom C-137 ---
delete from public.project_content where project_id = '8';
insert into public.project_content (project_id, type, content, caption, "order") values
  ('8', 'text', E'## Rick & Doom: Dimensión C-137\n\nJuego **FPS retro estilo Doom** dibujado con un motor de raycasting propio, empaquetado en **un único archivo HTML** sin dependencias externas ni paso de build.\n\n> Homenaje fan no oficial a *Rick and Morty*.', '', 0),
  ('8', 'text', E'### Qué problema resuelve\n\nUn shooter retro jugable **haciendo doble clic**: no hay instalación, ni servidor, ni assets externos. El documento HTML lleva Motor, sprites, audio y HUD dentro, por lo que puede servirse desde cualquier carpeta o publicarse como GitHub Pages.\n\n### Características\n\n- Raycasting con columnas DDA y distancia de pared sombreada\n- Separación FOV de 0.66 para sensación de velocidad\n- Sprites recortados con transparencia (IA) y animación por fotogramas\n- HUD de salud, munición y Minimapa\n- Audio sintetizado con WebAudio (sin ficheros de sonido)\n- Controles de teclado y ratón, y soporte de pantalla completa', '', 1),
  ('8', 'text', E'### Arquitectura\n\n```mermaid\nflowchart TD\n  A[HTML autocontenido] --> B[Game loop requestAnimationFrame]\n  B --> C[Motor de raycasting DDA]\n  C --> D[Framebuffer canvas 2D]\n  B --> E[Input teclado y raton]\n  B --> F[Audio WebAudio]\n  E --> G[Estado del jugador]\n  G --> C\n```\n\n- **Render**: canvas 2D, un pixel por columna de pantalla, distancia calculada por DDA.\n- **Loop**: `requestAnimationFrame` con delta time para movimiento independiente del framerate.\n- **Sprites**: mapas de pixeles embebidos en el propio documento, recortados con rectangulo transparente.\n- **Audio**: osciladores y ruido generados en tiempo real con la Web Audio API.\n- **Sin dependencias**: sin CDN, sin bundler, sin paso de build.', '', 2);

-- --- Proyecto 9: Quirona Comercial ---
delete from public.project_content where project_id = '9';
insert into public.project_content (project_id, type, content, caption, "order") values
  ('9', 'text', E'## Quirona Comercial\n\nPlataforma de **catalogo y checkout interactivo** construida sobre **Next.js 15 y React 19**, con motor grafico **WebGL en tiempo real (Three.js)**, gestion de estado atomico en memoria (**Zustand**) y canalizacion asincrona de ordenes mediante **Serverless Route Handlers**.\n\nDemo en produccion: <https://quirona-comercial.vercel.app>', '', 0),
  ('9', 'text', E'### Qué problema resuelve\n\nUna tienda online que se siente como un producto real: el cliente puede girar el articulo en 3D, elegir variantes, anadir al carrito y cambiar de moneda (USD/VES) sin errores de punto flotante ni bloqueos de interfaz al confirmar el pedido.\n\n### Características\n\n- Vista de producto con **motor WebGL 3D** (rotacion por inercia, amortiguacion angular, restitucion suave a la pose de reposo)\n- Carrito global con Zustand y **persistencia en LocalStorage**\n- **Precios normalizados a enteros en centavos** antes de formatear\n- Selector de variantes de color y gestion de stock por variante\n- Route Handlers `/api/orders`, `/api/products` y `/api/exchange-rate`\n- Panel responsive pensado para moviles', '', 1),
  ('9', 'text', E'### Arquitectura\n\n```mermaid\nflowchart LR\n  UI[Next.js App Router] --> RSC[Server Components]\n  UI --> CC[Client Components]\n  CC --> GL[Three.js WebGL]\n  CC --> ZS[Zustand + LocalStorage]\n  ZS -->|POST JSON| RH[Route Handlers]\n  RH --> DISP[Dispatcher de ordenes]\n  DISP --> DB[Catalogo y pedidos]\n```\n\n- **Server-first**: el catalogo y los metadatos se resuelven en servidor; la interactividad (motor 3D, drawer del carrito, selector de variantes) queda aislada en Client Components.\n- **Grafico**: Three.js puro, 60 FPS estables, `pixelRatio` limitado a 2.0 y `dispose()` explicito de geometrias, materiales y texturas al desmontar.\n- **Estado**: Zustand con persistencia controlada en LocalStorage; los calculos de conversion de moneda normalizan montos a centavos para evitar errores de coma flotante.\n- **Transacciones**: los pedidos se despachan de forma asincrona (*fire-and-forget*) tras validacion del payload en la capa de servidor.', '', 2);

-- --- Proyecto 10: Copa Inter-Urb ---
delete from public.project_content where project_id = '10';
insert into public.project_content (project_id, type, content, caption, "order") values
  ('10', 'text', E'## Copa Inter-Urbanizaciones (FutsalPro)\n\nPlataforma **multi-torneo** de fútbol 5 entre urbanizaciones: **API en Go** (PostgreSQL + Redis + WebSocket) y **PWA en React 19** para portal publico, capitanes, administradores y la **consola de mesa tecnica**, que opera sin cobertura en cancha y sobre **dos tablets a la vez**.\n\nCodigo: <https://github.com/Will855/copa-urb>', '', 0),
  ('10', 'text', E'### Qué problema resuelve\n\nLa organizacion de un torneo necesita cuatro cosas que rara vez conviven: una **mesa tecnica** que funciona sin internet, una **consola doble** (reloj por un lado, eventos por otro) sobre el mismo partido, un **portal publico** que los espectadores puedan seguir en vivo y un **directorio de jugadores** con estado disciplinario siempre al dia.\n\n### Perfiles\n\n| Perfil | Que hace |\n| --- | --- |\n| Admin / Host | Configura torneo, reglas, criterios de desempate, sanciones, tokens de invitacion y fixture/actas |\n| Capitan | Canjea token, crea equipo y gestiona plantilla con bloqueo tras la fecha limite |\n| Jugador | Consulta ficha, estadisticas acumuladas, proximo encuentro y estado disciplinario automatico |\n| Mesa tecnica | Consola dual: Operador 1 (reloj, timeouts, cierre) y Operador 2 (goles, faltas, tarjetas, undo) |\n| Espectador | Sigue el partido destacado, tabla de posiciones, calendario y cuadro de honor |\n\n### Características\n\n- Multitenancy nativo: cada entidad lleva su `tournament_id`\n- Event sourcing ligero sobre `match_events` (gol, falta, amonestado, expulsado, timeout, cambio de periodo) con auditoria\n- **Reloj autoritativo sin deriva**: el servidor transmite transiciones de estado y cada cliente corrige el *clock skew*\n- Consola **offline-first** con cola outbox en IndexedDB e idempotencia *exactly-once* (`client_mutation_id`)\n- WebSocket con hubs por partido sobre Redis PubSub', '', 1),
  ('10', 'text', E'### Arquitectura\n\n```mermaid\nflowchart LR\n  B[Browser - PWA] -->|REST + JWT| P[Proxy inverso]\n  B -->|WSS| P\n  P --> API[API Go - chi]\n  API --> PG[(PostgreSQL 16)]\n  API --> RD[(Redis 7 - PubSub)]\n  API --> WS[Hub WebSocket por partido]\n```\n\n- **Backend**: Go 1.23 con `chi`, `coder/websocket` y `pgx`; PostgreSQL 16 para el estado transaccional y Redis 7 para PubSub, cache y rate limiting.\n- **Frontend**: React 19 + TypeScript + Vite 6 + Tailwind CSS v4, con TanStack Query, Zustand, Dexie (IndexedDB) y Workbox (service worker).\n- **Reloj**: el servidor nunca envia ticks por segundo; persiste y transmite `period`, `is_running`, `started_at_utc` y `server_now_utc`.\n- **Mesa tecnica**: los dos operadores envia comandos sobre **conjuntos disjuntos**, de modo que nunca compiten por el mismo estado.', '', 2);

-- -------------------------------------------------------------
-- Verificacion (ejecutar a mano si se desea)
-- -------------------------------------------------------------
-- select id, title, "order" from public.cards order by "order";
-- select id, code_url, demo_url from public.projects_meta where id in ('8','9','10');
-- select project_id, type, "order" from public.project_content where project_id in ('8','9','10') order by project_id, "order";
