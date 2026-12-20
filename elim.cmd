@echo off
rem CLI proyek GGP Elim untuk Windows. Contoh: elim setup, elim dev, elim bantuan
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\elim.ps1" %*
