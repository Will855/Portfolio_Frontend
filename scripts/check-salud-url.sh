#!/usr/bin/env bash
# Comprueba el estado HTTP de una URL, con y sin token.
#
# Uso:
#   check-salud-url.sh [--token TOKEN] [--timeout S] <url>
#     --token TOKEN   token que se anade como ?_token=TOKEN (para URLs privadas)
#     --timeout S     segundos de espera maxima por peticion (por defecto 25)
#
# Imprime (una linea):
#   con token: CODE | sin token: CODE
#
# Codigo de salida: 0 si la URL responde 2xx/3xx (esta viva), 1 si no.
#
# NO imprime el token ni la URL con token: solo los codigos HTTP.
set -uo pipefail

TOKEN=""
TIMEOUT=25
URL=""

while [ $# -gt 0 ]; do
  case "$1" in
    --token)   TOKEN="${2:-}"; shift 2 ;;
    --timeout) TIMEOUT="${2:-25}"; shift 2 ;;
    -h|--help) sed -n '2,14p' "$0"; exit 0 ;;
    *)         URL="$1"; shift ;;
  esac
done

[ -n "$URL" ] || { echo "FALTA: la URL"; exit 1; }

code() {
  local c
  c="$(curl -s -o /dev/null -w '%{http_code}' --max-time "$TIMEOUT" "$1" 2>/dev/null)" || c=""
  [ -n "$c" ] || c=000
  printf '%s' "$c"
}

if [ -n "$TOKEN" ]; then
  sep="?"; case "$URL" in *\?*) sep="&" ;; esac
  c_con="$(code "${URL}${sep}_token=${TOKEN}")"
else
  c_con="---"
fi
c_sin="$(code "$URL")"

vivo() { case "$1" in 2*|3*) return 0 ;; *) return 1 ;; esac; }

echo "con token: $c_con | sin token: $c_sin"
if vivo "$c_sin" || { [ "$c_con" != "---" ] && vivo "$c_con"; }; then
  exit 0
fi
exit 1
