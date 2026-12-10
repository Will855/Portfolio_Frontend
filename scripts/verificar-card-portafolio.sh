#!/usr/bin/env bash
# Verifica en PRODUCCION la tarjeta 'Ubii Lending' (id 11) del portafolio.
# - lee la clave anon de la .env.local de ESTE repo (solo lectura, no imprime la clave)
# - lee la tabla cards por la API anon
# - comprueba que /proyectos responde 200 y que /page/11 responde 200
#
# Uso:
#   scripts/verificar-card-portafolio.sh
#   ENV_LOCAL=/ruta/otra/.env.local scripts/verificar-card-portafolio.sh
#
# La clave anon se lee en tiempo de ejecucion: no hay ningun secreto en el repo.
set -uo pipefail

# Raiz del repo (este script vive en <repo>/scripts/).
RAIZ="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

# .env.local del propio repo por defecto; se puede sobreescribir con ENV_LOCAL.
ENV_LOCAL="${ENV_LOCAL:-$RAIZ/.env.local}"

# Ref de Supabase por si la .env.local no trae la URL.
REF_FALLBACK="iwiijvnvxgrlutwzwldk"

SITIO="https://parz7val.online"

if [[ ! -f "$ENV_LOCAL" ]]; then
  echo "NO ENCONTRADO: $ENV_LOCAL"
  echo "Copia la .env.local del repo (o exporta ENV_LOCAL con la ruta a una)."
  exit 1
fi

# Clave anon: se acepta el nombre antiguo o el nuevo de las variables publicas.
ANON=$(grep -E '^NEXT_PUBLIC_SUPABASE_(ANON_KEY|PUBLISHABLE_KEY)=' "$ENV_LOCAL" \
  | head -1 | cut -d= -f2- | tr -d '"'"'"' \r')
if [[ -z "$ANON" ]]; then
  echo "NO HAY CLAVE ANON en $ENV_LOCAL"
  exit 1
fi

# URL del proyecto de Supabase (solo el host, sin credenciales).
SUPABASE_URL=$(grep -E '^NEXT_PUBLIC_SUPABASE_URL=' "$ENV_LOCAL" \
  | head -1 | cut -d= -f2- | tr -d '"'"'"' \r')
if [[ -z "$SUPABASE_URL" ]]; then
  SUPABASE_URL="https://${REF_FALLBACK}.supabase.co"
fi
SUPABASE_URL="${SUPABASE_URL%/}"

echo "== cards id '11' (produccion, anon) =="
curl -sS "${SUPABASE_URL}/rest/v1/cards?select=id,title,code_url,demo_url,image_path,%22order%22,category,tags&id=eq.11" \
  -H "apikey: $ANON" -H "Authorization: Bearer $ANON" | head -c 1200
echo

echo "== projects_meta id '11' =="
curl -sS "${SUPABASE_URL}/rest/v1/projects_meta?select=id,code_url,demo_url,bg_image_path&id=eq.11" \
  -H "apikey: $ANON" -H "Authorization: Bearer $ANON" | head -c 600
echo

echo "== project_content id '11' =="
curl -sS "${SUPABASE_URL}/rest/v1/project_content?select=project_id,type,%22order%22&project_id=eq.11&order=%22order%22" \
  -H "apikey: $ANON" -H "Authorization: Bearer $ANON" | head -c 600
echo

echo "== codigos HTTP =="
fallos=0
for u in "${SITIO}/proyectos" "${SITIO}/page/11"; do
  c="$(curl -sS -o /dev/null -w '%{http_code}' "$u")"
  printf '%s -> %s\n' "$u" "$c"
  case "$c" in 2*|3*) ;; *) fallos=$((fallos + 1)) ;; esac
done

if [[ "$fallos" -eq 0 ]]; then
  echo "TODO CORRECTO"
  exit 0
fi
echo "FALLOS: $fallos"
exit 1
