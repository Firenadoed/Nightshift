@echo off
cd /d "%~dp0"
Nightshift.exe
if errorlevel 1 pause
