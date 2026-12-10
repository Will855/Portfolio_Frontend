/**
 * @file ReceptionistWidget.test.tsx
 * @description Pruebas del widget del recepcionista.
 *
 * La red se simula con un doble de `fetch`: no se llama a la API real.
 */

import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ReceptionistWidget from './ReceptionistWidget';

/** Respuesta simulada de `POST /api/chat`. */
function jsonResponse(status: number, body: unknown) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as unknown as Response;
}

describe('ReceptionistWidget', () => {
  const fetchMock = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    global.fetch = fetchMock as unknown as typeof fetch;
    fetchMock.mockResolvedValue(
      jsonResponse(200, { reply: 'Hay dos proyectos publicos.', conversationId: 'x' })
    );
  });

  it('abre y cierra el panel', async () => {
    const user = userEvent.setup();
    render(<ReceptionistWidget />);

    const boton = screen.getByRole('button', { name: /Preguntas/ });
    expect(boton).toHaveAttribute('aria-expanded', 'false');

    await user.click(boton);
    expect(boton).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('Asistente del portafolio')).toBeInTheDocument();
    expect(
      screen.getByText('Respuestas automaticas sobre los proyectos')
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Cerrar el asistente/ }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('muestra el aviso de guardado antes del primer mensaje', async () => {
    const user = userEvent.setup();
    render(<ReceptionistWidget />);

    await user.click(screen.getByRole('button', { name: /Preguntas/ }));

    expect(
      screen.getByText(/Las conversaciones se guardan durante 30 dias/)
    ).toBeInTheDocument();
    expect(
      screen.getByText(/No escribas datos personales/)
    ).toBeInTheDocument();
  });

  it('ofrece las tres preguntas sugeridas', async () => {
    const user = userEvent.setup();
    render(<ReceptionistWidget />);

    await user.click(screen.getByRole('button', { name: /Preguntas/ }));

    expect(screen.getByRole('button', { name: '¿Que proyectos hay en el portafolio?' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '¿Que tecnologias usa?' })).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: '¿Como puedo contactar con Wilmer?' })
    ).toBeInTheDocument();
  });

  it('envia un mensaje y muestra la respuesta', async () => {
    const user = userEvent.setup();
    render(<ReceptionistWidget />);

    await user.click(screen.getByRole('button', { name: /Preguntas/ }));

    await user.type(screen.getByLabelText('Escribe tu pregunta'), 'Hola');
    await user.click(screen.getByRole('button', { name: 'Enviar' }));

    await waitFor(() => {
      expect(screen.getByText('Hay dos proyectos publicos.')).toBeInTheDocument();
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/chat');
    expect(init.method).toBe('POST');

    const cuerpo = JSON.parse(init.body);
    expect(cuerpo.conversationId).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
    );
    expect(cuerpo.messages).toEqual([{ role: 'user', content: 'Hola' }]);
  });

  it('muestra el estado de carga mientras responde', async () => {
    const user = userEvent.setup();

    let resolver: (value: Response) => void = () => {};
    fetchMock.mockImplementation(
      () =>
        new Promise<Response>((resolve) => {
          resolver = resolve;
        })
    );

    render(<ReceptionistWidget />);

    await user.click(screen.getByRole('button', { name: /Preguntas/ }));
    await user.type(screen.getByLabelText('Escribe tu pregunta'), 'Hola');
    await user.click(screen.getByRole('button', { name: 'Enviar' }));

    await waitFor(() => {
      expect(screen.getByText('Escribiendo...')).toBeInTheDocument();
    });

    resolver(jsonResponse(200, { reply: 'Listo' }));

    await waitFor(() => {
      expect(screen.getByText('Listo')).toBeInTheDocument();
    });
  });

  it('muestra el error con el enlace al formulario de contacto', async () => {
    const user = userEvent.setup();
    fetchMock.mockResolvedValue(
      jsonResponse(500, { error: 'No se pudo responder ahora mismo.' })
    );

    render(<ReceptionistWidget />);

    await user.click(screen.getByRole('button', { name: /Preguntas/ }));
    await user.type(screen.getByLabelText('Escribe tu pregunta'), 'Hola');
    await user.click(screen.getByRole('button', { name: 'Enviar' }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toBeInTheDocument();
    });

    expect(screen.getByText(/Usa el formulario de contacto/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /formulario de contacto/ })).toHaveAttribute(
      'href',
      '/#contacto'
    );
  });

  it('muestra el limite alcanzado con el enlace al formulario de contacto', async () => {
    const user = userEvent.setup();
    fetchMock.mockResolvedValue(
      jsonResponse(429, { error: 'Has enviado demasiados mensajes.' })
    );

    render(<ReceptionistWidget />);

    await user.click(screen.getByRole('button', { name: /Preguntas/ }));
    await user.type(screen.getByLabelText('Escribe tu pregunta'), 'Hola');
    await user.click(screen.getByRole('button', { name: 'Enviar' }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toBeInTheDocument();
    });

    expect(screen.getByText(/Has enviado demasiados mensajes/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /formulario de contacto/ })).toBeInTheDocument();
  });

  it('no interpreta el HTML de la respuesta', async () => {
    const user = userEvent.setup();
    fetchMock.mockResolvedValue(
      jsonResponse(200, { reply: '<b>hola</b> <script>x</script>' })
    );

    const { container } = render(<ReceptionistWidget />);

    await user.click(screen.getByRole('button', { name: /Preguntas/ }));
    await user.type(screen.getByLabelText('Escribe tu pregunta'), 'Hola');
    await user.click(screen.getByRole('button', { name: 'Enviar' }));

    await waitFor(() => {
      expect(screen.getByText(/<b>hola<\/b>/)).toBeInTheDocument();
    });

    // La respuesta se pinta como texto: no hay etiquetas interpretadas.
    expect(container.querySelector('b')).toBeNull();
    expect(container.querySelector('script')).toBeNull();
  });

  it('cierra el panel con la tecla Escape', async () => {
    const user = userEvent.setup();
    render(<ReceptionistWidget />);

    await user.click(screen.getByRole('button', { name: /Preguntas/ }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    await user.keyboard('{Escape}');

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
  });

  it('manda el foco al campo de texto al abrir', async () => {
    const user = userEvent.setup();
    render(<ReceptionistWidget />);

    await user.click(screen.getByRole('button', { name: /Preguntas/ }));

    await waitFor(() => {
      expect(screen.getByLabelText('Escribe tu pregunta')).toHaveFocus();
    });
  });
});
