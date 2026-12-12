@echo off
setlocal
title The Unwritten Realms - PC host
echo The Unwritten Realms will use your PC for free local AI.
echo Your phone and this PC must be on the same trusted private Wi-Fi.
echo Keep this window open while playing. No router changes are needed.
echo.
where node >nul 2>nul
if errorlevel 1 (
  echo Install the current Node.js LTS from https://nodejs.org/en/download
  echo Then run this launcher again.
  pause
  exit /b 1
)
node -e "process.exit(Number(process.versions.node.split('.')[0])>=22?0:1)"
if errorlevel 1 (
  echo Node.js 22 or newer is required. Get the current LTS:
  echo https://nodejs.org/en/download
  pause
  exit /b 1
)
echo Ollama must already be installed and running on this PC.
echo Official Windows installer: https://ollama.com/download/windows
echo The first run downloads the selected local model. Later runs reuse it.
echo If Windows asks about network access, allow your private network only.
echo.
set OLLAMA_NO_CLOUD=1
node "%~dp0server.mjs" --lan --pull %*
if errorlevel 1 (
  echo.
  echo The PC host stopped with an error. Read the message above.
  pause
)
endlocal
