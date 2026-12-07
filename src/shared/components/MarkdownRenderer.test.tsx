/**
 * @file MarkdownRenderer.test.tsx
 * @description Tests de integración de MarkdownRenderer + MermaidBlock con el motor real
 * de Mermaid (bundle UMD cargado en jsdom) y los tokens reales de globals.css.
 *
 * Comprueba: (a) que se genera el SVG del diagrama, (b) que el texto del diagrama
 * cumple WCAG AA frente a su fondo en tema claro y oscuro, (c) que el fallback ante
 * un diagrama inválido muestra el código, y (d) que el diagrama se re-renderiza al
 * cambiar de tema sin recargar.
 */
import React from 'react';
import { act, render, screen, waitFor } from '@testing-library/react';
import { MarkdownRenderer } from './MarkdownRenderer';
import { applyTokens, loadMarkdownTokens, type TokenSet } from '../test-utils/markdownTokens';
import { findContrastIssues } from '../test-utils/diagramLegibility';
import { mergeRules, resolveSvgStyle, siteRules, svgRules, type SvgRule } from '../test-utils/svgStyle';
import type { MermaidApi } from '../test-utils/mermaidUmd';

// jest.setup.ts sustituye react-markdown, remark-gfm y mermaid por dobles: aquí se usan los reales.
jest.unmock('react-markdown');
jest.unmock('remark-gfm');
jest.mock('mermaid', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { loadMermaidUmd } = require('../test-utils/mermaidUmd');
  return { __esModule: true, default: loadMermaidUmd() };
});

const MARKDOWN = [
  '# Título',
  '',
  'Texto con `código en línea` y un [enlace](https://example.com).',
  '',
  '| Capa | Tecnología |',
  '| :--- | :--- |',
  '| API | Go |',
  '',
  '```mermaid',
  'flowchart LR',
  '  subgraph Grupo["Grupo"]',
  '    A["Visor"] -->|"GET /api"| B[("PostgreSQL")]',
  '  end',
  '```',
  '',
  'Más texto.',
].join('\n');

const SEQUENCE_MARKDOWN = [
  '```mermaid',
  'sequenceDiagram',
  '  participant A as Tablet 1',
  '  participant B as API',
  '  A->>B: POST /mesa',
  '  Note over A,B: Sin cobertura',
  '```',
].join('\n');

const INVALID_MARKDOWN = [
  '# Título',
  '',
  '```mermaid',
  'flowchart LR',
  '  A -->',
  '```',
  '',
  'El resto del documento se sigue viendo.',
].join('\n');

// ── matchMedia controlable ──────────────────────────────────────────────────
type MediaListener = () => void;
const mediaListeners = new Set<MediaListener>();
let prefersDark = false;

function installMatchMedia() {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: jest.fn().mockImplementation((query: string) => ({
      matches: query.includes('dark') ? prefersDark : false,
      media: query,
      onchange: null,
      addEventListener: (_event: string, listener: MediaListener) => mediaListeners.add(listener),
      removeEventListener: (_event: string, listener: MediaListener) => mediaListeners.delete(listener),
      addListener: (listener: MediaListener) => mediaListeners.add(listener),
      removeListener: (listener: MediaListener) => mediaListeners.delete(listener),
      dispatchEvent: () => true,
    })),
  });
}

function setColorScheme(dark: boolean) {
  prefersDark = dark;
  act(() => {
    mediaListeners.forEach((listener) => listener());
  });
}

// ── Utilidades ──────────────────────────────────────────────────────────────
let tokens: { light: TokenSet; dark: TokenSet };
let mermaid: MermaidApi;
let initializeSpy: jest.SpyInstance;
// Reglas de la hoja del sitio que pintan el SVG (las `!important` ganan al <style> de Mermaid).
let cssRules: SvgRule[];

const useTheme = (theme: 'light' | 'dark') => {
  prefersDark = theme === 'dark';
  applyTokens(document.documentElement, tokens[theme]);
};

const getDiagramSvg = (container: HTMLElement) => container.querySelector('.mermaid-diagram svg');

