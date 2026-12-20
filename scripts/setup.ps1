# Siapkan GGP Elim di laptop Windows baru.
#
# Jalankan dari folder proyek, di PowerShell biasa (bukan Administrator):
#
#   powershell -ExecutionPolicy Bypass -File scripts\setup.ps1
#   powershell -ExecutionPolicy Bypass -File scripts\setup.ps1 -Mobile   # sekalian app mobile
#   powershell -ExecutionPolicy Bypass -File scripts\setup.ps1 -NoSeed   # tanpa data contoh
#
# Aman dijalankan ulang: alat yang sudah ada dilewati.

param(
    [switch]$Mobile,
    [switch]$NoSeed
)

$ErrorActionPreference = 'Stop'
Set-Location (Split-Path -Parent $PSScriptRoot)

function Step($text) { Write-Host "`n==> $text" -ForegroundColor Cyan }
function Has($name) { [bool](Get-Command $name -ErrorAction SilentlyContinue) }

function Refresh-Path {
    $machine = [Environment]::GetEnvironmentVariable('Path', 'Machine')
    $user = [Environment]::GetEnvironmentVariable('Path', 'User')
    # Where php.new puts php.exe and composer.
    $herd = Join-Path $env:USERPROFILE '.config\herd-lite\bin'
    $env:Path = "$machine;$user;$herd"
}

function Run($file, [string[]]$arguments) {
    & $file @arguments
    if ($LASTEXITCODE -ne 0) { throw "Gagal: $file $($arguments -join ' ')" }
}

function Php-Ok {
    if (-not (Has 'php')) { return $false }
    # No double quotes: Windows PowerShell 5.1 strips them from native arguments.
    & php -r 'exit(PHP_VERSION_ID >= 80300 ? 0 : 1);'
    return $LASTEXITCODE -eq 0
}

function Node-Ok {
    if (-not (Has 'node')) { return $false }
    return [int](& node -p "process.versions.node.split('.')[0]") -ge 22
}

function Winget-Install($id) {
    if (-not (Has 'winget')) {
        throw "winget belum ada. Pasang 'App Installer' dari Microsoft Store, lalu jalankan skrip ini lagi."
    }
    winget install --id $id -e --accept-source-agreements --accept-package-agreements --silent
    Refresh-Path
}

Refresh-Path
Step 'Cek alat (Git, Node 22+, PHP 8.3+, Composer)'

if (-not (Has 'git')) { Step 'Pasang Git'; Winget-Install 'Git.Git' }
if (-not (Node-Ok)) { Step 'Pasang Node LTS'; Winget-Install 'OpenJS.NodeJS.LTS' }

if (-not (Php-Ok) -or -not (Has 'composer')) {
    # Installer resmi Laravel: PHP + Composer tanpa Administrator.
    Step 'Pasang PHP dan Composer (php.new)'
    [System.Net.ServicePointManager]::SecurityProtocol = [System.Net.ServicePointManager]::SecurityProtocol -bor 3072
    try {
        Invoke-Expression ((New-Object System.Net.WebClient).DownloadString('https://php.new/install/windows/8.4'))
    } catch {
        # Its last step (Laravel installer) sometimes gets a Cloudflare check
        # page instead of the script. PHP and Composer are already in place by
        # then, and this project does not need the Laravel installer.
        Write-Host "Langkah tambahan php.new gagal (tidak dipakai proyek ini): $($_.Exception.Message.Split([Environment]::NewLine)[0])" -ForegroundColor Yellow
    }
    Refresh-Path
}

# php.new adds its folder to PATH only in its very last step; make sure it
# is saved for new windows too, so `composer` and `php` work everywhere.
$herd = Join-Path $env:USERPROFILE '.config\herd-lite\bin'
$userPath = [Environment]::GetEnvironmentVariable('Path', 'User')
if ((Test-Path $herd) -and (($userPath -split ';') -notcontains $herd)) {
    [Environment]::SetEnvironmentVariable('Path', ($userPath.TrimEnd(';') + ';' + $herd).TrimStart(';'), 'User')
    Refresh-Path
}

if (-not (Php-Ok)) { throw 'PHP 8.3+ belum terbaca. Tutup PowerShell, buka lagi, lalu jalankan skrip ini lagi.' }
if (-not (Node-Ok)) { throw 'Node 22+ belum terbaca. Tutup PowerShell, buka lagi, lalu jalankan skrip ini lagi.' }
if (-not (Has 'composer')) { throw 'Composer belum terbaca. Tutup PowerShell, buka lagi, lalu jalankan skrip ini lagi.' }

Step 'Cek ekstensi PHP'
$loaded = (& php -m) | ForEach-Object { $_.Trim().ToLower() }
# Wajib untuk lokal; gd/zip/xmlreader dipakai galeri dan Excel jadwal.
$missing = @('pdo_sqlite', 'mbstring', 'openssl', 'curl', 'fileinfo', 'gd', 'zip', 'xmlreader') |
    Where-Object { $loaded -notcontains $_ }
# intl is optional: the app runs without it (php.new builds leave it out).
if ($loaded -notcontains 'intl') { Write-Host 'Catatan: ekstensi intl tidak ada; tidak masalah untuk lokal.' -ForegroundColor Yellow }
if ($missing.Count -gt 0) {
    $ini = (& php -r 'echo php_ini_loaded_file();')
    throw "Ekstensi PHP belum aktif: $($missing -join ', '). Aktifkan (hapus ; di depan extension=...) di $ini, lalu jalankan skrip ini lagi."
}
Write-Host 'Lengkap.'

Step 'Paket PHP (composer install)'
Run 'composer' @('install', '--no-interaction')

Step 'File .env dan kunci aplikasi'
if (-not (Test-Path '.env')) { Copy-Item '.env.example' '.env' }
if (-not (Select-String -Path '.env' -Pattern '^APP_KEY=base64' -Quiet)) {
    Run 'php' @('artisan', 'key:generate', '--ansi')
}

Step 'Database lokal (SQLite)'
if (-not (Test-Path 'database\database.sqlite')) { New-Item -ItemType File 'database\database.sqlite' | Out-Null }
if ($NoSeed) {
    Run 'php' @('artisan', 'migrate', '--force')
} else {
    Run 'php' @('artisan', 'migrate:fresh', '--seed', '--force')
}
& php artisan storage:link 2>$null | Out-Null

Step 'Paket tampilan (npm ci) dan build'
Run 'npm' @('ci', '--no-audit', '--no-fund')
Run 'php' @('artisan', 'wayfinder:generate', '--with-form')
Run 'npm' @('run', 'build')

if ($Mobile) {
    Step 'App mobile (Expo)'
    Push-Location 'mobile'
    try {
        Run 'npm' @('ci', '--no-audit', '--no-fund')
        if (-not (Test-Path '.env')) { Copy-Item '.env.example' '.env' }
    } finally {
        Pop-Location
    }
    Write-Host 'Isi EXPO_PUBLIC_API_URL di mobile\.env dengan IP laptop (lihat: ipconfig), misalnya http://192.168.1.10:8000'
}

Write-Host @'

Selesai. Jalankan:

    composer dev

lalu buka http://localhost:8000
Akun contoh: test@example.com / password
Email (termasuk kode OTP) tidak dikirim, isinya ada di storage\logs\laravel.log

Kalau composer dev bermasalah di Windows, buka dua jendela PowerShell:
    php artisan serve
    npm run dev
'@ -ForegroundColor Green
