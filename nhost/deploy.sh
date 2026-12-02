#!/usr/bin/env bash
# Deploys migrations + metadata + functions to the linked Nhost project.
# Usage (in Git Bash):
#   cd "/c/Users/FredrikNimander/OneDrive - Climeon AB/Documents/family-planner/nhost"
#   bash deploy.sh
#
# The JWT secret is read from nhost/.jwt-secret (gitignored) or from the
# HASURA_GRAPHQL_JWT_SECRET env var. Create nhost/.jwt-secret in any text
# editor with the JSON from Nhost console -> project -> Settings -> Auth:
#   {"type":"HS256","key":"<paste jwt secret here>"}
set -e
cd "$(dirname "$0")"

if [ -z "$HASURA_GRAPHQL_JWT_SECRET" ]; then
  if [ -f .jwt-secret ]; then
    export HASURA_GRAPHQL_JWT_SECRET="$(cat .jwt-secret)"
  else
    echo "Missing JWT secret." >&2
    echo "Create nhost/.jwt-secret containing the JWT secret JSON from" >&2
    echo "Nhost console -> project -> Settings -> Auth (see comment above)." >&2
    exit 1
  fi
fi

npx nhost login
npx nhost link
npx nhost up