const resolvedFill = (svg: Element, selector: string, theme: 'light' | 'dark') => {
  const element = svg.querySelector(selector);
  if (!element) return undefined;
  return resolveSvgStyle(element, 'fill', mergeRules(cssRules, svgRules(svg)), { variables: tokens[theme] });
};

const expectLegibleDiagram = (svg: Element, theme: 'light' | 'dark') => {
  const surface = tokens[theme]['--md-surface'];
  const issues = findContrastIssues(svg, surface, { siteRules: cssRules, variables: tokens[theme] });
  expect(
    issues.map((issue) => `${issue.kind} "${issue.label}": ${issue.foreground} sobre ${issue.background} = ${issue.ratio.toFixed(2)}:1 (mínimo ${issue.minimum}:1)`)
  ).toEqual([]);
  // El texto de los nodos y de las aristas se pinta con los tokens del sitio, no con colores de Mermaid.
  expect(resolvedFill(svg, 'g.node text', theme)).toBe(tokens[theme]['--md-mermaid-node-text']);
  expect(resolvedFill(svg, 'g.edgeLabel text', theme)).toBe(tokens[theme]['--md-mermaid-edge-label-text']);
  expect(resolvedFill(svg, 'g.cluster-label text', theme)).toBe(tokens[theme]['--md-mermaid-cluster-text']);
};

beforeAll(async () => {
  const markdownTokens = await loadMarkdownTokens();
  tokens = { light: markdownTokens.light, dark: markdownTokens.dark };
  cssRules = siteRules(markdownTokens.css);
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  mermaid = require('mermaid').default as MermaidApi;
  initializeSpy = jest.spyOn(mermaid, 'initialize');
}, 60000);

beforeEach(() => {
  installMatchMedia();
  useTheme('light');
  initializeSpy.mockClear();
});

afterEach(() => {
  document.documentElement.removeAttribute('style');
  document.body.innerHTML = '';
});

