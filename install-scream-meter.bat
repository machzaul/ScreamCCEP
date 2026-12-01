@echo off
setlocal
cd /d "%~dp0"

echo ============================================
echo   SCREAM METER - Install and Launch
echo ============================================
echo.

where node >nul 2>&1
if errorlevel 1 goto :missing_node
where npm >nul 2>&1
if errorlevel 1 goto :missing_node

echo [1/3] Installing project dependencies...
call npm.cmd install
if errorlevel 1 goto :error

echo.
echo [2/3] Building Scream Meter...
call "%~dp0scripts\build-production.bat"
if errorlevel 1 goto :error

echo.
echo [3/3] Starting Scream Meter...
call "%~dp0scripts\start-scream-meter.bat"
if errorlevel 1 goto :error

echo.
echo Installation complete. Scream Meter is open in your browser.
exit /b 0

:missing_node
echo [ERROR] Node.js and npm are required but were not found.
echo Install Node.js LTS from https://nodejs.org, then run this file again.
pause
exit /b 1

:error
echo.
echo [ERROR] Installation could not finish. Check the messages above.
pause
exit /b 1
