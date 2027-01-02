#!/usr/bin/env bash
set -euo pipefail

BASE_URL="${1:-http://127.0.0.1:8080}"
PASS=0
FAIL=0

assert_status() {
  local label="$1"
  local path="$2"
  local expected="$3"
  local host_header="${4:-emam.my}"
  local actual
  actual=$(curl -s -o /dev/null -w "%{http_code}" -H "Host: ${host_header}" "${BASE_URL}${path}")
  if [[ "$actual" == "$expected" ]]; then
    echo "[PASS] ${label}: GET ${path} (Host: ${host_header}) -> HTTP ${actual}"
    PASS=$((PASS + 1))
  else
    echo "[FAIL] ${label}: GET ${path} (Host: ${host_header}) expected HTTP ${expected}, got HTTP ${actual}"
    FAIL=$((FAIL + 1))
  fi
}

assert_redirect() {
  local label="$1"
  local path="$2"
  local expected_loc_substr="$3"
  local host_header="${4:-emam.my}"
  local headers code loc
  headers=$(curl -sI -H "Host: ${host_header}" "${BASE_URL}${path}")
  code=$(echo "$headers" | awk 'NR==1{print $2}')
  loc=$(echo "$headers" | grep -i '^location:' | head -n1 | tr -d '\r' | sed 's/^[Ll]ocation:[[:space:]]*//')
  if [[ "$code" == "301" && "$loc" == *"$expected_loc_substr"* ]]; then
    echo "[PASS] ${label}: ${path} -> 301 ${loc}"
    PASS=$((PASS + 1))
  else
    echo "[FAIL] ${label}: ${path} expected 301 containing '${expected_loc_substr}', got code='${code}' location='${loc}'"
    FAIL=$((FAIL + 1))
  fi
}

assert_header_contains() {
  local label="$1"
  local path="$2"
  local header_name="$3"
  local expected_substr="$4"
  local val
  val=$(curl -sI -H "Host: emam.my" "${BASE_URL}${path}" | grep -i "^${header_name}:" | head -n1 | tr -d '\r' || true)
  if [[ "$val" == *"$expected_substr"* ]]; then
    echo "[PASS] ${label}: ${path} has ${val}"
    PASS=$((PASS + 1))
  else
    echo "[FAIL] ${label}: ${path} missing '${header_name}' containing '${expected_substr}' (got: '${val}')"
    FAIL=$((FAIL + 1))
  fi
}

assert_body_contains() {
  local label="$1"
  local path="$2"
  local expected_substr="$3"
  local body
  body=$(curl -s -H "Host: emam.my" "${BASE_URL}${path}")
  if echo "$body" | grep -qF "$expected_substr"; then
    echo "[PASS] ${label}: ${path} contains expected marker"
    PASS=$((PASS + 1))
  else
    echo "[FAIL] ${label}: ${path} missing expected marker '${expected_substr}'"
    FAIL=$((FAIL + 1))
  fi
}

echo "=== IraqYar Apache 2.4 + PHP DirectAdmin-like E2E Audit (${BASE_URL}) ==="

# 1. Core Clean Canonical Pages (HTTP 200)
assert_status "Home page" "/" "200"
assert_status "Currency converter tool" "/tools/iraqi-dinar-exchange/" "200"
assert_status "Registry calculator tool" "/tools/phone-registry-calculator/" "200"
assert_status "Free carpool community" "/community/free-carpool/" "200"
assert_status "Dossiers archive" "/dossiers/" "200"
assert_status "Valid dossier page" "/dossiers/01-01-phone-registry-1405/" "200"
assert_status "Category hub" "/categories/currency-finance/" "200"
assert_status "Trust About page" "/about/" "200"
assert_status "Trust Privacy page" "/privacy/" "200"

