#!/usr/bin/env bash
# Comprueba una lista de URLs y dice cuales viven y cuales no.
#
# Uso:
#   check-lista-urls.sh <fichero> [--token TOKEN] [--timeout S]
#
# Formato del fichero, una por linea, campos separados por "|":
#   <etiqueta>|<url>[|<codigo_esperado>]
#   - <etiqueta> es lo que se imprime (no hace falta que sea la URL entera)
#   - <codigo_esperado> es opcional; si se pone, ese codigo es el bueno
#     (por ejemplo 401 para "sin token, debe pedir credenciales").
#   - Las lineas que empiezan por # se ignoran.
#
# Imprime una tabla y al final un resumen.
# Codigo de salida: 0 si todas las URLs cumplen, 1 si alguna falla.
#
# NO imprime tokens ni las URLs completas con token.
set -uo pipefail

FICH=""
TOKEN=""
TIMEOUT=25

while [ $# -gt 0 ]; do
  case "$1" in
    --token)   TOKEN="${2:-}"; shift 2 ;;
    --timeout) TIMEOUT="${2:-25}"; shift 2 ;;
    -h|--help) sed -n '2,18p' "$0"; exit 0 ;;
    *)         FICH="$1"; shift ;;
  esac
done

[ -f "$FICH" ] || { echo "NO EXISTE: $FICH"; exit 1; }

code() {
  local c
  c="$(curl -s -o /dev/null -w '%{http_code}' --max-time "$TIMEOUT" "$1" 2>/dev/null)" || c=""
  [ -n "$c" ] || c=000
  printf '%s' "$c"
}

fallos=0
total=0
printf '%-34s %-8s %-8s %s\n' "ETIQUETA" "CON_TOK" "SIN_TOK" "RESULTADO"

while IFS= read -r linea; do
  case "$linea" in ''|\#*) continue ;; esac
  etiqueta="$(printf '%s' "$linea" | cut -d'|' -f1)"
  url="$(printf '%s' "$linea" | cut -d'|' -f2)"
  esperado="$(printf '%s' "$linea" | cut -d'|' -f3)"
  [ -n "$url" ] || continue
  total=$((total + 1))

  if [ -n "$TOKEN" ]; then
    sep="?"; case "$url" in *\?*) sep="&" ;; esac
    c_con="$(code "${url}${sep}_token=${TOKEN}")"
  else
    c_con="-"
  fi
  c_sin="$(code "$url")"

  if [ -n "$esperado" ]; then
    if [ "$c_sin" = "$esperado" ]; then res="OK"; else res="MAL (se esperaba $esperado)"; fallos=$((fallos + 1)); fi
  else
    case "$c_sin" in 2*|3*) res="OK" ;; *) res="CAIDA"; fallos=$((fallos + 1)) ;; esac
  fi
  printf '%-34s %-8s %-8s %s\n' "$etiqueta" "$c_con" "$c_sin" "$res"
done <"$FICH"

echo "---"
echo "$((total - fallos))/$total correctas"
[ "$fallos" -eq 0 ] && exit 0
exit 1
