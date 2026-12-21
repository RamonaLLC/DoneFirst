@echo off
setlocal
cd /d "%~dp0"
call "%~dp0Find Runtime.cmd"
if errorlevel 1 exit /b 1
if /i "%~1"=="--check" (
  pwsh.exe -NoProfile -File "%~dp0Android Beta.ps1" -CheckOnly
) else (
  pwsh.exe -NoProfile -File "%~dp0Android Beta.ps1"
)
exit /b %errorlevel%
