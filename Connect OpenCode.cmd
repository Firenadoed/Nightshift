@echo off
setlocal
set "base=%USERPROFILE%\.config"
if defined XDG_CONFIG_HOME set "base=%XDG_CONFIG_HOME%"
set "dest=%base%\opencode\plugins\nightshift"
echo Connect OpenCode to Nightshift for all projects on this account.
echo Sends only generic tool and turn labels to 127.0.0.1:5174.
choice /m "Install connector"
if errorlevel 2 exit /b
if not exist "%dest%" mkdir "%dest%"
copy /-y "%~dp0connector\index.ts" "%dest%\index.ts"
echo Use /reload in OpenCode, then run a tool.
echo To disconnect, remove "%dest%\index.ts" and reload.
pause