describe('MarkdownRenderer', () => {
  it('renderiza una tabla GFM con cabecera y celdas', () => {
    const { container } = render(<MarkdownRenderer markdown={MARKDOWN} />);

    expect(screen.getByRole('heading', { level: 1, name: 'Título' })).toBeInTheDocument();
    const link = screen.getByRole('link', { name: 'enlace' });
    expect(link).toHaveAttribute('href', 'https://example.com');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    expect(container.querySelector('.markdown-table-wrap table')).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Capa' })).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: 'Go' })).toBeInTheDocument();
    expect(container.querySelector('.markdown-body code')).toHaveTextContent('código en línea');
  });

  it('genera el SVG del diagrama mermaid', async () => {
    const { container } = render(<MarkdownRenderer markdown={MARKDOWN} />);

    const svg = await waitFor(() => {
      const element = getDiagramSvg(container);
      expect(element).toBeInTheDocument();
      return element!;
    });

    expect(svg.querySelectorAll('g.node').length).toBe(2);
    expect(svg.textContent).toContain('Visor');
    expect(svg.textContent).toContain('PostgreSQL');
    expect(svg.textContent).toContain('GET /api');
    // Etiquetas como <text> SVG: sin foreignObject/HTML.
    expect(svg.querySelector('foreignObject')).toBeNull();
    // Nodos con esquinas redondeadas.
    expect(svg.querySelector('g.node > rect')?.getAttribute('rx')).toBe('8');
  });

  it('configura mermaid con theme base, securityLevel strict y los tokens del sitio', async () => {
    const { container } = render(<MarkdownRenderer markdown={MARKDOWN} />);
    await waitFor(() => expect(getDiagramSvg(container)).toBeInTheDocument());

    expect(initializeSpy).toHaveBeenCalled();
    const config = initializeSpy.mock.calls[initializeSpy.mock.calls.length - 1][0];
    expect(config).toMatchObject({
      theme: 'base',
      securityLevel: 'strict',
      suppressErrorRendering: true,
      htmlLabels: false,
    });
    expect(config.themeVariables).toMatchObject({
      mainBkg: tokens.light['--md-mermaid-node-bg'],
      nodeTextColor: tokens.light['--md-mermaid-node-text'],
      nodeBorder: tokens.light['--md-mermaid-node-border'],
      lineColor: tokens.light['--md-mermaid-line'],
      edgeLabelBackground: tokens.light['--md-mermaid-edge-label-bg'],
      fontFamily: tokens.light['--md-font-sans'],
      darkMode: false,
    });
  });

  it('el texto del diagrama es legible (WCAG AA) en tema claro', async () => {
    const { container } = render(<MarkdownRenderer markdown={MARKDOWN} />);

    const svg = await waitFor(() => {
      const element = getDiagramSvg(container);
      expect(element).toBeInTheDocument();
      return element!;
    });

    expectLegibleDiagram(svg, 'light');
  });

  it('el texto del diagrama es legible (WCAG AA) en tema oscuro', async () => {
    useTheme('dark');
    const { container } = render(<MarkdownRenderer markdown={MARKDOWN} />);

    const svg = await waitFor(() => {
      const element = getDiagramSvg(container);
      expect(element).toBeInTheDocument();
      return element!;
    });

    expectLegibleDiagram(svg, 'dark');
  });

  it('el texto de un diagrama de secuencia (actores, mensajes, notas) es legible', async () => {
    const { container } = render(<MarkdownRenderer markdown={SEQUENCE_MARKDOWN} />);

    const svg = await waitFor(() => {
      const element = getDiagramSvg(container);
      expect(element).toBeInTheDocument();
      return element!;
    });

    expect(svg.textContent).toContain('Sin cobertura');
    expect(findContrastIssues(svg, tokens.light['--md-surface'], { siteRules: cssRules, variables: tokens.light })).toEqual([]);
  });

  it('re-renderiza el diagrama al cambiar de tema, sin recargar', async () => {
    const { container } = render(<MarkdownRenderer markdown={MARKDOWN} />);

    const lightSvg = await waitFor(() => {
      const element = getDiagramSvg(container);
      expect(element).toBeInTheDocument();
      return element!;
    });
    expect(resolvedFill(lightSvg, 'g.node > rect', 'light')).toBe(tokens.light['--md-mermaid-node-bg']);

    useTheme('dark');
    setColorScheme(true);

    const darkSvg = await waitFor(() => {
      const element = getDiagramSvg(container);
      expect(element).toBeInTheDocument();
      expect(resolvedFill(element!, 'g.node > rect', 'dark')).toBe(tokens.dark['--md-mermaid-node-bg']);
      return element!;
    });

    expect(darkSvg).not.toBe(lightSvg);
    expect(resolvedFill(darkSvg, 'g.node text', 'dark')).toBe(tokens.dark['--md-mermaid-node-text']);
    expectLegibleDiagram(darkSvg, 'dark');
    expect(initializeSpy.mock.calls[initializeSpy.mock.calls.length - 1][0].themeVariables.darkMode).toBe(true);
  });

  it('muestra un fallback legible cuando el diagrama no parsea', async () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
    const { container } = render(<MarkdownRenderer markdown={INVALID_MARKDOWN} />);

    const fallback = await screen.findByText('No se pudo renderizar el diagrama Mermaid.');
    expect(fallback.closest('.mermaid-fallback')).toBeInTheDocument();
    // El fallback incluye el propio código del diagrama.
    expect(container.querySelector('.mermaid-fallback-code')).toHaveTextContent('flowchart LR');
    expect(container.querySelector('.mermaid-fallback-code')).toHaveTextContent('A -->');
    // No queda ningún SVG roto ni restos de Mermaid en el body.
    expect(container.querySelector('.mermaid-diagram svg')).toBeNull();
    expect(document.querySelectorAll('[id^="dmermaid-"], [id^="mermaid-"]').length).toBe(0);
    // El resto del markdown se sigue viendo.
    expect(screen.getByRole('heading', { level: 1, name: 'Título' })).toBeInTheDocument();
    consoleError.mockRestore();
  });
});
