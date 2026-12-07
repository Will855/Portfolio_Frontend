/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: {
    unoptimized: true,
  },
  // Permite abrir el dev server desde la IP de la LAN (p.ej. 192.168.0.60:3010
  // desde el movil). Next.js 16 bloquea por defecto los recursos de dev
  // cross-origin y la pagina se queda en "Cargando..." sin esto.
  allowedDevOrigins: ['127.0.0.1', 'localhost', '192.168.0.60'],
  // react-markdown y remark-gfm (y sus dependencias) solo se publican como ESM.
  // Jest (CJS) no puede cargarlos sin transformarlos: por eso jest.setup.ts los sustituye por
  // dobles en el resto de tests. Los tests de MarkdownRenderer los usan de verdad, así que
  // se transpilan con SWC. No cambia el bundle de producción.
  transpilePackages: [
    "@ungap/structured-clone", "bail", "ccount", "character-entities",
    "character-entities-html4", "character-entities-legacy", "character-reference-invalid",
    "comma-separated-tokens", "decode-named-character-reference", "dequal", "devlop",
    "escape-string-regexp", "estree-util-is-identifier-name", "hast-util-to-jsx-runtime",
    "hast-util-whitespace", "html-url-attributes", "inline-style-parser", "is-alphabetical",
    "is-alphanumerical", "is-decimal", "is-hexadecimal", "is-plain-obj", "longest-streak",
    "markdown-table", "mdast-util-find-and-replace", "mdast-util-from-markdown",
    "mdast-util-gfm", "mdast-util-gfm-autolink-literal", "mdast-util-gfm-footnote",
    "mdast-util-gfm-strikethrough", "mdast-util-gfm-table", "mdast-util-gfm-task-list-item",
    "mdast-util-mdx-expression", "mdast-util-mdx-jsx", "mdast-util-mdxjs-esm",
    "mdast-util-phrasing", "mdast-util-to-hast", "mdast-util-to-markdown",
    "mdast-util-to-string", "micromark", "micromark-core-commonmark",
    "micromark-extension-gfm", "micromark-extension-gfm-autolink-literal",
    "micromark-extension-gfm-footnote", "micromark-extension-gfm-strikethrough",
    "micromark-extension-gfm-table", "micromark-extension-gfm-tagfilter",
    "micromark-extension-gfm-task-list-item", "micromark-factory-destination",
    "micromark-factory-label", "micromark-factory-space", "micromark-factory-title",
    "micromark-factory-whitespace", "micromark-util-character", "micromark-util-chunked",
    "micromark-util-classify-character", "micromark-util-combine-extensions",
    "micromark-util-decode-numeric-character-reference", "micromark-util-decode-string",
    "micromark-util-encode", "micromark-util-html-tag-name",
    "micromark-util-normalize-identifier", "micromark-util-resolve-all",
    "micromark-util-sanitize-uri", "micromark-util-subtokenize", "micromark-util-symbol",
    "micromark-util-types", "parse-entities", "property-information", "react-markdown",
    "remark-gfm", "remark-parse", "remark-rehype", "remark-stringify",
    "space-separated-tokens", "stringify-entities", "style-to-object", "trim-lines",
    "trough", "unified", "unist-util-is", "unist-util-position",
    "unist-util-stringify-position", "unist-util-visit", "unist-util-visit-parents",
    "vfile", "vfile-message", "zwitch",
  ],
};

export default nextConfig;
