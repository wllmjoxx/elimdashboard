@echo off
rem Salin paket upload terbaru dari GitHub (branch deploy-file) ke folder deploy_file\.
rem Cukup Git, tanpa PHP atau Composer. Klik dua kali, atau jalankan dari folder proyek.
cd /d "%~dp0.."
git fetch origin deploy-file || goto gagal
git restore --source origin/deploy-file --worktree -- deploy_file || goto gagal
echo.
echo Paket di folder deploy_file:
dir /b /o-n deploy_file\*.zip
echo.
echo Upload yang paling atas ke cPanel, ikuti deploy\CPANEL.md.
pause
exit /b 0
:gagal
echo Gagal mengambil paket. Cek koneksi internet dan login Git.
pause
exit /b 1
