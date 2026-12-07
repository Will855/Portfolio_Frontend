/**
 * @file contrast.ts
 * @description Utilidades de contraste WCAG 2.1 para los tests de markdown y mermaid.
 */

export interface Rgba {
  r: number;
  g: number;
  b: number;
  a: number;
}

/** Niveles mínimos de WCAG AA. */
export const WCAG_AA_NORMAL_TEXT = 4.5;
export const WCAG_AA_LARGE_TEXT = 3;
/** Componentes gráficos y bordes con significado (WCAG 1.4.11). */
export const WCAG_AA_NON_TEXT = 3;

const clamp = (value: number, min = 0, max = 255) => Math.min(max, Math.max(min, value));

/**
 * Parsea un color CSS (hex, rgb/rgba, hsl/hsla, transparent).
 * @param value - Color en formato CSS
 * @returns Componentes RGBA, o `null` si no es un color pintable (`none`, `url(...)`…)
 */
export function parseColor(value: string | null | undefined): Rgba | null {
  if (!value) return null;
  const input = value.trim().toLowerCase();
  if (!input || input === 'none' || input.startsWith('url(') || input === 'currentcolor') return null;
  if (input === 'transparent') return { r: 0, g: 0, b: 0, a: 0 };

  const hex = /^#([0-9a-f]{3,8})$/.exec(input);
  if (hex) {
    const digits = hex[1];
    const expand = (part: string) => parseInt(part.length === 1 ? part + part : part, 16);
    if (digits.length === 3 || digits.length === 4) {
      return {
        r: expand(digits[0]),
        g: expand(digits[1]),
        b: expand(digits[2]),
        a: digits.length === 4 ? expand(digits[3]) / 255 : 1,
      };
    }
    if (digits.length === 6 || digits.length === 8) {
      return {
        r: expand(digits.slice(0, 2)),
        g: expand(digits.slice(2, 4)),
        b: expand(digits.slice(4, 6)),
        a: digits.length === 8 ? expand(digits.slice(6, 8)) / 255 : 1,
      };
    }
    return null;
  }

  const rgb = /^rgba?\(([^)]+)\)$/.exec(input);
  if (rgb) {
    const parts = rgb[1].split(/[\s,/]+/).filter(Boolean);
    if (parts.length < 3) return null;
    const channel = (part: string) => (part.endsWith('%') ? (parseFloat(part) / 100) * 255 : parseFloat(part));
    return {
      r: clamp(channel(parts[0])),
      g: clamp(channel(parts[1])),
      b: clamp(channel(parts[2])),
      a: parts[3] === undefined ? 1 : clamp(parts[3].endsWith('%') ? parseFloat(parts[3]) / 100 : parseFloat(parts[3]), 0, 1),
    };
  }

  const hsl = /^hsla?\(([^)]+)\)$/.exec(input);
  if (hsl) {
    const parts = hsl[1].split(/[\s,/]+/).filter(Boolean);
    if (parts.length < 3) return null;
    const h = ((parseFloat(parts[0]) % 360) + 360) % 360;
    const s = clamp(parseFloat(parts[1]) / 100, 0, 1);
    const l = clamp(parseFloat(parts[2]) / 100, 0, 1);
    const c = (1 - Math.abs(2 * l - 1)) * s;
    const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
    const m = l - c / 2;
    const [r1, g1, b1] =
      h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
    return {
      r: clamp((r1 + m) * 255),
      g: clamp((g1 + m) * 255),
      b: clamp((b1 + m) * 255),
      a: parts[3] === undefined ? 1 : clamp(parts[3].endsWith('%') ? parseFloat(parts[3]) / 100 : parseFloat(parts[3]), 0, 1),
    };
  }

  return null;
}

/** Luminancia relativa según WCAG 2.1. */
export function relativeLuminance({ r, g, b }: Rgba): number {
  const channel = (value: number) => {
    const srgb = value / 255;
    return srgb <= 0.03928 ? srgb / 12.92 : Math.pow((srgb + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

/** Pinta `top` sobre `bottom` (composición alfa). */
export function composite(top: Rgba, bottom: Rgba): Rgba {
  const alpha = top.a + bottom.a * (1 - top.a);
  if (alpha === 0) return { r: 0, g: 0, b: 0, a: 0 };
  const mix = (t: number, b: number) => (t * top.a + b * bottom.a * (1 - top.a)) / alpha;
  return { r: mix(top.r, bottom.r), g: mix(top.g, bottom.g), b: mix(top.b, bottom.b), a: alpha };
}

/** Convierte a `#rrggbb` (para mensajes de error legibles). */
export function toHex({ r, g, b }: Rgba): string {
  const part = (value: number) => Math.round(clamp(value)).toString(16).padStart(2, '0');
  return `#${part(r)}${part(g)}${part(b)}`;
}

/**
 * Ratio de contraste WCAG entre dos colores. Si el primero tiene alfa, se compone
 * sobre el segundo antes de medir.
 * @throws Si alguno de los dos no es un color parseable
 */
export function contrastRatio(foreground: string, background: string): number {
  const bg = parseColor(background);
  const fg = parseColor(foreground);
  if (!bg || !fg) {
    throw new Error(`Color no parseable: foreground="${foreground}" background="${background}"`);
  }
  const opaqueBg: Rgba = { ...bg, a: 1 };
  const painted = composite(fg, opaqueBg);
  const l1 = relativeLuminance(painted);
  const l2 = relativeLuminance(opaqueBg);
  const [lighter, darker] = l1 >= l2 ? [l1, l2] : [l2, l1];
  return (lighter + 0.05) / (darker + 0.05);
}
