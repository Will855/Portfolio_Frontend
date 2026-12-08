/**
 * @file route.ts
 * @description `POST /api/chat`: la unica ruta dinamica del sitio (junto a
 * `/api/contact`). Valida la peticion, aplica los limites de abuso y costo,
 * llama a Vercel AI Gateway y guarda la conversacion en Supabase.
 *
 * El proveedor, el limite por IP y el almacen de conversaciones se inyectan
 * desde `server/deps.ts`, para que las pruebas puedan simularlos.
 */

import { NextResponse } from 'next/server';
import {
  getConversations,
  getProvider,
  getRateLimiter,
} from '../../../modules/receptionist/server/deps';
import {
  buildSystemPrompt,
} from '../../../modules/receptionist/server/prompt';
import {
  ChatMessage,
} from '../../../modules/receptionist/server/provider';
import {
  RateLimitUnavailableError,
} from '../../../modules/receptionist/server/rateLimit';
import {
  ConversationsUnavailableError,
  RETENTION_DAYS,
} from '../../../modules/receptionist/server/conversations';

/** El endpoint corre en Node (usa `fs` para leer el conocimiento). */
export const runtime = 'nodejs';

/** Nunca se cachea: cada peticion tiene que pasar los limites. */
export const dynamic = 'force-dynamic';

/** Tamano maximo del cuerpo de la peticion (8 KB). */
const MAX_BODY_BYTES = 8 * 1024;

/** Numero maximo de mensajes por conversacion. */
const MAX_MESSAGES = 10;

/** Longitud maxima del texto de un mensaje. */
const MAX_CONTENT_LENGTH = 500;

/** UUID v4 (el que genera el navegador). */
const UUID_V4 =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** Tope de conversaciones nuevas por dia (UTC). */
const DEFAULT_DAILY_CAP = 10;

/**
 * Comprueba que la peticion viene del propio sitio.
 *
 * Misma comprobacion que usa `/api/contact`: si no llega `Origin` (curl,
 * scripts) se permite; si llega, tiene que ser el mismo host.
 */
function isSameOrigin(req: Request): boolean {
  const origin = req.headers.get('origin');
  if (!origin) return true;

  let originHost: string;
  try {
    originHost = new URL(origin).host;
  } catch {
    return false;
  }

  const host =
    req.headers.get('x-forwarded-host')?.split(',')[0].trim() ||
    req.headers.get('host') ||
    '';

  if (!host) return false;

  return originHost === host;
}

/** IP del visitante (solo se usa para el limite, nunca se guarda). */
function getClientIp(req: Request): string {
  return (
    req.headers.get('x-forwarded-for')?.split(',')[0].trim() ||
    req.headers.get('x-real-ip') ||
    'unknown_ip'
  );
}

/** Resultado de la validacion del cuerpo. */
type ValidationResult =
  | { ok: true; conversationId: string; messages: ChatMessage[] }
  | { ok: false; error: string };

/**
 * Valida el cuerpo de la peticion.
 *
 * El historial que envia el navegador es dato no confiable: se comprueba
 * que los roles sean `user`/`assistant` (nunca `system`), que el texto no
 * sea vacio ni excessively largo, y que el ultimo mensaje sea del visitante.
 */
export function validateChatRequest(body: unknown): ValidationResult {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { ok: false, error: 'Cuerpo JSON invalido' };
  }

  const payload = body as Record<string, unknown>;

  const { conversationId, messages } = payload;

  if (typeof conversationId !== 'string' || !UUID_V4.test(conversationId)) {
    return { ok: false, error: 'El conversationId no es un UUID v4 valido' };
  }

  if (!Array.isArray(messages) || messages.length < 1 || messages.length > MAX_MESSAGES) {
    return {
      ok: false,
      error: `La lista de mensajes debe tener entre 1 y ${MAX_MESSAGES} elementos`,
    };
  }

  const parsed: ChatMessage[] = [];

  for (const item of messages) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      return { ok: false, error: 'Cada mensaje debe ser un objeto' };
    }

    const { role, content } = item as Record<string, unknown>;

    if (role !== 'user' && role !== 'assistant') {
      return { ok: false, error: 'Cada mensaje debe ser de tipo user o assistant' };
    }

    if (typeof content !== 'string' || content.trim().length === 0) {
      return { ok: false, error: 'El contenido de cada mensaje debe ser texto no vacio' };
    }

    if (content.length > MAX_CONTENT_LENGTH) {
      return {
        ok: false,
        error: `El contenido de cada mensaje no puede pasar de ${MAX_CONTENT_LENGTH} caracteres`,
      };
    }

    parsed.push({ role, content });
  }

  if (parsed[parsed.length - 1].role !== 'user') {
    return { ok: false, error: 'El ultimo mensaje debe ser del visitante' };
  }

  return { ok: true, conversationId, messages: parsed };
}

