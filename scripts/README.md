# scripts/

Scripts de comprobacion del portafolio.

## Origen

- `check-salud-url.sh` y `check-lista-urls.sh` son **copias literales** de los scripts
  genericos del catalogo del bot:
  `~/.orca/bots/bot/scripts/comunes/check-salud-url.sh` y
  `~/.orca/bots/bot/scripts/comunes/check-lista-urls.sh`
  (catalogo: `~/.orca/bots/bot/scripts/catalogo.md`, seccion A "Genericos, para copiar a un repo").
- `verificar-card-portafolio.sh` es una copia adaptada de
  `~/.orca/bots/bot/scripts/verificar-card-portafolio.sh` (catalogo, seccion C, proyecto
  `portfolio-next`). Se adapto para leer la `.env.local` de este repo en vez de un path
  absoluto de otra maquina.

> **Si el catalogo del bot cambia, hay que volver a copiar estos scripts aqui.**
> Los genericos no se modifican en el repo: se vuelven a copiar tal cual y se revisa el diff.
> Para `verificar-card-portafolio.sh` se vuelve a copiar y se reaplica solo el adaptador de
> la `.env.local` (raiz del repo + variable `ENV_LOCAL`).

## Que hace cada uno

### `check-salud-url.sh`

Comprueba el codigo HTTP de una URL, con y sin token.

```bash
scripts/check-salud-url.sh https://parz7val.online/
scripts/check-salud-url.sh --timeout 10 https://parz7val.online/proyectos
```

Imprime `con token: CODE | sin token: CODE`. Sale 0 si la URL responde 2xx/3xx, 1 si no.
Con `--token TOKEN` anade `?_token=TOKEN` para URLs privadas. No imprime el token.

### `check-lista-urls.sh`

Comprueba una lista de URLs de un fichero y dice cuales viven y cuales no.

Formato del fichero, una URL por linea, campos separados por `|`:

```
etiqueta|url|codigo_esperado
```

El tercer campo es opcional; si se pone, ese es el codigo esperado (por ejemplo `401`
para "sin token debe pedir credenciales"). Las lineas que empiezan por `#` se ignoran.

```bash
scripts/check-lista-urls.sh rutas.txt
```

Imprime una tabla y un resumen `correctas/total`. Sale 0 si todas cumplen, 1 si alguna falla.

### `verificar-card-portafolio.sh`

Verifica en produccion la tarjeta **Ubii Lending (id 11)** del portafolio:

- lee la tabla `cards` (y `projects_meta`, `project_content`) por la API anon de Supabase;
- comprueba los codigos HTTP de `/proyectos` y `/page/11`.

```bash
scripts/verificar-card-portafolio.sh
```

La clave anon se lee en tiempo de ejecucion de la `.env.local` **de este repo**
(`<repo>/.env.local` por defecto; se puede sobreescribir con `ENV_LOCAL=/ruta/a/.env.local`).
**No hay ningun secreto en el repo**: ni claves, ni `.env.local` (esta en `.gitignore`).

Ademas de `NEXT_PUBLIC_SUPABASE_ANON_KEY` acepta `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`,
y usa `NEXT_PUBLIC_SUPABASE_URL` si esta definida.
