-- =============================================================
-- Recepcionista del portafolio: conversaciones
--   Fecha: 2026-12-08
--
-- Tabla donde se guardan las conversaciones del widget de chat.
--
-- - La clave primaria es el `conversationId` que genera el navegador (UUID v4).
-- - Solo se guarda el texto de los mensajes y las horas: ni IP, ni navegador,
--   ni cookies. La IP solo se usa (hasheada) para el limite por IP.
-- - RLS activado y SIN politicas para `anon` ni `authenticated`: solo entra la
--   clave de servicio del servidor (`SUPABASE_SERVICE_ROLE_KEY`).
-- - Retencion de 30 dias: la ruta borra las filas antiguas en la primera
--   peticion de cada dia (dia UTC).
-- - El texto guardado es dato no confiable: nunca se usa como instruccion ni
--   se vuelve a inyectar en el prompt.
--
-- La aplica el owner; el worker no la aplica en produccion.
-- =============================================================

create table if not exists public.receptionist_conversations (
  id uuid primary key,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  messages jsonb not null default '[]'::jsonb,
  constraint receptionist_conversations_messages_is_array
    check (jsonb_typeof(messages) = 'array'),
  constraint receptionist_conversations_messages_max_10
    check (jsonb_array_length(messages) <= 10)
);

comment on table public.receptionist_conversations is
  'Conversaciones del recepcionista del portafolio. Solo el servidor (clave de servicio) escribe y lee. Retencion de 30 dias.';

alter table public.receptionist_conversations enable row level security;

-- Sin politicas: `anon` y `authenticated` no pueden leer ni escribir.
revoke all on table public.receptionist_conversations from anon, authenticated;

-- `updated_at` se mantiene solo (misma funcion que el resto de tablas).
drop trigger if exists set_receptionist_conversations_updated_at
  on public.receptionist_conversations;
create trigger set_receptionist_conversations_updated_at
before update on public.receptionist_conversations
for each row execute function public.set_current_timestamp_updated_at();

-- Indice para el conteo diario y el borrado por retencion.
create index if not exists receptionist_conversations_created_at_idx
  on public.receptionist_conversations (created_at);

-- Verificacion (ejecutar a mano si se desea):
-- select id, created_at, jsonb_array_length(messages) from public.receptionist_conversations order by created_at desc;
