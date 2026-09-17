@echo off
title Stateless Teacher - Static Production Preview
cd /d "%~dp0"
echo ============================================================
echo   Stateless Teacher - Production Preview (Port 3002)
echo ============================================================
echo.
call npm run build
if %errorlevel% neq 0 (
  echo [ERROR] Build failed.
  pause
  exit /b 1
)
start "" "http://localhost:3002"
call npm run preview
pause
