@echo off
title Stateless Teacher - Dev Server
cd /d "%~dp0"
echo ============================================================
echo   Stateless Teacher - Development Server (Port 3002)
echo ============================================================
echo.
start "" "http://localhost:3002"
call npm run dev
pause
