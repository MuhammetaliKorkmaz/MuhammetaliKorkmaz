@echo off
chcp 65001 >nul
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js bulunamadi. Lutfen https://nodejs.org adresinden LTS surumunu kurun ve tekrar deneyin.
  pause
  exit /b 1
)
if not exist node_modules (
  echo Ilk kurulum yapiliyor, bu bir kac dakika surebilir...
  call npm install
)
echo Satranc Antrenoru baslatiliyor: http://localhost:5180
call npm start
pause
