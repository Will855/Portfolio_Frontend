/**
 * @file markdownTokens.test.ts
 * @description Auditoría de contraste (WCAG AA) de los tokens `--md-*` de globals.css.
 *
 * Compila la hoja real con PostCSS + Tailwind y mide los pares texto/fondo de los dos
 * temas, de modo que el test sigue siendo válido si cambia la paleta.
 */
import postcss from 'postcss';
import { contrastRatio, WCAG_AA_NON_TEXT, WCAG_AA_NORMAL_TEXT } from '../test-utils/contrast';
import { loadMarkdownTokens, type TokenSet } from '../test-utils/markdownTokens';

/** Pares texto/fondo: mínimo 4.5:1 (texto normal). */
const TEXT_PAIRS: [label: string, foreground: string, background: string][] = [
  ['texto normal sobre la superficie', '--md-text', '--md-surface'],
  ['énfasis (strong) sobre la superficie', '--md-text-strong', '--md-surface'],
  ['texto secundario sobre la superficie', '--md-text-muted', '--md-surface'],
  ['titulares sobre la superficie', '--md-heading', '--md-surface'],
  ['enlace sobre la superficie', '--md-link', '--md-surface'],
  ['enlace en hover/focus sobre la superficie', '--md-link-hover', '--md-surface'],
  ['blockquote sobre su fondo', '--md-quote-text', '--md-quote-bg'],
  ['código en línea sobre su fondo', '--md-code-text', '--md-code-bg'],
  ['bloque de código sobre su fondo', '--md-code-block-text', '--md-code-block-bg'],
  ['cabecera de tabla sobre su fondo', '--md-table-header-text', '--md-table-header-bg'],
  ['mermaid: texto del diagrama sobre la superficie', '--md-mermaid-node-text', '--md-surface'],
  ['mermaid: título sobre la superficie', '--md-mermaid-title', '--md-surface'],
  ['mermaid: etiqueta de nodo sobre el nodo', '--md-mermaid-node-text', '--md-mermaid-node-bg'],
  ['mermaid: etiqueta de arista sobre su fondo', '--md-mermaid-edge-label-text', '--md-mermaid-edge-label-bg'],
  ['mermaid: etiqueta de arista sobre la superficie', '--md-mermaid-edge-label-text', '--md-surface'],
  ['mermaid: etiqueta de agrupación sobre la agrupación', '--md-mermaid-cluster-text', '--md-mermaid-cluster-bg'],
  ['mermaid: nota sobre su fondo', '--md-mermaid-note-text', '--md-mermaid-note-bg'],
  ['mermaid: actor sobre su caja', '--md-mermaid-actor-text', '--md-mermaid-actor-bg'],
  ['fallback: texto sobre su fondo', '--md-fallback-text', '--md-fallback-bg'],
  ['fallback: título sobre su fondo', '--md-fallback-title', '--md-fallback-bg'],
];

/** Pares no textuales con significado: mínimo 3:1 (WCAG 1.4.11). */
const NON_TEXT_PAIRS: [label: string, foreground: string, background: string][] = [
  ['barra de blockquote sobre la superficie', '--md-quote-border', '--md-surface'],
  ['mermaid: línea de arista sobre la superficie', '--md-mermaid-line', '--md-surface'],
  ['mermaid: borde de nodo sobre la superficie', '--md-mermaid-node-border', '--md-surface'],
  ['mermaid: borde de agrupación sobre la superficie', '--md-mermaid-cluster-border', '--md-surface'],
  ['mermaid: borde de nota sobre la superficie', '--md-mermaid-note-border', '--md-surface'],
  ['mermaid: borde de actor sobre la superficie', '--md-mermaid-actor-border', '--md-surface'],
  ['fallback: borde sobre su fondo', '--md-fallback-border', '--md-fallback-bg'],
];

let light: TokenSet;
let dark: TokenSet;
let surfaceDark: TokenSet;
let css: string;

beforeAll(async () => {
  const tokens = await loadMarkdownTokens();
  light = tokens.light;
  dark = tokens.dark;
  surfaceDark = tokens.surfaceDark;
  css = tokens.css;
}, 60000);

const themes: [name: string, getTokens: () => TokenSet][] = [
  ['tema claro', () => light],
  ['tema oscuro', () => dark],
  ['superficie siempre oscura (.markdown-surface-dark)', () => surfaceDark],
];

describe.each(themes)('Contraste WCAG AA en %s', (_name, getTokens) => {
  it.each(TEXT_PAIRS)('%s ≥ 4.5:1', (_label, foreground, background) => {
    const tokens = getTokens();
    const ratio = contrastRatio(tokens[foreground], tokens[background]);
    expect(ratio).toBeGreaterThanOrEqual(WCAG_AA_NORMAL_TEXT);
  });

  it.each(NON_TEXT_PAIRS)('%s ≥ 3:1', (_label, foreground, background) => {
    const tokens = getTokens();
    const ratio = contrastRatio(tokens[foreground], tokens[background]);
    expect(ratio).toBeGreaterThanOrEqual(WCAG_AA_NON_TEXT);
  });
});

describe('Tokens de markdown', () => {
  it('el tema oscuro redefine todos los tokens de color del claro', () => {
    const isColor = (value: string) => value.startsWith('#');
    const colorTokens = Object.entries(light)
      .filter(([, value]) => isColor(value))
      .map(([name]) => name)
      .sort();
    expect(colorTokens.length).toBeGreaterThan(0);
    expect(Object.keys(dark).sort()).toEqual(colorTokens);
  });

  it('.markdown-surface-dark usa exactamente la paleta del tema oscuro', () => {
    expect(surfaceDark).toEqual(dark);
  });

  it('el tema oscuro cambia de verdad la paleta (no es el claro con otro nombre)', () => {
    expect(dark['--md-text']).not.toBe(light['--md-text']);
    expect(dark['--md-surface']).not.toBe(light['--md-surface']);
  });

  it('las etiquetas de Mermaid (texto SVG y HTML) se pintan con los tokens del tema', () => {
    const root = postcss.parse(css);
    // selector → declaraciones `!important` (son las que ganan al <style> interno del SVG)
    const important = new Map<string, Map<string, string>>();
    root.walkRules((rule) => {
      if (!rule.selector.includes('.mermaid-diagram')) return;
      rule.walkDecls((decl) => {
        if (!decl.important) return;
        for (const selector of rule.selector.split(',')) {
          const key = selector.trim();
          if (!important.has(key)) important.set(key, new Map());
          important.get(key)!.set(decl.prop, decl.value);
        }
      });
    });

    // Valores distintos de una propiedad entre los selectores que contienen la cadena dada.
    const values = (selectorPart: string, property: string) => [
      ...new Set(
        [...important.entries()]
          .filter(([selector]) => selector.includes(selectorPart))
          .map(([, declarations]) => declarations.get(property))
          .filter(Boolean)
      ),
    ];

    expect(values('.nodeLabel', 'color')).toEqual(['var(--md-mermaid-node-text)']);
    expect(values('.node text', 'fill')).toEqual(['var(--md-mermaid-node-text)']);
    expect(values('.edgeLabel', 'color')).toEqual(['var(--md-mermaid-edge-label-text)']);
    expect(values('.edgeLabel', 'fill')).toContain('var(--md-mermaid-edge-label-text)');
    expect(values('.edgeLabel rect', 'fill')).toEqual(['var(--md-mermaid-edge-label-bg)']);
    expect(values('.cluster-label', 'color')).toEqual(['var(--md-mermaid-cluster-text)']);
  });
});
