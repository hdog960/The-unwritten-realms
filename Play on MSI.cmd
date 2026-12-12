@echo off
setlocal EnableExtensions DisableDelayedExpansion
title The Unwritten Realms - Phone playtest v0.12.2 - 8794
echo.
echo   THE UNWRITTEN REALMS    /    Phone playtest v0.12.2
echo   Keep this window open while playing. Use trusted private Wi-Fi.
echo.
if not exist "%~dp0pc-host\phone-play.mjs" (
  echo Extract the whole ZIP first. Keep this file beside the pc-host folder.
  goto problem
)
set "NODE_BIN=%ProgramFiles%\nodejs\node.exe"
if not exist "%NODE_BIN%" (
  where.exe node.exe >nul 2>nul
  if errorlevel 1 goto missingNode
  set "NODE_BIN=node.exe"
)
"%NODE_BIN%" -e "process.exit(Number(process.versions.node.split('.')[0]) >= 22 ? 0 : 1)"
if errorlevel 1 goto missingNode
set "OLLAMA_NO_CLOUD=1"
"%NODE_BIN%" "%~dp0pc-host\phone-play.mjs"
if errorlevel 1 goto problem
exit /b 0

:missingNode
echo Install Node.js 22 or newer from https://nodejs.org/en/download
echo Then open Play on MSI again.
:problem
echo.
pause
exit /b 1
