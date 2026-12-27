@echo off
setlocal
cd /d "%~dp0"
where.exe node.exe >nul 2>&1
if errorlevel 1 (
  echo Please install Node.js 22 or newer.
  pause
  exit /b 1
)
if /i "%~1"=="--no-open" (
  node.exe serve.mjs
) else (
  node.exe serve.mjs --open
)
if errorlevel 1 pause
