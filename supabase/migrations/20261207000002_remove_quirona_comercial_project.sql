-- =============================================================
-- Retira el proyecto '9' (Quirona Comercial) del portfolio.
--
-- Motivo: la tarjeta '9' duplicaba la tarjeta "Quirona". Su demo
-- (https://quirona-comercial.vercel.app) devuelve un 307 y redirige a
-- https://quirona.parz7val.online, que es exactamente la misma web que
-- usa la tarjeta "Quirona". En el portfolio se mostraban dos tarjetas
-- apuntando al mismo sitio, asi que se elimina la duplicada.
--
-- Idempotente: los `delete` no fallan si las filas ya no existen, por lo
-- que se puede reejecutar sin efectos ni errores.
-- =============================================================

-- -------------------------------------------------------------
-- 1) Contenido editable por proyecto (tabla `project_content`)
-- -------------------------------------------------------------
delete from public.project_content where project_id = '9';

-- -------------------------------------------------------------
-- 2) Metadata de proyectos (tabla `projects_meta`)
-- -------------------------------------------------------------
delete from public.projects_meta where id = '9';

-- -------------------------------------------------------------
-- 3) Tarjeta del catalogo (tabla `cards`)
-- -------------------------------------------------------------
delete from public.cards where id = '9';

-- -------------------------------------------------------------
-- Verificacion (ejecutar a mano si se desea)
-- -------------------------------------------------------------
-- select id, title, "order" from public.cards where id = '9';
-- select id from public.projects_meta where id = '9';
-- select project_id from public.project_content where project_id = '9';
