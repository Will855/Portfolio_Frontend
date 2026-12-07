/**
 * @file svgStyle.ts
 * @description Mini-cascada CSS para los SVG de Mermaid en los tests.
 *
 * Mermaid pinta casi todo con un bloque `<style>` dentro del SVG (`#id .node rect { fill: … }`)
 * y jsdom no resuelve `fill`/`stroke` con getComputedStyle. Estas utilidades aplican
 * las reglas del `<style>` del propio SVG (especificidad + orden + `!important` +
 * estilo en línea + atributos de presentación + herencia) para saber qué color
 * recibe realmente cada elemento.
 */

export interface SvgRule {
  selector: string;
  declarations: Record<string, { value: string; important: boolean }>;
  specificity: [number, number, number];
  order: number;
}

const AT_BLOCKS = /@(keyframes|media|supports|font-face)[^{]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g;
const COMMENTS = /\/\*[\s\S]*?\*\//g;

function specificity(selector: string): [number, number, number] {
  const withoutPseudoElements = selector.replace(/::[\w-]+/g, ' ');
  const ids = (withoutPseudoElements.match(/#[\w-]+/g) || []).length;
  const classes =
    (withoutPseudoElements.match(/\.[\w-]+/g) || []).length +
    (withoutPseudoElements.match(/\[[^\]]+\]/g) || []).length +
    (withoutPseudoElements.match(/:(?!:)[\w-]+/g) || []).length;
  const elements = (withoutPseudoElements.replace(/[#.[\]][\w-]+/g, ' ').match(/\b[a-zA-Z][\w-]*\b/g) || []).length;
  return [ids, classes, elements];
}

/**
 * Extrae las reglas planas de un bloque `<style>` de SVG.
 * @param cssText - Contenido del `<style>`
 */
export function parseSvgStyles(cssText: string): SvgRule[] {
  const rules: SvgRule[] = [];
  const flat = cssText.replace(COMMENTS, '').replace(AT_BLOCKS, '');
  const pattern = /([^{}]+)\{([^{}]*)\}/g;
  let match: RegExpExecArray | null;
  let order = 0;

  while ((match = pattern.exec(flat))) {
    const declarations: SvgRule['declarations'] = {};
    for (const declaration of match[2].split(';')) {
      const colon = declaration.indexOf(':');
      if (colon === -1) continue;
      const property = declaration.slice(0, colon).trim().toLowerCase();
      const raw = declaration.slice(colon + 1).trim();
      if (!property || !raw) continue;
      const important = /!\s*important$/i.test(raw);
      declarations[property] = { value: raw.replace(/!\s*important$/i, '').trim(), important };
    }

    for (const selector of match[1].split(',')) {
      const clean = selector.trim();
      if (!clean || clean.startsWith('@')) continue;
      rules.push({ selector: clean, declarations, specificity: specificity(clean), order: order++ });
    }
  }

  return rules;
}

/** Compara dos especificidades. */
function compareSpecificity(a: [number, number, number], b: [number, number, number]): number {
  for (let i = 0; i < 3; i++) {
    if (a[i] !== b[i]) return a[i] - b[i];
  }
  return 0;
}

/**
 * Sustituye `var(--token)` por el valor del token cuando se conoce.
 * @param value - Valor CSS de la declaración
 * @param variables - Tokens CSS (`--md-*`) del tema
 */
export function resolveVariables(value: string, variables: Record<string, string> = {}): string {
  return value.replace(/var\((--[\w-]+)\)/g, (match, name: string) => variables[name] ?? match);
}

/**
 * Reglas de la hoja del sitio que pintan un SVG de Mermaid (las de `.mermaid-diagram`).
 * @param css - Hoja compilada (globals.css con Tailwind)
 */
export function siteRules(css: string): SvgRule[] {
  return parseSvgStyles(css).filter((rule) => rule.selector.includes('.mermaid-diagram'));
}

/**
 * Concatena reglas conservando el orden de las hojas: las listas posteriores ganan
 * a las anteriores cuando la especificidad es la misma.
 */
export function mergeRules(...lists: SvgRule[][]): SvgRule[] {
  let offset = 0;
  return lists.flatMap((list) => {
    const shifted = list.map((rule) => ({ ...rule, order: rule.order + offset }));
    offset += list.length;
    return shifted;
  });
}

/** Todas las declaraciones de una propiedad que aplican a un elemento (ganadora al final). */
function ownDeclarations(
  element: Element,
  property: string,
  rules: SvgRule[],
  variables: Record<string, string>
) {
  const matches: { value: string; important: boolean; specificity: [number, number, number]; order: number }[] = [];

  for (const rule of rules) {
    const declaration = rule.declarations[property];
    if (!declaration) continue;
    try {
      if (!element.matches(rule.selector)) continue;
    } catch {
      continue;
    }
    matches.push({
      ...declaration,
      value: resolveVariables(declaration.value, variables),
      specificity: rule.specificity,
      order: rule.order,
    });
  }

  const inline = (element as HTMLElement).style?.getPropertyValue?.(property);
  if (inline) {
    const priority = (element as HTMLElement).style.getPropertyPriority(property) === 'important';
    matches.push({
      value: resolveVariables(inline.trim(), variables),
      important: priority,
      specificity: [1000, 0, 0],
      order: Number.MAX_SAFE_INTEGER,
    });
  }

  matches.sort((a, b) => {
    if (a.important !== b.important) return a.important ? 1 : -1;
    return compareSpecificity(a.specificity, b.specificity) || a.order - b.order;
  });

  return matches;
}

/**
 * Valor efectivo de una propiedad CSS/SVG para un elemento, con herencia.
 * @param element - Elemento del SVG
 * @param property - Propiedad (`fill`, `stroke`, `opacity`…)
 * @param rules - Reglas extraídas con `parseSvgStyles` (y `siteRules` si las hay)
 * @param options - `inherit`: subir a los ancestros si no hay declaración propia (por defecto true);
 *                  `variables`: tokens CSS para resolver `var(--md-*)`
 */
export function resolveSvgStyle(
  element: Element,
  property: string,
  rules: SvgRule[],
  options: { inherit?: boolean; variables?: Record<string, string> } = {}
): string | undefined {
  const { inherit = true, variables = {} } = options;

  for (let node: Element | null = element; node; node = inherit ? node.parentElement : null) {
    const declarations = ownDeclarations(node, property, rules, variables);
    if (declarations.length) return declarations[declarations.length - 1].value;

    // Los atributos de presentación (fill="…") tienen menos peso que cualquier regla CSS.
    const attribute = node.getAttribute(property);
    if (attribute) return attribute.trim();

    if (node.tagName.toLowerCase() === 'svg') break;
  }

  return undefined;
}

/** Reglas del `<style>` que hay dentro de un SVG. */
export function svgRules(svg: Element): SvgRule[] {
  const style = svg.querySelector('style');
  return parseSvgStyles(style?.textContent || '');
}
