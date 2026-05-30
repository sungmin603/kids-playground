@echo off
REM ==========================================
REM  Python 3.14 venv setup script
REM ==========================================

echo [INFO] Creating venv...
py -3.14 -m venv venv

echo [INFO] Activating venv...
call venv\Scripts\activate

echo [INFO] Updating pip...
python -m pip install --upgrade pip

if exist requirements.txt (
    echo [INFO] Installating requirements.txt...
    pip install -r requirements.txt
) else (
    echo [WARNING] There is no requirements.txt.
)

echo [SUCCESS] Complete settings!
pause