# 2. Discovery & PWA Assets (HTTP 200)
assert_status "Sitemap Index" "/sitemap.xml" "200"
assert_status "Sitemap Core" "/sitemap-core.xml" "200"
assert_status "Sitemap Tools" "/sitemap-tools.xml" "200"
assert_status "Sitemap Services" "/sitemap-services.xml" "200"
assert_status "Sitemap Dossiers" "/sitemap-dossiers.xml" "200"
assert_status "robots.txt" "/robots.txt" "200"
assert_status "llms.txt" "/llms.txt" "200"
assert_status "rss.xml" "/rss.xml" "200"
assert_status "OG Image" "/og-iraqyar.jpg" "200"
assert_status "Service Worker" "/sw.js" "200"
assert_status "Web Manifest" "/manifest.webmanifest" "200"

# 3. Permanent 301 Redirects (.htaccess)
assert_redirect "www -> non-www host" "/" "https://emam.my/" "www.emam.my"
assert_redirect "www -> non-www deep path" "/tools/iraqi-dinar-exchange/" "https://emam.my/tools/iraqi-dinar-exchange/" "www.emam.my"
assert_redirect "Legacy /p/services/1.html" "/p/services/1.html" "/tools/iraqi-dinar-exchange/"
assert_redirect "Legacy /p/services/65.html" "/p/services/65.html" "/community/free-carpool/"
assert_redirect "Legacy /p/dossiers/ index" "/p/dossiers/" "/dossiers/"
assert_redirect "Legacy valid dossier /p/dossiers/01-01-phone-registry-1405.html" "/p/dossiers/01-01-phone-registry-1405.html" "/dossiers/01-01-phone-registry-1405/"
assert_redirect "Trailing slash normalization" "/about" "/about/"

# 4. True HTTP 404 (zero Soft 404, including invalid dossier & invalid legacy IDs)
assert_status "Unknown path 404" "/non-existent-apache-test-404/" "404"
assert_status "Invalid dossier 404" "/dossiers/invalid-dossier-does-not-exist/" "404"
assert_status "Invalid legacy service 404" "/p/services/99999.html" "404"
assert_status "Invalid legacy dossier 404" "/p/dossiers/invalid-dossier-999.html" "404"
assert_body_contains "404 page has noindex, follow" "/non-existent-apache-test-404/" "noindex, follow"

# 5. Private Routes: X-Robots-Tag noindex, nofollow + Security Blocks (403)
assert_header_contains "Admin X-Robots-Tag" "/admin/" "X-Robots-Tag" "noindex, nofollow"
assert_header_contains "Vault X-Robots-Tag" "/vault/" "X-Robots-Tag" "noindex, nofollow"
assert_header_contains "Bookmarks X-Robots-Tag" "/bookmarks/" "X-Robots-Tag" "noindex, nofollow"
assert_header_contains "Settings X-Robots-Tag" "/settings/" "X-Robots-Tag" "noindex, nofollow"
assert_header_contains "Security nosniff header" "/" "X-Content-Type-Options" "nosniff"
assert_status "Hidden dotfile blocked (403)" "/.env" "403"
assert_status "API private lib blocked (403)" "/api/lib/common.php" "403"
assert_status "API storage blocked (403)" "/api/storage/" "403"

# 6. Real PHP Execution on Clean API Routes (DirectAdmin mod_rewrite -> api/*.php)
assert_status "PHP /api/health" "/api/health" "200"
assert_body_contains "PHP /api/health valid JSON" "/api/health" '"ok":true'
assert_status "PHP /api/rates (seed fallback without live rates.json)" "/api/rates" "200"
assert_body_contains "PHP /api/rates returns JSON" "/api/rates" '"ok":true'
assert_status "PHP /api/rates-history" "/api/rates-history" "200"
assert_status "PHP /api/stats/popular" "/api/stats/popular" "200"

echo "=== Apache/PHP E2E Summary: PASS=${PASS}, FAIL=${FAIL} ==="
if [[ "$FAIL" -gt 0 ]]; then
  exit 1
fi
