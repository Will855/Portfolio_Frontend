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
  ['texto normal sobre la superficie', '--md-fg', '--md-surface'],
  ['texto normal sobre superficie secundaria', '--md-fg', '--md-surface-muted'],
  ['énfasis (strong) sobre la superficie', '--md-fg-strong', '--md-surface'],
  ['texto secundario sobre la superficie', '--md-fg-muted', '--md-surface'],
  ['texto secundario sobre superficie secundaria', '--md-fg-muted', '--md-surface-muted'],
  ['enlace sobre la superficie', '--md-link', '--md-surface'],
  ['enlace en hover/focus sobre la superficie', '--md-link-hover', '--md-surface'],
  ['blockquote sobre su fondo', '--md-quote-fg', '--md-quote-bg'],
  ['código en línea sobre su fondo', '--md-code-fg', '--md-code-bg'],
  ['bloque de código sobre su fondo', '--md-pre-fg', '--md-pre-bg'],
  ['cabecera de tabla sobre su fondo', '--md-table-head-fg', '--md-table-head-bg'],
  ['mermaid: texto del diagrama sobre la superficie', '--md-mermaid-text', '--md-surface'],
  ['mermaid: título sobre la superficie', '--md-mermaid-title', '--md-surface'],
  ['mermaid: etiqueta de nodo sobre el nodo', '--md-mermaid-node-text', '--md-mermaid-node-bg'],
  ['mermaid: etiqueta de arista sobre su fondo', '--md-mermaid-text', '--md-mermaid-edge-label-bg'],
  ['mermaid: etiqueta de arista sobre la superficie', '--md-mermaid-text', '--md-surface'],
  ['mermaid: texto de agrupación sobre la agrupación', '--md-mermaid-text', '--md-mermaid-cluster-bg'],
  ['mermaid: nota sobre su fondo', '--md-mermaid-note-text', '--md-mermaid-note-bg'],
];

/** Pares no textuales con significado: mínimo 3:1 (WCAG 1.4.11). */
const NON_TEXT_PAIRS: [label: string, foreground: string, background: string][] = [
  ['anillo de foco sobre la superficie', '--md-focus', '--md-surface'],
  ['acento (casillas de tareas) sobre la superficie', '--md-accent', '--md-surface'],
  ['barra de blockquote sobre la superficie', '--md-quote-border', '--md-surface'],
  ['mermaid: línea de arista sobre la superficie', '--md-mermaid-line', '--md-surface'],
  ['mermaid: borde de nodo sobre la superficie', '--md-mermaid-node-border', '--md-surface'],
  ['mermaid: borde de agrupación sobre la superficie', '--md-mermaid-cluster-border', '--md-surface'],
  ['mermaid: borde de nota sobre la superficie', '--md-mermaid-note-border', '--md-surface'],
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

  it('las etiquetas HTML de mermaid (foreignObject) fuerzan el color del tema con !important', () => {
    const root = postcss.parse(css);
    const declarations: Record<string, { value: string; important: boolean }> = {};
    root.walkRules((rule) => {
      if (!rule.selector.includes('.mermaid-diagram')) return;
      if (!/\.nodeLabel|\.edgeLabel|\.cluster-label|\.labelBkg/.test(rule.selector)) return;
      rule.walkDecls((decl) => {
        declarations[`${decl.prop}|${rule.selector.includes('.nodeLabel') ? 'node' : 'other'}`] = {
          value: decl.value,
          important: decl.important,
        };
      });
    });

    // Texto de nodo → token de texto de nodo; etiquetas de arista y de grupo → texto general.
    expect(declarations['color|node']).toEqual({ value: 'var(--md-mermaid-node-text)', important: true });
    expect(declarations['color|other']).toEqual({ value: 'var(--md-mermaid-text)', important: true });
    expect(declarations['background-color|other']).toEqual({ value: 'var(--md-mermaid-edge-label-bg)', important: true });
  });

  it('el tema oscuro cambia de verdad la paleta (no es el claro con otro nombre)', () => {
    expect(dark['--md-fg']).not.toBe(light['--md-fg']);
    expect(dark['--md-surface']).not.toBe(light['--md-surface']);
  });
});
