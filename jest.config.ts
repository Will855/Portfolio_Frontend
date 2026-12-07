import type { Config } from 'jest';
import nextJest from 'next/jest.js';

const createJestConfig = nextJest({
  // Provide the path to your Next.js app to load next.config.js and .env files in your test environment
  dir: './',
});

// Add any custom config to be passed to Jest
const config: Config = {
  coverageProvider: 'v8',
  testEnvironment: 'jsdom',
  setupFilesAfterEnv: ['<rootDir>/jest.setup.ts'],
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
  },
};

/**
 * Paquetes que solo se publican como ESM y que Jest (CJS) no puede cargar sin
 * transformarlos. `jest.setup.ts` los sustituye por dobles en el resto de tests, pero
 * los tests de MarkdownRenderer usan react-markdown y remark-gfm de verdad.
 *
 * next/jest fija `transformIgnorePatterns: ['/node_modules/']` y no deja sobrescribirlo,
 * así que se reemplaza aquí por un patrón equivalente que solo deja pasar estos paquetes
 * (con pnpm la ruta es `node_modules/.pnpm/<nombre>@<versión>/node_modules/<nombre>/`).
 * La config de producción (`next.config.js`) no se toca.
 */
const ESM_PACKAGES = [
  '@ungap/structured-clone', 'bail', 'ccount', 'character-entities',
  'character-entities-html4', 'character-entities-legacy', 'character-reference-invalid',
  'comma-separated-tokens', 'decode-named-character-reference', 'dequal', 'devlop',
  'escape-string-regexp', 'estree-util-is-identifier-name', 'hast-util-to-jsx-runtime',
  'hast-util-whitespace', 'html-url-attributes', 'inline-style-parser', 'is-alphabetical',
  'is-alphanumerical', 'is-decimal', 'is-hexadecimal', 'is-plain-obj', 'longest-streak',
  'markdown-table', 'mdast-util-find-and-replace', 'mdast-util-from-markdown',
  'mdast-util-gfm', 'mdast-util-gfm-autolink-literal', 'mdast-util-gfm-footnote',
  'mdast-util-gfm-strikethrough', 'mdast-util-gfm-table', 'mdast-util-gfm-task-list-item',
  'mdast-util-mdx-expression', 'mdast-util-mdx-jsx', 'mdast-util-mdxjs-esm',
  'mdast-util-phrasing', 'mdast-util-to-hast', 'mdast-util-to-markdown',
  'mdast-util-to-string', 'micromark', 'micromark-core-commonmark',
  'micromark-extension-gfm', 'micromark-extension-gfm-autolink-literal',
  'micromark-extension-gfm-footnote', 'micromark-extension-gfm-strikethrough',
  'micromark-extension-gfm-table', 'micromark-extension-gfm-tagfilter',
  'micromark-extension-gfm-task-list-item', 'micromark-factory-destination',
  'micromark-factory-label', 'micromark-factory-space', 'micromark-factory-title',
  'micromark-factory-whitespace', 'micromark-util-character', 'micromark-util-chunked',
  'micromark-util-classify-character', 'micromark-util-combine-extensions',
  'micromark-util-decode-numeric-character-reference', 'micromark-util-decode-string',
  'micromark-util-encode', 'micromark-util-html-tag-name',
  'micromark-util-normalize-identifier', 'micromark-util-resolve-all',
  'micromark-util-sanitize-uri', 'micromark-util-subtokenize', 'micromark-util-symbol',
  'micromark-util-types', 'parse-entities', 'property-information', 'react-markdown',
  'remark-gfm', 'remark-parse', 'remark-rehype', 'remark-stringify',
  'space-separated-tokens', 'stringify-entities', 'style-to-object', 'trim-lines',
  'trough', 'unified', 'unist-util-is', 'unist-util-position',
  'unist-util-stringify-position', 'unist-util-visit', 'unist-util-visit-parents',
  'vfile', 'vfile-message', 'zwitch',
];

const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const esmPackages = ESM_PACKAGES.map((name) => escapeRegExp(name).replace('/', '\\/')).join('|');

// Se ignora (no se transforma) todo lo que cuelgue de node_modules salvo los paquetes de la lista.
const transformIgnorePatterns = [
  `^(?!.*node_modules[\\\\/](?:${esmPackages})[\\\\/]).*node_modules[\\\\/]`,
  // CSS modules are mocked so they don't need to be transformed
  '^.+\\.module\\.(css|sass|scss)$',
];

// createJestConfig is exported this way to ensure that next/jest can load the Next.js config which is async
export default async () => {
  const jestConfig = await createJestConfig(config)();
  return { ...jestConfig, transformIgnorePatterns };
};
