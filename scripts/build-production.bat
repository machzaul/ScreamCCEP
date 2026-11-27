@echo off
setlocal
cd /d "%~dp0.."

echo ============================================
echo   SCREAM METER - Production Build
echo ============================================

call npm.cmd run typecheck
if errorlevel 1 goto :error

call npm.cmd run build
if errorlevel 1 goto :error

echo.
echo Build succeeded! Output ready in dist\
exit /b 0

:error
echo.
echo [ERROR] Production build failed. Check output above.
pause
exit /b 1
