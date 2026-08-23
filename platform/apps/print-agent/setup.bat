@echo off
title PixelStack Print Agent - Setup
setlocal EnableExtensions
cd /d "%~dp0"

rem 
echo.
echo ####################################################
echo #                                                  #
echo #   PixelStack Print Agent                         #
echo #   Local Warehouse Printer Setup                  #
echo #                                                  #
echo ####################################################
echo.
echo   Step 1 of 2 : Configure (setup.bat)
echo.
pause

rem -------- [1/3] Check Node.js --------
echo [1/3] Checking Node.js...
set "NODE_EXE="
where node >nul 2>nul
if %errorlevel%==0 (
    set "NODE_EXE=node"
    for /f "delims=" %%v in ('node -v') do set "NODEVER=%%v"
    echo [OK] Node.js found: %NODEVER%
) else (
    echo [INFO] Node.js not found in PATH. Trying portable installation...
    if exist "runtime\node.exe" (
        set "NODE_EXE=runtime\node.exe"
        echo [OK] Using portable Node.js from runtime folder.
    ) else (
        rem 
        set "NODE_VER=20.11.0"
        set "NODE_ZIP=node-v%NODE_VER%-win-x64.zip"
        set "NODE_URL=https://nodejs.org/dist/v%NODE_VER%/%NODE_ZIP%"

        echo [INFO] Downloading Node.js portable %NODE_VER% ...
        rem 
        powershell -Command "& { [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12; Invoke-WebRequest -Uri '%NODE_URL%' -OutFile 'node.zip'; }"
        if not exist "node.zip" (
            echo [X] Download failed. Please install Node.js manually from https://nodejs.org
            echo     - Download the LTS version
            echo     - Run the installer and choose default settings
            echo     - Reopen this file after installing
            pause
            exit /b 1
        )

        echo [INFO] Extracting Node.js portable...
        rem 
        powershell -Command "$shell = New-Object -ComObject Shell.Application; $zip = $shell.NameSpace('%CD%\node.zip'); $dest = $shell.NameSpace('%CD%\runtime'); if(!(Test-Path '%CD%\runtime')) { New-Item -ItemType Directory -Path '%CD%\runtime' | Out-Null }; $dest.CopyHere($zip.Items(), 16);"
        if not exist "runtime\node-v%NODE_VER%-win-x64\node.exe" (
            echo [X] Extraction failed. Please install Node.js manually from https://nodejs.org
            pause
            exit /b 1
        )
        del "node.zip" 2>nul
        set "NODE_EXE=runtime\node-v%NODE_VER%-win-x64\node.exe"
        echo [OK] Portable Node.js installed at runtime\node-v%NODE_VER%-win-x64
    )
)

rem -------- [2/3] Check npm and install dependencies --------
echo [2/3] Installing dependencies...
set "NPM_EXE="
if "%NODE_EXE%"=="node" (
    where npm >nul 2>nul
    if %errorlevel%==0 (
        set "NPM_EXE=npm"
    ) else (
        echo [X] npm not found. Please reinstall Node.js with npm.
        pause
        exit /b 1
    )
) else (
    set "NPM_EXE=%CD%\runtime\node-v%NODE_VER%-win-x64\npm.cmd"
    if not exist "%NPM_EXE%" (
        echo [X] npm not found in portable Node.js.
        pause
        exit /b 1
    )
)

if exist node_modules (
    echo [OK] Dependencies already installed, skipping.
) else (
    if "%NODE_EXE%"=="node" (
        call npm install
    ) else (
        call "%NPM_EXE%" install
    )
    if errorlevel 1 (
        echo [X] Install failed. Check your internet connection and try again.
        pause
        exit /b 1
    )
    echo [OK] Dependencies installed.
)

rem -------- [3/3] Run setup wizard --------
echo [3/3] Starting the setup wizard...
echo.
echo You will need the Endpoint and Token from the admin panel.
echo (Printers page -^> Add Printer Agent -^> copy token)
echo.

if "%NODE_EXE%"=="node" (
    node bin/print-agent.js setup
) else (
    "%NODE_EXE%" bin/print-agent.js setup
)

if errorlevel 1 (
    echo [X] Setup did not complete.
    pause
    exit /b 1
)

echo.
echo Setup complete!
echo Now run run.bat to start printing invoices automatically.
echo.
pause