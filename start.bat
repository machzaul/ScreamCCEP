@echo off
setlocal
cd /d "%~dp0"

where node >nul 2>&1
if errorlevel 1 goto :missing_node
where npm >nul 2>&1
if errorlevel 1 goto :missing_node

call "%~dp0scripts\start-scream-meter.bat"
if errorlevel 1 goto :error
exit /b 0

:missing_node
echo [ERROR] Node.js and npm are required to start Scream Meter.
echo Install Node.js LTS from https://nodejs.org, then run start.bat again.
pause
exit /b 1

:error
echo.
echo [ERROR] Scream Meter could not start. Check the messages above.
pause
exit /b 1
