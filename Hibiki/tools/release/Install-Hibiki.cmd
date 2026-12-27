@echo off
setlocal
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0Install-Hibiki.ps1" %*
if errorlevel 1 (
  echo.
  echo Installation did not finish. Read the message above.
  pause
  exit /b 1
)
echo.
pause
