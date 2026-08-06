@echo off
chcp 65001 >nul
cd /d "%~dp0"
where python >nul 2>nul && set PY=python
if not defined PY where py >nul 2>nul && set PY=py
if not defined PY (
  echo Python not found. Install Python or open index.html directly.
  pause
  exit /b 1
)
%PY% server.py
