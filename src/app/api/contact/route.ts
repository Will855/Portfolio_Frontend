import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

// Rate limiting simple en memoria (útil para despliegues ligeros)
// Para producción real, lo ideal es usar Redis (ej. @upstash/redis)
// NOTA: este limite es por instancia: en Vercel cada lambda tiene su propia
// memoria, asi que el limite real puede ser mayor que 3/min por IP.
const rateLimit = new Map<string, { count: number; timestamp: number }>();

/** Tamano maximo del cuerpo de la peticion (16 KB). */
const MAX_BODY_BYTES = 16 * 1024;

/** Campos que el formulario publico envia y que deben ser cadenas. */
const STRING_FIELDS = ['name', 'email', 'message'] as const;

/**
 * Comprueba que la peticion viene del propio sitio.
 *
 * Sin esta comprobacion, cualquiera puede POSTear a `/api/contact` desde
 * otra web. Los navegadores simple-text (que no pasan por el preflight de
 * CORS) si llegarian al servidor; los que si pasan por el preflight no, pero
 * conviene no depender de eso.
 *
 * El `Origin` solo llega en peticiones del navegador; si no viene (curl,
 * scripts del servidor) se permite.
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

  // Detras de un proxy/CDN el host publico puede venir en `x-forwarded-host`.
  const host =
    req.headers.get('x-forwarded-host')?.split(',')[0].trim() ||
    req.headers.get('host') ||
    '';

  if (!host) return false;

  return originHost === host;
}

export async function POST(req: Request) {
  try {
    // 0) Origen: frena los envios desde otras webs (incluidos los
    //    `text/plain` que no pasan por el preflight de CORS).
    if (!isSameOrigin(req)) {
      return NextResponse.json(
        { error: 'Origen no permitido' },
        { status: 403 }
      );
    }

    // 1) Tamano del cuerpo: se rechaza antes de `req.json()` para no
    //    cargar en memoria un cuerpo arbitrariamente grande.
    const contentLength = req.headers.get('content-length');
    if (contentLength && Number(contentLength) > MAX_BODY_BYTES) {
      return NextResponse.json(
        { error: 'El cuerpo de la peticion es demasiado grande' },
        { status: 413 }
      );
    }

    const ip = req.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'unknown_ip';
    const now = Date.now();
    const userRate = rateLimit.get(ip) || { count: 0, timestamp: now };

    // Limitar a 3 peticiones por minuto
    if (now - userRate.timestamp < 60000) {
      if (userRate.count >= 3) {
        return NextResponse.json(
          { error: 'Has enviado demasiados mensajes. Por favor, espera un minuto.' },
          { status: 429 }
        );
      }
      userRate.count++;
    } else {
      userRate.count = 1;
      userRate.timestamp = now;
    }
    rateLimit.set(ip, userRate);

    // 2) Honeypot: el formulario lleva un campo oculto (`website`) que solo
    //    rellenan los robots. Si llega relleno se responde con exito pero no
    //    se inserta nada.
    const raw = await req.text();
    if (Buffer.byteLength(raw, 'utf8') > MAX_BODY_BYTES) {
      return NextResponse.json(
        { error: 'El cuerpo de la peticion es demasiado grande' },
        { status: 413 }
      );
    }

    let body: unknown;
    try {
      body = JSON.parse(raw);
    } catch {
      return NextResponse.json({ error: 'Cuerpo JSON invalido' }, { status: 400 });
    }

    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ error: 'Cuerpo JSON invalido' }, { status: 400 });
    }

    const payload = body as Record<string, unknown>;

    // El campo trampa debe llegar vacio. Cualquier valor relleno (no solo
    // una cadena) delata a un bot, asi que se comprueba el valor en general.
    const honeypot = payload.website;
    const honeypotFilled =
      honeypot !== undefined &&
      honeypot !== null &&
      (typeof honeypot !== 'string' || honeypot.trim() !== '');

    if (honeypotFilled) {
      // Bot: se responde con exito (para no darle pistas) pero no se guarda.
      return NextResponse.json({ success: true, message: 'Mensaje enviado correctamente' });
    }

    // 3) Tipos: `name`, `email` y `message` deben ser cadenas y `phone`
    //    cadena o nulo. Un tipo equivocado es un error del cliente (400),
    //    no un fallo del servidor (500).
    for (const field of STRING_FIELDS) {
      if (typeof payload[field] !== 'string') {
        return NextResponse.json(
          { error: `El campo "${field}" debe ser una cadena` },
          { status: 400 }
        );
      }
    }

    const phone = payload.phone ?? null;
    if (phone !== null && typeof phone !== 'string') {
      return NextResponse.json(
        { error: 'El campo "phone" debe ser una cadena o nulo' },
        { status: 400 }
      );
    }

    const name = payload.name as string;
    const email = payload.email as string;
    const message = payload.message as string;

    // 4. Validaciones en el backend
    if (!name || !email || !message) {
      return NextResponse.json({ error: 'Campos requeridos faltantes' }, { status: 400 });
    }

    if (name.length > 100 || email.length > 150 || message.length > 2000) {
      return NextResponse.json({ error: 'La longitud de los campos excede el límite permitido' }, { status: 400 });
    }

    const emailRegex = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;
    if (!emailRegex.test(email)) {
      return NextResponse.json({ error: 'Formato de email inválido' }, { status: 400 });
    }

    // 5. Insertar en Supabase usando SERVICE_ROLE
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    // IMPORTANTE: En producción debes tener SUPABASE_SERVICE_ROLE_KEY configurada.
    // Usamos el SERVICE ROLE porque le quitaremos el acceso público de "INSERT" a la base de datos.
    // La clave anonaria no puede insertar (las políticas de escritura exigen el
    // rol de servicio), asi que no se usa como reserva: si falta la clave de
    // servicio es un error de configuracion, no un 500 de Supabase.
    const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!supabaseUrl || !supabaseServiceKey) {
      console.error('Variables de Supabase faltantes (SUPABASE_SERVICE_ROLE_KEY)');
      return NextResponse.json({ error: 'Error de configuración del servidor' }, { status: 500 });
    }

    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const { error } = await supabase.from('contact_submissions').insert({
      name: name.trim(),
      email: email.trim(),
      phone: phone ? phone.trim() : null,
      message: message.trim()
    });

    if (error) {
      // No se registra el contenido del mensaje, solo el error de Supabase.
      console.error('Error insertando en Supabase:', error.message);
      return NextResponse.json({ error: 'Error al guardar el mensaje en la base de datos' }, { status: 500 });
    }

    return NextResponse.json({ success: true, message: 'Mensaje enviado correctamente' });
  } catch (error) {
    console.error('Error no controlado en /api/contact:', error);
    return NextResponse.json({ error: 'Error interno del servidor' }, { status: 500 });
  }
}
