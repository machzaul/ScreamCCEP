@echo off
setlocal
cd /d "%~dp0.."

if not exist "dist\index.html" (
  echo [INFO] dist\ not found. Running production build first...
  call "%~dp0build-production.bat"
  if errorlevel 1 exit /b 1
)

echo ============================================
echo   SCREAM METER - Starting Local Server
echo ============================================
echo Launching offline-ready server on http://localhost:4173 (LAN enabled) ...

start "SCREAM_METER_SERVER" /min cmd /c "npx.cmd vite preview --host 0.0.0.0 --port 4173 --strictPort"

timeout /t 2 /nobreak >nul

echo Opening browser to http://localhost:4173 ...
start "" "http://localhost:4173"

echo.
echo Scream Meter is running. Press F11 in browser for fullscreen.
echo Run stop-scream-meter.bat to shut down the local server.
exit /b 0
