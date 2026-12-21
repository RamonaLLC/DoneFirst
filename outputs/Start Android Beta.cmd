@echo off
setlocal
call "%~dp0DoneFirst\Start Android Beta.cmd" %1
if /i "%~1"=="--check" exit /b %errorlevel%
pause
endlocal
