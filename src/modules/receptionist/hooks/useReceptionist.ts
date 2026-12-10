/**
 * @file useReceptionist.ts
 * @description Estado de la conversacion en el navegador.
 *
 * La conversacion vive solo en la memoria de la pestana: no se guarda en
 * `localStorage` ni en cookies. El navegador manda los ultimos mensajes en
 * cada peticion; el servidor no guarda estado de conversacion.
 */

'use client';

import { useCallback, useRef, useState } from 'react';

/** Mensaje mostrado en el panel. */
export interface ChatMessageView {
  role: 'user' | 'assistant';
  content: string;
}

/** Estado del envio. */
export type ReceptionistStatus = 'idle' | 'loading' | 'error' | 'limit';

/** Tope de mensajes que acepta la ruta (se envia como mucho ese numero). */
export const MAX_MESSAGES = 10;

/** Resultado del hook. */
export interface UseReceptionistResult {
  messages: ChatMessageView[];
  status: ReceptionistStatus;
  errorMessage: string | null;
  send: (text: string) => Promise<void>;
  reset: () => void;
}

/** Genera un UUID v4 (con reserva para navegadores sin `crypto.randomUUID`). */
export function createConversationId(): string {
  const cryptoRef = typeof globalThis !== 'undefined' ? globalThis.crypto : undefined;

  if (cryptoRef && typeof cryptoRef.randomUUID === 'function') {
    return cryptoRef.randomUUID();
  }

  const bytes = new Uint8Array(16);
  if (cryptoRef && typeof cryptoRef.getRandomValues === 'function') {
    cryptoRef.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }

  // Version 4 y variante 10xx (RFC 4122).
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;

  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');

  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20),
  ].join('-');
}

/**
 * Hook de la conversacion: envia mensajes a `POST /api/chat` y mantiene el
 * historial en memoria.
 */
export function useReceptionist(): UseReceptionistResult {
  const [messages, setMessages] = useState<ChatMessageView[]>([]);
  const [status, setStatus] = useState<ReceptionistStatus>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // El identificador de conversacion se genera una vez por pestana.
  const conversationIdRef = useRef<string>(createConversationId());

  const send = useCallback(async (text: string) => {
    const content = text.trim();
    if (!content) return;

    const userMessage: ChatMessageView = { role: 'user', content };

    // Solo se manda la ultima ventana de mensajes: la ruta acepta 10.
    const history = messages.slice(-(MAX_MESSAGES - 1));
    const payload = [...history, userMessage];

    setMessages((prev) => [...prev, userMessage]);
    setStatus('loading');
    setErrorMessage(null);

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          conversationId: conversationIdRef.current,
          messages: payload,
        }),
      });

      if (!response.ok) {
        let message = 'No se pudo responder ahora mismo. Intentalo de nuevo.';
        try {
          const data = await response.json();
          if (data && typeof data.error === 'string' && data.error) {
            message = data.error;
          }
        } catch {
          // Se usa el mensaje por defecto.
        }

        setStatus(response.status === 429 ? 'limit' : 'error');
        setErrorMessage(message);
        return;
      }

      const data = await response.json();
      const reply = typeof data?.reply === 'string' ? data.reply : '';

      setMessages((prev) => [...prev, { role: 'assistant', content: reply }]);
      setStatus('idle');
    } catch {
      setStatus('error');
      setErrorMessage('No se pudo conectar con el asistente. Intentalo de nuevo.');
    }
  }, [messages]);

  const reset = useCallback(() => {
    setMessages([]);
    setStatus('idle');
    setErrorMessage(null);
    conversationIdRef.current = createConversationId();
  }, []);

  return { messages, status, errorMessage, send, reset };
}
