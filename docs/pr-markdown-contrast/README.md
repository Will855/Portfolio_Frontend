# Capturas — contraste del markdown y diagramas Mermaid

Carpeta de evidencia del PR. Todas las capturas son de la ficha de proyecto con `pnpm dev`,
tomadas con Playwright (Chromium) emulando `prefers-color-scheme: light` y
`prefers-color-scheme: dark`, a 1280 px de ancho (las de móvil, a 390 px).

- `antes-*`: base del PR, `origin/main` (`9866013`), sin los cambios de este PR.
- `despues-*`: rama del PR.

## Qué se renderiza

| README | Cómo llega a la página |
| :--- | :--- |
| [Will855/copa-urb](https://github.com/Will855/copa-urb) (real, con 2 diagramas Mermaid) | En la tarjeta real del proyecto, `/page/10`. La página hace su propia llamada a `GET /repos/Will855/copa-urb/readme`. Desde esta máquina la API respondió 403 (límite de 60 peticiones/hora por IP, compartida con otros procesos), así que la respuesta se sirvió de una copia descargada de esa misma API al empezar la sesión; la copia es idéntica (`cmp`) a la respuesta en vivo. |
| README sintético con todos los elementos auditados | Se sirve por la ruta del README de `/page/1`: h1–h6, negrita, cursiva, tachado, enlace, código en línea, bloque de código, tabla, listas, lista de tareas, blockquote, hr, imagen relativa y un diagrama. |
| README con un bloque `mermaid` inválido | Igual que el sintético, para el fallback. |

## Archivos

| Archivo | Qué muestra |
| :--- | :--- |
| `antes-readme-inicio-copa-urb-{light,dark}.png` / `despues-…` | Inicio del README de copa-urb: títulos, párrafo y primera tabla. |
| `antes-tabla-copa-urb-{light,dark}.png` / `despues-…` | Tabla de «La pila» (cabecera, celdas, bordes). |
| `antes-bloque-codigo-copa-urb-{light,dark}.png` / `despues-…` | Bloque de código (árbol del repositorio). |
| `antes-mermaid-1-copa-urb-{light,dark}.png` / `despues-…` | Diagrama `flowchart LR` de la arquitectura. |
| `antes-mermaid-2-copa-urb-{light,dark}.png` / `despues-…` | Diagrama `sequenceDiagram` de la mesa técnica. |
| `antes-ficha-cabecera-copa-urb-{light,dark}.png` / `despues-…` | Cabecera de la ficha y tarjeta en cada tema. |
| `antes-movil-mermaid-copa-urb-{light,dark}.png` / `despues-…` | Diagrama en móvil (390 px). |
| `antes-elementos-{light,dark}.png` / `despues-…` | README sintético con todos los elementos auditados. |
| `antes-fallback-{light,dark}.png` / `despues-…` | Diagrama Mermaid inválido. |
| `despues-pantalla-completa-dark.png` | Diagrama ampliado a pantalla completa tras cambiar a tema oscuro sin recargar. |
| `{antes,despues}-contraste-copa-urb.json` | Contraste medido en el navegador (color calculado real) de cada elemento del README de copa-urb y del texto y las líneas del SVG. |
| `{antes,despues}-elementos-contraste.json` | Igual, para el README sintético. |

## Antes → después (contraste medido, WCAG 2.1)

Texto normal: mínimo 4,5:1. Líneas y bordes con significado: mínimo 3:1.
Valores de los JSON de esta carpeta (README sintético; el de copa-urb da lo mismo salvo los
elementos que no contiene).

| Elemento | Antes (claro) | Antes (oscuro) | Después (claro) | Después (oscuro) |
| :--- | ---: | ---: | ---: | ---: |
| Texto de tabla (`td`) | 10,35:1 | **1,48:1** | 10,35:1 | 14,48:1 |
| Cabecera de tabla (`th`) | 17,06:1 | **2,79:1** | 16,30:1 | 13,98:1 |
| Blockquote | 9,84:1 | **1,00:1** | 9,51:1 | 11,87:1 |
| Texto normal | 10,35:1 | 10,35:1 | 10,35:1 | 14,48:1 |
| Titulares h1–h4 | 17,85:1 | 17,85:1 | 17,85:1 | 17,06:1 |
| Enlace | 5,17:1 | 5,17:1 | 6,70:1 | 7,02:1 |
| Código en línea | 5,20:1 | 5,20:1 | 6,37:1 | 8,28:1 |
| Bloque de código | 14,48:1 | 14,48:1 | 13,35:1 | 18,41:1 |
| h6 / texto tachado | 10,35:1 | 10,35:1 | 7,58:1 | 6,96:1 |
| Mermaid: texto del diagrama (mínimo) | 9,90:1 | 9,90:1 | 17,06:1 | 13,35:1 |
| Mermaid: líneas y bordes (mínimo) | 3,75:1 | 3,75:1 | 4,76:1 | 6,96:1 |

En «antes» el diagrama es idéntico en los dos temas: paleta oscura fija (`#1e3a8a` de caja,
`#f8fafc` de texto) sobre la tarjeta blanca en tema claro. En «después» el diagrama cambia con
el tema y todos sus colores salen de los tokens `--md-mermaid-*`.

El `hr` es un separador decorativo y no entra en el mínimo: 1,48:1 en claro y 1,72:1 en oscuro
(`--md-border`).
