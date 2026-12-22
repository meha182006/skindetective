@echo off
setlocal enabledelayedexpansion
title Derma AI / Skin Detective - Website Server
cd /d "%~dp0"

echo ============================================================
echo   Derma AI / Skin Detective - Website ^& API Launcher
echo ============================================================
echo.

where python >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Python is not installed or not in PATH.
    echo Please install Python 3.11+ from https://www.python.org/downloads/
    pause
    exit /b 1
)

echo [1/4] Checking Python syntax...
python -m py_compile app.py run_server.py
if errorlevel 1 (
    echo [ERROR] Python syntax check failed.
    pause
    exit /b 1
)

echo [2/4] Checking required packages...
python -c "import flask, flask_sqlalchemy, flask_login, tensorflow, cv2, PIL, reportlab" >nul 2>&1
if errorlevel 1 (
    echo [INFO] Installing missing dependencies from requirements.txt...
    python -m pip install -r requirements.txt
    if errorlevel 1 (
        echo [ERROR] Dependency installation failed.
        pause
        exit /b 1
    )
)

echo [3/4] Connecting database...
if not defined SKINAPP_DB_URI (
    python -c "import pymysql; c=pymysql.connect(host='localhost',user='root',password='',connect_timeout=2); c.close()" >nul 2>&1
    if errorlevel 1 (
        set "SKINAPP_DB_URI=sqlite:///./derma_ai_demo.db"
        echo [INFO] Local MySQL (XAMPP^) not running - using SQLite DB: derma_ai_demo.db
    ) else (
        echo [INFO] Connected to local MySQL (XAMPP^): skin_cancer_db
    )
) else (
    echo [INFO] Using custom SKINAPP_DB_URI.
)

set "TF_CPP_MIN_LOG_LEVEL=2"
if not defined SKINAPP_PORT set "SKINAPP_PORT=5000"
if not defined SKINAPP_HOST set "SKINAPP_HOST=0.0.0.0"

echo [4/4] Launching server...
echo.
echo   Laptop Website URL : http://127.0.0.1:%SKINAPP_PORT%
for /f "tokens=2 delims=:" %%A in ('ipconfig ^| findstr /C:"IPv4 Address"') do (
    set "LANIP=%%A"
    set "LANIP=!LANIP: =!"
    echo   Phone App URL (Wi-Fi^): http://!LANIP!:%SKINAPP_PORT%
)
echo.
echo   Keep this window OPEN while using the website or Derma AI app.
echo   Press Ctrl+C to stop.
echo ============================================================
echo.

start "" cmd /c "timeout /t 8 /nobreak >nul && start http://127.0.0.1:%SKINAPP_PORT%"

python run_server.py
if errorlevel 1 (
    echo.
    echo [ERROR] Server exited unexpectedly.
    pause
)
