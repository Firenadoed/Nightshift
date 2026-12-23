@echo off
cd /d "%~dp0"
set "RUSTUP_HOME=%CD%\.tools\rustup"
set "CARGO_HOME=%CD%\.tools\cargo"
set "PATH=%CARGO_HOME%\bin;%CD%\.tools\mingw64\bin;%PATH%"
if "%1"=="setup" (
 rustup-init.exe -y --no-modify-path --profile minimal --default-host x86_64-pc-windows-gnu
) else (
 cargo %*
)
