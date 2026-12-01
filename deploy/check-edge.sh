#!/usr/bin/env bash
# Poll the Nhost edge until it answers with HTTP 200 (or attempts run out).
# Usage: bash deploy/check-edge.sh [attempts] [sleep_seconds]
ATTEMPTS=${1:-8}
SLEEP_S=${2:-30}
DIRECT="https://dbugtcbbuhghnrntct.eu-central-1.nhost.app/v1/graphql"
PROXY="https://nimander.se/v1/graphql"
BODY='{"query":"{ __typename }"}'

for i in $(seq 1 "$ATTEMPTS"); do
  code=$(curl -s -m 10 -o /dev/null -w "%{http_code}" -X POST "$DIRECT" -H "content-type: application/json" -d "$BODY" 2>/dev/null)
  vcode=$(curl -s -m 10 -o /dev/null -w "%{http_code}" -X POST "$PROXY" -H "content-type: application/json" -d "$BODY" 2>/dev/null)
  echo "$(date +%H:%M:%S) direct=$code via-nimander.se=$vcode"
  if [ "$vcode" = "200" ] || [ "$code" = "200" ]; then
    echo "EDGE IS BACK"
    curl -s -m 10 -X POST "$PROXY" -H "content-type: application/json" -d "$BODY"
    echo
    exit 0
  fi
  sleep "$SLEEP_S"
done
echo "still down after $ATTEMPTS attempts"
exit 1
