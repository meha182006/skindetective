@echo off
title Allow Derma AI Phone App (Port 5000)
echo ============================================================
echo   Derma AI - Allow Phone Connection on Same Wi-Fi / Hotspot
echo ============================================================
echo.

net session >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Please right-click this file and select:
    echo         "Run as administrator"
    echo.
    pause
    exit /b 1
)

powershell -NoProfile -Command "Remove-NetFirewallRule -DisplayName 'Derma AI Port 5000' -ErrorAction SilentlyContinue; New-NetFirewallRule -DisplayName 'Derma AI Port 5000' -Direction Inbound -Protocol TCP -LocalPort 5000 -Action Allow -Profile Private,Public | Out-Null"
if errorlevel 1 (
    echo [ERROR] Could not add firewall rule.
    pause
    exit /b 1
)

echo [OK] Port 5000 is now allowed for your phone on Wi-Fi / Hotspot!
echo.
echo Now restart start_website.bat and enter this URL in Derma AI ^> Configure:
for /f "tokens=2 delims=:" %%A in ('ipconfig ^| findstr /C:"IPv4 Address"') do (
    set "LANIP=%%A"
    set "LANIP=!LANIP: =!"
    echo   http://!LANIP!:5000
)
echo.
pause
