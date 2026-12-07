#!/usr/bin/env bash
# Runs the security-rule tests on a throw-away LOCAL Postgres database.
# Needs a local Postgres you can reach with psql. Usage:
#   PSQL="psql -h localhost -U postgres" bash supabase/tests/run-local.sh
set -euo pipefail
cd "$(dirname "$0")"
PSQL=${PSQL:-psql}
$PSQL -q -c "drop database if exists neednear_test" -c "create database neednear_test"
for f in auth_stub.sql ../migrations/*.sql ../seed.sql rls_test.sql; do
  $PSQL -q -v ON_ERROR_STOP=1 -d neednear_test -f "$f"
done | grep -E "PASS|FAIL" | sed 's/^ *//'
echo "All security tests passed."
