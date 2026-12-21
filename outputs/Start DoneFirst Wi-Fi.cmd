@echo off
setlocal
cd /d "%~dp0DoneFirst"
call "%~dp0Find Runtime.cmd"
if errorlevel 1 goto done
pwsh.exe -NoProfile -File "%~dp0Start Wi-Fi.ps1"
:done
pause
endlocal
