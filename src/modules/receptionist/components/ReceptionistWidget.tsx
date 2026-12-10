/**
 * @file ReceptionistWidget.tsx
 * @description Widget de chat del recepcionista del portafolio.
 *
 * Boton flotante + panel con mensajes, preguntas sugeridas, aviso de
 * guardado y estados de carga, error y limite alcanzado.
 *
 * La respuesta del modelo se pinta como texto plano: nunca se usa
 * `dangerouslySetInnerHTML` ni un renderizador de Markdown.
 */

'use client';

import React, { useEffect, useRef, useState } from 'react';
import IonIcon from '@reacticons/ionicons';
import { useReceptionist } from '../hooks/useReceptionist';

/** Preguntas sugeridas (documento de diseno, seccion 6.3). */
const SUGGESTED_QUESTIONS = [
  '¿Que proyectos hay en el portafolio?',
  '¿Que tecnologias usa?',
  '¿Como puedo contactar con Wilmer?',
];

/** Aviso de guardado de conversaciones. */
const STORAGE_NOTICE =
  'Las conversaciones se guardan durante 30 dias para mejorar el asistente. No escribas datos personales.';

/** Enlace al formulario de contacto (seccion "Contacto" del pie de pagina). */
const CONTACT_LINK = '/#contacto';

const ReceptionistWidget: React.FC = () => {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const { messages, status, errorMessage, send } = useReceptionist();

  // Al abrir, el foco pasa al campo de texto.
  useEffect(() => {
    if (open) {
      inputRef.current?.focus();
    }
  }, [open]);

  // `Esc` cierra el panel.
  useEffect(() => {
    if (!open) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const text = draft;
    setDraft('');
    await send(text);
  };

  const handleSuggestion = async (question: string) => {
    await send(question);
  };

  const busy = status === 'loading';

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label="Preguntas: abrir el asistente del portafolio"
        aria-expanded={open}
        className="fixed bottom-4 right-4 z-[60] inline-flex items-center gap-2 rounded-full bg-blue-600 px-5 py-3 text-sm font-semibold text-white shadow-[0_0_20px_rgba(37,99,235,0.45)] transition-all duration-300 hover:scale-105 hover:bg-blue-500 motion-reduce:transition-none motion-reduce:hover:scale-100"
      >
        <IonIcon name="chatbubble-ellipses-outline" className="text-xl" />
        Preguntas
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Asistente del portafolio"
          className="fixed inset-0 z-[55] flex flex-col overflow-hidden bg-slate-950/95 backdrop-blur-lg sm:inset-auto sm:bottom-24 sm:right-4 sm:h-[32rem] sm:w-96 sm:rounded-2xl sm:border sm:border-white/10 sm:bg-white/5 sm:shadow-xl"
        >
          <header className="flex items-start justify-between gap-3 border-b border-white/10 px-4 py-3">
            <div>
              <h2 className="text-base font-semibold text-slate-50">
                Asistente del portafolio
              </h2>
              <p className="text-xs text-slate-300">
                Respuestas automaticas sobre los proyectos
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Cerrar el asistente del portafolio"
              className="rounded-full p-1 text-slate-300 transition-colors duration-300 hover:bg-white/10 hover:text-white motion-reduce:transition-none"
            >
              <IonIcon name="close-outline" className="text-xl" />
            </button>
          </header>

          <div
            role="log"
            aria-live="polite"
            aria-label="Mensajes del asistente"
            className="flex-1 space-y-3 overflow-y-auto px-4 py-3 text-sm text-slate-200"
          >
            {messages.length === 0 && (
              <>
                <p className="rounded-2xl bg-white/5 px-3 py-2 text-xs text-slate-300">
                  {STORAGE_NOTICE}
                </p>
                <p className="text-slate-300">
                  Escribe una pregunta sobre los proyectos, las tecnologias o
                  como contactar.
                </p>
              </>
            )}

            {messages.map((message, index) => (
              <div
                key={`${message.role}-${index}`}
                className={
                  message.role === 'user'
                    ? 'ml-auto max-w-[85%] rounded-2xl bg-blue-600/80 px-3 py-2 text-white'
                    : 'max-w-[85%] rounded-2xl bg-white/5 px-3 py-2 text-slate-100'
                }
              >
                {message.content}
              </div>
            ))}

            {busy && <p className="text-slate-300">Escribiendo...</p>}

            {status === 'error' && (
              <p role="alert" className="rounded-2xl bg-red-500/10 px-3 py-2 text-slate-200">
                {errorMessage || 'No se pudo responder ahora mismo.'}{' '}
                <a
                  href={CONTACT_LINK}
                  className="underline underline-offset-2 hover:text-white"
                >
                  Usa el formulario de contacto
                </a>
              </p>
            )}

            {status === 'limit' && (
              <p role="alert" className="rounded-2xl bg-amber-500/10 px-3 py-2 text-slate-200">
                {errorMessage || 'Has alcanzado el limite de mensajes.'}{' '}
                <a
                  href={CONTACT_LINK}
                  className="underline underline-offset-2 hover:text-white"
                >
                  Usa el formulario de contacto
                </a>
              </p>
            )}
          </div>

          {messages.length === 0 && (
            <ul className="flex flex-wrap gap-2 px-4 pb-2">
              {SUGGESTED_QUESTIONS.map((question) => (
                <li key={question}>
                  <button
                    type="button"
                    onClick={() => handleSuggestion(question)}
                    disabled={busy}
                    className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs text-slate-200 transition-all duration-300 hover:bg-white/10 disabled:opacity-50 motion-reduce:transition-none"
                  >
                    {question}
                  </button>
                </li>
              ))}
            </ul>
          )}

          <form
            onSubmit={handleSubmit}
            className="flex items-center gap-2 border-t border-white/10 px-4 py-3"
          >
            <label htmlFor="receptionist-input" className="sr-only">
              Escribe tu pregunta
            </label>
            <input
              id="receptionist-input"
              ref={inputRef}
              type="text"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              disabled={busy}
              placeholder="Escribe tu pregunta..."
              maxLength={500}
              className="flex-1 rounded-full border border-white/10 bg-black/40 px-4 py-2 text-sm text-slate-100 placeholder:text-slate-400 focus:border-blue-400 focus:outline-none disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={busy || draft.trim().length === 0}
              className="rounded-full bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition-all duration-300 hover:bg-blue-500 disabled:opacity-50 motion-reduce:transition-none"
            >
              Enviar
            </button>
          </form>
        </div>
      )}
    </>
  );
};

export default ReceptionistWidget;
