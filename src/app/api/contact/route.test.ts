/**
 * @file route.test.ts
 * @description Pruebas del endurecimiento de `POST /api/contact`.
 *
 * Solo se prueban cuerpos invalidos: nunca se envia un mensaje valido,
 * porque eso escribiria en la base de datos de produccion.
 *
 * El endpoint corre en el runtime de Node, que es donde existen las
 * clases `Request`/`Response`/`Headers` globales (jsdom no las trae).
 *
 * @jest-environment node
 */

const insertMock = jest.fn().mockResolvedValue({ error: null });
const createClientMock = jest.fn((_url: string, _key: string) => ({
  from: jest.fn(() => ({ insert: insertMock })),
}));

jest.mock('@supabase/supabase-js', () => ({
  createClient: (url: string, key: string) => createClientMock(url, key),
}));

import { POST } from './route';

/** Peticion con cabeceras por defecto y un cuerpo JSON. */
function makeRequest(body: unknown, headers: Record<string, string> = {}) {
  return new Request('http://localhost:3000/api/contact', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      // Cada prueba usa una IP distinta para no chocar con el limite de
      // 3 peticiones por minuto que aplica el endpoint.
      'X-Forwarded-For': `10.0.0.${Math.floor(Math.random() * 250) + 1}`,
      ...headers,
    },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

describe('POST /api/contact', () => {
  const ORIGINAL_ENV = { ...process.env };

  beforeEach(() => {
    jest.clearAllMocks();
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://project.supabase.co';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-role-key';
  });

  afterEach(() => {
    process.env = { ...ORIGINAL_ENV };
  });

  it('rechaza con 403 las peticiones de otro origen', async () => {
    const res = await POST(
      makeRequest(
        { name: 'A', email: 'a@b.co', message: 'hola' },
        { Origin: 'https://sitio-malicioso.example.com', Host: 'localhost:3000' }
      )
    );

    expect(res.status).toBe(403);
    expect(insertMock).not.toHaveBeenCalled();
  });

  it('acepta las peticiones del propio origen', async () => {
    const res = await POST(
      makeRequest(
        { name: 'A', email: 'a@b.co', message: 'hola' },
        { Origin: 'http://localhost:3000', Host: 'localhost:3000' }
      )
    );

    // Llega hasta Supabase (aqui no se valida la clave real).
    expect(res.status).toBe(200);
    expect(insertMock).toHaveBeenCalledTimes(1);
  });

  it('rechaza con 413 los cuerpos de mas de 16 KB', async () => {
    const res = await POST(
      makeRequest({ name: 'A', email: 'a@b.co', message: 'x'.repeat(20_000) })
    );

    expect(res.status).toBe(413);
    expect(insertMock).not.toHaveBeenCalled();
  });

  it('devuelve 400 (no 500) si los tipos de los campos no son cadenas', async () => {
    const res = await POST(
      makeRequest({ name: 123, email: 'a@b.co', message: 'hola' })
    );

    expect(res.status).toBe(400);
    expect(insertMock).not.toHaveBeenCalled();
  });

  it('devuelve 400 si `phone` no es cadena ni nulo', async () => {
    const res = await POST(
      makeRequest({ name: 'A', email: 'a@b.co', phone: 555, message: 'hola' })
    );

    expect(res.status).toBe(400);
    expect(insertMock).not.toHaveBeenCalled();
  });

  it('devuelve 400 si el cuerpo no es JSON valido', async () => {
    const res = await POST(makeRequest('esto no es json'));

    expect(res.status).toBe(400);
    expect(insertMock).not.toHaveBeenCalled();
  });

  it('responde con exito pero no inserta nada cuando el honeypot viene relleno', async () => {
    const res = await POST(
      makeRequest({
        name: 'Bot',
        email: 'bot@example.com',
        message: 'spam',
        website: 'https://spam.example.com',
      })
    );

    expect(res.status).toBe(200);
    expect(insertMock).not.toHaveBeenCalled();
  });

  it('inserta cuando el honeypot viene vacio', async () => {
    const res = await POST(
      makeRequest({
        name: 'A',
        email: 'a@b.co',
        message: 'hola',
        website: '',
      })
    );

    expect(res.status).toBe(200);
    expect(insertMock).toHaveBeenCalledTimes(1);
  });

  it('devuelve 500 de configuracion si falta SUPABASE_SERVICE_ROLE_KEY', async () => {
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;

    const res = await POST(
      makeRequest({ name: 'A', email: 'a@b.co', message: 'hola', website: '' })
    );

    expect(res.status).toBe(500);
    expect(insertMock).not.toHaveBeenCalled();
  });

  it('no usa la clave anonaria como reserva', async () => {
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'anon-key';

    const res = await POST(
      makeRequest({ name: 'A', email: 'a@b.co', message: 'hola', website: '' })
    );

    expect(res.status).toBe(500);
    expect(createClientMock).not.toHaveBeenCalled();
  });
});
