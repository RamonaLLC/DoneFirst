@echo off
setlocal
cd /d "%~dp0"
call "%~dp0Find Runtime.cmd"
if errorlevel 1 (
  pause
  exit /b 1
)
if /i "%~1"=="--check" (
  node.exe --version
  exit /b 0
)
set "STRIPE_TEST_SECRET="
set "STRIPE_WEBHOOK_SECRET="
set "PORT=4317"
set "ORIGIN=http://127.0.0.1:4317"
echo Keep this window open while testing. Press Ctrl+C to stop DoneFirst.
echo Use two browser profiles to try a parent and a child at the same time.
node server.js
if errorlevel 1 pause
