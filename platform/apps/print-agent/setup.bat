@echo off
title PixelStack Print Agent - Setup
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo Node.js is not installed on this PC.
  echo Download it from https://nodejs.org (LTS) and install it first.
  echo.
  pause
  exit /b 1
)
if not exist node_modules (
  echo Installing dependencies (one time, needs internet)...
  call npm install
  if errorlevel 1 (
    echo.
    echo Install failed. Check your internet connection and try again.
    pause
    exit /b 1
  )
)
echo.
echo Starting print-agent setup wizard...
node bin/print-agent.js setup
echo.
pause