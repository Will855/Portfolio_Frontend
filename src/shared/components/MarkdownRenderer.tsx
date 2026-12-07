import React, { Suspense, lazy } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

// Lazy load the Mermaid block so it doesn't block the main bundle
const MermaidBlock = lazy(() => import('./MermaidBlock'));

interface MarkdownRendererProps {
  markdown: string;
  className?: string;
}

/**
 * Renderiza markdown (GFM) con los estilos de `.markdown-body`.
 * Los colores no se ponen aquí: salen de las variables `--md-*` de globals.css,
 * que siguen al tema claro/oscuro del sistema.
 */
export const MarkdownRenderer: React.FC<MarkdownRendererProps> = ({ markdown, className = '' }) => {
  return (
    <div className={`markdown-body ${className}`}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          pre(props) {
            const { children, node: _node, ...rest } = props;
            const childProps = React.isValidElement(children) ? (children.props as { className?: string }) : null;
            const childClass = childProps?.className || '';

            // If the code block is a mermaid diagram, avoid wrapping it in a <pre> element
            if (/language-mermaid/.test(childClass)) {
              return <div className="markdown-mermaid">{children}</div>;
            }

            return <pre {...rest}>{children}</pre>;
          },
          code(props) {
            const { children, className, node: _node, ...rest } = props;
            const match = /language-(\w+)/.exec(className || '');
            const language = match ? match[1] : '';
            const codeString = String(children).replace(/\n$/, '');

            if (language === 'mermaid') {
              return (
                <Suspense
                  fallback={
                    <div className="mermaid-loading" role="status">
                      <div className="mermaid-spinner" aria-hidden="true" />
                      <span>Cargando motor de diagramas...</span>
                    </div>
                  }
                >
                  <MermaidBlock code={codeString} />
                </Suspense>
              );
            }

            const isInline = !className && !String(children).endsWith('\n');

            if (isInline) {
              return <code {...rest}>{children}</code>;
            }

            return (
              <code className={className || undefined} {...rest}>
                {children}
              </code>
            );
          },
          // Los enlaces del README se abren en una pestaña nueva, como hasta ahora.
          a: ({ node: _node, ...props }) => (
            <a target="_blank" rel="noopener noreferrer" {...props} />
          ),
          table: ({ node: _node, ...props }) => (
            <div className="markdown-table-wrap">
              <table {...props} />
            </div>
          ),
        }}
      >
        {markdown || ''}
      </ReactMarkdown>
    </div>
  );
};
