@echo off
title PixelStack Print Agent - Setup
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
echo %C_MAG%%C_BOLD%  ██████╗ ██╗  ██╗██╗    ██╗███████╗██╗      ███████╗████████╗ █████╗  ██████╗██╗  ██╗%C_RESET%
echo %C_MAG%%C_BOLD%  ██╔══██╗╚██╗██╔╝██║ ██╔╝██╔════╝██║      ██╔════╝╚══██╔══╝██╔══██╗██╔════╝██║ ██╔╝%C_RESET%
echo %C_MAG%%C_BOLD%  ██████╔╝ ╚███╔╝ ██████╔╝ ███████╗██║      █████╗     ██║   ███████║██║     █████╔╝ %C_RESET%
echo %C_MAG%%C_BOLD%  ██╔═══╝  ██╔██╗ ██╔═██╗ ╚════██║██║      ██╔══╝     ██║   ██╔══██║██║     ██╔═██╗ %C_RESET%
echo %C_MAG%%C_BOLD%  ██║     ██╔╝ ██╗██║  ██╗███████║███████╗ ███████╗   ██║   ██║  ██║╚██████╗██║  ██╗%C_RESET%
echo %C_MAG%%C_BOLD%  ╚═╝     ╚═╝  ╚═╝╚═╝  ╚═╝╚══════╝╚══════╝ ╚══════╝   ╚═╝   ╚═╝  ╚═╝ ╚═════╝╚═╝  ╚═╝%C_RESET%
echo.
echo  %C_CYAN%Local Print Agent - Warehouse printer setup%C_RESET%
echo  %C_CYAN%Step 1 of 2 : Configure  %C_YELLOW%(setup.bat)%C_RESET%
echo.

echo %C_BLUE%[1/3]%C_RESET% Checking Node.js ...
where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo  %C_RED%[X] Node.js is NOT installed on this PC.%C_RESET%
  echo  %C_YELLOW%    - Open https://nodejs.org in your browser%C_RESET%
  echo  %C_YELLOW%    - Download the LTS version and install it with default settings%C_RESET%
  echo  %C_YELLOW%    - Reopen this file after installing (double-click again)%C_RESET%
  echo.
  pause
  exit /b 1
)
for /f "delims=" %%v in ('node -v') do set "NODEVER=%%v"
echo  %C_GREEN%[OK]%C_RESET% Node.js found: %C_BOLD%%NODEVER%%C_RESET%

echo.
echo %C_BLUE%[2/3]%C_RESET% Installing dependencies (one time, needs internet) ...
if exist node_modules (
  echo  %C_GREEN%[OK]%C_RESET% Dependencies already installed, skipping.
) else (
  call npm install
  if errorlevel 1 (
    echo.
    echo  %C_RED%[X] Install failed. Check your internet connection and try again.%C_RESET%
    pause
    exit /b 1
  )
  echo  %C_GREEN%[OK]%C_RESET% Dependencies installed.
)

echo.
echo %C_BLUE%[3/3]%C_RESET% Starting the setup wizard ...
echo.
echo  %C_YELLOW%You will need the Endpoint and Token from the admin panel.%C_RESET%
echo  %C_YELLOW%(Printers page -^> Add Printer Agent -^> copy token)%C_RESET%
echo.
node bin/print-agent.js setup
if errorlevel 1 (
  echo.
  echo  %C_RED%[X] Setup did not complete.%C_RESET%
  echo.
  pause
  exit /b 1
)
echo.
echo  %C_GREEN%%C_BOLD%  Setup complete! %C_RESET%
echo  %C_CYAN%  Now run run.bat to start printing invoices automatically.%C_RESET%
echo.
pause