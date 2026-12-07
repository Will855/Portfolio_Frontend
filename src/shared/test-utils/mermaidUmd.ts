/**
 * @file mermaidUmd.ts
 * @description Carga el bundle UMD de Mermaid dentro de jsdom para los tests.
 *
 * Mermaid solo publica ESM (`mermaid.core.mjs`) y Jest (CJS) no puede importarlo;
 * `mermaid.min.js` es el mismo motor en un único archivo que se evalúa en el window
 * de jsdom. Los tests comprueban así el render real, no un doble.
 */
import fs from 'fs';
import path from 'path';

export interface MermaidApi {
  initialize: (config: unknown) => void;
  render: (id: string, text: string) => Promise<{ svg: string }>;
  parse: (text: string) => Promise<unknown>;
}

let cached: MermaidApi | null = null;

/**
 * Polyfills mínimos de SVG que jsdom no implementa y Mermaid necesita para medir texto.
 */
export function installSvgMeasurementPolyfills(): void {
  const proto = (window as unknown as { SVGElement: { prototype: Record<string, unknown> } }).SVGElement?.prototype;
  if (!proto) return;
  if (!proto.getBBox) {
    proto.getBBox = function getBBox() {
      return { x: 0, y: 0, width: 120, height: 20 };
    };
  }
  if (!proto.getComputedTextLength) {
    proto.getComputedTextLength = function getComputedTextLength() {
      return 120;
    };
  }
}

/**
 * Evalúa `node_modules/mermaid/dist/mermaid.min.js` en el window de jsdom.
 * @returns La API de Mermaid (`window.mermaid`)
 */
export function loadMermaidUmd(): MermaidApi {
  if (cached) return cached;

  installSvgMeasurementPolyfills();

  const bundle = fs.readFileSync(path.join(process.cwd(), 'node_modules/mermaid/dist/mermaid.min.js'), 'utf8');
  const script = document.createElement('script');
  script.textContent = bundle;
  document.head.appendChild(script);

  const mermaid = (window as unknown as { mermaid?: MermaidApi }).mermaid;
  if (!mermaid) throw new Error('No se pudo cargar el bundle UMD de Mermaid en jsdom');

  cached = mermaid;
  return mermaid;
}
