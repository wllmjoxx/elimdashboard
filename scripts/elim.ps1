# CLI proyek GGP Elim (Windows). Dipanggil lewat elim.cmd di root proyek:
#   elim setup | dev | mobile | update | reset | cek | tes | zip | bantuan

param(
    [Parameter(Position = 0)][string]$Command = 'bantuan',
    [Parameter(ValueFromRemainingArguments = $true)][string[]]$Rest
)

$ErrorActionPreference = 'Stop'
Set-Location (Split-Path -Parent $PSScriptRoot)

# Pick up PATH changes from installers, plus php.new's folder for php and composer.
$env:Path = @(
    [Environment]::GetEnvironmentVariable('Path', 'Machine'),
    [Environment]::GetEnvironmentVariable('Path', 'User'),
    (Join-Path $env:USERPROFILE '.config\herd-lite\bin')
) -join ';'

function Run($file, [string[]]$arguments) {
    Write-Host "> $file $($arguments -join ' ')" -ForegroundColor DarkGray
    & $file @arguments
    if ($LASTEXITCODE -ne 0) { throw "Gagal: $file $($arguments -join ' ')" }
}

switch ($Command) {
    'setup' {
        & (Join-Path $PSScriptRoot 'setup.ps1') @Rest
    }
    'dev' {
        Run 'composer' @('dev')
    }
    'mobile' {
        # The phone reaches the laptop over Wi-Fi: find the laptop's LAN IP.
        $ip = Get-NetIPAddress -AddressFamily IPv4 |
            Where-Object {
                $_.IPAddress -notlike '127.*' -and $_.IPAddress -notlike '169.254.*' -and
                $_.InterfaceAlias -notmatch 'vEthernet|Loopback|WSL|VirtualBox|VMware|Bluetooth'
            } |
            Sort-Object { if ($_.InterfaceAlias -match 'Wi-?Fi|Wireless|WLAN') { 0 } else { 1 } } |
            Select-Object -First 1 -ExpandProperty IPAddress
        if (-not $ip) { throw 'IP laptop tidak ditemukan. Pastikan laptop tersambung ke Wi-Fi.' }

        $envFile = 'mobile\.env'
        if (-not (Test-Path $envFile)) { Copy-Item 'mobile\.env.example' $envFile }
        $lines = @(Get-Content $envFile | Where-Object { $_ -notmatch '^EXPO_PUBLIC_API_URL=' })
        $lines += "EXPO_PUBLIC_API_URL=http://${ip}:8000"
        Set-Content $envFile $lines

        # Always: picks up packages added since the last pull (fast when nothing changed).
        Push-Location mobile; Run 'npm' @('install', '--no-audit', '--no-fund'); Pop-Location

        # Web server for the phone in its own window (keep it open).
        Start-Process powershell -ArgumentList @('-NoExit', '-Command', 'php artisan serve --host=0.0.0.0 --port=8000') -WorkingDirectory (Get-Location)

        Write-Host "`nIP laptop: $ip  (HP harus di Wi-Fi yang sama)" -ForegroundColor Green
        Write-Host 'Kalau Windows bertanya soal firewall, pilih Allow / Izinkan.' -ForegroundColor Yellow
        Write-Host 'Scan QR di bawah: iPhone pakai Kamera, Android pakai app Expo Go.' -ForegroundColor Green
        Push-Location mobile
        try { Run 'npx' @('expo', 'start', '--lan', '--clear') } finally { Pop-Location }
    }
    'update' {
        Run 'git' @('pull', '--ff-only')
        Run 'composer' @('install', '--no-interaction')
        Run 'npm' @('ci', '--no-audit', '--no-fund')
        Run 'php' @('artisan', 'migrate', '--force')
        Run 'php' @('artisan', 'core:sync-permissions')
        Run 'php' @('artisan', 'wayfinder:generate', '--with-form')
        Run 'npm' @('run', 'build')
        Write-Host "`nSudah terbaru. Jalankan: elim dev" -ForegroundColor Green
    }
    'reset' {
        Run 'php' @('artisan', 'migrate:fresh', '--seed', '--force')
        Write-Host "`nDatabase diisi ulang dengan data contoh." -ForegroundColor Green
    }
    'cek' {
        Run 'composer' @('ci:check')
    }
    'tes' {
        Run 'php' (@('artisan', 'test') + $Rest)
    }
    'zip' {
        Run 'composer' @('package')
    }
    default {
        Write-Host @'
CLI GGP Elim

  elim setup     Pasang alat yang belum ada dan siapkan proyek (sekali di laptop baru)
                 Tambah -Mobile untuk app Expo, -NoSeed tanpa data contoh
  elim dev       Jalankan web di http://localhost:8000
  elim mobile    Coba app di HP: isi IP laptop, nyalakan server, tampilkan QR Expo
  elim update    Ambil kode terbaru dari GitHub lalu pasang, migrasi dan build
  elim reset     Kosongkan database dan isi ulang data contoh
  elim cek       Cek seperti CI: format, lint, tipe, tes
  elim tes       Jalankan tes (bisa tambah nama folder, mis. tests/Modules/Schedules)
  elim zip       Buat paket upload cPanel di deploy-folder
'@
    }
}
