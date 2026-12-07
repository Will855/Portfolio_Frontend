"use client";

import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { TransformWrapper, TransformComponent, useTransformEffect } from 'react-zoom-pan-pinch';
import { useColorScheme } from '../hooks/useColorScheme';
import { buildMermaidConfig, readMermaidThemeVariables, roundDiagramCorners } from './mermaidTheme';

interface MermaidBlockProps {
  code: string;
}

const getViewBoxDimensions = (svgStr: string | null) => {
  if (!svgStr) return null;
  const match = svgStr.match(/viewBox=["']([0-9.-]+)\s+([0-9.-]+)\s+([0-9.-]+)\s+([0-9.-]+)["']/);
  if (match) {
    return {
      w: parseFloat(match[3]),
      h: parseFloat(match[4]),
    };
  }
  return null;
};

// Componente que muestra en tiempo real el porcentaje de zoom sin relanzar re-renders innecesarios
const ZoomIndicator: React.FC = () => {
  const [scale, setScale] = useState(1);
  useTransformEffect(({ state }) => {
    setScale(state.scale);
  });
  return <span className="mermaid-zoom-indicator">{Math.round(scale * 100)}%</span>;
};

const LoadingState: React.FC<{ label: string }> = ({ label }) => (
  <div className="mermaid-loading" role="status" aria-live="polite">
    <div className="mermaid-spinner" aria-hidden="true" />
    <span>{label}</span>
  </div>
);

const MermaidBlock: React.FC<MermaidBlockProps> = ({ code }) => {
  // El diagrama se re-renderiza cuando cambia el esquema de color del sistema.
  const colorScheme = useColorScheme();
  const wrapperRef = useRef<HTMLDivElement>(null);
  const [svgContent, setSvgContent]     = useState<string | null>(null);
  const [error, setError]               = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    let isMounted = true;
    // Generar un ID único por cada ciclo de render para evitar colisiones en renders concurrentes
    const renderId = `mermaid-${Math.random().toString(36).substring(2, 9)}`;

    const renderDiagram = async () => {
      try {
        const mermaid = (await import('mermaid')).default;
        if (!isMounted) return;

        // Los colores salen de las variables CSS --md-mermaid-* del contenedor:
        // el SVG no lleva colores propios y acompaña al tema claro/oscuro.
        mermaid.initialize(buildMermaidConfig(readMermaidThemeVariables(wrapperRef.current), colorScheme));

        const { svg } = await mermaid.render(renderId, code);

        if (isMounted) {
          setSvgContent(roundDiagramCorners(svg));
          setError(null);
        }
      } catch (err: any) {
        // Limpiar contenedores residuales inyectados en document.body por Mermaid en caso de error
        document.getElementById(`d${renderId}`)?.remove();
        document.getElementById(renderId)?.remove();

        if (isMounted) {
          console.error('Mermaid render error:', err);
          setSvgContent(null);
          setError(err?.message || 'Error rendering diagram');
        }
      }
    };

    // Al cambiar de tema se limpia el SVG anterior para no mostrar un diagrama
    // con la paleta equivocada sobre el fondo nuevo mientras se regenera.
    setSvgContent(null);
    renderDiagram();

    return () => {
      isMounted = false;
      document.getElementById(`d${renderId}`)?.remove();
      document.getElementById(renderId)?.remove();
    };
  }, [code, colorScheme]);

  // Tecla Escape para salir de pantalla completa
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsFullscreen(false);
    };
    if (isFullscreen) {
      window.addEventListener('keydown', onKey);
      return () => window.removeEventListener('keydown', onKey);
    }
  }, [isFullscreen]);

  // Calcular la escala inicial para ajustar a la pantalla sin deformar
  const getInitialFitScale = () => {
    const dims = getViewBoxDimensions(svgContent);
    if (dims && dims.w > 0 && dims.h > 0 && typeof window !== 'undefined') {
      const availableW = window.innerWidth * 0.88;
      const availableH = (window.innerHeight - 140) * 0.88;
      const fit = Math.min(1.2, Math.max(0.25, Math.min(availableW / dims.w, availableH / dims.h)));
      return Number(fit.toFixed(2));
    }
    return 1;
  };

  // ─── Fullscreen overlay (Powered by react-zoom-pan-pinch + React Portal) ────
  // Se monta junto al bloque en línea (no en lugar de él): el contenedor en línea sigue
  // existiendo debajo y es de donde se leen los tokens del tema al re-renderizar.
  const fullscreen =
    isFullscreen && typeof document !== 'undefined'
      ? createPortal(
        <div className="markdown-body mermaid-fullscreen">
          <TransformWrapper
            initialScale={getInitialFitScale()}
            minScale={0.15}
            maxScale={6}
            centerOnInit
            limitToBounds={false}
            smooth={false}
            wheel={{ step: 0.04 }}
            pinch={{ step: 1 }}
            doubleClick={{ mode: 'reset' }}
          >
            {({ zoomIn, zoomOut, resetTransform }) => (
              <>
                {/* Toolbar */}
                <div className="mermaid-toolbar">
                  <div className="mermaid-toolbar-group">
                    <button
                      type="button"
                      onClick={() => zoomIn(0.15)}
                      className="mermaid-toolbar-btn"
                      title="Acercar"
                      aria-label="Acercar"
                    >
                      ＋
                    </button>
                    <button
                      type="button"
                      onClick={() => zoomOut(0.15)}
                      className="mermaid-toolbar-btn"
                      title="Alejar"
                      aria-label="Alejar"
                    >
                      －
                    </button>
                    <button
                      type="button"
                      onClick={() => resetTransform()}
                      className="mermaid-toolbar-btn"
                      title="Ajustar diagrama al tamaño inicial"
                    >
                      Ajustar
                    </button>
                    <ZoomIndicator />
                  </div>

                  <button
                    type="button"
                    onClick={() => setIsFullscreen(false)}
                    className="mermaid-toolbar-btn"
                  >
                    Cerrar (Esc)
                  </button>
                </div>

                {/* Viewport Canvas interactivo */}
                <div className="mermaid-fullscreen-canvas">
                  <TransformComponent
                    wrapperStyle={{ width: "100%", height: "100%" }}
                    contentStyle={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center" }}
                  >
                    {svgContent ? (
                      <div
                        className="mermaid-diagram"
                        style={{ border: 0, padding: '2rem', cursor: 'grab' }}
                        dangerouslySetInnerHTML={{ __html: svgContent }}
                      />
                    ) : (
                      // Cambio de tema con el diagrama ampliado: se regenera sin cerrar.
                      <LoadingState label="Generando diagrama..." />
                    )}
                  </TransformComponent>
                </div>

                <p className="mermaid-hint">
                  💡 Arrastra para mover · Rueda o pellizca para zoom · Doble clic para restablecer
                </p>
              </>
            )}
          </TransformWrapper>
        </div>,
        document.body
      )
      : null;

  // ─── Inline preview ────────────────────────────────────────────────────────
  return (
    <>
      {fullscreen}
      <div className="mermaid-wrapper" ref={wrapperRef}>
        {/* Botón de ampliar (solo cuando hay un diagrama que ampliar) */}
        {svgContent && !error && (
          <button
            type="button"
            onClick={() => setIsFullscreen(true)}
            title="Ampliar diagrama"
            className="mermaid-expand-btn"
          >
            <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" />
            </svg>
            <span>Ampliar</span>
          </button>
        )}

        {/* Error state: aviso + el propio código del diagrama, para que la ficha siga legible */}
        {error ? (
          <div className="mermaid-fallback" role="note">
            <p className="mermaid-fallback-title">No se pudo renderizar el diagrama Mermaid.</p>
            <p className="mermaid-fallback-message">{error}</p>
            <pre className="mermaid-fallback-code">
              <code>{code}</code>
            </pre>
          </div>
        ) : !svgContent ? (
          <LoadingState label="Generando diagrama..." />
        ) : (
          <div
            className="mermaid-diagram"
            onClick={() => setIsFullscreen(true)}
            dangerouslySetInnerHTML={{ __html: svgContent }}
          />
        )}
      </div>
    </>
  );
};

export default MermaidBlock;
