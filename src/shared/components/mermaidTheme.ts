import type { MermaidConfig } from 'mermaid';

/**
 * @file mermaidTheme.ts
 * @description Traduce las variables CSS `--md-mermaid-*` de globals.css a la
 * configuración de Mermaid (theme 'base' + themeVariables).
 *
 * Así los diagramas no llevan colores propios: si cambia la paleta del sitio
 * (o el tema claro/oscuro), cambia el SVG. El tema se lee del elemento donde vive
 * el diagrama, de modo que superficies como `.markdown-surface-dark` también aplican.
 */

/** Variable CSS → themeVariable de Mermaid. */
export const MERMAID_TOKEN_MAP = {
  background: '--md-mermaid-bg',
  fontFamily: '--md-mermaid-font',
  fontSize: '--md-mermaid-font-size',

  // Texto y líneas
  textColor: '--md-mermaid-text',
  titleColor: '--md-mermaid-title',
  lineColor: '--md-mermaid-line',
  defaultLinkColor: '--md-mermaid-line',

  // Nodos (flowchart, state, class…)
  primaryColor: '--md-mermaid-node-bg',
  primaryTextColor: '--md-mermaid-node-text',
  primaryBorderColor: '--md-mermaid-node-border',
  mainBkg: '--md-mermaid-node-bg',
  nodeBorder: '--md-mermaid-node-border',
  nodeTextColor: '--md-mermaid-node-text',
  stateBkg: '--md-mermaid-node-bg',
  stateTextColor: '--md-mermaid-node-text',
  labelColor: '--md-mermaid-node-text',
  classText: '--md-mermaid-node-text',
  transitionColor: '--md-mermaid-line',
  transitionLabelColor: '--md-mermaid-text',

  // Agrupaciones (subgrafos)
  secondaryColor: '--md-mermaid-cluster-bg',
  tertiaryColor: '--md-mermaid-cluster-bg',
  clusterBkg: '--md-mermaid-cluster-bg',
  clusterBorder: '--md-mermaid-cluster-border',
  altBackground: '--md-mermaid-cluster-bg',

  // Etiquetas de arista
  edgeLabelBackground: '--md-mermaid-edge-label-bg',

  // Diagramas de secuencia
  actorBkg: '--md-mermaid-node-bg',
  actorBorder: '--md-mermaid-node-border',
  actorTextColor: '--md-mermaid-node-text',
  actorLineColor: '--md-mermaid-line',
  signalColor: '--md-mermaid-line',
  signalTextColor: '--md-mermaid-text',
  labelBoxBkgColor: '--md-mermaid-node-bg',
  labelBoxBorderColor: '--md-mermaid-node-border',
  labelTextColor: '--md-mermaid-node-text',
  activationBkgColor: '--md-mermaid-node-bg',
  activationBorderColor: '--md-mermaid-node-border',
  sequenceNumberColor: '--md-mermaid-text',
  noteBkgColor: '--md-mermaid-note-bg',
  noteBorderColor: '--md-mermaid-note-border',
  noteTextColor: '--md-mermaid-note-text',
} as const satisfies Record<string, string>;

export type MermaidTokenMap = typeof MERMAID_TOKEN_MAP;

/**
 * Lee las variables CSS del tema de Mermaid desde un elemento.
 * Las variables que no estén definidas se omiten (Mermaid usa su valor por defecto).
 * @param element - Elemento del que leer las variables (el contenedor del diagrama)
 * @returns themeVariables listos para `mermaid.initialize`
 */
export function readMermaidThemeVariables(element: Element | null): Record<string, string> {
  if (!element || typeof window === 'undefined' || typeof window.getComputedStyle !== 'function') {
    return {};
  }

  const themeVariables: Record<string, string> = {};
  const pending = Object.entries(MERMAID_TOKEN_MAP);

  // En el navegador las variables personalizadas se heredan; se sube por los ancestros
  // para que el resultado sea el mismo en entornos sin herencia (jsdom) y para que
  // superficies como `.markdown-surface-dark` ganen a `:root`.
  for (let node: Element | null = element; node && pending.length; node = node.parentElement) {
    const styles = window.getComputedStyle(node);
    for (let i = pending.length - 1; i >= 0; i--) {
      const [themeVariable, cssVariable] = pending[i];
      const value = styles.getPropertyValue(cssVariable).trim();
      if (value) {
        themeVariables[themeVariable] = value;
        pending.splice(i, 1);
      }
    }
  }

  return themeVariables;
}

/**
 * Construye la configuración de Mermaid: theme 'base' + themeVariables del sitio.
 * @param themeVariables - Variables leídas con `readMermaidThemeVariables`
 * @param colorScheme - Esquema de color activo
 * @returns Configuración para `mermaid.initialize`
 */
export function buildMermaidConfig(
  themeVariables: Record<string, string>,
  colorScheme: 'light' | 'dark'
): MermaidConfig {
  return {
    startOnLoad: false,
    // 'base' no impone colores: todos salen de themeVariables.
    theme: 'base',
    themeVariables: {
      ...themeVariables,
      darkMode: colorScheme === 'dark',
    },
    // Etiquetas como <text> SVG (sin foreignObject/HTML): tipografía y color únicos.
    htmlLabels: false,
    flowchart: {
      htmlLabels: false,
      curve: 'basis',
      useMaxWidth: false,
    },
    sequence: {
      useMaxWidth: false,
      actorMargin: 50,
      boxMargin: 10,
    },
    securityLevel: 'strict',
    // Ante un error no inyecta un SVG de error en el body: el componente pinta su fallback.
    suppressErrorRendering: true,
  };
}

const ROUNDED_RECTS = 'g.node > rect, g.cluster > rect, rect.actor, rect.note, rect.labelBox';

/**
 * Redondea las esquinas de nodos, agrupaciones y actores que Mermaid deja rectas.
 * Solo añade `rx`/`ry` a los rectángulos que no los tienen.
 * @param svg - SVG devuelto por `mermaid.render`
 * @returns SVG con las esquinas redondeadas (o el original si no se puede procesar)
 */
export function roundDiagramCorners(svg: string): string {
  if (typeof DOMParser === 'undefined' || typeof XMLSerializer === 'undefined') return svg;

  try {
    const doc = new DOMParser().parseFromString(svg, 'image/svg+xml');
    if (doc.querySelector('parsererror')) return svg;

    doc.querySelectorAll(ROUNDED_RECTS).forEach((rect) => {
      if (!rect.hasAttribute('rx')) rect.setAttribute('rx', '8');
      if (!rect.hasAttribute('ry')) rect.setAttribute('ry', '8');
    });

    return new XMLSerializer().serializeToString(doc.documentElement);
  } catch {
    return svg;
  }
}
