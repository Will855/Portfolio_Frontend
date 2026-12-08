# Recepcionista del portafolio

Asistente de chat del sitio publico (`parz7val.online`): responde preguntas de
los visitantes sobre los proyectos, las tecnologias y la forma de contacto. No
es una persona, no ejecuta acciones y no tiene herramientas.

- Widget: `src/modules/receptionist/components/ReceptionistWidget.tsx`
- Ruta: `src/app/api/chat/route.ts` (unica ruta dinamica nueva)
- Conocimiento: `src/modules/receptionist/knowledge.md` (texto fijo, versionado)
- Prompt del sistema: `src/modules/receptionist/server/prompt.ts`
- Proveedor: `src/modules/receptionist/server/provider.ts` (Vercel AI Gateway)
- Limite por IP: `src/modules/receptionist/server/rateLimit.ts` (Upstash Redis)
- Conversaciones: `src/modules/receptionist/server/conversations.ts` (Supabase)
- Migracion: `supabase/migrations/20261208130000_receptionist_conversations.sql`
- Prueba de comportamiento: `scripts/receptionist-check.mjs`

## Variables de entorno (todas de servidor)

| Variable | Ejemplo | Para que sirve |
| --- | --- | --- |
| `AI_GATEWAY_API_KEY` | clave del Gateway | Autenticacion en Vercel AI Gateway. **Con presupuesto mensual (D3: USD 2).** |
| `RECEPTIONIST_MODEL` | `anthropic/claude-haiku-5.5` | Modelo del Gateway (opcional, ese es el valor por defecto). |
| `RECEPTIONIST_DAILY_CAP` | `10` | Conversaciones nuevas por dia (UTC). |
| `RECEPTIONIST_IP_PER_MINUTE` | `10` | Mensajes por minuto y IP. |
| `RECEPTIONIST_IP_PER_HOUR` | `30` | Mensajes por hora e IP. |
| `UPSTASH_REDIS_REST_URL` | url del almacen | Limite por IP compartido entre instancias. |
| `UPSTASH_REDIS_REST_TOKEN` | token del almacen | Limite por IP compartido entre instancias. |
| `NEXT_PUBLIC_SUPABASE_URL` | url del proyecto | Ya existe en el proyecto. |
| `SUPABASE_SERVICE_ROLE_KEY` | clave de servicio | Ya existe: se usa para escribir y contar conversaciones. |

Ninguna de estas variables lleva el prefijo `NEXT_PUBLIC_`: la clave del
Gateway nunca llega al navegador.

## Puesta en marcha (la hace el owner)

1. **Supabase**: aplicar la migracion
   `supabase/migrations/20261208130000_receptionist_conversations.sql` en el
   panel (SQL Editor) o con `supabase db push`. Crea la tabla
   `receptionist_conversations` con RLS sin politicas para `anon` y
   `authenticated`: solo entra la clave de servicio.
2. **Upstash Redis**: crear una base de datos (el plan gratuito vale) y copiar
   `UPSTASH_REDIS_REST_URL` y `UPSTASH_REDIS_REST_TOKEN` a las variables de
   entorno de Vercel.
3. **Vercel AI Gateway**: crear una API key con **presupuesto mensual** (D3
   recomienda USD 2) y guardarla en `AI_GATEWAY_API_KEY`.
4. **Vercel**: anadir las variables de entorno (Production y Preview) y
   desplegar. La rama `main` despliega solo.

Sin Redis o sin Supabase la ruta responde `503` y el widget muestra el enlace
al formulario de contacto: un endpoint que cuesta dinero no queda sin limite.

## Comprobacion del comportamiento

Con la clave del Gateway puesta en el entorno (o en `.env.local`):

```bash
npm run check:receptionist
```

Envia las 12 preguntas de referencia al proveedor real y muestra las
respuestas para revisarlas a mano. Cuesta alrededor de un centimo por
ejecucion y **no** forma parte de `npm test`.

## Guardado y privacidad

- Las conversaciones se guardan en `public.receptionist_conversations` con el
  texto de los mensajes y las horas. **No** se guarda IP, navegador ni cookies.
- La IP se usa solo para el limite y se guarda como hash con caducidad en
  Redis.
- Retencion de 30 dias: la primera peticion de cada dia borra lo que ya la
  cumple.
- El widget avisa de esto antes del primer mensaje.
- El texto guardado es dato no confiable: nunca se usa como instruccion ni se
  vuelve a inyectar en el prompt.

## Actualizar el conocimiento

`src/modules/receptionist/knowledge.md` se edita a mano. La seccion de
proyectos se copia de la tabla publica `cards` de Supabase (titulo,
descripcion y enlaces tal como los ve el visitante). Si el owner edita las
cards, hay que volver a copiar esa seccion.

El parrafo de "Perfil" es un borrador sin confirmar (decision D7 del
documento de diseno): esta marcado con un comentario en el propio archivo.
