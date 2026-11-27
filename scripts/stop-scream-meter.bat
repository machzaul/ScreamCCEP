@echo off
setlocal

echo ============================================
echo   SCREAM METER - Stopping Local Server
echo ============================================

taskkill /FI "WINDOWTITLE eq SCREAM_METER_SERVER*" /T /F >nul 2>&1
for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":4173" ^| findstr "LISTENING"') do (
  taskkill /PID %%a /F >nul 2>&1
)

echo Local Scream Meter server stopped.
exit /b 0
