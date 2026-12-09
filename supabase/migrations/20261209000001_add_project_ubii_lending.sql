-- =============================================================
-- Nuevo proyecto del portfolio: id '11' -> Ubii Lending (app_prestamos)
--
-- Tarjeta del catalogo + metadata del proyecto + contenido editable.
-- NO lleva demo publica: el owner decide que el acceso a la demo es
-- por enlace privado con token, y ese token no se publica nunca.
-- El README se lee del repo publico Will855/app_prestamos (code_url).
--
-- Idempotente: se puede reejecutar sin duplicar (ON CONFLICT DO UPDATE).
-- =============================================================

-- -------------------------------------------------------------
-- 1) Tarjetas del catalogo (tabla `cards`)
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
    '11',
    'Ubii Lending',
    'Plataforma de microcreditos: PWA offline-first (prestatario y personal), API en Node/Express con Supabase y core contable sobre Frappe Lending.',
    'Ver más...',
    'cards/web9.webp',
    'https://github.com/Will855/app_prestamos',
    '',
    'projects-bg/bg-proyecto2.jpg',
    11,
    'Dar microcreditos a prestatarios y gestionar la cobranza en campo con una mesa tecnica que funciona sin cobertura: cada operacion (pago, prestamo, visita de cobranza) se encola en el dispositivo y se sincroniza despues con idempotencia, para que dos tablets no registren el mismo pago.',
    'Monorepo con PWA React 19 + Vite servida por Nginx (modo prestatario y modo staff, cola local con Dexie/IndexedDB y reintentos con backoff y jitter), API en Node.js + Express + TypeScript con helmet, rate limiting y permisos por rol, y una pila Supabase autoalojada (Postgres 17, GoTrue, PostgREST, Realtime y Storage) mas un core contable sobre Frappe/ERPNext/Lending con MariaDB y Redis. Migraciones SQL versionadas, seed de usuarios de prueba con contrasenas generadas y despliegue en VM con Docker Compose.',
    'Full Stack',
    array['React 19', 'PWA', 'Offline-first', 'Node.js', 'TypeScript', 'Supabase', 'Frappe', 'PostgreSQL']::text[]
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
  ('11', 'projects-bg/bg-proyecto2.jpg', 'https://github.com/Will855/app_prestamos', '', 11, now())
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
delete from public.project_content where project_id = '11';
insert into public.project_content (project_id, type, content, caption, "order") values
  ('11', 'text', E'## Ubii Lending\n\nPlataforma de **microcreditos y financiamiento** con soporte multi-moneda (tasa BCV), pagos P2P, integracion con Binance Pay, flujo KYC y gestion de cartera y cobranza en campo.\n\nCombina una **PWA dual** (prestatario y personal/prestamista, con operacion *offline-first*), una **API en Node.js/Express/TypeScript** y una pila **Supabase autoalojada**, con un core contable sobre **Frappe/ERPNext/Lending**.\n\nCodigo: <https://github.com/Will855/app_prestamos>', '', 0),
  ('11', 'text', E'### Que problema resuelve\n\nLa cobranza y el credito en campo ocurren donde no hay cobertura: la mesa tecnica necesita registrar pagos, visitas y mora **sin conexion** y sin perder datos ni duplicar operaciones cuando dos tablets trabajan a la vez.\n\n### Modulos\n\n| Modulo | Que hace |\n| --- | --- |\n| PWA prestatario | Préstamos, pagos, historial, perfil y KYC pendiente |\n| PWA staff | Cartera, mora, cobranza en campo y detalle de cada prestatario |\n| API | Autenticacion OTP, pagos P2P, prestamos, cuentas bancarias, KYC, permisos por rol y notificaciones |\n| Reglas de negocio | Tasa BCV multi-moneda, Binance Pay (verificacion criptografica del webhook) y gamificacion |\n| Core contable | Frappe Lending: contabilidad, prestamos y cobranza |', '', 1),
  ('11', 'text', E'### Arquitectura\n\n```mermaid\nflowchart TD\n  U[Usuarios] -->|HTTPS| P[Proxy inverso - Nginx]\n  P -->|"/"| PWA[PWA React 19 + Vite]\n  P -->|"/api/*"| API[API Express + TypeScript]\n  P -->|"/auth/v1/*"| GT[Supabase GoTrue]\n  P -->|"/rest/v1/*"| PR[Supabase PostgREST]\n  PWA -->|Cola local| D[(Dexie - IndexedDB)]\n  PWA -->|WebSocket| RT[Supabase Realtime]\n  API -->|SQL| PG[(Supabase Postgres 17)]\n  API -->|JWT| GT\n  API -->|REST + webhook| FR[Frappe / ERPNext / Lending]\n  FR --> M[(MariaDB 10.6)]\n  FR --> R[(Redis cache y cola)]\n```\n\n- **PWA**: React 19, TypeScript, Vite 6 y Tailwind; modo prestatario y modo staff segun el rol resuelto en backend.\n- **Offline-first**: base IndexedDB con `operations`, `portfolio` y `borrowers`; cola outbox con clave de idempotencia (`operationId`) y reintentos con backoff exponencial y jitter (los `4xx` no se reintentan).\n- **API**: Express 4 + TypeScript 5 con `pg`, `helmet`, `cors` estricto, `trust proxy`, rate limiting por tipo de ruta y permisos resueltos en base de datos (`get_ubii_staff_permissions`).\n- **Datos y tiempo real**: Postgres 17, GoTrue, PostgREST, Realtime y Storage autoalojados con Docker Compose; bucket privado `kyc-documents` para los documentos de KYC.\n- **Contabilidad**: bench de Frappe con las apps `frappe`, `erpnext` y `lending`, sobre MariaDB 10.6 y Redis.', '', 2);

-- -------------------------------------------------------------
-- Verificacion
-- -------------------------------------------------------------
-- select id, title, "order", demo_url from public.cards where id = '11';
-- select id, code_url, demo_url from public.projects_meta where id = '11';
-- select project_id, type, "order" from public.project_content where project_id = '11' order by "order";
