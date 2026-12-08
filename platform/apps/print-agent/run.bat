@echo off
title PixelStack Print Agent - RUNNING (keep this window open)
setlocal EnableExtensions
cd /d "%~dp0"

for /f %%a in ('echo prompt $E ^| cmd') do set "E=%%a"
set "C_RESET=%E%[0m"
set "C_BOLD=%E%[1m"
set "C_BLUE=%E%[94m"
set "C_CYAN=%E%[96m"
set "C_GREEN=%E%[92m"
set "C_YELLOW=%E%[93m"
set "C_RED=%E%[91m"
set "C_MAG=%E%[95m"

echo.
echo  %C_MAG%%C_BOLD%  PixelStack Local Print Agent %C_RESET%
echo  %C_CYAN%  Started. This window must stay open.%C_RESET%
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo  %C_RED%[X] Node.js is not installed. Run setup.bat first.%C_RESET%
  echo.
  pause
  exit /b 1
)
if not exist node_modules (
  echo  %C_YELLOW%[!] Dependencies missing - run setup.bat first.%C_RESET%
  echo.
  pause
  exit /b 1
)

echo  %C_BLUE%[i]%C_RESET% Polling for paid orders every 10 seconds ...
echo  %C_BLUE%[i]%C_RESET% New invoices print silently. Close this window to stop.
echo.
node bin/print-agent.js run
echo.
echo  %C_RED%The agent stopped. Check the messages above for errors.%C_RESET%
echo  %C_YELLOW%Tip: put a shortcut to this file in the Startup folder%C_RESET%
echo        %C_YELLOW%(Win+R -^> shell:startup) to auto-start on boot.%C_RESET%
echo.
pause