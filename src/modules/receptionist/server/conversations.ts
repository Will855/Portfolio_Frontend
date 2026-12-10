/**
 * @file conversations.ts
 * @description Guardado de las conversaciones del recepcionista en Supabase.
 *
 * Solo se guarda el texto de los mensajes y las horas: ni IP, ni navegador,
 * ni cookies. La tabla tiene RLS sin politicas para `anon`/`authenticated`,
 * asi que solo entra la clave de servicio del servidor.
 */

import { createClient, SupabaseClient } from '@supabase/supabase-js';
import type { ChatMessage } from './provider';

/** Nombre de la tabla de conversaciones. */
export const CONVERSATIONS_TABLE = 'receptionist_conversations';

/** Dias que se guardan las conversaciones (retencion). */
export const RETENTION_DAYS = 30;

/** Error de configuracion o de disponibilidad de Supabase. */
export class ConversationsUnavailableError extends Error {
  constructor(message = 'El almacen de conversaciones no esta disponible') {
    super(message);
    this.name = 'ConversationsUnavailableError';
  }
}

/** Interfaz del almacen de conversaciones. */
export interface ConversationStore {
  /** ¿Existe ya la conversacion? (si existe, no cuenta para el tope diario) */
  exists(id: string): Promise<boolean>;
  /** Numero de conversaciones creadas hoy (UTC). */
  countToday(): Promise<number>;
  /** Borra las conversaciones con mas de `days` dias. */
  purgeOlderThan(days: number): Promise<void>;
  /** Guarda (o actualiza) la conversacion. */
  save(id: string, messages: ChatMessage[]): Promise<void>;
}

/** Inicio del dia en UTC (el conteo diario se hace por dia UTC). */
export function startOfUtcDay(now: Date = new Date()): string {
  const start = new Date(now);
  start.setUTCHours(0, 0, 0, 0);
  return start.toISOString();
}

/** Instancia de Supabase con la clave de servicio. */
function createServiceClient(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceKey) {
    throw new ConversationsUnavailableError(
      'Faltan NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY'
    );
  }

  return createClient(url, serviceKey);
}

/** Crea el almacen real de conversaciones sobre Supabase. */
export function createSupabaseConversationStore(): ConversationStore {
  const supabase = createServiceClient();

  return {
    async exists(id: string): Promise<boolean> {
      const { data, error } = await supabase
        .from(CONVERSATIONS_TABLE)
        .select('id')
        .eq('id', id)
        .limit(1);

      if (error) {
        console.error('Error al leer la conversacion:', error.message);
        throw new ConversationsUnavailableError();
      }

      return Array.isArray(data) && data.length > 0;
    },

    async countToday(): Promise<number> {
      const { count, error } = await supabase
        .from(CONVERSATIONS_TABLE)
        .select('id', { count: 'exact', head: true })
        .gte('created_at', startOfUtcDay());

      if (error) {
        console.error('Error al contar las conversaciones de hoy:', error.message);
        throw new ConversationsUnavailableError();
      }

      return count ?? 0;
    },

    async purgeOlderThan(days: number): Promise<void> {
      const limit = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();

      const { error } = await supabase
        .from(CONVERSATIONS_TABLE)
        .delete()
        .lt('created_at', limit);

      if (error) {
        console.error('Error al borrar conversaciones antiguas:', error.message);
        throw new ConversationsUnavailableError();
      }
    },

    async save(id: string, messages: ChatMessage[]): Promise<void> {
      const { error } = await supabase.from(CONVERSATIONS_TABLE).upsert({
        id,
        messages,
        updated_at: new Date().toISOString(),
      });

      if (error) {
        console.error('Error al guardar la conversacion:', error.message);
        throw new ConversationsUnavailableError();
      }
    },
  };
}
