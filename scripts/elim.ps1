# CLI proyek GGP Elim (Windows). Dipanggil lewat elim.cmd di root proyek:
#   elim setup | dev | update | reset | cek | tes | zip | bantuan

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
  elim update    Ambil kode terbaru dari GitHub lalu pasang, migrasi dan build
  elim reset     Kosongkan database dan isi ulang data contoh
  elim cek       Cek seperti CI: format, lint, tipe, tes
  elim tes       Jalankan tes (bisa tambah nama folder, mis. tests/Modules/Schedules)
  elim zip       Buat paket upload cPanel di deploy-folder
'@
    }
}
