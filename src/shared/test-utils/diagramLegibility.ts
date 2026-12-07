/**
 * @file diagramLegibility.ts
 * @description Comprueba, sobre el SVG real de Mermaid, que el texto del diagrama
 * (etiquetas de nodo, de arista, títulos, notas…) tiene contraste WCAG AA frente
 * al fondo sobre el que se pinta, y que líneas y bordes se distinguen de la superficie.
 */
import { composite, contrastRatio, parseColor, toHex, WCAG_AA_NON_TEXT, WCAG_AA_NORMAL_TEXT, type Rgba } from './contrast';
import { mergeRules, resolveSvgStyle, svgRules, type SvgRule } from './svgStyle';

export interface ContrastIssue {
  kind: 'text' | 'stroke';
  label: string;
  foreground: string;
  background: string;
  ratio: number;
  minimum: number;
}

const SHAPES = ['rect', 'polygon', 'path', 'circle', 'ellipse'];
const STROKED = [
  'path.flowchart-link',
  '.edgePath path',
  'line.actor-line',
  '.messageLine0',
  '.messageLine1',
  '.loopLine',
  'g.node > rect',
  'g.node > polygon',
  'g.node > path',
  'g.node > circle',
  'g.node > ellipse',
  'g.cluster > rect',
].join(', ');

/**
 * Fondo sobre el que se pinta un elemento: la primera forma con relleno opaco que
 * aparece al subir por los grupos ancestros, compuesta sobre la superficie del diagrama.
 */
export function findBackdrop(
  element: Element,
  rules: SvgRule[],
  surface: string,
  variables: Record<string, string> = {}
): string {
  const surfaceColor = parseColor(surface);
  if (!surfaceColor) throw new Error(`Superficie no parseable: ${surface}`);

  const layers: { color: Rgba; opacity: number }[] = [];

  for (let node = element.parentElement; node && node.tagName.toLowerCase() !== 'svg'; node = node.parentElement) {
    for (const shape of Array.from(node.children)) {
      if (!SHAPES.includes(shape.tagName.toLowerCase())) continue;
      const fill = parseColor(resolveSvgStyle(shape, 'fill', rules, { variables }));
      if (!fill || fill.a === 0) continue;
      const opacity = parseFloat(resolveSvgStyle(shape, 'opacity', rules, { inherit: false, variables }) ?? '1');
      if (!Number.isFinite(opacity) || opacity <= 0) continue;
      layers.push({ color: fill, opacity: Math.min(1, opacity) });
      break;
    }
  }

  let backdrop: Rgba = { ...surfaceColor, a: 1 };
  for (const layer of layers.reverse()) {
    backdrop = composite({ ...layer.color, a: layer.color.a * layer.opacity }, backdrop);
  }
  return toHex(backdrop);
}

/**
 * Evalúa el contraste de todo el texto y de las líneas del diagrama.
 * @param svg - Elemento `<svg>` ya insertado en el documento
 * @param surface - Color de la superficie donde se muestra el diagrama (token `--md-surface`)
 * @param options - `siteRules`: reglas de la hoja del sitio (las `!important` ganan al
 *                  `<style>` interno del SVG); `variables`: tokens CSS del tema
 * @returns Lista de problemas (vacía si todo cumple)
 */
export function findContrastIssues(
  svg: Element,
  surface: string,
  options: { siteRules?: SvgRule[]; variables?: Record<string, string> } = {}
): ContrastIssue[] {
  const { siteRules = [], variables = {} } = options;
  // La hoja del sitio se carga antes que el <style> interno del SVG.
  const rules = mergeRules(siteRules, svgRules(svg));
  const issues: ContrastIssue[] = [];

  const measure = (foreground: string | undefined, background: string) => {
    if (!foreground) return null;
    const color = parseColor(foreground);
    if (!color || color.a === 0) return null;
    const painted = color.a < 1 ? toHex(composite(color, { ...parseColor(background)!, a: 1 })) : foreground;
    return contrastRatio(painted, background);
  };

  svg.querySelectorAll('text, tspan').forEach((element) => {
    // Solo el texto que el elemento pinta por sí mismo: un <text> cuyo contenido está en
    // <tspan> hijos se evalúa en esos hijos (p. ej. `text.actor > tspan` en secuencia).
    const label = Array.from(element.childNodes)
      .filter((node) => node.nodeType === 3)
      .map((node) => node.textContent?.trim() || '')
      .join(' ')
      .trim();
    if (!label) return;
    const background = findBackdrop(element, rules, surface, variables);
    const foreground = resolveSvgStyle(element, 'fill', rules, { variables });
    const ratio = measure(foreground, background);
    if (ratio === null) return;
    if (ratio < WCAG_AA_NORMAL_TEXT) {
      issues.push({ kind: 'text', label, foreground: foreground!, background, ratio, minimum: WCAG_AA_NORMAL_TEXT });
    }
  });

  svg.querySelectorAll(STROKED).forEach((element) => {
    const stroke = resolveSvgStyle(element, 'stroke', rules, { inherit: false, variables });
    const ratio = measure(stroke, surface);
    if (ratio === null) return;
    if (ratio < WCAG_AA_NON_TEXT) {
      const label = `${element.tagName.toLowerCase()}${element.getAttribute('class') ? `.${element.getAttribute('class')}` : ''}`;
      issues.push({ kind: 'stroke', label, foreground: stroke!, background: surface, ratio, minimum: WCAG_AA_NON_TEXT });
    }
  });

  return issues;
}
