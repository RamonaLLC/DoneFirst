@echo off
rem Run with CALL from one of the two DoneFirst launchers.
set "DF_RUNTIME="
for /f "usebackq delims=" %%P in (`powershell.exe -NoProfile -NonInteractive -Command "(Get-AppxPackage -Name 'OpenAI.CodexPrimaryRuntime*' -ErrorAction SilentlyContinue | Sort-Object Version -Descending | Select-Object -First 1).InstallLocation" 2^>nul`) do set "DF_RUNTIME=%%P\dependencies"
if defined DF_RUNTIME if exist "%DF_RUNTIME%\node\bin\node.exe" set "PATH=%DF_RUNTIME%\node\bin;%PATH%"
if defined DF_RUNTIME if exist "%DF_RUNTIME%\native\powershell\pwsh.exe" set "PATH=%DF_RUNTIME%\native\powershell;%PATH%"
node.exe -e "if(Number(process.versions.node.split('.')[0])<24)process.exit(1)" >nul 2>nul
if errorlevel 1 (
  echo Install Node.js 24 or later, then reopen DoneFirst.
  exit /b 1
)
exit /b 0
