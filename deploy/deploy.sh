#!/usr/bin/env bash
# Build the frontend (with the current .env baked in) and upload dist/ to your server.
#
# Usage (Git Bash on Windows, OpenSSH client installed):
#   export DEPLOY_HOST=you@your-server-ip
#   export DEPLOY_PATH=/var/www/family-planner
#   bash deploy/deploy.sh
#
# Or upload dist/ manually with WinSCP / FileZilla / scp.
set -euo pipefail
cd "$(dirname "$0")/.."

if [ ! -f .env ]; then
  echo "ERROR: no .env — copy .env.example to .env and fill in your Nhost settings first." >&2
  echo "(VITE_* values are baked into the bundle at build time!)" >&2
  exit 1
fi

: "${DEPLOY_HOST:?set DEPLOY_HOST, e.g. DEPLOY_HOST=you@1.2.3.4}"
: "${DEPLOY_PATH:=/var/www/family-planner}"

echo "==> npm ci"
npm ci
echo "==> npm run build"
npm run build
echo "==> uploading dist/ to $DEPLOY_HOST:$DEPLOY_PATH"
ssh "$DEPLOY_HOST" "mkdir -p '$DEPLOY_PATH'"
scp -r dist/. "$DEPLOY_HOST:$DEPLOY_PATH/"
echo "==> done. If nginx serves that folder, your app is live."
