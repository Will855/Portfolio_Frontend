'use client';

import { useEffect, useState } from 'react';

/**
 * @file useColorScheme.ts
 * @description Hook que devuelve el esquema de color activo ('light' | 'dark') y se
 * suscribe a sus cambios para que los diagramas Mermaid se re-rendericen sin recargar.
 *
 * En este repo el modo oscuro de Tailwind v3 es `darkMode: 'media'` (por defecto): las
 * variantes `dark:` responden a `prefers-color-scheme`. La clase `dark` que hay en
 * `<html>` es inerte y NO se usa como fuente de verdad; se observa únicamente para que
 * este hook sea el único punto a tocar si algún día se activa `darkMode: 'class'`.
 */

export type ColorScheme = 'light' | 'dark';

export const DARK_SCHEME_QUERY = '(prefers-color-scheme: dark)';

/**
 * Lee el esquema de color actual del sistema.
 * @returns 'dark' si el sistema pide esquema oscuro; 'light' en cualquier otro caso
 */
export function readColorScheme(): ColorScheme {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return 'light';
  }
  return window.matchMedia(DARK_SCHEME_QUERY).matches ? 'dark' : 'light';
}

/**
 * Hook que expone el esquema de color del sistema y se actualiza cuando cambia.
 * @returns Esquema de color activo
 * @example
 * const colorScheme = useColorScheme(); // 'light' | 'dark'
 */
export function useColorScheme(): ColorScheme {
  const [colorScheme, setColorScheme] = useState<ColorScheme>('light');

  useEffect(() => {
    const update = () => setColorScheme(readColorScheme());
    update();

    const mediaQuery = typeof window.matchMedia === 'function' ? window.matchMedia(DARK_SCHEME_QUERY) : null;
    mediaQuery?.addEventListener?.('change', update);

    let observer: MutationObserver | undefined;
    if (typeof MutationObserver !== 'undefined') {
      observer = new MutationObserver(update);
      observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    }

    return () => {
      mediaQuery?.removeEventListener?.('change', update);
      observer?.disconnect();
    };
  }, []);

  return colorScheme;
}
