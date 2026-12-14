#!/usr/bin/env bash
# Testul de pornire de la zero (Etapa 12), ca verificarea automată:
# copie curată a fișierelor de pe git (fără node_modules, fără .env, fără baza locală),
# cp .env.example .env, docker compose up --build, apoi S12-R1...R4.
#
# Rulare (Git Bash), din rădăcina proiectului:   bash scripts/verifica.sh
# Dacă 8080 e ocupat:                             FRONTEND_PORT=8081 bash scripts/verifica.sh
# Stiva proiectului trebuie oprită înainte (docker compose down): numele containerelor sunt fixe.
set -eu

FRONTEND_PORT="${FRONTEND_PORT:-8080}"
BACKEND_PORT="${BACKEND_PORT:-3001}"
export FRONTEND_PORT BACKEND_PORT # au prioritate față de valorile din .env
APP="http://localhost:$FRONTEND_PORT"
API="http://localhost:$BACKEND_PORT"
JSON="Content-Type: application/json"

ok() { echo "  OK   $1"; }
fail() { echo "  FAIL $1"; exit 1; }

RADACINA="$(git rev-parse --show-toplevel)"
if docker ps -a --format '{{.Names}}' | grep -q '^plot-'; then
  echo "Există deja containere plot-*: rulează întâi docker compose down în proiect."
  exit 1
fi

DIR="$(mktemp -d)/plot-verificare"
mkdir -p "$DIR"
curata() {
  echo "Curățenie: docker compose down -v"
  (cd "$DIR" && docker compose down -v >/dev/null 2>&1) || true
  rm -rf "$DIR"
}
trap curata EXIT

echo "Copie curată în $DIR"
(cd "$RADACINA" && git ls-files -co --exclude-standard | tar -cf - -T -) | tar -xf - -C "$DIR"
cd "$DIR"
cp .env.example .env

echo "S12-R1: docker compose up --build -d --wait (prima dată durează câteva minute)"
docker compose up --build -d --wait >/dev/null 2>&1 || { docker compose ps; docker compose logs --tail 30; fail "serviciile nu au pornit"; }
[ "$(docker compose ps --status running -q | wc -l)" -eq 3 ] && ok "trei servicii pornite" || fail "nu rulează toate trei serviciile"
curl -sf "$API/health" | grep -q '"ok"' && ok "API pe $BACKEND_PORT (/health)" || fail "API-ul nu răspunde"
curl -sf "$APP/" | grep -q '<title>Plot' && ok "aplicația pe $FRONTEND_PORT" || fail "aplicația nu răspunde"

echo "S12-R2: autentificare și CORS"
TOKEN="$(curl -sf -X POST "$API/auth/login" -H "$JSON" -d '{"email":"ana@plot.local","parola":"parola123"}' | sed -n 's/.*"token":"\([^"]*\)".*/\1/p')"
[ -n "$TOKEN" ] && ok "login ana@plot.local" || fail "login eșuat"
curl -s -D - -o /dev/null -X OPTIONS "$API/lista" -H "Origin: $APP" -H "Access-Control-Request-Method: GET" \
  | grep -qi "access-control-allow-origin: $APP" && ok "CORS acceptă $APP" || fail "CORS nu acceptă $APP"

echo "S12-R3: reîncărcarea unei pagini de detaliu"
for ruta in /lista/1 /catalog/5; do
  curl -sf "$APP$ruta" | grep -q '<div id="root">' && ok "$ruta întoarce aplicația" || fail "$ruta nu întoarce aplicația"
done

echo "S12-R4: datele rămân după down + up"
ID="$(curl -sf -X POST "$API/lista" -H "$JSON" -H "Authorization: Bearer $TOKEN" \
  -d '{"titlu":"Verificare Docker","format":"movie","vizionat":false}' | sed -n 's/^{"id":\([0-9]*\).*/\1/p')"
[ -n "$ID" ] && ok "element adăugat (id $ID)" || fail "adăugarea a eșuat"
docker compose down >/dev/null 2>&1
docker compose up -d --wait >/dev/null 2>&1 || fail "repornirea a eșuat"
TOKEN="$(curl -sf -X POST "$API/auth/login" -H "$JSON" -d '{"email":"ana@plot.local","parola":"parola123"}' | sed -n 's/.*"token":"\([^"]*\)".*/\1/p')"
curl -sf "$API/lista/$ID" -H "Authorization: Bearer $TOKEN" | grep -q 'Verificare Docker' \
  && ok "contul și elementul au rămas" || fail "elementul a dispărut"

echo "Toate verificările au trecut."
