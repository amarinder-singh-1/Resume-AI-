@echo off
setlocal
cd /d "%~dp0"
title ResumeIQ 5.0
echo Starting ResumeIQ 5.0
echo.
if not exist .venv\Scripts\python.exe (
  echo Setting up Python for this project...
  py -3.12 -m venv .venv || python -m venv .venv || goto fail
)
echo Checking dependencies. The first download may take a few minutes.
.venv\Scripts\python.exe -m pip install --disable-pip-version-check -q -r requirements.txt || goto fail
echo Opening ResumeIQ in your browser...
.venv\Scripts\python.exe launch.py || goto fail
exit /b 0
:fail
echo.
echo Could not start ResumeIQ. Check the message above.
echo Use Python 3.12, extract the whole ZIP and connect to the internet for setup.
pause
exit /b 1
