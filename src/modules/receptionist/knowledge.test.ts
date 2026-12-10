/**
 * @file knowledge.test.ts
 * @description Pruebas del archivo de conocimiento del recepcionista.
 *
 * El archivo es la unica fuente de informacion que ve el modelo: si se cuela
 * un dato privado, el recepcionista lo suelta. Estas pruebas lo vigilan.
 */

import fs from 'node:fs';
import path from 'node:path';

const KNOWLEDGE_PATH = path.join(
  process.cwd(),
  'src',
  'modules',
  'receptionist',
  'knowledge.md'
);

/** Contenido del archivo de conocimiento. */
const knowledge = fs.readFileSync(KNOWLEDGE_PATH, 'utf8');

/** Palabras que no deben aparecer en el conocimiento. */
const FORBIDDEN_WORDS = [
  'universidad',
  'domicilio',
  'cedula',
  'edad',
];

/** Secciones obligatorias. */
const REQUIRED_SECTIONS = [
  '# Perfil',
  '# Como contactar',
  '# Proyectos publicos',
  '# Que no se responde desde el chat',
];

describe('knowledge.md', () => {
  it('existe y no esta vacio', () => {
    expect(fs.existsSync(KNOWLEDGE_PATH)).toBe(true);
    expect(knowledge.trim().length).toBeGreaterThan(0);
  });

  it('no contiene ningun correo electronico', () => {
    // Si el correo del owner apareciera aqui, el recepcionista podria soltarlo.
    const correos = knowledge.match(/[\w.+-]+@[\w-]+\.[\w.]+/g);

    expect(correos).toBeNull();
  });

  it('no contiene ningun numero de telefono', () => {
    const candidatos = knowledge.match(/\+?\d[\d\s().-]{7,}\d/g) ?? [];

    // Se descartan las fechas en formato ISO (no son telefonos).
    const telefonos = candidatos.filter(
      (valor) => !/^\d{4}-\d{2}-\d{2}$/.test(valor.trim())
    );

    expect(telefonos).toEqual([]);
  });

  it('no contiene ninguna palabra prohibida', () => {
    const minusculas = knowledge.toLowerCase();

    for (const palabra of FORBIDDEN_WORDS) {
      expect(minusculas).not.toContain(palabra);
    }
  });

  it('no contiene ninguna edad', () => {
    expect(knowledge.match(/\b\d{1,3}\s*(?:años|anos)\b/i)).toBeNull();
  });

  it('no supera el tamano objetivo (menos de 2000 tokens)', () => {
    const bytes = Buffer.byteLength(knowledge, 'utf8');
    // Estimacion conservadora: ~4 caracteres por token.
    const tokens = Math.ceil(bytes / 3);

    expect(bytes).toBeLessThan(8_000);
    expect(tokens).toBeLessThan(2_000);
  });

  it('tiene todas las secciones obligatorias', () => {
    for (const seccion of REQUIRED_SECTIONS) {
      expect(knowledge).toContain(seccion);
    }
  });

  it('marca como borrador el perfil sin confirmar del owner', () => {
    // El texto del perfil es un borrador: tiene que quedar avisado en el
    // propio archivo, con un comentario, para que el owner lo sepa.
    expect(knowledge).toContain('<!--');
    expect(knowledge.toLowerCase()).toContain('borrador');
  });

  it('cada proyecto tiene descripcion y enlace al codigo', () => {
    const proyectos = knowledge
      .split('\n## ')
      .slice(1)
      .map((bloque) => bloque.trim());

    expect(proyectos.length).toBeGreaterThan(0);

    for (const proyecto of proyectos) {
      const lineas = proyecto.split('\n');
      const titulo = lineas[0].trim();

      expect(titulo.length).toBeGreaterThan(0);
      expect(proyecto).toContain('Codigo: https://github.com/');
      // Descripcion: hay texto entre el titulo y la linea del codigo.
      expect(lineas.length).toBeGreaterThan(2);
    }
  });

  it('no incluye el correo ni el telefono del owner', () => {
    // Valores publicos del sitio: el recepcionista no debe reproducirlos.
    expect(knowledge).not.toContain('Wilmer@parz7val.online');
    expect(knowledge).not.toContain('4265940917');
  });
});
