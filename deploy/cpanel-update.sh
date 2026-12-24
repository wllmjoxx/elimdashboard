#!/usr/bin/env bash
#
# Update the live site on cPanel (no root, no Supervisor) to the latest
# commit of a branch. Run from the app folder over cPanel Terminal:
#
#   bash deploy/cpanel-update.sh          # main
#   bash deploy/cpanel-update.sh my-branch
#
# Node is optional: set NODE_ENV_ACTIVATE to the "source .../activate" path
# from Setup Node.js App to build here; otherwise upload public/build yourself.
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")/.."
BRANCH="${1:-main}"

# Installed from a zip (no Git here): nothing to pull. Say what to run.
if [ ! -d .git ]; then
    echo "Folder ini dipasang dari zip (tanpa Git), jadi skrip ini tidak dipakai."
    echo "Upload dan extract zip terbaru, lalu jalankan:"
    echo "  php artisan optimize:clear && php artisan migrate --force && php artisan optimize && php artisan up"
    exit 1
fi

php artisan down --retry=15 --refresh=15 || true
trap 'php artisan up >/dev/null 2>&1 || true' EXIT

echo "==> Code ($BRANCH)"
git fetch --prune origin
git checkout -q "$BRANCH"
git reset -q --hard "origin/$BRANCH"

echo "==> PHP dependencies"
composer install --no-dev --prefer-dist --optimize-autoloader --no-interaction --no-progress

ACTIVATE="${NODE_ENV_ACTIVATE:-$(ls -d "$HOME"/nodevenv/*/*/bin/activate 2>/dev/null | head -n1 || true)}"
if [ -n "$ACTIVATE" ] && [ -f "$ACTIVATE" ]; then
    echo "==> Front end"
    # shellcheck disable=SC1090
    source "$ACTIVATE"
    npm ci --no-audit --no-fund --loglevel=error
    npm run build
    deactivate || true
else
    echo "==> Front end skipped (no Node): upload public/build from your laptop."
fi

echo "==> Database and caches"
php artisan migrate --force
php artisan storage:link >/dev/null 2>&1 || true
php artisan optimize
# Workers started by cron pick up the new code on their next run.
php artisan queue:restart

echo "Live at $(git rev-parse --short HEAD)."
