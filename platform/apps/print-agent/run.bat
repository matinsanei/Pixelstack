@echo off
title PixelStack Print Agent - RUNNING (keep this window open)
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
  echo Dependencies not found. Run setup.bat first.
  echo.
  pause
  exit /b 1
)
node bin/print-agent.js run
echo.
echo The agent stopped. Check the messages above for errors.
pause