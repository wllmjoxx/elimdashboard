# Pasang GGP Elim di laptop Windows baru dengan satu perintah, tanpa Git dulu:
#
#   irm https://raw.githubusercontent.com/wllmjoxx/elimdashboard/main/scripts/install.ps1 | iex
#
# Memasang Git (winget) bila belum ada, meng-clone repo ke folder
# %USERPROFILE%\elimdashboard, lalu menjalankan scripts\setup.ps1.

$ErrorActionPreference = 'Stop'

function Refresh-Path {
    $machine = [Environment]::GetEnvironmentVariable('Path', 'Machine')
    $user = [Environment]::GetEnvironmentVariable('Path', 'User')
    $env:Path = "$machine;$user"
}

if (-not (Get-Command git -ErrorAction SilentlyContinue)) {
    if (-not (Get-Command winget -ErrorAction SilentlyContinue)) {
        throw "winget belum ada. Pasang 'App Installer' dari Microsoft Store, lalu ulangi."
    }
    Write-Host '==> Pasang Git' -ForegroundColor Cyan
    winget install --id Git.Git -e --accept-source-agreements --accept-package-agreements --silent
    Refresh-Path
    if (-not (Get-Command git -ErrorAction SilentlyContinue)) {
        $env:Path += ';C:\Program Files\Git\cmd'
    }
}

$target = Join-Path $env:USERPROFILE 'elimdashboard'

if (Test-Path (Join-Path $target '.git')) {
    Write-Host "==> Repo sudah ada di $target, ambil yang terbaru" -ForegroundColor Cyan
    git -C $target pull --ff-only
} else {
    Write-Host "==> Clone ke $target" -ForegroundColor Cyan
    git clone https://github.com/wllmjoxx/elimdashboard.git $target
}

Set-Location $target
& powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $target 'scripts\setup.ps1')

if ($LASTEXITCODE -ne 0) {
    Write-Host "`nSetup belum selesai. Tutup PowerShell, buka lagi, lalu jalankan:" -ForegroundColor Yellow
    Write-Host '    cd ~\elimdashboard' -ForegroundColor Yellow
    Write-Host '    .\elim setup' -ForegroundColor Yellow
    return
}

Write-Host "`nFolder proyek: $target" -ForegroundColor Green
Write-Host 'Mulai kerja: cd ~\elimdashboard lalu .\elim dev' -ForegroundColor Green
