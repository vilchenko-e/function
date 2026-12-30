@echo off
setlocal
cd /d "%~dp0" || exit /b 1
set "PYTHON=python"
if exist ".venv\Scripts\python.exe" set "PYTHON=.venv\Scripts\python.exe"
echo Open http://127.0.0.1:8000/ in your browser. Press Ctrl+C to stop.
"%PYTHON%" -m uvicorn app.main:app --host 127.0.0.1 --port 8000
if errorlevel 1 (
    echo Check README.md for setup instructions.
    pause
    exit /b 1
)
