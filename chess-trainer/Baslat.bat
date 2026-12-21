@echo off
chcp 65001 >nul
title Satranc Antrenoru
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js bulunamadi. Lutfen https://nodejs.org adresinden LTS surumunu kurun ve tekrar deneyin.
  pause
  exit /b 1
)
rem Guncelle, gerekiyorsa kur, eski surumu kapat, derle ve uygulama penceresini ac
node scripts\launch.mjs
if errorlevel 1 pause
