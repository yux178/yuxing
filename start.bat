@echo off
cd /d "%~dp0"
echo Starting local server for ZiKa...
echo If the browser does not open, visit http://localhost:8848
echo.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0server.ps1"
