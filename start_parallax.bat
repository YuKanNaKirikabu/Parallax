@echo off
setlocal EnableExtensions DisableDelayedExpansion
chcp 65001 >nul
cd /d "%~dp0" || exit /b 1
set "PYTHONUNBUFFERED=1"
set "PYTHONIOENCODING=utf-8"

set "PORT=5500"
if not "%~1"=="" set "PORT=%~1"
echo [Parallax] http://127.0.0.1:%PORT%
where py >nul 2>&1
if not errorlevel 1 goto :py
where python >nul 2>&1
if not errorlevel 1 goto :python
echo [ERROR] Python 3 not found. 1>&2
exit /b 1

:py
py -3 -u server.py --port "%PORT%" --no-open
exit /b %errorlevel%

:python
python -u server.py --port "%PORT%" --no-open
exit /b %errorlevel%
