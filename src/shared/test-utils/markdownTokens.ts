/**
 * @file markdownTokens.ts
 * @description Compila `src/app/globals.css` con PostCSS + Tailwind y devuelve los
 * valores reales de las variables `--md-*` en tema claro, oscuro y en la superficie
 * siempre oscura (`.markdown-surface-dark`).
 *
 * Los tests de contraste miden estos valores, no una copia: si la paleta cambia,
 * el test sigue midiendo lo que se sirve al navegador.
 */
import fs from 'fs';
import path from 'path';
import postcss, { type AtRule, type Root, type Rule } from 'postcss';
import tailwindcss from 'tailwindcss';

export type TokenSet = Record<string, string>;

export interface MarkdownTokens {
  /** `:root` */
  light: TokenSet;
  /** `@media (prefers-color-scheme: dark) { :root }` */
  dark: TokenSet;
  /** `.markdown-surface-dark` */
  surfaceDark: TokenSet;
  /** Hoja compilada (para comprobar reglas concretas). */
  css: string;
}

const CSS_PATH = path.join(process.cwd(), 'src/app/globals.css');
const DARK_MEDIA = /prefers-color-scheme:\s*dark/;

const collectTokens = (rule: Rule): TokenSet => {
  const tokens: TokenSet = {};
  rule.walkDecls((decl) => {
    if (decl.prop.startsWith('--md-')) tokens[decl.prop] = decl.value.trim();
  });
  return tokens;
};

const findRule = (container: Root | AtRule, selector: string): Rule | undefined => {
  let found: Rule | undefined;
  container.each((node) => {
    if (node.type === 'rule' && node.selector.split(',').some((s) => s.trim() === selector)) {
      found = node;
    }
  });
  return found;
};

/**
 * Compila globals.css y extrae las variables `--md-*` de cada tema.
 * @returns Tokens por tema
 */
export async function loadMarkdownTokens(): Promise<MarkdownTokens> {
  const css = fs.readFileSync(CSS_PATH, 'utf8');

  // La config real del proyecto (paleta incluida), sin escanear contenido: solo
  // hacen falta los valores de theme() que usa la hoja de markdown.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const projectConfig = require(path.join(process.cwd(), 'tailwind.config.js'));
  const config = { ...(projectConfig.default ?? projectConfig), content: [] };

  const compiled = await postcss([tailwindcss(config)]).process(css, { from: CSS_PATH });
  const root = postcss.parse(compiled.css);

  const lightRule = findRule(root, ':root');
  if (!lightRule) throw new Error('globals.css no define los tokens :root');

  let darkRule: Rule | undefined;
  root.walkAtRules('media', (atRule) => {
    if (DARK_MEDIA.test(atRule.params)) darkRule = findRule(atRule, ':root') ?? darkRule;
  });
  if (!darkRule) throw new Error('globals.css no define la variante oscura bajo @media (prefers-color-scheme: dark)');

  const surfaceDarkRule = findRule(root, '.markdown-surface-dark');
  if (!surfaceDarkRule) throw new Error('globals.css no define .markdown-surface-dark');

  return {
    light: collectTokens(lightRule),
    dark: collectTokens(darkRule),
    surfaceDark: collectTokens(surfaceDarkRule),
    css: compiled.css,
  };
}

/**
 * Aplica un conjunto de tokens como variables CSS en línea sobre un elemento.
 * jsdom no hereda variables personalizadas, así que los tests las fijan en la raíz.
 */
export function applyTokens(element: HTMLElement, tokens: TokenSet): void {
  for (const [name, value] of Object.entries(tokens)) {
    element.style.setProperty(name, value);
  }
}
