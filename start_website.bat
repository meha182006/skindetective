@echo off
setlocal enabledelayedexpansion
title Derma AI / Skin Detective - Instant Launcher
cd /d "%~dp0"

if not defined SKINAPP_PORT set "SKINAPP_PORT=5000"
if not defined SKINAPP_HOST set "SKINAPP_HOST=0.0.0.0"
set "TF_CPP_MIN_LOG_LEVEL=3"
set "TF_ENABLE_ONEDNN_OPTS=0"

echo ============================================================
echo   Derma AI / Skin Detective - Website ^& API Server
echo ============================================================

:: If already running on this port, open the browser immediately and exit cleanly.
powershell -NoProfile -Command "try { $c = New-Object Net.Sockets.TcpClient('127.0.0.1', %SKINAPP_PORT%); $c.Close(); exit 0 } catch { exit 1 }" >nul 2>&1
if not errorlevel 1 (
    echo [OK] Server is already running on http://127.0.0.1:%SKINAPP_PORT%
    start "" "http://127.0.0.1:%SKINAPP_PORT%"
    exit /b 0
)

where python >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Python is not installed or not in PATH.
    pause
    exit /b 1
)

:: Fast check (~0.08s) — does NOT import TensorFlow twice!
python -c "import importlib.util,sys; miss=[m for m in ('flask','flask_sqlalchemy','flask_login','tensorflow','cv2','PIL','reportlab') if not importlib.util.find_spec(m)]; sys.exit(1 if miss else 0)" >nul 2>&1
if errorlevel 1 (
    echo [INFO] Installing missing packages from requirements.txt...
    python -m pip install -r requirements.txt
    if errorlevel 1 (
        pause
        exit /b 1
    )
)

:: Instant database selection (fast 0.4s port check)
if not defined SKINAPP_DB_URI (
    python -c "import pymysql; c=pymysql.connect(host='localhost',user='root',password='',connect_timeout=1); c.close()" >nul 2>&1
    if errorlevel 1 (
        set "SKINAPP_DB_URI=sqlite:///./derma_ai_demo.db"
        echo [DB] SQLite demo database: derma_ai_demo.db
    ) else (
        echo [DB] Local MySQL (XAMPP^): skin_cancer_db
    )
)

echo.
echo   Website (Laptop)   : http://127.0.0.1:%SKINAPP_PORT%
for /f "tokens=2 delims=:" %%A in ('ipconfig ^| findstr /C:"IPv4 Address"') do (
    set "LANIP=%%A"
    set "LANIP=!LANIP: =!"
    echo   Derma AI (Wi-Fi^)   : http://!LANIP!:%SKINAPP_PORT%
)
echo.
echo   Opening browser the instant the server is ready...
echo   Keep this window OPEN while using the website or app.
echo ============================================================
echo.

:: Hidden watcher polls every 150ms and opens Chrome the instant Flask binds — NO 8s blind delay!
powershell -NoProfile -WindowStyle Hidden -Command "Start-Process powershell -WindowStyle Hidden -ArgumentList '-NoProfile','-Command','for($i=0;$i -lt 200;$i++){try{$c=New-Object Net.Sockets.TcpClient(''127.0.0.1'',%SKINAPP_PORT%);$c.Close();Start-Process ''http://127.0.0.1:%SKINAPP_PORT%'';break}catch{Start-Sleep -Milliseconds 150}}'"

python run_server.py
if errorlevel 1 (
    echo.
    echo [ERROR] Server stopped unexpectedly.
    pause
)
