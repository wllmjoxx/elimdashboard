#!/usr/bin/env bash
# Siapkan GGP Elim di laptop baru (macOS atau Linux Ubuntu/Debian).
#
#   bash scripts/setup.sh            # pasang alat yang belum ada + siapkan proyek
#   bash scripts/setup.sh --mobile   # sekalian siapkan app mobile (Expo)
#   bash scripts/setup.sh --no-seed  # tanpa data contoh
#
# Aman dijalankan ulang: alat yang sudah ada dilewati.
set -euo pipefail

cd "$(dirname "$0")/.."

MOBILE=0
SEED=1
for arg in "$@"; do
    case "$arg" in
        --mobile) MOBILE=1 ;;
        --no-seed) SEED=0 ;;
        *) echo "Opsi tidak dikenal: $arg" >&2; exit 1 ;;
    esac
done

step() { printf '\n==> %s\n' "$1"; }
has() { command -v "$1" >/dev/null 2>&1; }

OS="$(uname -s)"

php_ok() {
    has php && php -r 'exit(PHP_VERSION_ID >= 80300 ? 0 : 1);'
}

node_ok() {
    has node && [ "$(node -p 'process.versions.node.split(".")[0]')" -ge 22 ]
}

install_tools_mac() {
    if ! has brew; then
        step "Pasang Homebrew"
        /bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"
        eval "$(/opt/homebrew/bin/brew shellenv 2>/dev/null || /usr/local/bin/brew shellenv)"
    fi
    php_ok || { step "Pasang PHP"; brew install php; }
    has composer || { step "Pasang Composer"; brew install composer; }
    node_ok || { step "Pasang Node 22"; brew install node@22 && brew link --overwrite --force node@22; }
    has git || { step "Pasang Git"; brew install git; }
}

install_tools_linux() {
    if ! has apt-get; then
        echo "Distro ini bukan Ubuntu/Debian. Pasang manual: PHP 8.3+, Composer 2, Node 22+, Git." >&2
        return
    fi
    local sudo=""
    [ "$(id -u)" -ne 0 ] && sudo="sudo"

    if ! php_ok; then
        step "Pasang PHP 8.3 dan ekstensinya"
        $sudo apt-get update
        $sudo apt-get install -y php8.3-cli php8.3-sqlite3 php8.3-mbstring php8.3-intl php8.3-gd \
            php8.3-zip php8.3-xml php8.3-bcmath php8.3-curl unzip git curl
    fi
    if ! has composer; then
        step "Pasang Composer"
        curl -fsSL https://getcomposer.org/installer -o /tmp/composer-setup.php
        $sudo php /tmp/composer-setup.php --install-dir=/usr/local/bin --filename=composer
        rm -f /tmp/composer-setup.php
    fi
    if ! node_ok; then
        step "Pasang Node 22"
        curl -fsSL https://deb.nodesource.com/setup_22.x | $sudo -E bash -
        $sudo apt-get install -y nodejs
    fi
    has git || $sudo apt-get install -y git
}

step "Cek alat (PHP 8.3+, Composer, Node 22+, Git)"
case "$OS" in
    Darwin) install_tools_mac ;;
    Linux) install_tools_linux ;;
    *) echo "Untuk Windows pakai: powershell -ExecutionPolicy Bypass -File scripts/setup.ps1" >&2; exit 1 ;;
esac

php_ok || { echo "PHP 8.3+ belum ada." >&2; exit 1; }
node_ok || { echo "Node 22+ belum ada." >&2; exit 1; }

step "Cek ekstensi PHP"
missing=""
# Wajib untuk lokal; gd/zip/xmlreader dipakai galeri dan Excel jadwal.
for ext in pdo_sqlite mbstring openssl curl fileinfo gd zip xmlreader; do
    php -m | grep -qi "^${ext}$" || missing="$missing $ext"
done
if [ -n "$missing" ]; then
    echo "Ekstensi PHP belum aktif:$missing" >&2
    echo "Aktifkan di php.ini lalu jalankan skrip ini lagi." >&2
    exit 1
fi
php -m | grep -qi "^intl$" || echo "Catatan: ekstensi intl tidak ada; tidak masalah untuk lokal."
echo "Lengkap."

step "Paket PHP (composer install)"
composer install --no-interaction

step "File .env dan kunci aplikasi"
[ -f .env ] || cp .env.example .env
grep -q '^APP_KEY=base64' .env || php artisan key:generate --ansi

step "Database lokal (SQLite)"
mkdir -p database
[ -f database/database.sqlite ] || touch database/database.sqlite
if [ "$SEED" -eq 1 ]; then
    php artisan migrate:fresh --seed --force
else
    php artisan migrate --force
fi
php artisan storage:link >/dev/null 2>&1 || true

step "Paket tampilan (npm ci) dan build"
npm ci --no-audit --no-fund
php artisan wayfinder:generate --with-form
npm run build

if [ "$MOBILE" -eq 1 ]; then
    step "App mobile (Expo)"
    (cd mobile && npm ci --no-audit --no-fund && { [ -f .env ] || cp .env.example .env; })
    echo "Isi EXPO_PUBLIC_API_URL di mobile/.env dengan IP LAN laptop, misalnya http://192.168.1.10:8000"
fi

cat <<'DONE'

Selesai. Jalankan:

    composer dev

lalu buka http://localhost:8000
Akun contoh: test@example.com / password
Email (termasuk kode OTP) tidak dikirim, isinya ada di storage/logs/laravel.log
DONE
