@echo off
chcp 65001 >nul
cd /d "%~dp0"
rem Masaustune "Satranc Antrenoru" kisayolu olusturur (bir kez calistirmak yeterli)
powershell -NoProfile -ExecutionPolicy Bypass -Command "$s=(New-Object -ComObject WScript.Shell).CreateShortcut([Environment]::GetFolderPath('Desktop')+'\Satranc Antrenoru.lnk'); $s.TargetPath='%~dp0Baslat.bat'; $s.WorkingDirectory='%~dp0'; $s.WindowStyle=7; $s.Save()"
echo Masaustune "Satranc Antrenoru" kisayolu olusturuldu.
pause
