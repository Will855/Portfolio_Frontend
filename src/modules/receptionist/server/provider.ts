/**
 * @file provider.ts
 * @description Unica pieza del servidor que habla con Vercel AI Gateway.
 *
 * Documentacion consultada el 2026-12-08:
 * https://vercel.com/docs/ai-gateway/sdks-and-apis/anthropic-messages-api
 *
 * El Gateway expone la API de Messages de Anthropic: se usa el SDK oficial
 * `@anthropic-ai/sdk` cambiando la `baseURL` por la del Gateway. El modelo
 * se indica con el prefijo del proveedor (`anthropic/...`), tal y como
 * aparece en el catalogo del Gateway.
 */

import Anthropic from '@anthropic-ai/sdk';

/** Base URL del Gateway (documentacion de Vercel). */
export const GATEWAY_BASE_URL = 'https://ai-gateway.vercel.sh';

/** Modelo por defecto: Claude Haiku 5.5 a traves del Gateway. */
export const DEFAULT_MODEL = 'anthropic/claude-haiku-5.5';

/** Tope de tokens de la respuesta (la brevedad se pide en el prompt). */
export const MAX_TOKENS = 1024;

/** Espera maxima de la llamada al proveedor, en milisegundos. */
export const PROVIDER_TIMEOUT_MS = 15_000;

/** Mensaje de la conversacion (roles validados por la ruta). */
export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

/** Error de configuracion: falta la clave del Gateway. */
export class MissingGatewayKeyError extends Error {
  constructor() {
    super('Falta AI_GATEWAY_API_KEY');
    this.name = 'MissingGatewayKeyError';
  }
}

/** Interfaz del proveedor: la ruta solo necesita `reply`. */
export interface ChatProvider {
  reply(messages: ChatMessage[], systemPrompt: string): Promise<string>;
}

/**
 * El primer mensaje de la API de Messages debe ser del usuario. El historial
 * llega del navegador, asi que se descartan los mensajes iniciales de
 * asistente en lugar de fiarse de quien lo envia.
 */
export function normalizeMessages(messages: ChatMessage[]): ChatMessage[] {
  const firstUser = messages.findIndex((m) => m.role === 'user');
  if (firstUser <= 0) return messages;
  return messages.slice(firstUser);
}

/**
 * Extrae el texto plano de la respuesta del modelo.
 *
 * Los bloques de razonamiento (`thinking`) no se incluyen: la respuesta que
 * ve el visitante es solo el texto.
 */
export function extractText(content: Anthropic.ContentBlock[]): string {
  return content
    .filter((block): block is Anthropic.TextBlock => block.type === 'text')
    .map((block) => block.text)
    .join('\n')
    .trim();
}

/**
 * Crea el proveedor real (Vercel AI Gateway).
 *
 * Lanza `MissingGatewayKeyError` si no hay clave configurada: es un error de
 * configuracion (503), no un fallo del proveedor (502).
 */
export function createGatewayProvider(): ChatProvider {
  const apiKey = process.env.AI_GATEWAY_API_KEY;
  if (!apiKey) throw new MissingGatewayKeyError();

  const model = process.env.RECEPTIONIST_MODEL || DEFAULT_MODEL;

  const client = new Anthropic({
    apiKey,
    baseURL: GATEWAY_BASE_URL,
    // Sin reintentos y con espera maxima: una peticion que falla o se
    // cuelga no se repite sola (cuesta dinero).
    maxRetries: 0,
    timeout: PROVIDER_TIMEOUT_MS,
  });

  return {
    async reply(messages: ChatMessage[], systemPrompt: string): Promise<string> {
      const response = await client.messages.create(
        {
          model,
          max_tokens: MAX_TOKENS,
          system: systemPrompt,
          messages: normalizeMessages(messages) as Anthropic.MessageParam[],
        },
        { timeout: PROVIDER_TIMEOUT_MS, maxRetries: 0 }
      );

      return extractText(response.content);
    },
  };
}
