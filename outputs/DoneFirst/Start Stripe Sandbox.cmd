@echo off
setlocal
cd /d "%~dp0"
echo DoneFirst uses Stripe TEST payments. No real money moves.
echo Once started open http://127.0.0.1:4351/ and keep this console open.
call "%~dp0Find Runtime.cmd"
if errorlevel 1 (
  pause
  exit /b 1
)
where.exe pwsh.exe >nul 2>nul
if errorlevel 1 (
  echo Install PowerShell 7 and Node.js 24 before running the sandbox launcher.
  pause
  exit /b 1
)
if /i "%~1"=="--check" (
  node.exe --version
  pwsh.exe -NoProfile -Command "$PSVersionTable.PSVersion.ToString()"
  exit /b 0
)
set "DF_REPLACE="
if /i "%~1"=="--replace" set "DF_REPLACE=-ReplaceKey"
if /i "%~1"=="--webhook" set "DF_REPLACE=-ConfigureWebhook"
if /i "%~1"=="--verify" set "DF_REPLACE=-VerifyOnly"
pwsh.exe -NoProfile -STA -File "%~dp0Stripe Sandbox.ps1" %DF_REPLACE%
if errorlevel 1 pause