/** Error corto para el visitante (nunca se incluyen detalles internos). */
function errorResponse(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

/** `POST /api/chat` */
export async function POST(req: Request) {
  // 1) Origen: frena los envios desde otras webs.
  if (!isSameOrigin(req)) {
    return errorResponse('Origen no permitido', 403);
  }

  // 2) Tamano del cuerpo: se rechaza antes de `req.json()` para no cargar en
  //    memoria un cuerpo arbitrariamente grande.
  const contentLength = req.headers.get('content-length');
  if (contentLength && Number(contentLength) > MAX_BODY_BYTES) {
    return errorResponse('El cuerpo de la peticion es demasiado grande', 413);
  }

  const raw = await req.text();
  if (Buffer.byteLength(raw, 'utf8') > MAX_BODY_BYTES) {
    return errorResponse('El cuerpo de la peticion es demasiado grande', 413);
  }

  // 3) JSON y validacion del contenido.
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return errorResponse('Cuerpo JSON invalido', 400);
  }

  const validation = validateChatRequest(body);
  if (!validation.ok) {
    return errorResponse(validation.error, 400);
  }

  const { conversationId, messages } = validation;

  // 4) Dependencias del servidor. Si falta la clave del Gateway, Redis o
  //    Supabase, es un problema de configuracion (503), no del visitante.
  let provider;
  let rateLimiter;
  let conversations;
  try {
    provider = getProvider();
    rateLimiter = getRateLimiter();
    conversations = getConversations();
  } catch (error) {
    console.error('Configuracion del recepcionista incompleta:', error);
    return errorResponse('El asistente no esta disponible ahora mismo', 503);
  }

  // 5) Limite por IP (10 por minuto y 30 por hora, en Redis compartido).
  try {
    const decision = await rateLimiter.check(getClientIp(req));
    if (!decision.allowed) {
      return errorResponse(
        'Has enviado demasiados mensajes. Espera un momento e intentalo de nuevo.',
        429
      );
    }
  } catch (error) {
    if (!(error instanceof RateLimitUnavailableError)) {
      console.error('Error inesperado en el limite por IP:', error);
    }
    return errorResponse('El asistente no esta disponible ahora mismo', 503);
  }

  // 6) Tope de conversaciones nuevas por dia (UTC) y retencion de 30 dias.
  const dailyCap = readDailyCap();
  try {
    const exists = await conversations.exists(conversationId);
    const countToday = await conversations.countToday();

    // La primera peticion de cada dia aprovecha para borrar lo que ya
    // cumple la retencion.
    if (countToday === 0) {
      await conversations.purgeOlderThan(RETENTION_DAYS);
    }

    // Una conversacion que ya existe no cuenta para el tope diario.
    if (!exists && countToday >= dailyCap) {
      return errorResponse(
        'Hoy se han alcanzado el limite de conversaciones. Intentalo manana.',
        429
      );
    }
  } catch (error) {
    if (!(error instanceof ConversationsUnavailableError)) {
      console.error('Error inesperado en el almacen de conversaciones:', error);
    }
    return errorResponse('El asistente no esta disponible ahora mismo', 503);
  }

  // 7) Llamada al modelo (Vercel AI Gateway), sin reintentos y con espera
  //    maxima de 15 s.
  let systemPrompt: string;
  try {
    systemPrompt = buildSystemPrompt();
  } catch (error) {
    console.error('No se pudo leer el conocimiento del recepcionista:', error);
    return errorResponse('El asistente no esta disponible ahora mismo', 503);
  }

  let reply: string;
  try {
    reply = await provider.reply(messages, systemPrompt);
  } catch (error) {
    console.error('Error del proveedor del recepcionista:', error);
    return errorResponse('No se pudo responder ahora mismo. Intentalo de nuevo.', 502);
  }

  if (!reply) {
    return errorResponse('No se pudo responder ahora mismo. Intentalo de nuevo.', 502);
  }

  // 8) Guardado de la conversacion (sin IP, sin navegador, sin cookies).
  try {
    await conversations.save(conversationId, [
      ...messages,
      { role: 'assistant', content: reply },
    ]);
  } catch (error) {
    if (!(error instanceof ConversationsUnavailableError)) {
      console.error('Error inesperado al guardar la conversacion:', error);
    }
    return errorResponse('El asistente no esta disponible ahora mismo', 503);
  }

  return NextResponse.json({ reply, conversationId });
}

/** Lee el tope diario del entorno. */
function readDailyCap(): number {
  const raw = process.env.RECEPTIONIST_DAILY_CAP;
  if (!raw) return DEFAULT_DAILY_CAP;
  const value = Number.parseInt(raw, 10);
  return Number.isFinite(value) && value > 0 ? value : DEFAULT_DAILY_CAP;
}

/** El endpoint solo acepta POST. */
export async function GET() {
  return NextResponse.json({ error: 'Metodo no permitido' }, { status: 405 });
}

export async function PUT() {
  return NextResponse.json({ error: 'Metodo no permitido' }, { status: 405 });
}

export async function PATCH() {
  return NextResponse.json({ error: 'Metodo no permitido' }, { status: 405 });
}

export async function DELETE() {
  return NextResponse.json({ error: 'Metodo no permitido' }, { status: 405 });
}
