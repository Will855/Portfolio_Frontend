/**
 * @file rateLimit.ts
 * @description Limite de peticiones por IP del recepcionista.
 *
 * El almacen es Upstash Redis (REST), compartido entre instancias de Vercel:
 * un `Map` en memoria no sirve, porque cada lambda tendria su propio.
 *
 * La IP nunca se guarda en claro ni en la tabla de conversaciones: se
 * guarda un hash con caducidad, que solo sirve para contar.
 */

import { createHash } from 'node:crypto';
import { Redis } from '@upstash/redis';

/** Ventanas y limites por defecto. */
export const DEFAULT_PER_MINUTE = 10;
export const DEFAULT_PER_HOUR = 30;

/** Segundos de cada ventana. */
const MINUTE_WINDOW_SECONDS = 60;
const HOUR_WINDOW_SECONDS = 3600;

/** Error de configuracion o de disponibilidad del almacen de limite. */
export class RateLimitUnavailableError extends Error {
  constructor(message = 'El almacen de limites no esta disponible') {
    super(message);
    this.name = 'RateLimitUnavailableError';
  }
}

/** Resultado de comprobar el limite de una IP. */
export interface RateLimitDecision {
  allowed: boolean;
  /** Ventana que se ha agotado (si se ha denegado). */
  reason?: 'minute' | 'hour';
}

/** Interfaz del limitador: la ruta solo necesita `check`. */
export interface RateLimiter {
  check(ip: string): Promise<RateLimitDecision>;
}

/** Lee un limite del entorno (`RECEPTIONIST_IP_PER_MINUTE`, etc.). */
function readLimit(name: string, fallback: number): number {
  const raw = process.env[name];
  if (!raw) return fallback;
  const value = Number.parseInt(raw, 10);
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

/**
 * Hash de la IP con una sal del servidor.
 *
 * La sal puede ser `RECEPTIONIST_IP_SALT`; si no esta, se usa la clave de
 * servicio de Supabase (que el servidor ya tiene) y, en ultimo termino, una
 * constante. Sin sal el hash seria reversible por fuerza bruta sobre el
 * espacio de IPv4, asi que la sal importa.
 */
export function hashIp(ip: string): string {
  const salt =
    process.env.RECEPTIONIST_IP_SALT ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    'receptionist';

  return createHash('sha256')
    .update(`${salt}:${ip}`)
    .digest('hex')
    .slice(0, 32);
}

/** Crea el limitador real sobre Upstash Redis. */
export function createRedisRateLimiter(): RateLimiter {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;

  if (!url || !token) {
    throw new RateLimitUnavailableError('Faltan UPSTASH_REDIS_REST_URL/TOKEN');
  }

  const redis = new Redis({ url, token });
  const perMinute = readLimit('RECEPTIONIST_IP_PER_MINUTE', DEFAULT_PER_MINUTE);
  const perHour = readLimit('RECEPTIONIST_IP_PER_HOUR', DEFAULT_PER_HOUR);

  return {
    async check(ip: string): Promise<RateLimitDecision> {
      const hash = hashIp(ip);
      const minuteKey = `receptionist:ip:${hash}:m`;
      const hourKey = `receptionist:ip:${hash}:h`;

      try {
        const [minuteCount, hourCount] = await Promise.all([
          redis.incr(minuteKey),
          redis.incr(hourKey),
        ]);

        // La caducidad se pone solo en el primer incremento de la ventana:
        // refrescarla en cada peticion convertiria el limite en una ventana
        // deslizante que nunca caduca con trafico continuo.
        if (minuteCount === 1) {
          await redis.expire(minuteKey, MINUTE_WINDOW_SECONDS);
        }
        if (hourCount === 1) {
          await redis.expire(hourKey, HOUR_WINDOW_SECONDS);
        }

        if (minuteCount > perMinute) return { allowed: false, reason: 'minute' };
        if (hourCount > perHour) return { allowed: false, reason: 'hour' };

        return { allowed: true };
      } catch (error) {
        console.error('Error en el limite por IP:', error);
        // Un endpoint que cuesta dinero no puede quedar sin limite.
        throw new RateLimitUnavailableError();
      }
    },
  };
}
