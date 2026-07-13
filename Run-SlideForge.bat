@echo off
setlocal
cd /d "%~dp0"

echo [SlideForge] Checking local environment...

where node >nul 2>nul
if errorlevel 1 (
  echo [SlideForge] Node.js 20 or newer is required.
  pause
  exit /b 1
)

where npm >nul 2>nul
if errorlevel 1 (
  echo [SlideForge] npm was not found in PATH.
  pause
  exit /b 1
)

if not exist ".env.local" if exist ".env.example" (
  copy /Y ".env.example" ".env.local" >nul
  echo [SlideForge] Created .env.local from the safe example.
)

if not exist "node_modules" (
  echo [SlideForge] Installing dependencies...
  call npm install
  if errorlevel 1 (
    echo [SlideForge] npm install failed.
    pause
    exit /b 1
  )
)

netstat -ano | findstr LISTENING | findstr ":3000" >nul
if not errorlevel 1 (
  echo [SlideForge] Port 3000 is already in use. No process was stopped.
  echo [SlideForge] Close the existing program and run this file again.
  pause
  exit /b 1
)

where codex >nul 2>nul
if errorlevel 1 (
  where claude >nul 2>nul
  if errorlevel 1 echo [SlideForge] Install Codex CLI or Claude Code before generating slides.
)

echo [SlideForge] Starting only on http://127.0.0.1:3000
start "SlideForge Local Server" cmd /k "cd /d ""%~dp0"" && npm run dev"
powershell -NoProfile -ExecutionPolicy Bypass -Command "Start-Sleep -Seconds 5; Start-Process 'http://127.0.0.1:3000'"

exit /b 0
