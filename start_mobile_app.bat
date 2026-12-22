@echo off
setlocal enabledelayedexpansion
title Derma AI - Mobile App Dev Launcher (Expo Go)
cd /d "%~dp0mobile"

echo ============================================================
echo   Derma AI - Mobile App Launcher (Expo Go)
echo ============================================================
echo.

where node >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Node.js is not installed or not in PATH.
    pause
    exit /b 1
)

if not exist "node_modules" (
    echo [INFO] Installing mobile dependencies...
    call npm install
    if errorlevel 1 (
        echo [ERROR] npm install failed.
        pause
        exit /b 1
    )
)

echo Make sure start_website.bat is ALREADY running first!
echo In Derma AI ^> Configure, enter your current Wi-Fi URL:
for /f "tokens=2 delims=:" %%A in ('ipconfig ^| findstr /C:"IPv4 Address"') do (
    set "LANIP=%%A"
    set "LANIP=!LANIP: =!"
    echo   http://!LANIP!:5000
)
echo.
call npx expo start
pause
