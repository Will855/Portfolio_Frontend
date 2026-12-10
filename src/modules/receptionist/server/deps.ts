/**
 * @file deps.ts
 * @description Punto de inyeccion de dependencias del recepcionista.
 *
 * La ruta usa estas fabricas (no las clases sueltas) para que las pruebas
 * puedan sustituir el proveedor, el limite por IP y el almacen de
 * conversaciones por dobles sin tocar la base de datos ni la red.
 */

import {
  createGatewayProvider,
  ChatProvider,
} from './provider';
import {
  createRedisRateLimiter,
  RateLimiter,
} from './rateLimit';
import {
  createSupabaseConversationStore,
  ConversationStore,
} from './conversations';

/** Dependencias que usa la ruta. */
export interface ReceptionistDeps {
  provider: ChatProvider;
  rateLimiter: RateLimiter;
  conversations: ConversationStore;
}

/** Sustituciones injectadas por las pruebas. */
const overrides: Partial<ReceptionistDeps> = {};

/** Instancias reales creadas bajo demanda (se cachean). */
const cache: Partial<ReceptionistDeps> = {};

/** Proveedor del modelo (Vercel AI Gateway). */
export function getProvider(): ChatProvider {
  if (overrides.provider) return overrides.provider;
  if (!cache.provider) cache.provider = createGatewayProvider();
  return cache.provider;
}

/** Limitador por IP (Upstash Redis). */
export function getRateLimiter(): RateLimiter {
  if (overrides.rateLimiter) return overrides.rateLimiter;
  if (!cache.rateLimiter) cache.rateLimiter = createRedisRateLimiter();
  return cache.rateLimiter;
}

/** Almacen de conversaciones (Supabase). */
export function getConversations(): ConversationStore {
  if (overrides.conversations) return overrides.conversations;
  if (!cache.conversations) cache.conversations = createSupabaseConversationStore();
  return cache.conversations;
}

/** Sustituye dependencias (solo para pruebas). */
export function setDeps(next: Partial<ReceptionistDeps>): void {
  Object.assign(overrides, next);
}

/** Quita las sustituciones y la cache (solo para pruebas). */
export function resetDeps(): void {
  for (const key of Object.keys(overrides) as (keyof ReceptionistDeps)[]) {
    delete overrides[key];
  }
  for (const key of Object.keys(cache) as (keyof ReceptionistDeps)[]) {
    delete cache[key];
  }
}
