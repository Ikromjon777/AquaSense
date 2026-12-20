@echo off
title AquaSense Professional
cd /d "%~dp0"
echo ==========================================
echo       AquaSense - Water Intelligence
echo ==========================================
if not exist ".venv\Scripts\python.exe" (
  echo [1/4] Creating Python environment...
  py -3 -m venv .venv
  if errorlevel 1 python -m venv .venv
)
echo [2/4] Installing required packages...
".venv\Scripts\python.exe" -m pip install --upgrade pip
".venv\Scripts\python.exe" -m pip install -r requirements.txt
if errorlevel 1 (
  echo Package installation failed. Check internet connection and Python installation.
  pause
  exit /b 1
)
echo [3/4] Training Decision Tree, XGBoost and Neural Network...
".venv\Scripts\python.exe" train_models.py
if errorlevel 1 (
  echo Model training failed.
  pause
  exit /b 1
)
echo [4/4] Starting AquaSense...
start "" cmd /c "timeout /t 3 >nul & start http://127.0.0.1:8000/pages/overview.html"
".venv\Scripts\python.exe" -m uvicorn api.main:app --host 127.0.0.1 --port 8000
pause
