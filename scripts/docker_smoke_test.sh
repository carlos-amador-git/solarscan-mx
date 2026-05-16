#!/usr/bin/env bash
# Smoke test post `docker-compose up -d`.
#
# Verifica que:
#  - API /health responde 200
#  - Web / sirve HTML con el título correcto
#  - /api page documenta los endpoints
#  - /estimate endpoint responde (con un punto en CDMX)
#
# Uso: bash scripts/docker_smoke_test.sh
# Sale con código 0 si todo OK, 1 si algo falla.

set -euo pipefail

API_URL="${API_URL:-http://127.0.0.1:8000}"
WEB_URL="${WEB_URL:-http://127.0.0.1:3000}"

red() { printf '\033[31m%s\033[0m\n' "$1"; }
green() { printf '\033[32m%s\033[0m\n' "$1"; }

check() {
    local name="$1"
    local cmd="$2"
    local expected="$3"
    local actual
    actual=$(eval "$cmd" 2>/dev/null || true)
    if echo "$actual" | grep -q "$expected"; then
        green "✓ $name"
    else
        red "✗ $name"
        echo "  Expected pattern: $expected"
        echo "  Got: ${actual:0:200}"
        return 1
    fi
}

echo "Smoke test contra $API_URL + $WEB_URL"

# 1. API health
check "API /health" "curl -fs $API_URL/health" '"status":"ok"'

# 2. Web root
check "Web / renderiza heading" "curl -fs $WEB_URL/" "Potencial solar para techos"

# 3. /api page
check "Web /api documenta endpoints" "curl -fs $WEB_URL/api" "API pública de"

# 4. /legal/aviso-privacidad
check "Backend /legal/aviso-privacidad" "curl -fs $API_URL/legal/aviso-privacidad" '"version"'

# 5. /estimate con punto en CDMX (validación geográfica MX) — usa PVGIS real
# Si PVGIS está caído, esto puede fallar. Es esperado y aceptado.
echo "→ /estimate (hits PVGIS upstream, puede tardar 5-10s)..."
check "Backend /estimate responde" \
    "curl -fs -X POST $API_URL/estimate -H 'Content-Type: application/json' \
     -d '{\"lat\":19.43,\"lon\":-99.13,\"capacity_kw\":5.0}'" \
    '"annual_kwh"'

green ""
green "✓ Todos los smoke tests pasaron"
